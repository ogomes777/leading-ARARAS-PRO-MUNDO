const by = id => document.getElementById(id);
const money = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const clock = new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'});
const calendar = new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'});
const statusNames = {novo:'Aguardando autorização',preparo:'Na cozinha',pronto:'Pronto',em_entrega:'Em rota',concluido:'Encerrado',cancelado:'Cancelado'};
const channels = {delivery:'Delivery',pickup:'Retirada',counter:'Balcão'};
const stages = [
  {id:'novo',name:'A autorizar',empty:'Nenhum pedido novo.'},
  {id:'preparo',name:'Na cozinha',empty:'Nenhum pedido em preparo.'},
  {id:'pronto',name:'Aguardando saída',empty:'Nenhum pedido esperando retirada ou entregador.'},
  {id:'em_entrega',name:'Em rota',empty:'Nenhum pedido saiu para entrega.'}
];
const viewTitles = {pedidos:'Central de operações',produtos:'Produtos',mesas:'Mesas do Araras',historico:'Histórico',estoque:'Estoque'};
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
  const node=drawer.open?by('ops-detail-message'):by('message');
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
  for(const id of Object.keys(viewTitles))by('ops-'+id).hidden=id!==view;
  for(const item of by('ops-nav').querySelectorAll('a')){
    if(item.hash==='#'+view)item.setAttribute('aria-current','page');
    else item.removeAttribute('aria-current');
  }
  by('ops-title').textContent=viewTitles[view];
  window.scrollTo(0,0);
}
function deadline(order){
  const minutes=order.details.minutes;
  return minutes?.length?new Date(Date.parse(order.createdAt)+minutes.at(-1)*60000):null;
}
function orderCard(order){
  const card=el('article',null,'ops-order');
  card.dataset.order=order.id;
  const top=el('div',null,'ops-order-top');
  const open=button(order.id,()=>openDetail(order.id),'ops-order-id');
  open.setAttribute('aria-label','Detalhes de '+order.id);
  top.append(open,el('span',channels[order.details.mode],'ops-channel-tag'));
  const items=el('ul');
  for(const item of order.details.items.slice(0,2))items.append(el('li',item.qty+' × '+item.name));
  if(order.details.items.length>2)items.append(el('li','+'+(order.details.items.length-2)+' na lista','ops-faded'));
  const timing=el('div',null,'ops-order-timing');
  const due=deadline(order);
  timing.append(el('span','Recebido '+clock.format(new Date(order.createdAt))));
  if(due)timing.append(el('span','Prazo '+clock.format(due)));
  const step=nextStep(order);
  const label=el('p',statusName(order),'ops-order-status');
  const advance=button(step[1],()=>updateOrder(order,step[0]),'ops-primary');
  advance.setAttribute('aria-label',step[1]+' '+order.id);
  card.append(top,label,items,timing,advance);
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
    const price=item.cents===null?'':money.format(item.cents/100)+' · ';
    info.append(el('strong',item.name),el('small',item.group+' · '+price+status));
    const control=button(item.paused?'Reativar':'Pausar',()=>operate(async()=>{
      await request('/api/painel/produtos',{id:item.id,paused:!item.paused});
      await load(true);
      announce(item.name+(item.paused?' · Pausa removida.':' · Entrega pausada.'));
      by('productItems').querySelector('[data-product="'+item.id+'"]')?.focus({preventScroll:true});
    }),item.paused?'ops-primary':'ops-danger');
    control.dataset.product=item.id;
    control.setAttribute('aria-label',control.textContent+' '+item.name+' no delivery');
    row.dataset.paused=String(item.paused);
    row.append(info,control);
    return row;
  }));
  if(!products.length)by('productItems').append(el('p','Nenhum produto encontrado.','ops-empty'));
}
function drawStock(){
  if(!data)return;
  const term=normalize(by('stock-search').value);
  const found=data.stock.filter(item=>normalize(item.name).includes(term)).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  by('stockItems').replaceChildren(...(found.length?found.map(item=>{
    const row=el('div',null,'ops-stock-row');
    row.append(el('span',item.name),el('strong',item.available+' un.'));
    if(item.available<=0)row.dataset.empty='true';
    return row;
  }):[el('p','Nenhum produto encontrado.','ops-empty')]));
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
    row.append(copy,el('span',money.format(item.cents*item.qty/100)));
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
  body.replaceChildren(info,el('p',destination,'ops-faded'),el('h3','Itens'),list,totals,el('p','Sem cobrança no piloto','ops-faded'),actions,el('h3','Histórico do pedido'),events);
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
      const open=data.orders.filter(active);
      const fresh=open.filter(order=>order.status==='novo').length;
      by('ops-new').textContent=fresh;
      by('ops-nav-count').textContent=fresh||'';
      by('ops-active').textContent=open.length-fresh;
      by('ops-tables-stat').textContent=data.occupied+' / '+data.totalTables;
      drawBoard();drawChannels();drawRoom();drawHistory();drawStock();drawProducts();
      if(drawer.open&&force)drawDetail();
    }
    const state=by('ops-live');
    state.textContent='Ao vivo';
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
  try{await task();}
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
by('product-search').addEventListener('input',drawProducts);
by('product-filter').addEventListener('change',drawProducts);
by('refresh').onclick=()=>load(true);
window.addEventListener('hashchange',switchView);
switchView();
await load();
setInterval(()=>{if(!pending&&!document.hidden)load();},3500);
