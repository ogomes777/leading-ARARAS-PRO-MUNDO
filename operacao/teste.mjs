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
import { visits } from './visitas.mjs';
import { localDate } from '../mapa-reservas.js';
import menuData from '../cardapio-araras.js';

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
    const dishes = shop.catalog.filter(item=>item.group==='Pratos');
    assert.deepEqual(dishes.map(item=>item.id),['premium','contra-carte','contra-carte-completo','lombo-carte','lombo-carte-completo']);
    const parmigianas = shop.catalog.filter(item=>item.group==='Parmegianas');
    assert.deepEqual(parmigianas.map(item=>item.cents),[2600,1990,2750,2300]);
    assert.equal(new Set(parmigianas.map(item=>item.image)).size,1);
    for(const item of [...dishes,...parmigianas]){
      assert(item.image && item.detailImage);
      assert.equal((await req('/'+item.image)).status,200);
      assert.equal((await req('/'+item.detailImage)).status,200);
    }
    const portions = shop.catalog.filter(item=>item.group==='Porções');
    const menuNames = menuData.catalog.map(({name})=>name==='Bolinho 4 Queijos'?'Bolinho Quatro Queijos':name);
    assert.deepEqual(portions.map(item=>item.displayName),menuNames);
    assert.deepEqual(portions.map(item=>item.category),menuData.catalog.map(dish=>dish.category));
    assert(!shop.catalog.some(item=>item.id==='bolinha-canastra'));
    assert.equal(portions.find(item=>item.id==='bolinho').cents,5190);
    const drinks=shop.catalog.filter(item=>item.group==='Bebidas');
    assert.equal(new Set(shop.catalog.map(item=>item.id)).size,shop.catalog.length);
    assert.equal(drinks.filter(item=>item.category==='Sucos'&&item.image?.includes('delivery-suco-')).length,6);
    const doses = menuData.menu.Doses;
    assert(doses.find(item=>item.name==='Jack Daniel’s')?.src);
    assert(!drinks.some(item=>doses.some(dose=>dose.name===item.name)));
    assert(!drinks.some(item=>item.category==='Cervejas 600 ml'));
    assert(drinks.some(item=>item.category==='Long Necks'));
    assert(menuData.menu['Cervejas 600 ml'].some(item=>item.name==='Stella Artois'));
    assert.equal((await req('/'+drinks.find(item=>item.id==='suco-acerola').image)).status,200);
    assert.equal((await req('/api/loja/cotacao',{data:{mode:'pickup',lines:[{id:'delivery-jack-daniel-s',qty:1}]}})).status,400);
    assert(!drinks.some(item=>item.id==='agua-de-coco'));
    const prices = {
      'Refrigerantes':[650,650,650,650,650,650,650],
      'Energéticos':[1300,1300,1500],
      'Long Necks':[1300,1300,1300,1300],
      'Águas':[550,550,700,700]
    };
    for(const [group,expected] of Object.entries(prices)){
      const items=drinks.filter(item=>item.category===group);
      assert.deepEqual(items.map(item=>item.cents),expected);
      assert.deepEqual(menuData.menu[group].map(item=>item.cents),expected);
      assert(items.every(item=>item.available>0));
    }
    const cola=drinks.find(item=>item.name==='Coca-Cola');
    const colaOrder={mode:'delivery',address:{cep:'00000-001',number:'18'},lines:[{id:cola.id,qty:2}]};
    assert.equal((await result(req('/api/loja/cotacao',{data:colaOrder}))).subtotal,1300);
    const juice=await result(req('/api/loja/cotacao',{data:{mode:'pickup',lines:[{id:'suco-acerola',qty:2}]}}));
    assert.equal(juice.total,3200);
    const blends=await result(req('/api/loja/cotacao',{data:{mode:'pickup',lines:[
      {id:'suco-frutas-vermelhas',qty:1},{id:'suco-maracuja-com-morango',qty:1}
    ]}}));
    assert.equal(blends.total,3600);
    const cans=drinks.filter(item=>item.category==='Sucos em lata');
    assert.equal(cans.length,4);
    assert(cans.every(item=>item.cents===(item.id==='delivery-del-valle-uva'?650:700)&&item.available>0));
    const cannedQuote=await result(req('/api/loja/cotacao',{data:{mode:'pickup',lines:cans.map(({id})=>({id,qty:1}))}}));
    assert.equal(cannedQuote.total,2750);
    assert.equal(portions.find(item=>item.id==='linguica').cents,6790);
    assert.equal(portions.find(item=>item.id==='porcao-fraldinha-completa').cents,18990);
    const panceta={mode:'pickup',lines:[{id:'panceta-romeu',qty:1,variant:'crocante',addons:['goiabada-parte']}]};
    assert.equal((await result(req('/api/loja/cotacao',{data:panceta}))).total,7990);
    panceta.lines[0].addons.push('sem-goiabada');
    assert.equal((await req('/api/loja/cotacao',{data:panceta})).status,400);
    const extra=await result(req('/api/loja/cotacao',{data:{mode:'pickup',lines:[{id:'linguica',qty:2,addons:['sem-cebola','canastra-extra']}]}}));
    assert.equal(extra.total,21580);
    assert(portions.every(item=>item.cents>0&&item.available>0));
    assert.equal(dishes[0].serves,6);
    assert.equal(dishes[0].variants.length,0);
    for(const [id,prices] of Object.entries({
      'contra-carte':[13290,22190],'contra-carte-completo':[15490,25790],
      'lombo-carte':[9490,15790],'lombo-carte-completo':[11290,18790]
    })){
      const order={mode:'pickup',lines:[{id,qty:1}]};
      assert.equal((await req('/api/loja/cotacao',{data:order})).status,400);
      for(const [i,variant] of ['duas','quatro'].entries()){
        const quoted=await result(req('/api/loja/cotacao',{data:{...order,lines:[{id,qty:1,variant}]}}));
        assert.equal(quoted.total,prices[i]);
      }
    }
    const meal={mode:'delivery',address:{cep:'00000-001',number:'18'},lines:[{id:'parme-tilapia',qty:2,note:'Sem cebola'}]};
    assert.equal((await req('/api/loja/cotacao',{data:{...meal,lines:[{id:'parme-tilapia',qty:1,variant:'m'}]}})).status,400);
    const sauces=['molho-rose','molho-verde','geleia-pimenta','canastra-pequeno'];
    const mixed={mode:'pickup',lines:[{id:'parme-frango',qty:2,addons:sauces},{id:'parme-mignon',qty:1}]};
    const mixedQuote=await result(req('/api/loja/cotacao',{data:mixed}));
    assert.equal(mixedQuote.total,2*(1990+500+500+750+2500)+2750);
    assert.equal(mixedQuote.gifts[0].qty,3);
    const zero=await result(req('/api/loja/cotacao',{data:{...mixed,giftChoices:{'parme-coca':'zero'}}}));
    assert.equal(zero.gifts[0].name,'Coca-Cola Zero 200 ml · Brinde');
    assert.equal(zero.total,mixedQuote.total);
    assert.equal((await req('/api/loja/cotacao',{data:{...mixed,giftChoices:{'parme-coca':'custom'}}})).status,400);
    assert.equal((await req('/'+mixedQuote.gifts[0].image)).status,200);
    assert.equal((await req('/api/loja/cotacao',{data:{...mixed,lines:[{id:'parme-alcatra',qty:1,addons:['canastra-extra','canastra-pequeno']}]}})).status,400);
    const customer={email:'teste@example.com',password:'teste-somente-local'};
    const registration=await req('/api/cliente/register',{data:customer});
    assert.equal(registration.status,200);
    const customerCookie=registration.headers.get('set-cookie').split(';')[0];
    assert.equal((await req('/api/cliente/register',{data:customer})).status,409);
    assert.equal((await req('/api/cliente/login',{data:{...customer,password:'incorreta-teste'}})).status,401);
    const addr={label:'Casa',cep:'00000-001',number:'12',street:'Rua do teste',latitude:-19.61,longitude:-46.91};
    const profile=await result(req('/api/cliente/address',{cookie:customerCookie,data:addr}));
    const saved={...meal,address:{id:profile.addresses[0].id}};
    assert.equal((await req('/api/loja/cotacao',{data:saved})).status,401);
    const other=await req('/api/cliente/register',{data:{...customer,email:'outra@example.com'}});
    assert.equal((await req('/api/loja/cotacao',{data:saved,cookie:other.headers.get('set-cookie').split(';')[0]})).status,404);
    const savedQuote=await result(req('/api/loja/cotacao',{data:saved,cookie:customerCookie}));
    assert.equal(savedQuote.destination,'Rua do teste, 12');
    assert.equal((await req('/api/cliente/logout',{cookie:customerCookie,data:{}})).status,200);
    assert.equal((await req('/api/loja/cotacao',{data:saved,cookie:customerCookie})).status,401);
    const mealQuote=await (await req('/api/loja/cotacao',{data:meal})).json();
    assert.equal(mealQuote.total,6000);
    assert.equal(mealQuote.destination,'Rua de Teste A, 18');
    const mealOrder={...meal,key:randomUUID(),quote:mealQuote.quote};
    const pause=(id,paused,cookie)=>req('/api/painel/produtos',{cookie,data:{id,paused}});
    const panelWaiter=await login('pedro'), panelCashier=await login('flavio'), panelManager=await login('gestao');
    assert.equal((await pause(cola.id,true)).status,401);
    assert.equal((await pause(cola.id,true,panelWaiter)).status,403);
    assert.equal((await pause('cerveja',true,panelCashier)).status,400);
    assert.equal((await pause(cola.id,true,panelCashier)).status,200);
    assert.equal((await req('/api/loja/cotacao',{data:colaOrder})).status,409);
    assert.equal((await pause('parme-tilapia',true,panelManager)).status,200);
    assert.equal((await req('/api/loja/cotacao',{data:meal})).status,409);
    assert.equal((await req('/api/loja/pedidos',{data:mealOrder})).status,409);
    assert.equal((await req('/api/loja/cotacao',{data:{...meal,mode:'pickup'}})).status,200);
    await stop();await start();
    const loginCustomer=await req('/api/cliente/login',{data:customer});
    assert.equal((await loginCustomer.json()).addresses[0].street,addr.street);
    const updated=await result(req('/api/loja/catalogo'));
    assert(updated.catalog.find(item=>item.id===cola.id).deliveryPaused);
    assert(updated.catalog.find(item=>item.id==='parme-tilapia').deliveryPaused);
    assert.equal((await pause(cola.id,false,await login('flavio'))).status,200);
    assert.equal((await pause('parme-tilapia',false,await login('gestao'))).status,200);
    assert.equal((await req('/api/loja/pedidos',{data:mealOrder})).status,201);
    assert.equal((await req('/api/loja/pedidos',{data:mealOrder})).status,200);
    const toggle=(id,enabled,cookie)=>req('/api/painel/ofertas',{data:{id,enabled},cookie});
    const operator=await login('flavio');
    assert.equal((await toggle('parme-coca',false,operator)).status,200);
    assert.deepEqual((await result(req('/api/loja/cotacao',{data:meal}))).gifts,[]);
    assert.equal((await toggle('parme-coca',true,operator)).status,200);
    const combo={...colaOrder,lines:[{id:'bolinho',qty:1},{id:'croquete-costela',qty:1}]};
    assert.equal((await toggle('bolinho-croquete',false,operator)).status,200);
    const before=await result(req('/api/loja/cotacao',{data:combo}));
    assert.deepEqual(before.gifts,[]);
    assert.equal((await toggle('bolinho-croquete',true)).status,401);
    assert.equal((await toggle('bolinho-croquete',true,operator)).status,200);
    const giftQuote=await result(req('/api/loja/cotacao',{data:combo}));
    assert.equal(giftQuote.gifts[0].qty,3);
    assert.equal(giftQuote.total,before.total);
    assert.deepEqual((await result(req('/api/loja/cotacao',{data:{...combo,mode:'pickup'}}))).gifts,[]);
    assert.equal((await req('/api/loja/pedidos',{data:{...combo,key:randomUUID(),quote:before.quote}})).status,409);
    const promoOrder={...combo,key:randomUUID(),quote:giftQuote.quote};
    const promoResponse=await req('/api/loja/pedidos',{data:promoOrder});
    assert.equal(promoResponse.status,201);
    const promoReceipt=await promoResponse.json();
    assert.equal((await toggle('bolinho-croquete',false,operator)).status,200);
    assert.equal((await req('/api/loja/pedidos',{data:promoOrder})).status,200);
    const giftStock=async()=> (await result(req('/api/painel/visao',{cookie:operator}))).stock.find(item=>item.id==='coca-200ml-brinde').available;
    const initial=updated.offers.find(item=>item.id==='parme-coca').options[0].balance;
    assert.equal(await giftStock(),initial-2-3);
    assert.equal((await req('/api/painel/'+promoReceipt.id,{cookie:operator,data:{status:'cancelado',returned:true}})).status,200);
    assert.equal(await giftStock(),initial-2);
    const adjustmentZero={sku:'coca-zero-200ml-brinde',kind:'entrada',quantity:4,key:randomUUID()};
    const adjust=cookie=>req('/api/painel/estoque',{cookie,data:adjustmentZero});
    assert.equal((await adjust(operator)).status,403);
    const supervisor=await login('gestao');
    const inventory=await result(adjust(supervisor));
    assert.equal((await result(adjust(supervisor))).available,inventory.available);
    const original=await result(req('/api/loja/catalogo'));
    assert.equal(original.offers.find(offer=>offer.id==='parme-coca').options[1].balance,inventory.available);
    assert.equal((await toggle('picanha-coca',true,operator)).status,200);
    assert.equal((await toggle('frete-gratis',true,operator)).status,200);
    const picanha=await result(req('/api/loja/cotacao',{data:{...combo,lines:[{id:'picanha',qty:1}]}}));
    assert.equal(picanha.fee,0);
    const zeroPicanha=await result(req('/api/loja/cotacao',{data:{...combo,lines:[{id:'picanha',qty:1}],giftChoices:{'picanha-coca':'zero'}}}));
    assert.equal(zeroPicanha.gifts[1].name,'Coca-Cola Zero 2 L · Brinde');
    assert.deepEqual(picanha.gifts.map(item=>item.name),['Dadinho de bacon · Porção de cortesia','Coca-Cola 2 L · Brinde']);
    const orderWithGift={...combo,lines:[{id:'picanha',qty:1}],key:randomUUID(),quote:picanha.quote};
    const dadinhos=async()=> (await result(req('/api/painel/visao',{cookie:operator}))).stock.find(item=>item.id==='dadinho-bacon-brinde').available;
    const beforeGift=await dadinhos();
    const picanhaResponse=await req('/api/loja/pedidos',{data:orderWithGift});
    assert.equal(picanhaResponse.status,201);
    const picanhaReceipt=await picanhaResponse.json();
    assert.equal(await dadinhos(),beforeGift-1);
    assert.equal((await req('/api/painel/'+picanhaReceipt.id,{cookie:operator,data:{status:'cancelado',returned:true}})).status,200);
    assert.equal(await dadinhos(),beforeGift);
    assert.equal((await toggle('picanha-coca',false,operator)).status,200);
    assert.equal((await toggle('frete-gratis',false,operator)).status,200);
    assert.equal((await req('/api/salao/sessao')).status,401);
    assert.equal((await req('/api/eventos')).status,404);
    await stop();await start({ARARAS_LOCAL_SITE:'1'});
    const date = localDate(new Date(Date.now() + 86400000));
    const reservation = { date, time:'19:00', guests:4, tableId:'S1', name:'Cliente Teste', phone:'00000000000' };
    const availability = (time, guests = 4) => result(req('/api/reservas/disponibilidade?' +
      new URLSearchParams({ date, time, guests })));
    assert.deepEqual((await availability('19:00', 20)).available, ['T4']);
    assert((await availability('19:00')).available.includes('S1'));
    assert.equal((await req('/api/reservas/disponibilidade?date=2027-02-30&time=19:00&guests=4')).status,400);
    const reserve = key => req('/api/reservas', { data:{ ...reservation,key } });
    const keys = [randomUUID(),randomUUID()];
    const attempts = await Promise.all(keys.map(reserve));
    assert.deepEqual(attempts.map(response => response.status).sort(),[201,409]);
    const winner = attempts.findIndex(response => response.status === 201);
    const receipt = await attempts[winner].json();
    assert(!Object.hasOwn(receipt,'phone'));
    assert.deepEqual(await result(reserve(keys[winner])),receipt);
    assert(!(await availability('20:30')).available.includes('S1'));
    assert((await availability('21:00')).available.includes('S1'));

    const view=()=>result(req('/api/painel/visao',{asStaff:true}));
    assert.equal((await view()).reservations.find(item=>item.id===receipt.id).name,reservation.name);
    const updateReserve=(id,status)=>req('/api/painel/reservas',{data:{id,status},asStaff:true});
    await result(updateReserve(receipt.id,'confirmada'));
    const secondBooking=await req('/api/reservas',{data:{...reservation,key:randomUUID(),time:'21:00'}});
    assert.equal(secondBooking.status,201);
    const otherBooking=await secondBooking.json();
    await result(updateReserve(otherBooking.id,'cancelada'));
    assert((await availability('21:00')).available.includes('S1'));
    assert.equal((await updateReserve(otherBooking.id,'chegou')).status,409);
    const finance=entry=>result(req('/api/painel/gestao',{data:entry,asStaff:true}));
    const initialView=await view();
    const siqueira=initialView.management.members.find(item=>item.name==='Siqueira');
    const stockBefore=initialView.stock.find(item=>item.id===cola.id).available;
    const consumption={key:randomUUID(),action:'consumo',sku:cola.id,person:siqueira.id,quantity:1};
    assert.equal((await req('/api/painel/gestao',{data:consumption})).status,401);
    await finance(consumption);
    await finance(consumption);
    const afterConsumption=await view();
    assert.equal(afterConsumption.management.members.find(item=>item.id===siqueira.id).balance,650);
    assert.equal(afterConsumption.stock.find(item=>item.id===cola.id).available,stockBefore-1);
    await finance({action:'estornar',id:consumption.key,key:randomUUID()});
    assert.equal((await view()).stock.find(item=>item.id===cola.id).available,stockBefore);
    const bill={key:randomUUID(),action:'conta',description:'Pró-labore',category:'Pró-labore',due:date,cents:1000,paid:false};
    await finance(bill);
    assert.equal((await view()).management.months.at(-1).paid,0);
    await finance({action:'pagar',id:bill.key});
    await finance({action:'pagar',id:bill.key});
    const sale={key:randomUUID(),action:'recebimento',order:'AR-0001'};
    await finance(sale);
    await finance(sale);
    const totals=(await view()).management.months.at(-1);
    assert.equal(totals.paid,1000);
    assert.equal(totals.proLabore,1000);
    assert.equal(totals.table,second.total);
    assert.equal(totals.received,second.total+9780);
    assert.equal(totals.net,second.total+9780-1000);
    const agenda = await result(req('/api/eventos'));
    assert.equal(agenda.events[0].title,'Ninho');
    assert.equal(agenda.events[0].available,null);
    assert(agenda.events.every(item=>item.available===null&&!('cents' in item)));
    const notice={eventId:'ninho',email:'teste@example.org'};
    const subscribe=data=>req('/api/eventos/avisos',{data});
    assert.equal((await subscribe(notice)).status,200);
    assert.equal((await subscribe(notice)).status,200);
    assert.equal((await subscribe({...notice,email:'invalido'})).status,400);
    assert.equal((await subscribe({...notice,eventId:'inexistente'})).status,404);
    assert.equal((await req('/api/eventos/ingressos',{data:{key:randomUUID(),eventId:'ninho',quantity:1,expectedCents:0}})).status,404);
    await stop();await start({ARARAS_LOCAL_SITE:'1'});
    assert(!(await availability('19:00')).available.includes('S1'));
    assert.equal((await subscribe(notice)).status,200);
    await stop();await start({ARARAS_CAIXA_PREVIEW:'1',ARARAS_LOCAL_SITE:'1'});
    assert.deepEqual(await result(room('/sessao',undefined,'')),{id:'caixa-local',name:'Prévia local',role:'caixa',preview:true});
    assert.equal((await req('/caixa')).status,200);
    assert.equal((await req('/painel')).status,200);
    const dashboard=await result(req('/api/painel/visao'));
    assert.equal(dashboard.products.find(item=>item.id===cola.id).paused,false);
    assert.equal((await req('/api/painel/produtos',{data:{id:cola.id,paused:true}})).status,200);
    assert.equal((await req('/api/painel/produtos',{data:{id:cola.id,paused:false}})).status,200);
    assert.equal(dashboard.totalTables,60);
    assert.equal(dashboard.reservations.find(item=>item.id===receipt.id).status,'confirmada');
    assert.equal(dashboard.management.months.at(-1).net,totals.net);
    assert.equal(dashboard.tables[1].occupied,true);
    assert.equal(dashboard.sales.daily.find(entry=>entry.mode==='delivery').total,9780);
    assert.equal(dashboard.sales.daily.find(entry=>entry.mode==='delivery').count,1);
    assert(dashboard.orders.some(order=>order.details.mode==='delivery'&&order.status==='novo'));
    assert(dashboard.orders.every(order=>order.details.mode!=='table'&&!Object.hasOwn(order,'key')));
    assert.equal((await req('/garcom')).status,404);
    assert.equal((await req('/gestao')).status,404);
    assert.equal((await req('/api/loja/catalogo')).status,404);
    assert.equal((await req('/api/eventos')).status,404);
    assert.equal((await req('/api/salao/login',{data:{user:'pedro',password}})).status,404);
    assert.equal((await req('/api/painel/loja',{data:{enabled:false},from:'http://localhost:9'})).status,403);
  }finally{await stop();await rm(dir,{recursive:true,force:true});}
});

