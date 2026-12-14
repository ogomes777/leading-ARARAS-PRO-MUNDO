const by=id=>document.getElementById(id);
const dlg=by('araras-sacola'), form=by('ar-pedido-form'), mode=by('pedido-modo'), zone=by('pedido-zona');
const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const brl=c=>money.format(c/100);
const orderKey='araras-pedido-teste-v1';
let items=new Map(), zones={}, channels={pickup:false,delivery:false}, loaded=false, busy=false, refreshing=false;
let draft=null, cart=new Map();
function read(){
  try{
    const data=JSON.parse(localStorage.getItem(orderKey)||'null');
    if(data&&Array.isArray(data.cart))cart=new Map(data.cart.filter(([id,n])=>typeof id==='string'&&Number.isInteger(n)&&n>0&&n<=20));
    if(data?.draft&&typeof data.draft.key==='string')draft=data.draft;
  }catch{}
}
function save(){try{localStorage.setItem(orderKey,JSON.stringify({cart:[...cart],draft}));}catch{}}
function el(tag,txt){const e=document.createElement(tag);if(txt!=null)e.textContent=txt;return e;}
function button(txt,label,run){const b=el('button',txt);b.type='button';if(label)b.setAttribute('aria-label',label);b.onclick=run;return b;}
function setQty(id,qty){
  if(busy)return;
  if(qty>0)cart.set(id,Math.min(qty,20));else cart.delete(id);
  draft=null;save();renderCart();cardapio();
  by('pedido-mensagem').textContent=qty>0?'Sacola atualizada.':'Item removido da sacola.';
}
function add(p){const n=cart.get(p.id)||0;if(n<Math.min(20,p.available))setQty(p.id,n+1);}
const cleanName=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
function cardapio(){
  const name=by('menu-dish-name')?.textContent||'', hook=by('pedido-cardapio');
  if(!name||!hook)return;
  const matches=[...items.values()].filter(P=>cleanName(P.menuName||P.name)===cleanName(name));
  const link=el('a','Pedir para entrega ou retirada ↓');link.className='ar-pedido-link';link.href='#delivery';
  if(matches.length!==1||matches[0].available<1){hook.replaceChildren(link);return;}
  const p=matches[0];
  const count=[...cart.values()].reduce((sum,n)=>sum+n,0);
  const view=button('Ver sacola ('+count+')',null,()=>by('abrir-sacola').click());
  const action=button(brl(p.cents)+' · Adicionar à sacola','Adicionar '+p.name+' à sacola',()=>{add(p);hook.querySelector('button')?.focus();});
  action.disabled=(cart.get(p.id)||0)>=Math.min(20,p.available);
  hook.replaceChildren(action,view,link);
}
function renderProducts(){
  by('pedido-produtos').replaceChildren(...[...items.values()].map(p=>{
    const row=el('article');const addButton=button('Adicionar à sacola','Adicionar '+p.name+' ao pedido',()=>add(p));
    addButton.disabled=p.available<1;
    row.append(el('h3',p.name),el('p',p.note||''),el('p',p.available>0?brl(p.cents):'Esgotado'),addButton);
    return row;
  }));
  cardapio();
}
function renderStatus(){
  by('pedido-estado').textContent=loaded?
    'Retirada '+(channels.pickup?'aberta':'fechada')+' · Delivery '+(channels.delivery?'aberto':'fechado')+' · Ambiente de teste.'
    :'Pedidos pelo site indisponíveis no momento. Você ainda pode conferir o cardápio.';
  renderCart();
}
function renderCart(){
  const totalCount=[...cart.values()].reduce((a,b)=>a+b,0);
  by('abrir-sacola').textContent='Sacola ('+totalCount+')';
  const list=by('pedido-itens');const children=[];
  let subtotal=0, valid=cart.size>0;
  for(const [id,n] of cart){
    const p=items.get(id), row=el('div');row.className='ar-pedido-row';
    if(!p||n>p.available)valid=false;
    if(p)subtotal+=p.cents*n;
    const label=p?.name||'Item indisponível';
    const controls=el('div');
    const less=button('−','Remover uma unidade de '+label,()=>setQty(id,n-1));less.disabled=busy;
    const more=button('+','Adicionar uma unidade de '+label,()=>p&&add(p));more.disabled=busy||!p||n>=Math.min(20,p.available);
    controls.append(less,el('span',n),more);row.append(el('span',label+(!p||n>p.available?' · indisponível':'')),controls);children.push(row);
  }
  list.replaceChildren(...(children.length?children:[el('p','Sua sacola está vazia.')]));
  const delivery=mode.value==='delivery';
  by('pedido-area').hidden=!delivery;zone.required=delivery;zone.disabled=!delivery||busy;
  mode.disabled=busy;
  const fee=delivery?(zones[zone.value]?.cents||0):0;
  by('pedido-subtotal').textContent=brl(subtotal);by('pedido-taxa').textContent=brl(fee);by('pedido-total').textContent=brl(subtotal+fee);
  by('pedido-enviar').disabled=!loaded||busy||!valid||!channels[mode.value]||(delivery&&!Object.hasOwn(zones,zone.value));
}
function fromStatus(data){return {pickup:data.channels?.pickup??data.open===true,delivery:data.channels?.delivery??data.open===true};}
async function refresh(full=false){
  if(refreshing)return;
  refreshing=true;
  const before=JSON.stringify([loaded,channels]);
  try{
    const url=full?'/api/catalogo':'/api/status';
    const r=await fetch(url,{headers:{Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(6000)});
    if(!r.ok)throw Error('Serviço indisponível');
    const data=await r.json();
    if(full){
      if(!Array.isArray(data.catalog))throw Error('Catálogo indisponível');
      items=new Map(data.catalog.filter(p=>typeof p.id==='string'&&typeof p.name==='string'&&Number.isSafeInteger(p.cents)&&p.cents>=0&&Number.isInteger(p.available)).map(p=>[p.id,p]));
      const prior=zone.value;zones=data.zones||{};
      zone.replaceChildren(new Option('Selecione a área',''),...Object.entries(zones).map(([id,z])=>new Option(z.name+' · '+brl(z.cents),id)));
      if(Object.hasOwn(zones,prior))zone.value=prior;
      renderProducts();
    }
    channels=fromStatus(data);loaded=true;
  }catch{
    channels={pickup:false,delivery:false};loaded=false;
  }finally{refreshing=false;if(full||before!==JSON.stringify([loaded,channels]))renderStatus();}
}
by('abrir-sacola').onclick=()=>{dlg.showModal();renderCart();refresh(true);};
by('fechar-sacola').onclick=()=>dlg.close();
for(const e of [mode,zone])e.addEventListener('change',()=>{draft=null;save();by('pedido-aviso').textContent='';renderCart();});
form.onsubmit=async e=>{
  e.preventDefault();
  if(busy||by('pedido-enviar').disabled)return;
  const content={mode:mode.value,zone:mode.value==='delivery'?zone.value:null,lines:[...cart].sort(([a],[b])=>a.localeCompare(b)).map(([id,qty])=>({id,qty}))};
  const fingerprint=JSON.stringify(content);
  if(!draft||draft.fingerprint!==fingerprint){draft={key:crypto.randomUUID(),fingerprint};save();}
  busy=true;renderCart();
  const notice=by('pedido-aviso');notice.textContent='Enviando…';
  try{
    const r=await fetch('/api/pedidos',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({...content,key:draft.key}),signal:AbortSignal.timeout(8000)});
    const result=await r.json();
    if(!r.ok)throw Error(result.error||'Não consegui enviar o pedido.');
    cart.clear();draft=null;save();
    notice.textContent='Pedido de teste '+result.id+' recebido. Total '+brl(result.total)+'. Nenhum pagamento foi feito.';
  }catch(err){notice.textContent=err.name==='TimeoutError'||err instanceof TypeError?'Não consegui confirmar o envio. Tente de novo pela mesma sacola para evitar duplicidade.':err.message;}
  finally{busy=false;renderCart();refresh(true);}
};
const dish=by('menu-dish-name');if(dish)new MutationObserver(cardapio).observe(dish,{childList:true,subtree:true});
read();refresh(true);
setInterval(()=>{if(!document.hidden&&!busy)refresh(!loaded);},12000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy)refresh(true);});
