import {operationViews} from './gestao.js';
const by = id => document.getElementById(id);
const money = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const clock = new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'});
const calendar = new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'});
const statusNames = {novo:'Aguardando autorização',preparo:'Na cozinha',pronto:'Pronto',em_entrega:'Em rota',concluido:'Encerrado',cancelado:'Cancelado'};
const channels = {table:'Salão',delivery:'Delivery',pickup:'Retirada',counter:'Balcão'};
const stages = [
  {id:'novo',name:'A autorizar',empty:'Nenhum pedido novo.'},
  {id:'preparo',name:'Na cozinha',empty:'Nenhum pedido em preparo.'},
  {id:'pronto',name:'Aguardando saída',empty:'Nenhum pedido esperando retirada ou entregador.'},
  {id:'em_entrega',name:'Em rota',empty:'Nenhum pedido saiu para entrega.'}
];
const viewTitles = {reservas:'Reservas',equipe:'Equipe',financeiro:'Financeiro',faturamento:'Faturamento',pedidos:'Pedidos',produtos:'Produtos',ofertas:'Promoções e combos',mesas:'Mesas',historico:'Histórico',estoque:'Estoque',fichas:'Fichas técnicas',assessor:'Assessor',rotas:'Expedição'};
const drawer = by('ops-detail');
let data, version='', selectedOrder=null, mobileStage='novo', pending=false, reading=false, readSequence=0;
const active = order => order.status!=='concluido'&&order.status!=='cancelado';
const compare = (a,b) => a.createdAt.localeCompare(b.createdAt)||a.number-b.number;