test('ingressos de teste ficam isolados da agenda pública',()=>{
  const db=new DatabaseSync(':memory:');
  const options={db,transaction:fn=>fn(),fail:(status,message)=>Object.assign(new Error(message),{status}),keyFrom:key=>key,sign:JSON.stringify,
    events:[{id:'fixture',title:'Teste',at:'2099-01-01T18:00:00-03:00',capacity:24,cents:3500}]};
  try{
    const visit=visits(options);
    const event=visit.agenda().events[0];
    const tickets={key:randomUUID(),eventId:event.id,quantity:2,expectedCents:event.cents};
    const buy=data=>visit.bookTickets(data);
    assert.throws(()=>buy({...tickets,expectedCents:1}),{status:409});
    const [status,admission]=buy(tickets);
    assert.equal(status,201);
    assert.equal(admission.total,event.cents*2);
    assert.equal(admission.paymentStatus,'aguardando_pix');
    assert.equal(admission.admissions,undefined);
    assert.deepEqual(buy(tickets)[1],admission);
    assert.equal(visit.agenda().events[0].available,event.available-2);
    assert.throws(()=>visit.simulatePix({key:randomUUID()}),{status:404});
    const paid=visit.simulatePix({key:tickets.key});
    assert.equal(paid.paymentStatus,'pix_simulado');
    assert.equal(new Set(paid.admissions).size,2);
    assert.deepEqual(visit.simulatePix({key:tickets.key}),paid);
    for(const [index,token] of paid.admissions.entries()){
      assert.equal(visit.admission(token).position,index+1);
      assert.match(visit.qr(token,'http://localhost'),/<svg/);
    }
    for(let remaining=event.available-2;remaining>0;remaining-=6){
      assert.equal(buy({...tickets,key:randomUUID(),quantity:Math.min(remaining,6)})[0],201);
    }
    assert.throws(()=>buy({...tickets,key:randomUUID(),quantity:1}),{status:409});
    assert.deepEqual(visits(options).bookTickets(tickets)[1],paid);
  }finally{db.close();}
});
