import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import net from 'node:net';

test('pedido do checkout chega ao painel, avança e persiste',async()=>{
  const socket=net.createServer();socket.listen(0,'127.0.0.1');await once(socket,'listening');
  const port=socket.address().port;await new Promise(resolve=>socket.close(resolve));
  const origin='http://127.0.0.1:'+port;
  const dir=await mkdtemp(join(tmpdir(),'araras-teste-'));
  const password='somente-para-o-teste';
  const auth='Basic '+Buffer.from('araras:'+password).toString('base64');
  let proc;
  async function start(extra={}){
    proc=spawn(process.execPath,['server.mjs'],{cwd:new URL('.',import.meta.url),env:{...process.env,PORT:String(port),ARARAS_DEMO_DATA:dir,ARARAS_DEMO_PASSWORD:password,...extra},stdio:['ignore','pipe','pipe']});
    const timeout=setTimeout(()=>proc.kill(),6000);
    try{const [chunk]=await Promise.race([once(proc.stdout,'data'),once(proc,'exit')]);assert.match(String(chunk),/Checkout:/);}
    finally{clearTimeout(timeout);}
  }
  async function stop(){if(!proc||proc.exitCode!==null||proc.signalCode!==null)return;const exit=once(proc,'exit');proc.kill();await exit;}
  function req(path,{asStaff=false,data,from=origin}={}){
    const headers={};if(asStaff)headers.Authorization=auth;
    if(data!==undefined)Object.assign(headers,{'Content-Type':'application/json',Origin:from});
    return fetch(origin+path,data===undefined?{headers}:{method:'POST',headers,body:JSON.stringify(data)});
  }
  try{
    await start();
    assert.equal((await req('/painel')).status,401);
    assert.equal((await req('/api/painel')).status,401);
    assert.equal((await req('/painel',{asStaff:true})).status,200);
    const form={key:randomUUID(),mode:'delivery',zone:'zona-a',total:1,lines:[{id:'linguica',qty:2,cents:1}]};
    assert.equal((await req('/api/pedidos',{data:form,from:'http://localhost:9'})).status,403);
    assert.equal((await req('/api/pedidos',{data:{...form,zone:'inexistente'}})).status,400);
    assert.equal((await req('/api/pedidos',{data:{...form,lines:[]}})).status,400);
    assert.deepEqual(await (await req('/api/status')).json(),{open:false,channels:{pickup:false,delivery:false}});
    assert.equal((await req('/api/painel/loja',{data:{enabled:true}})).status,401);
    assert.equal((await req('/api/pedidos',{data:form})).status,409);
    assert.equal((await req('/api/painel/loja',{asStaff:true,data:{enabled:true}})).status,200);
    assert.deepEqual(await (await req('/api/status')).json(),{open:true,channels:{pickup:true,delivery:true}});
    assert.equal((await req('/api/painel/loja',{asStaff:true,data:{enabled:false,channel:'delivery'}})).status,200);
    assert.deepEqual(await (await req('/api/status')).json(),{open:true,channels:{pickup:true,delivery:false}});
    assert.equal((await req('/api/pedidos',{data:form})).status,409);
    assert.equal((await req('/api/painel/loja',{asStaff:true,data:{enabled:true,channel:'delivery'}})).status,200);
    const added=await req('/api/pedidos',{data:form}); assert.equal(added.status,201);
    assert.deepEqual(await added.json(),{id:'AR-0001',total:8780});
    assert.equal((await req('/api/pedidos',{data:form})).status,200);
    assert.equal((await req('/api/pedidos',{data:{...form,zone:'zona-b'}})).status,409);
    const pickup=await req('/api/pedidos',{data:{...form,key:randomUUID(),mode:'pickup',zone:null}}); assert.equal(pickup.status,201);
    assert.deepEqual(await pickup.json(),{id:'AR-0002',total:7980});
    const patch=(status,asStaff=true)=>req('/api/painel/AR-0001',{asStaff,data:{status}});
    assert.equal((await patch('preparo',false)).status,401);
    assert.equal((await patch('concluido')).status,409);
    for(const s of ['preparo','pronto','concluido'])assert.equal((await patch(s)).status,200);
    assert.equal((await req('/api/painel/loja',{asStaff:true,data:{enabled:false}})).status,200);
    assert.equal((await req('/api/pedidos',{data:form})).status,200);
    assert.equal((await req('/api/pedidos',{data:{...form,key:randomUUID()}})).status,409);
    await stop();await start();
    assert.deepEqual(await (await req('/api/status')).json(),{open:false,channels:{pickup:false,delivery:false}});
    const orders=await (await req('/api/painel',{asStaff:true})).json();
    assert.equal(orders.length,2);assert.equal(orders[1].status,'concluido');
    assert.equal(orders[1].history.length,4);assert.equal(orders[0].details.fee,0);
    assert.ok(!Object.hasOwn(orders[1],'key'));
    const open={asStaff:true,data:{enabled:true}};
    await req('/api/painel/loja',open);
    const finalBatch={key:randomUUID(),mode:'pickup',lines:[{id:'traira',qty:15}]};
    const results=await Promise.all([req('/api/pedidos',{data:finalBatch}),req('/api/pedidos',{data:finalBatch}),req('/api/pedidos',{data:{...finalBatch,key:randomUUID()}})]);
    assert.deepEqual(results.map(r=>r.status).sort(),[200,201,409]);
    await stop();await start({ARARAS_HOURS_JSON:'[]'});
    const scheduled=await(await req('/api/painel/loja',{asStaff:true})).json();
    assert.equal(scheduled.enabled,true);
    assert.equal(scheduled.open,false);
    const offHour={key:randomUUID(),mode:'pickup',lines:[{id:'bolinho',qty:1}]};
    assert.match((await(await req('/api/pedidos',{data:offHour})).json()).error,/fechados/);
    assert.equal((await req('/api/pdv',{asStaff:true,data:{...offHour,mode:'counter'}})).status,201);
  }finally{await stop();await rm(dir,{recursive:true,force:true});}
});