function el(tag,text,cls){
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  if(cls)node.className=cls;
  return node;
}
function button(text,run,cls){
  const node=el('button',text,cls);
  node.type='button';
  node.onclick=run;
  return node;
}
function link(text,href,cls){
  const node=el('a',text,cls);
  node.href=href;
  return node;
}
function normalize(text){
  return text.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
}
function statusName(order, state=order.status){
  if(state==='pronto')return order.details.mode==='delivery'?'Aguardando entregador':'Pronto para retirada';
  if(state==='concluido')return order.details.mode==='delivery'?'Entregue':order.details.mode==='pickup'?'Retirado':'Concluído no balcão';
  return statusNames[state]||state;
}
function nextStep(order){
  if(order.status==='novo')return ['preparo','Autorizar pedido'];
  if(order.status==='preparo')return ['pronto','Marcar pronto'];
  if(order.status==='pronto'){
    if(order.details.mode==='delivery')return ['em_entrega','Registrar saída'];
    return ['concluido',order.details.mode==='pickup'?'Confirmar retirada':'Concluir pedido'];
  }
  if(order.status==='em_entrega')return ['concluido','Confirmar entrega'];
  return null;
}
function announce(text,error=false){
  const node=by('recipe-editor').open?by('recipe-message'):drawer.open?by('ops-detail-message'):by('message');
  node.textContent=text;
  node.dataset.error=String(error);
}
async function request(path,body){
  const init={cache:'no-store',signal:AbortSignal.timeout(8000)};
  if(body)Object.assign(init,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const response=await fetch(path,init);
  const result=await response.json();
  if(!response.ok)throw Object.assign(Error(result.error||'Não foi possível acessar a operação.'),{status:response.status});
  return result;
}
function currentView(){
  const view=location.hash.slice(1);
  return Object.hasOwn(viewTitles,view)?view:'pedidos';
}
function switchView(){
  const view=currentView();
  by('message').textContent='';
  for(const id of Object.keys(viewTitles))by('ops-'+id).hidden=id!==view;
  for(const item of by('ops-nav').querySelectorAll('a')){
    if(item.hash==='#'+view||view==='rotas'&&item.hash==='#pedidos'||view==='ofertas'&&item.hash==='#produtos')item.setAttribute('aria-current','page');
    else item.removeAttribute('aria-current');
  }
  by('ops-title').textContent=viewTitles[view];
  if(data)document.title='Fênix × '+data.house.name+' · '+viewTitles[view];
  by('ops-channels').hidden=view!=='pedidos';
  window.scrollTo(0,0);
}
function deadline(order){
  const minutes=order.details.minutes;
  return minutes?.length?new Date(Date.parse(order.createdAt)+minutes.at(-1)*60000):null;
}
function photo(item){
  const image=el('span',null,'ops-photo');
  const fallback=()=>{image.textContent=(item?.name||'').slice(0,2).toUpperCase();};
  if(item?.photo){
    image.dataset.sauce=item.photo;
    image.style.backgroundImage='url("/'+item.image+'")';
  }else if(item?.image){
    const img=el('img');
    img.alt='';img.loading='lazy';img.onerror=fallback;
    img.src='/'+item.image;
    image.append(img);
  }else fallback();
  return image;
}
function orderCard(order){
  const card=el('article',null,'ops-order');
  card.dataset.order=order.id;
  const top=el('div',null,'ops-order-top');
  const open=button(order.id,()=>openDetail(order.id),'ops-order-id');
  open.setAttribute('aria-label','Detalhes de '+order.id);
  top.append(open,el('span',channels[order.details.mode],'ops-channel-tag'));
  const items=el('ul');
  for(const item of order.details.items.slice(0,2)){
    const line=el('li',item.qty+' × '+item.name);
    line.prepend(photo(data.products.find(p=>p.id===item.id)||data.stock.find(p=>p.id===item.id)||item));
    items.append(line);
  }
  if(order.details.items.length>2)items.append(el('li','+'+(order.details.items.length-2)+' na lista','ops-faded'));
  const timing=el('div',null,'ops-order-timing');
  const due=deadline(order);
  timing.append(el('span','Recebido '+clock.format(new Date(order.createdAt))));
  if(due)timing.append(el('span','Prazo '+clock.format(due)));
  const step=nextStep(order);
  const label=el('p',statusName(order),'ops-order-status');
  const advance=button(step[1],()=>updateOrder(order,step[0]),'ops-primary');
  advance.setAttribute('aria-label',step[1]+' '+order.id);
  card.append(top,label,items,el('strong',money.format(order.details.total/100),'ops-order-total'),timing,advance);
  return card;
}
function drawBoard(){
  if(!data)return;
  const mode=by('filter').value, term=normalize(by('order-search').value);
  const visible=data.orders.filter(order=>active(order)&&(!mode||mode===order.details.mode)&&
    (!term||normalize(order.id+' '+order.details.items.map(item=>item.name).join(' ')).includes(term))).sort(compare);
  by('queue-count').textContent=visible.length===1?'1 pedido ativo':visible.length+' pedidos ativos';
  by('ops-stages').replaceChildren(...stages.map(stage=>{
    const count=visible.filter(order=>order.status===stage.id).length;
    const control=button(stage.name+' '+count,()=>{
      mobileStage=stage.id;
      drawBoard();
      by('ops-stages').querySelector('[aria-pressed="true"]')?.focus();
    });
    control.setAttribute('aria-pressed',String(stage.id===mobileStage));
    return control;
  }));
  by('queue').replaceChildren(...stages.map(stage=>{
    const group=visible.filter(order=>order.status===stage.id);
    const lane=el('section',null,'ops-lane');
    lane.dataset.stage=stage.id;
    lane.dataset.mobileHidden=String(stage.id!==mobileStage);
    const head=el('div',null,'ops-lane-head');
    const title=el('h3',stage.name);
    title.id='stage-'+stage.id;
    lane.setAttribute('aria-labelledby',title.id);
    head.append(title,el('span',group.length,'ops-count'));
    lane.append(head,...(group.length?group.map(orderCard):[el('p',stage.empty,'ops-empty')]));
    return lane;
  }));
}
function drawChannels(){
  for(const [mode,stateId,buttonId] of [['delivery','delivery-state','storeToggle'],['pickup','pickup-state','pickupToggle']]){
    const enabled=data.store.flags[mode], open=data.store.channels[mode];
    const state=by(stateId), control=by(buttonId);
    state.textContent=open?'Aberto':enabled?'Fora do horário':'Fechado';
    state.dataset.online=String(open);
    control.textContent=(enabled?'Fechar ':'Abrir ')+channels[mode].toLowerCase();
    control.disabled=false;
    control.onclick=()=>operate(async()=>{
      await request('/api/painel/loja',{channel:mode,enabled:!enabled});
      await load(true);
      announce(channels[mode]+' atualizado.');
    });
  }
}
function drawRoom(){
  by('ops-room-count').textContent=data.occupied+' ocupadas · '+(data.totalTables-data.occupied)+' livres';
  by('ops-room-grid').replaceChildren(...data.tables.map(table=>{
    const tile=link(table.label,'/caixa'+(table.occupied?'?mesa='+encodeURIComponent(table.id):''),'ops-table');
    tile.dataset.occupied=String(table.occupied);
    tile.append(el('small',table.occupied?'Ocupada':'Livre'));
    return tile;
  }));
}
function drawHistory(){
  const orders=data.orders.filter(order=>!active(order));
  by('history-count').textContent=orders.length===1?'1 registro recente':orders.length+' registros recentes';
  by('history').replaceChildren(...(orders.length?orders.map(order=>{
    const row=el('article',null,'ops-history-row');
    const head=el('div');
    head.append(el('strong',order.id),el('p',channels[order.details.mode]+' · '+statusName(order)));
    row.append(head,el('span',calendar.format(new Date(order.createdAt))),el('strong',money.format(order.details.total/100)),button('Detalhes',()=>openDetail(order.id)));
    return row;
  }):[el('p','Pedidos entregues, retirados e cancelados aparecem aqui.','ops-empty')]));
}
function drawOffers(){
  const list=by('ops-offers');
  list.replaceChildren();
  by('ops-offers-link').hidden=!data.offers.length;
  for(const [type,items] of Object.entries(Object.groupBy(data.offers,offer=>offer.type))){
    const group=el('section',null,'ops-stock-group');
    group.append(el('h3',type));
    for(const offer of items){
      const row=el('div',null,'ops-stock-row');
      const info=el('div');
      const state=offer.enabled?(offer.eligible?'Ativa':'Ativa · indisponível por estoque ou pausa'):'Desativada';
      info.append(el('strong',offer.name),el('p',offer.description),el('small',state+(offer.gift?' · Original '+offer.options[0].balance+' un. · Zero '+offer.options[1].balance+' un.':'')));
      if(offer.image)info.prepend(photo(offer));
      if(offer.gift){
        const images=el('div',null,'ops-combo-photos');
        for(const group of offer.requires){
          const product=data.products.find(item=>group.includes(item.id)&&!item.pending);
          if(product)images.append(photo(product));
        }
        if(offer.extra){images.append(photo(offer.extra));info.append(el('small','Dadinhos de bacon · '+offer.extra.balance+' porções'));}
        for(const option of offer.options)images.append(photo(option));
        info.prepend(images);
      }
      const control=button(offer.enabled?'Desativar':'Ativar',()=>operate(async()=>{
        await request('/api/painel/ofertas',{id:offer.id,enabled:!offer.enabled});
        await load(true);
        announce(offer.name+(offer.enabled?' · Desativada.':' · Ativada.'));
        list.querySelector('[data-offer="'+offer.id+'"]')?.focus({preventScroll:true});
      }),offer.enabled?'ops-danger':'ops-primary');
      control.dataset.offer=offer.id;
      control.setAttribute('aria-label',control.textContent+' '+offer.name);
      row.classList.add("ops-offer-row");
      row.append(info,control);
      group.append(row);
    }
    list.append(group);
  }
  if(!data.offers.length)list.append(el('p','Nenhuma oferta cadastrada.','ops-empty'));
}
function drawProducts(){
  if(!data)return;
  const term=normalize(by('product-search').value);
  const onlyPaused=by('product-filter').value==='paused';
  const products=data.products.filter(item=>
    (!onlyPaused||item.paused)&&normalize(item.name+' '+item.group).includes(term)
  );
  by('ops-paused-count').textContent=data.products.filter(item=>item.paused).length||'';
  by('productItems').replaceChildren(...products.map(item=>{
    const row=el('div',null,'ops-stock-row ops-product-row');
    const info=el('div');
    const state=item.cents===null?'Preço a confirmar':item.pending?'Opções em revisão':item.available?'Disponível':'Esgotado';
    const status=item.paused ? 'Pausado'+(item.available?'':' · '+state) : state;
    const price=item.cents===null?'':item.group==='Pratos'&&item.variants.length?'':money.format(item.cents/100)+' · ';
    info.append(el('strong',item.name),el('small',item.group+' · '+price+status));
    if(item.serves)info.append(el('small','Serve até '+item.serves+' pessoas'));
    if(item.group==='Pratos'&&item.variants.length){
      for(const option of item.variants)info.append(el('small',option.name+' · '+money.format((item.cents+option.cents)/100)));
    }
    if(item.group==='Parmegianas')info.append(el('small','Tamanho único'+(data.offers.some(offer=>offer.always&&offer.enabled&&offer.eligible)?' · Coca-Cola 200 ml incluída':'')));
    if(item.addons?.length){
      const preview=el('div',null,'ops-product-sauces');
      for(const addon of item.addons){
        const thumb=photo(addon);
        thumb.title=addon.name+' · '+money.format(addon.cents/100);
        preview.append(thumb);
      }
      info.append(preview);
    }
    const control=button(item.paused?'Reativar':'Pausar',()=>operate(async()=>{
      await request('/api/painel/produtos',{id:item.id,paused:!item.paused});
      await load(true);
      announce(item.name+(item.paused?' · Pausa removida.':' · Entrega pausada.'));
      by('productItems').querySelector('[data-product="'+item.id+'"]')?.focus({preventScroll:true});
    }),item.paused?'ops-primary':'ops-danger');
    control.dataset.product=item.id;
    control.setAttribute('aria-label',control.textContent+' '+item.name+' no delivery');
    row.dataset.paused=String(item.paused);
    row.append(photo(item),info,control);
    return row;
  }));
  if(!products.length)by('productItems').append(el('p','Nenhum produto encontrado.','ops-empty'));
}
function drawStock(){
  if(!data)return;
  const term=normalize(by('stock-search').value);
  const found=data.stock.filter(item=>normalize(item.name+' '+item.group).includes(term));
  const grid=by('stockItems');
  grid.replaceChildren();
  for(const [name,items] of Object.entries(Object.groupBy(found,item=>item.group))){
    const section=el('section',null,'ops-stock-group');
    section.append(el('h3',name+' · '+items.length));
    for(const item of items){
      const row=el('div',null,'ops-stock-row');
      const balance=button(item.available+' un.',()=>showLedger(item));
      balance.setAttribute('aria-label','Extrato de '+item.name+' · '+balance.textContent);
      row.append(photo(item),el('span',item.name),balance);
      if(item.available<=0)row.dataset.empty='true';
      section.append(row);
    }
    grid.append(section);
  }
  if(!found.length)grid.append(el('p','Nenhum produto encontrado.','ops-empty'));
}
function showLedger(item){
  operate(async()=>{
    const {balance,entries}=await request('/api/painel/extrato?sku='+encodeURIComponent(item.id));
    selectedOrder=null;
    by('ops-detail-title').textContent=item.name;
    by('ops-detail-message').textContent='';
    const list=el('ol',null,'ops-timeline');
    for(const entry of entries){
      const delta=(entry.delta>0?'+':'')+entry.delta;
      list.append(el('li',calendar.format(new Date(entry.at))+' · '+entry.kind+' · '+delta+' un.'+
        (entry.actor?' · '+entry.actor:'')));
    }
    by('ops-detail-body').replaceChildren(el('h3','Saldo atual · '+balance+' un.'),
      el('p',entries.length?'Últimas movimentações':'Sem movimentações registradas.','ops-faded'),list);
    if(data.canAdjustStock)by('ops-detail-body').prepend(stockForm(item));
    drawer.showModal();
  });
}
function stockForm(item){
  const form=el('form',null,'ops-stock-adjust');
  const kind=el('select');
  for(const [key,label] of [['entrada','Entrada'],['perda','Perda'],['contagem','Contagem física']])kind.add(new Option(label,key));
  kind.setAttribute('aria-label','Movimentação');
  const units=el('input');
  units.type='number';
  units.required=true;
  units.min='1';
  units.max='10000';
  units.placeholder='Unidades';
  units.setAttribute('aria-label','Unidades');
  kind.onchange=()=>{units.min=kind.value==='contagem'?'0':'1';};
  const submit=el('button','Registrar','ops-primary');
  const header=el('div',null,'ops-adjust-product');
  header.append(photo(item),el('strong',item.name));
  form.append(header,kind,units,submit);
  let attempt;
  form.oninput=()=>{attempt=null;};
  form.onsubmit=event=>{
    event.preventDefault();
    operate(async()=>{
      attempt??={key:crypto.randomUUID(),sku:item.id,kind:kind.value,quantity:units.valueAsNumber};
      await request('/api/painel/estoque',attempt);
      attempt=null;
      await load(true);
      drawer.close();
      announce('Estoque atualizado · '+item.name);
    });
  };
  return form;
}
let salesByMonth=false;
let selectedPeriod='';
const monthLabel=(key,format='long')=>new Date(key+'-01T12:00:00Z')
  .toLocaleDateString('pt-BR',{month:format,year:format==='long'?'numeric':undefined,timeZone:'UTC'});
function drawSales(){
  const {today,months,daily}=data.sales;
  const channel=by('sales-channel').value;
  const picker=by('sales-month');
  if(picker.lastElementChild?.value!==months.at(-1)){
    picker.replaceChildren(...months.map(month=>new Option(monthLabel(month),month)));
    picker.value=months.at(-1);
  }
  const month=picker.value;
  const records=daily.filter(entry=>channel==='house'||entry.mode===channel||channel==='all'&&['delivery','pickup'].includes(entry.mode));
  const aggregate=prefix=>records.filter(entry=>entry.day.startsWith(prefix)).reduce((sum,entry)=>{
    sum.total+=entry.total;
    sum.count+=entry.count;
    sum.fee+=entry.fee;
    for(const [id,qty] of Object.entries(entry.products))sum.items.set(id,(sum.items.get(id)||0)+qty);
    return sum;
  },{total:0,count:0,fee:0,items:new Map()});
  const split=data.management.months.find(row=>row.month===month);
  by('sales-split').replaceChildren(...Object.entries(channels).map(([mode,name])=>el('span',name+' · '+money.format(split[mode]/100))));
  const todaySales=aggregate(today);
  const monthSales=aggregate(month);
  const amount=value=>money.format(value/100);
  const countLabel=count=>count+(count===1?" pedido":" pedidos");
  const summary=[
    ['Hoje',amount(todaySales.total),countLabel(todaySales.count)],
    [monthLabel(month),amount(monthSales.total),countLabel(monthSales.count)],
    ['Ticket médio do mês',amount(monthSales.count?monthSales.total/monthSales.count:0),'Por pedido ou rodada'],
    ['Taxas de entrega',amount(monthSales.fee),'Incluídas no total do mês']
  ];
  by('sales-summary').replaceChildren(...summary.map(([label,value,detail])=>{
    const card=el('article');
    card.append(el('span',label),el('strong',value),el('small',detail));
    return card;
  }));
  by('sales-days').setAttribute('aria-pressed',String(!salesByMonth));
  by('sales-months').setAttribute('aria-pressed',String(salesByMonth));
  picker.hidden=salesByMonth;
  by('sales-heading').textContent=salesByMonth?'Últimos 12 meses':'Vendas por dia';
  const days=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0)).getUTCDate();
  const periods=salesByMonth?months:Array.from({length:days},(_,i)=>month+'-'+String(i+1).padStart(2,'0')).filter(day=>day<=today);
  if(!periods.includes(selectedPeriod))selectedPeriod=periods.at(-1);
  const values=periods.map(aggregate);
  const highest=Math.max(1,...values.map(value=>value.total));
  const bars=by('sales-bars');
  bars.style.setProperty('--periods',periods.length);
  const label=key=>salesByMonth?monthLabel(key):key.split('-').reverse().join('/');
  bars.replaceChildren(...periods.map((key,index)=>{
    const value=values[index];
    const bar=button('',()=>{
      selectedPeriod=key;
      drawSales();
      bars.children[index].focus({preventScroll:true});
    },'sales-bar');
    bar.setAttribute('aria-label',label(key)+' · '+amount(value.total)+' · '+countLabel(value.count));
    bar.setAttribute('aria-pressed',String(key===selectedPeriod));
    bar.title=bar.getAttribute('aria-label');
    const fill=el('span',null,'sales-fill');
    fill.style.height=(value.total/highest*100)+'%';
    const tick=el('small',salesByMonth?monthLabel(key,'short').replace('.',''):String(index+1));
    if(!salesByMonth&&index%5!==0&&index!==periods.length-1)tick.style.visibility='hidden';
    bar.append(fill,tick);
    return bar;
  }));
  const chosen=values[periods.indexOf(selectedPeriod)];
  by('sales-detail').replaceChildren(el('strong',label(selectedPeriod)),el('span',amount(chosen.total)),
    el('span',countLabel(chosen.count)),el('span',amount(chosen.total-chosen.fee)+' em produtos'));
  by('sales-best-title').textContent='Mais pedidos · '+label(selectedPeriod);
  const best=[...chosen.items].sort((a,b)=>b[1]-a[1]).slice(0,5);
  by('sales-best').replaceChildren(...best.map(([id,qty])=>{
    const item=data.products.find(product=>product.id===id)||data.stock.find(product=>product.id===id)||{name:id};
    const row=el('div',null,'ops-stock-row');
    row.append(photo(item),el('strong',item.name),el('span',qty+' un.'));
    return row;
  }));
  if(!best.length)by('sales-best').append(el('p','Nenhum pedido concluído nesse período.','ops-faded'));
}
by('sales-channel').onchange=drawSales;
by('sales-month').onchange=()=>{selectedPeriod='';drawSales();};
by('sales-days').onclick=()=>{salesByMonth=false;drawSales();};
by('sales-months').onclick=()=>{salesByMonth=true;selectedPeriod=by('sales-month').value;drawSales();};
function drawRoutes(){
  const deliveries=data.orders.filter(o=>o.details.mode==='delivery'&&['pronto','em_entrega'].includes(o.status))
    .sort((a,b)=>deadline(a)-deadline(b));
  by('ops-route-count').textContent=deliveries.filter(o=>o.status==='em_entrega').length;
  const list=by('ops-routes');
  list.replaceChildren();
  for(const order of deliveries){
    const row=el('div',null,'ops-stock-row');
    const info=el('div');
    info.append(el('strong',order.id+' · '+order.details.destination),
      el('small',statusName(order)+' · Prazo até '+clock.format(deadline(order))));
    row.append(info,button('Ver pedido',()=>openDetail(order.id)));
    list.append(row);
  }
  if(!deliveries.length)list.append(el('p','Nenhuma entrega pronta ou em rota.','ops-empty'));
}
function drawRecipes(){
  const term=normalize(by('recipe-search').value);
  const list=by('ops-recipes');
  list.replaceChildren();
  for(const recipe of data.recipes){
    const product=data.products.find(item=>item.id===recipe.id);
    if(!normalize(product.name+' '+product.group).includes(term))continue;
    const row=el('div',null,'ops-stock-row');
    const info=el('div');
    const missing=recipe.ingredients.filter(item=>item.grams===null).length;
    const state=!recipe.version?'Sugestão para revisar':missing?missing+' pesos pendentes':'Pesos preenchidos';
    info.append(el('strong',product.name),el('small',product.group+' · '+state));
    row.append(photo(product),info,button('Editar',()=>editRecipe(product,recipe)));
    list.append(row);
  }
  if(!list.children.length)list.append(el('p','Nenhuma ficha encontrada.','ops-empty'));
}
function ingredientRow({name='',grams=null}={}){
  const row=el('div',null,'ops-ingredient');
  const ingredient=el('input');
  ingredient.required=true;ingredient.maxLength=80;ingredient.value=name;
  ingredient.setAttribute('aria-label','Ingrediente');
  const weight=el('input');
  weight.type='number';weight.min='0.01';weight.max='50000';weight.step='0.01';
  weight.value=grams??'';weight.placeholder='g';
  weight.setAttribute('aria-label','Gramas de '+(name||'ingrediente'));
  const remove=button('×',()=>row.remove());
  remove.setAttribute('aria-label','Excluir ingrediente');
  row.append(photo({name,image:data.photos[name]}),ingredient,weight,remove);
  by('recipe-rows').append(row);
  return ingredient;
}
function editRecipe(product,recipe){
  const editor=by('recipe-editor');
  by('recipe-title').textContent=product.name;
  by('recipe-message').textContent='';
  by('recipe-rows').replaceChildren();
  recipe.ingredients.forEach(ingredientRow);
  by('recipe-form').onsubmit=event=>{
    event.preventDefault();
    const ingredients=Array.from(by('recipe-rows').children,row=>{
      const [name,weight]=row.querySelectorAll('input');
      return {name:name.value,grams:weight.value===''?null:weight.valueAsNumber};
    });
    operate(async()=>{
      await request('/api/painel/ficha',{id:recipe.id,version:recipe.version,ingredients});
      editor.close();
      await load(true);
      announce('Ficha salva · '+product.name);
    });
  };
  editor.showModal();
}
function drawNotes(){
  const list=by('ops-notes');
  list.replaceChildren(...data.notes.map(note=>{
    const row=el('div',null,'ops-note-entry');
    row.append(el('small',calendar.format(new Date(note.created_at))+' · '+note.actor),el('p',note.note));
    return row;
  }));
  if(!data.notes.length)list.append(el('p','Nenhuma anotação registrada.','ops-empty'));
}
function consult(term){
  const {months,members,entries}=data.management;
  const month=months.at(-1);
  const amount=cents=>money.format(cents/100);
  const employee=members.find(row=>term.includes(normalize(row.name)));
  if(/faturamento|venda|financeiro|liquido|lucro|caixa|pro labore/.test(term)){
    const summary='Neste mês, vendas de '+amount(month.gross)+'. Salão '+amount(month.table)+', delivery '+amount(month.delivery)+', retirada '+amount(month.pickup)+' e balcão '+amount(month.counter)+'.';
    return summary+' Recebemos '+amount(month.received+month.staffReceived)+' e pagamos '+amount(month.paid)+', incluindo '+amount(month.proLabore)+' de pró-labore. Saldo de caixa '+amount(month.net)+'.';
  }
  if(/reserva|agenda/.test(term)){
    const date=data.sales.today;
    const visits=data.reservations.filter(row=>(term.includes('proxim')?row.date>=date:row.date===date)&&['reservada','confirmada'].includes(row.status));
    return visits.length?visits.length+' reservas previstas. '+visits.slice(0,5).map(row=>row.date.split('-').reverse().join('/')+', '+row.time+', mesa '+row.table.id+', '+row.guests+' pessoas').join('. '):'Nenhuma reserva prevista nesse período.';
  }
  if(employee)return employee.name+' está com '+amount(employee.balance)+' em aberto.';
  if(/conta|despesa|vencimento/.test(term)){
    const bills=entries.filter(row=>row.kind==='conta'&&!row.paid_at);
    const due=bills.filter(row=>row.due<data.sales.today);
    return bills.length+' contas a pagar, total de '+amount(bills.reduce((sum,row)=>sum+row.cents,0))+'. '+due.length+' vencidas.';
  }
  if(/mesa|salao/.test(term))return data.occupied+' mesas ocupadas de '+data.totalTables+'.';
  if(/pedido|cozinha|entrega|rota/.test(term))return stages.map(stage=>stage.name+' '+data.orders.filter(order=>order.status===stage.id).length).join('. ');
  const order=data.orders.find(item=>term.includes(item.id.toLowerCase()));
  if(order)return order.id+' · '+statusName(order)+' · '+amount(order.details.total);
  const words=term.split(/[^a-z0-9-]+/).filter(word=>word.length>2&&!['fenix','qual','quanto','quanta','quantos','quantas','temos','saldo','estoque','resta','restam','ainda','sobre','anotacao','anotacoes','quero','saber'].includes(word));
  const matches=text=>words.length&&words.every(word=>normalize(text).includes(word));
  const products=data.stock.filter(row=>matches(row.name+' '+row.group)).map(row=>row.name+' · '+row.available+' un.');
  const notes=data.notes.filter(row=>matches(row.note)).map(row=>row.note);
  if(products.length||notes.length)return [...products,...notes].slice(0,5).join('. ');
  if(/estoque|esgotado/.test(term))return data.stock.filter(item=>item.available<=0).length+' itens sem saldo.';
  return 'Pergunte sobre vendas, reservas, contas ou estoque. Para lançar um consumo, diga “Anota uma Coca-Cola pro Siqueira”.';
}
const chat=by('ops-answer'),query=by('ops-query'),speaker=by('speak-answer');
function say(text){
  chat.append(el('p',text,'chat-reply'));
  chat.scrollTop=chat.scrollHeight;
  if(speaker.getAttribute('aria-pressed')==='true'&&window.speechSynthesis){
    speechSynthesis.cancel();
    const speech=new SpeechSynthesisUtterance(text);
    speech.lang='pt-BR';
    speechSynthesis.speak(speech);
  }
}
speaker.disabled=!window.speechSynthesis;
speaker.onclick=()=>{
  const enabled=speaker.getAttribute('aria-pressed')!=='true';
  speaker.setAttribute('aria-pressed',String(enabled));
  if(!enabled)speechSynthesis.cancel();
};
function chatCommand(text){
  const term=normalize(text).replace(/^fenix[, ]*/,'').replace(/[.!?]+$/,'').replace(/ +/g,' ');
  const taken=term.match(/^(?:o |a )?([a-z ]+) pegou (.+)$/);
  if(taken)return chatCommand('Anota '+taken[2]+' para '+taken[1]);
  if(!/^(anota|anote|lanca|lance|registra|registre|coloca|coloque|adiciona|adicione)\b/.test(term))return say(consult(term));
  const choice=term.match(/(?:para|pra|pro|na conta do|na conta da) (?:o |a )?([a-z ]+)$/);
  const name=choice?.[1]?.trim();
  const person=data.management.members.find(row=>normalize(row.name)===name);
  const product=term.slice(0,choice?.index).replace(/^(anota|anote|lanca|lance|registra|registre|coloca|coloque|adiciona|adicione) (?:pra mim |para mim )?/,'');
  const units=product.match(/^(\d+|uma?|dois|duas|tres|quatro|cinco) /);
  const qty=units?Number(units[1])||({um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5})[units[1]]:1;
  const itemName=product.slice(units?.[0].length||0).trim();
  const item=data.products.find(row=>{
    if(/^(coca|coca[ -]cola)(?: (?:lata|original))?$/.test(itemName))return row.id==='delivery-coca-cola';
    if(/^(coca|coca[ -]cola) zero$/.test(itemName))return row.id==='delivery-coca-cola-zero';
    return normalize(row.name)===itemName;
  });
  if(!person||!item||item.pending||item.group==='Pratos'||qty<1||qty>20)return say('Confira o nome e o produto. Exemplo: “Anota uma Coca-Cola pro Siqueira”.');
  return operate(async()=>{
    const result=await request('/api/painel/gestao',{action:'consumo',key:crypto.randomUUID(),sku:item.id,person:person.id,quantity:qty});
    await load(true);
    say('Anotei '+qty+' × '+result.description+' para '+person.name+' por '+money.format(result.cents/100)+'.');
  });
}
by('ops-question').onsubmit=event=>{
  event.preventDefault();
  const text=query.value.trim();
  if(!data||pending||!text)return;
  chat.append(el('p',text,'chat-user'));
  query.value='';
  chatCommand(text);
};
for(const example of document.querySelectorAll('.chat-suggestions button'))example.onclick=()=>{
  query.value=example.textContent;
  by('ops-question').requestSubmit();
};
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
const mic=by('ops-mic'),voiceStatus=by('ops-voice-status');
if(!Recognition){
  mic.disabled=true;
  voiceStatus.textContent='A voz está indisponível neste navegador. Escreva a mensagem abaixo.';
}else{
  const recognition=new Recognition();
  recognition.lang='pt-BR';
  recognition.continuous=false;
  recognition.interimResults=false;
  recognition.onresult=event=>{
    query.value=event.results[0][0].transcript;
    voiceStatus.textContent='Confira a mensagem e toque em Enviar.';
    query.focus();
  };
  recognition.onerror=()=>{voiceStatus.textContent='Não consegui ouvir. Confira a permissão do microfone ou digite a mensagem.';};
  recognition.onend=()=>{mic.setAttribute('aria-pressed','false');mic.textContent='Falar';};
  mic.onclick=()=>{
    if(mic.getAttribute('aria-pressed')==='true'){recognition.stop();return;}
    try{
      recognition.start();
      mic.textContent='Parar';
      mic.setAttribute('aria-pressed','true');
      voiceStatus.textContent='Ouvindo…';
    }catch{voiceStatus.textContent='Tente novamente ou escreva sua mensagem.';}
  };
}
function openDetail(id){
  selectedOrder=id;
  by('ops-detail-message').textContent='';
  drawDetail();
  if(!drawer.open)drawer.showModal();
}
function drawDetail(){
  const order=data?.orders.find(item=>item.id===selectedOrder);
  if(!order)return;
  const d=order.details;
  by('ops-detail-title').textContent=order.id+' · '+channels[d.mode];
  const body=by('ops-detail-body');
  const info=el('div',null,'ops-detail-summary');
  const due=deadline(order);
  info.append(el('strong',statusName(order)),el('span',due?'Prazo informado até '+clock.format(due):'Recebido '+clock.format(new Date(order.createdAt))));
  const list=el('ul',null,'ops-detail-items');
  for(const item of d.items){
    const row=el('li');
    const copy=el('div');
    copy.append(el('strong',item.qty+' × '+item.name));
    const choices=[item.variant?.name,...(item.addons||[]).map(addon=>addon.name),item.note].filter(Boolean);
    if(choices.length)copy.append(el('small',choices.join(' · ')));
    const sauces=item.addons?.filter(addon=>addon.photo)||[];
    if(sauces.length){
      const images=el('div',null,'ops-combo-photos');
      for(const sauce of sauces)images.append(photo(sauce));
      copy.append(images);
    }
    row.append(photo(data.products.find(p=>p.id===item.id)||data.stock.find(p=>p.id===item.id)||item),copy,el('span',item.gift?'Brinde':money.format(item.cents*item.qty/100)));
    list.append(row);
  }
  const totals=el('dl',null,'ops-totals');
  for(const [label,cents] of [['Subtotal',d.subtotal],['Taxa de entrega',d.fee],['Total de teste',d.total]]){
    if(label==='Taxa de entrega'&&d.mode!=='delivery')continue;
    const row=el('div');row.append(el('dt',label),el('dd',money.format(cents/100)));totals.append(row);
  }
  const events=el('ol',null,'ops-timeline');
  for(const event of order.history||[]){
    const line=statusName(order,event.status)+(event.actor?' · '+event.actor:'');
    events.append(el('li',clock.format(new Date(event.at))+' · '+line));
  }
  const actions=el('div',null,'ops-detail-actions');
  const step=nextStep(order);
  if(step)actions.append(button(step[1],()=>updateOrder(order,step[0]),'ops-primary'));
  if(order.status!=='novo'&&order.status!=='cancelado'){
    const ticket=link('Via de cozinha ↗','/ticket?id='+encodeURIComponent(order.id),'ops-link');
    ticket.target='_blank';ticket.rel='noopener';actions.append(ticket);
  }
  if(['novo','preparo','pronto'].includes(order.status)){
    const cancel=el('fieldset',null,'ops-cancel');
    const returned=el('input');returned.type='checkbox';returned.checked=order.status==='novo';
    const label=el('label');label.append(returned,' Devolver os itens ao estoque');
    cancel.append(el('legend','Cancelar pedido '+order.id),label,
      button('Confirmar cancelamento',()=>updateOrder(order,'cancelado',{returned:returned.checked}),'ops-danger'),
      button('Voltar',()=>{cancel.hidden=true;cancelAction.hidden=false;cancelAction.focus();}));
    cancel.hidden=true;
    const cancelAction=button('Cancelar pedido',()=>{cancel.hidden=false;cancelAction.hidden=true;returned.focus();},'ops-danger-link');
    actions.append(cancelAction,cancel);
  }
  const destination=[d.destination,d.address?.cep?'CEP '+d.address.cep:null].filter(Boolean).join(' · ');
  const location=el('p',destination,'ops-faded');
  if(d.address?.latitude!=null&&d.address?.longitude!=null){
    const map=link('Abrir localização ↗','https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(d.address.latitude+','+d.address.longitude),'ops-link');
    map.target='_blank';
    map.rel='noopener noreferrer';
    location.append(' · ',map);
  }
  const received=data.management.entries.some(row=>row.order_id===order.id);
  const payment=received?'Recebimento registrado':order.status==='concluido'?'Aguardando conferência no financeiro':'Sem cobrança no piloto';
  body.replaceChildren(info,location,el('h3','Itens'),list,totals,el('p',payment,'ops-faded'),actions,el('h3','Histórico do pedido'),events);
}
async function load(force=false){
  if(reading&&!force)return;
  reading=true;
  const readId=++readSequence;
  try{
    const next=await request('/api/painel/visao');
    if(readId!==readSequence)return;
    const signature=JSON.stringify(next);
    if(force||signature!==version){
      data=next;version=signature;
      by('ops-house').textContent='× '+data.house.name;
      by('ops-city').textContent='· '+data.house.city;
      document.title='Fênix × '+data.house.name+' · '+viewTitles[currentView()];
      const open=data.orders.filter(active);
      const fresh=open.filter(order=>order.status==='novo').length;
      by('ops-new').textContent=fresh;
      by('ops-nav-count').textContent=fresh||'';
      by('ops-active').textContent=open.length-fresh;
      by('ops-tables-stat').textContent=data.occupied+' / '+data.totalTables;
      drawBoard();drawChannels();drawRoom();drawHistory();drawStock();drawProducts();
      drawRoutes();drawRecipes();drawNotes();drawOffers();drawSales();
      operations.update(data);
      if(drawer.open&&force)drawDetail();
    }
    const state=by('ops-live');
    state.textContent='Conectado';
    state.dataset.online='true';
    if(by('message').dataset.connection==='true'){by('message').textContent='';delete by('message').dataset.connection;}
  }catch(error){
    if(readId!==readSequence)return;
    by('ops-live').textContent='Sem conexão';
    by('ops-live').dataset.online='false';
    if(!data){
      by('message').dataset.connection='true';
      by('message').textContent='Não foi possível abrir a central. Atualize para tentar de novo.';
    }
    if(force&&pending)throw error;
  }finally{if(readId===readSequence)reading=false;}
}
async function operate(task){
  if(pending)return;
  pending=true;
  const control=document.activeElement;
  if(control?.tagName==='BUTTON')control.disabled=true;
  try{return await task();}
  catch(error){
    if(error.status===409)await load(true).catch(()=>{});
    announce(error.message,true);
  }
  finally{
    if(control?.isConnected&&control.tagName==='BUTTON')control.disabled=false;
    pending=false;
  }
}
function updateOrder(order,status,extra={}){
  return operate(async()=>{
    await request('/api/painel/'+encodeURIComponent(order.id),{status,...extra});
    if(stages.some(stage=>stage.id===status))mobileStage=status;
    await load(true);
    const label=statusName(order,status);
    announce(order.id+' · '+label+'.');
    if(!drawer.open)document.querySelector('[data-order="'+order.id+'"] .ops-order-id')?.focus({preventScroll:true});
  });
}
by('ops-detail-close').onclick=()=>drawer.close();
drawer.addEventListener('close',()=>{selectedOrder=null;});
by('filter').addEventListener('change',drawBoard);
by('order-search').addEventListener('input',drawBoard);
by('stock-search').addEventListener('input',drawStock);
by('recipe-search').addEventListener('input',drawRecipes);
by('recipe-close').onclick=()=>by('recipe-editor').close();
by('recipe-add').onclick=()=>ingredientRow().focus();
const operations=operationViews({el,button,link,photo,request,load,operate,announce,normalize,monthLabel});
by('ops-note').onsubmit=event=>{
  event.preventDefault();
  const field=by('ops-notetext');
  const note=field.value;
  operate(async()=>{
    await request('/api/painel/nota',{note});
    if(field.value===note)field.value='';
    await load(true);
    announce('Anotação salva.');
  });
};
by('product-search').addEventListener('input',drawProducts);
by('product-filter').addEventListener('change',drawProducts);
by('refresh').onclick=()=>load(true);
window.addEventListener('hashchange',switchView);
switchView();
await load();
setInterval(()=>{if(!pending&&!document.hidden)load();},3500);
