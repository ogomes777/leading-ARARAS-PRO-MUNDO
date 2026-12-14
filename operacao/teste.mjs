import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import net from 'node:net';
import { backup, DatabaseSync } from 'node:sqlite';

test('checkout e salão compartilham a operação sem duplicar pedido, pagamento ou impressão',async()=>{
  const socket=net.createServer();socket.listen(0,'127.0.0.1');await once(socket,'listening');
  const port=socket.address().port;await new Promise(resolve=>socket.close(resolve));
  const origin='http://127.0.0.1:'+port;
  const dir=await mkdtemp(join(tmpdir(),'araras-teste-'));
  const password='somente-para-o-teste';
  const auth='Basic '+Buffer.from('araras:'+password).toString('base64');
  let proc;
  async function start(extra={}){
    proc=spawn(process.execPath,['server.mjs'],{cwd:new URL('.',import.meta.url),env:{...process.env,PORT:String(port),ARARAS_DEMO_DATA:dir,ARARAS_DEMO_PASSWORD:password,ARARAS_DEMO_PEDRO_PASSWORD:password,ARARAS_DEMO_FLAVIO_PASSWORD:password,ARARAS_DEMO_GESTAO_PASSWORD:password,...extra},stdio:['ignore','pipe','pipe']});
    const timeout=setTimeout(()=>proc.kill(),6000);
    try{const [chunk]=await Promise.race([once(proc.stdout,'data'),once(proc,'exit')]);assert.match(String(chunk),/Checkout:|Caixa de teste sem login:/);}
    finally{clearTimeout(timeout);}
  }
  async function stop(){if(!proc||proc.exitCode!==null||proc.signalCode!==null)return;const exit=once(proc,'exit');proc.kill();await exit;}
  function req(path,{asStaff=false,cookie,data,from=origin}={}){
    const headers={};if(asStaff)headers.Authorization=auth;
    if(cookie)headers.Cookie=cookie;
    if(data!==undefined)Object.assign(headers,{'Content-Type':'application/json',Origin:from});
    return fetch(origin+path,data===undefined?{headers}:{method:'POST',headers,body:JSON.stringify(data)});
  }
  try{
    await start();
    assert.equal((await req('/painel')).status,401);
    assert.equal((await req('/api/painel')).status,401);
    assert.equal((await req('/painel',{asStaff:true})).status,200);
    const form={key:randomUUID(),mode:'delivery',address:{cep:'00000-001',number:'42'},total:1,lines:[{id:'linguica',qty:2,cents:1,variant:'sem-molho',addons:['molho-extra']}]};
    assert.equal((await req('/api/pedidos',{data:form,from:'http://localhost:9'})).status,403);
    assert.equal((await req('/api/cotacao',{data:{...form,address:{cep:'99999-999',number:'42'}}})).status,422);
    assert.equal((await req('/api/cotacao',{data:{...form,address:null}})).status,400);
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
    const getQuote=async data=>{
      const response=await req('/api/cotacao',{data});
      assert.equal(response.status,200);
      return response.json();
    };
    const firstQuote=await getQuote(form);
    assert.deepEqual({...firstQuote,quote:undefined},{subtotal:8980,fee:800,total:9780,minutes:[35,50],quote:undefined});
    assert.equal((await req('/api/pedidos',{data:{...form,quote:'preco-desatualizado'}})).status,409);
    form.quote=firstQuote.quote;
    const added=await req('/api/pedidos',{data:form}); assert.equal(added.status,201);
    assert.deepEqual(await added.json(),{id:'AR-0001',total:9780,paymentStatus:'nao_cobrado',status:'novo'});
    assert.deepEqual(await (await req('/api/pedidos/recibo',{data:{key:form.key}})).json(),{id:'AR-0001',total:9780,paymentStatus:'nao_cobrado',status:'novo'});
    assert.equal((await req('/api/pedidos/recibo',{data:{key:randomUUID()}})).status,404);
    assert.equal((await req('/api/pedidos',{data:form})).status,200);
    assert.equal((await req('/api/pedidos',{data:{...form,address:{...form.address,cep:'00000-002'}}})).status,409);
    const pickupForm={key:randomUUID(),mode:'pickup',lines:[{id:'bolinho',qty:2}]};
    const pickupQuote=await getQuote(pickupForm);
    assert.deepEqual(pickupQuote.minutes,[20,30]);assert.equal(pickupQuote.fee,0);
    const pickup=await req('/api/pedidos',{data:{...pickupForm,quote:pickupQuote.quote}}); assert.equal(pickup.status,201);
    assert.deepEqual(await pickup.json(),{id:'AR-0002',total:7180,paymentStatus:'nao_cobrado',status:'novo'});
    const patch=(status,asStaff=true)=>req('/api/painel/AR-0001',{asStaff,data:{status}});
    assert.equal((await patch('preparo',false)).status,401);
    assert.equal((await patch('concluido')).status,409);
    for(const s of ['preparo','pronto'])assert.equal((await patch(s)).status,200);
    assert.equal((await patch('concluido')).status,409);
    assert.equal((await patch('em_entrega')).status,200);
    assert.equal((await patch('concluido')).status,200);
    assert.equal((await req('/api/painel/loja',{asStaff:true,data:{enabled:false}})).status,200);
    assert.equal((await req('/api/pedidos',{data:form})).status,200);
    assert.equal((await req('/api/pedidos/recibo',{data:{key:form.key}})).status,200);
    assert.equal((await req('/api/pedidos',{data:{...form,key:randomUUID()}})).status,409);
    await stop();await start();
    assert.deepEqual(await (await req('/api/status')).json(),{open:false,channels:{pickup:false,delivery:false}});
    const orders=await (await req('/api/painel',{asStaff:true})).json();
    assert.equal(orders.length,2);assert.equal(orders[1].status,'concluido');
    assert.equal(orders[1].history.length,5);assert.equal(orders[0].details.fee,0);
    assert.equal(orders[0].details.address,null);
    assert.equal(orders[1].details.destination,'Rua de Teste A, 42');
    assert.equal(orders[1].details.items[0].variant.id,'sem-molho');
    assert.equal(orders[1].details.items[0].addons[0].id,'molho-extra');
    assert.ok(!Object.hasOwn(orders[1],'key'));
    const checkStock=async name=>(await (await req('/api/painel/estoque',{asStaff:true})).json()).find(item=>item.name===name).available;
    assert.equal(await checkStock('Bolinho quatro queijos'),28);
    const cancel={asStaff:true,data:{status:'cancelado'}};
    assert.equal((await req('/api/painel/AR-0002',cancel)).status,200);
    assert.equal((await req('/api/painel/AR-0002',cancel)).status,409);
    assert.equal(await checkStock('Bolinho quatro queijos'),30);
    const open={asStaff:true,data:{enabled:true}};
    await req('/api/painel/loja',open);
    const finalBatch={key:randomUUID(),mode:'pickup',lines:[{id:'traira',qty:15}]};
    finalBatch.quote=(await getQuote(finalBatch)).quote;
    const results=await Promise.all([req('/api/pedidos',{data:finalBatch}),req('/api/pedidos',{data:finalBatch}),req('/api/pedidos',{data:{...finalBatch,key:randomUUID()}})]);
    assert.deepEqual(results.map(r=>r.status).sort(),[200,201,409]);
    assert.equal(await checkStock('Traíra desossada'),0);
    assert.equal((await req('/api/cotacao',{data:finalBatch})).status,409);
    await stop();await start({ARARAS_HOURS_JSON:'[]'});
    const scheduled=await(await req('/api/painel/loja',{asStaff:true})).json();
    assert.equal(scheduled.enabled,true);
    assert.equal(scheduled.open,false);
    const offHour={key:randomUUID(),mode:'pickup',lines:[{id:'bolinho',qty:1}]};
    assert.match((await(await req('/api/pedidos',{data:offHour})).json()).error,/fechados/);
    assert.equal((await req('/api/pdv',{asStaff:true,data:{...offHour,mode:'counter'}})).status,201);
    const source=new DatabaseSync(join(dir,'pedidos.sqlite'),{readOnly:true});
    const restoredPath=join(dir,'restaurado.sqlite');
    try { await backup(source,restoredPath); }
    finally { source.close(); }
    const restored=new DatabaseSync(restoredPath,{readOnly:true});
    try {
      assert.equal(restored.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
      assert.equal(restored.prepare('SELECT COUNT(*) AS n FROM orders').get().n,4);
      const cancelled=restored.prepare("SELECT json_extract(payload,'$.status') AS status FROM orders WHERE number=2").get();
      assert.equal(cancelled.status,'cancelado');
      assert.ok(restored.prepare('SELECT COUNT(*) AS n FROM channel_changes').get().n>0);
    } finally { restored.close(); }
    const prefix='/api/salao';
    const login=async user=>{
      const response=await req(prefix+'/login',{data:{user,password}});
      assert.equal(response.status,200);
      return response.headers.get('set-cookie').split(';')[0];
    };
    assert.equal((await req(prefix+'/mesas')).status,401);
    const waiter=await login('pedro'), cashier=await login('flavio'), manager=await login('gestao');
    const room=(path,data,cookie=waiter)=>req(prefix+path,{data,cookie});
    const result=async response=>{
      const res=await response;
      const data=await res.json();
      assert.equal(res.status,200,JSON.stringify(data));
      return data;
    };
    assert.equal((await result(room('/mesas'))).length,60);
    const active=await Promise.all([room('/mesas/AR-M02/abrir',{}),room('/mesas/AR-M02/abrir',{},cashier)].map(result));
    assert.equal(active[0].tab.id,active[1].tab.id);
    const command='/comandas/'+active[0].tab.id;
    const round={key:randomUUID(),lines:[{id:'picanha',qty:1,note:'Sem cebola'},{id:'lion',qty:1},{id:'cerveja',qty:1}]};
    const [first,repeated]=await Promise.all([room(command+'/rodadas',round),room(command+'/rodadas',round)].map(result));
    assert.equal(repeated.rounds.length,1);
    assert.equal(first.rounds[0].actor,'pedro');
    assert.deepEqual(first.rounds[0].jobs.map(job=>job.station),['balcao','caixa','cozinha']);
    const roundStock=async id=>(await result(room('/catalogo'))).find(item=>item.id===id).available;
    assert.equal(await roundStock('cerveja'),59);
    for(const job of first.rounds[0].jobs){
      const ticket=await result(room('/vias/'+job.id));
      assert.equal(ticket.items.length,1);
      assert.equal(ticket.items[0].station,job.station);
    }
    const ticket='/vias/'+first.rounds[0].jobs[1].id;
    const mark={kind:'confirmacao',key:randomUUID()};
    assert.equal((await result(room(ticket,mark))).reprints,0);
    assert.equal((await result(room(ticket,mark))).reprints,0);
    const reprint={kind:'reimpressao',key:randomUUID()};
    assert.equal((await result(room(ticket,reprint))).reprints,1);
    assert.equal((await result(room(ticket,reprint))).reprints,1);
    const second=await result(room(command+'/rodadas',{key:randomUUID(),lines:[{id:'cerveja',qty:1}]}));
    assert.equal(second.rounds.length,2);
    assert.equal(second.rounds[1].jobs.length,1);
    assert.notEqual(second.rounds[1].jobs[0].id,first.rounds[0].jobs[1].id);
    assert.equal(await roundStock('cerveja'),58);
    const payment={key:randomUUID(),method:'pix',cents:5000};
    assert.equal((await room(command+'/pagamentos',payment)).status,403);
    const partial=await result(room(command+'/pagamentos',payment,cashier));
    assert.equal((await result(room(command+'/pagamentos',payment,cashier))).paid,5000);
    assert.equal((await room(command+'/fechar',{},cashier)).status,409);
    assert.equal((await result(room('/mesas')))[1].tab,active[0].tab.id);
    await result(room(command+'/pagamentos',{key:randomUUID(),method:'cartao',cents:partial.due},cashier));
    await result(room(command+'/fechar',{},cashier));
    assert.equal((await result(room('/mesas')))[1].tab,null);
    assert.equal((await result(room('/historico',undefined,cashier)))[0].id,active[0].tab.id);
    const fresh=await result(room('/mesas/AR-M02/abrir',{}));
    assert.notEqual(fresh.tab.id,active[0].tab.id);
    assert.equal(fresh.rounds.length,0);
    assert.equal((await result(room(command+'/rodadas',round))).rounds.length,2);
    const freshPath='/comandas/'+fresh.tab.id;
    for(const returned of [true,false]){
      const added=await result(room(freshPath+'/rodadas',{key:randomUUID(),lines:[{id:'cerveja',qty:1}]}));
      await result(room(freshPath+'/cancelar',{order:added.rounds.at(-1).id,returned},cashier));
      assert.equal(await roundStock('cerveja'),returned?58:57);
    }
    const adjustment={key:randomUUID(),sku:'cerveja',kind:'entrada',quantity:3};
    assert.equal((await room('/estoque',adjustment,cashier)).status,403);
    assert.equal((await result(room('/estoque',adjustment,manager))).available,60);
    assert.equal((await result(room('/estoque',adjustment,manager))).available,60);
    assert.equal((await result(room('/estoque',undefined,manager)))[0].actor,'gestao');
    await stop();await start();
    const shop = await (await req('/api/loja/catalogo')).json();
    assert.equal(shop.catalog.length,40);
    const meal={mode:'delivery',address:{cep:'00000-001',number:'18'},lines:[{id:'parme-tilapia',qty:2,variant:'m',note:'Sem cebola'}]};
    assert.equal((await req('/api/loja/cotacao',{data:{...meal,lines:[{id:'parme-tilapia',qty:1}]}})).status,400);
    assert.equal((await req('/api/loja/cotacao',{data:{...meal,lines:[{id:'parme-frango',qty:1}]}})).status,409);
    const mealQuote=await (await req('/api/loja/cotacao',{data:meal})).json();
    assert.equal(mealQuote.total,6800);
    const mealOrder={...meal,key:randomUUID(),quote:mealQuote.quote};
    assert.equal((await req('/api/loja/pedidos',{data:mealOrder})).status,201);
    assert.equal((await req('/api/loja/pedidos',{data:mealOrder})).status,200);
    assert.equal((await req('/api/salao/sessao')).status,401);
    await stop();await start({ARARAS_CAIXA_PREVIEW:'1',ARARAS_LOCAL_SITE:'1'});
    assert.deepEqual(await result(room('/sessao',undefined,'')),{id:'caixa-local',name:'Prévia local',role:'caixa',preview:true});
    assert.equal((await req('/caixa')).status,200);
    assert.equal((await req('/painel')).status,200);
    const dashboard=await result(req('/api/painel/visao'));
    assert.equal(dashboard.totalTables,60);
    assert.equal(dashboard.tables[1].occupied,true);
    assert(dashboard.orders.some(order=>order.details.mode==='delivery'&&order.status==='novo'));
    assert(dashboard.orders.every(order=>order.details.mode!=='table'&&!Object.hasOwn(order,'key')));
    assert.equal((await req('/garcom')).status,404);
    assert.equal((await req('/gestao')).status,404);
    assert.equal((await req('/api/loja/catalogo')).status,404);
    assert.equal((await req('/api/salao/login',{data:{user:'pedro',password}})).status,404);
    assert.equal((await req('/api/painel/loja',{data:{enabled:false},from:'http://localhost:9'})).status,403);
  }finally{await stop();await rm(dir,{recursive:true,force:true});}
});
