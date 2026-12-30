const $=id=>document.getElementById(id);
const cash=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const money=cents=>cash.format(cents/100);
const stationNames={cozinha:'Cozinha',balcao:'Balcão de drinks',caixa:'Caixa'};
const methodNames={pix:'Pix',cartao:'Cartão',dinheiro:'Dinheiro'};
const base='/api/salao';
const paths={garcom:'/garcom',caixa:'/caixa',gestor:'/gestao'};
let user, tables=[], catalog=[], current=null, busy=false;
function productPhoto(item){
  const image=element('img',null,'room-photo');
  image.alt='';
  image.loading='lazy';
  image.src='/'+item.image;
  return image;
}
const drafts=new Map();

function element(tag,text,className){
  const result=document.createElement(tag);
  if(text!=null)result.textContent=text;
  if(className)result.className=className;
  return result;
}
function action(text,click,className){
  const result=element('button',text,className);
  result.type='button';
  result.onclick=click;
  return result;
}
function link(text,href){
  const result=element('a',text);
  result.href=href;
  return result;
}
function field(text,input){
  input.setAttribute('aria-label', text);
  const label=element('label',text);
  label.append(input);
  return label;
}
function options(entries){
  const select=element('select');
  select.append(...entries.map(([value,label])=>new Option(label,value)));
  return select;
}
function status(text){$('room-status').textContent=text;}
function heading(tag,text){return element(tag,text);}
function cents(value){
  const clean=value.trim();
  if(!/^\d{1,5}([,.]\d{1,2})?$/.test(clean))return NaN;
  return Math.round(Number(clean.replace(',','.'))*100);
}
async function api(path,body){
  const config={cache:'no-store',signal:AbortSignal.timeout(6500)};
  if(body!==undefined)Object.assign(config,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const view=Object.keys(paths).find(role=>paths[role]===location.pathname);
  if(view)config.headers={...config.headers,'X-Fenix-View':view};
  const response=await fetch(path,config);
  const result=await response.json();
  if(!response.ok)throw Object.assign(Error(result.error),{status:response.status});
  return result;
}
async function perform(task){
  if(busy)return;
  busy=true;status('');
  try {await task();}
  catch(error){
    status(error.status?error.message:'Conexão interrompida. Repita a mesma ação para confirmar o envio.');
  } finally {busy=false;}
}
function draft(tabId){
  if(!drafts.has(tabId)){
    let saved;
    try {saved=JSON.parse(sessionStorage.getItem('araras-rodada-'+tabId));} catch {}
    drafts.set(tabId,saved||{lines:{},key:null});
  }
  return drafts.get(tabId);
}
function saveDraft(tabId,value){
  try{sessionStorage.setItem('araras-rodada-'+tabId,JSON.stringify(value));}catch{}
}
function tableName(id){return tables.find(table=>table.id===id)?.label||'Mesa '+id.slice(-2);}
function drawTables(){
  const query=$('table-search').value.trim();
  $('table-grid').replaceChildren(...tables.filter(table=>table.id.slice(-2).includes(query)).map(table=>{
    const button=action(table.label,()=>openTable(table),'table-button');
    button.dataset.state=table.tab?'occupied':'free';
    button.append(element('small',table.tab?'Ocupada':'Livre'));
    return button;
  }));
}
async function loadTables(){
  const updated=await api(base+'/mesas');
  if(JSON.stringify(updated)!==JSON.stringify(tables)){tables=updated;drawTables();}
}
function openTable(table){
  return perform(async()=>{
    const result=table.tab
      ?await api(base+'/comandas/'+table.tab)
      :await api(base+'/mesas/'+table.id+'/abrir',{});
    await showTab(result);
  });
}
async function showTab(result){
  current=result;
  const {tab}=result;
  $('room-tables').hidden=true;$('room-history').hidden=true;$('room-stock').hidden=true;$('room-tab').hidden=false;
  $('tab-title').textContent=tableName(tab.table_id)+' · '+(tab.closed_at?'Fechada':'Ocupada');
  await loadTables();
  if(!tab.closed_at)catalog=await api(base+'/catalogo');
  drawTab();
}
function drawRounds(detail){
  const section=element('section');
  section.append(heading('h3','Rodadas da comanda'));
  if(!detail.rounds.length)section.append(element('p','Nenhuma rodada enviada.','note'));
  for(const [index,round] of detail.rounds.entries()){
    const row=element('article',null,'room-round');
    row.append(heading('h4','Rodada '+(index+1)+' · '+round.id+' · '+round.actor));
    const list=element('ul');
    for(const item of round.items){
      const choice=[item.variant?.name,...item.addons.map(addon=>addon.name),item.note].filter(Boolean);
      list.append(element('li',item.qty+' × '+item.name+(choice.length?' · '+choice.join(' · '):'')));
    }
    row.append(list);
    if(round.status==='cancelado')row.append(element('p','Cancelada','note'));
    else {
      const jobs=element('div',null,'tools');
      for(const job of round.jobs){
        const label=stationNames[job.station]+(job.printed_at?' · impressão registrada':' · pendente de impressão');
        const ticket=link(label,'/via?id='+job.id);
        ticket.target='_blank';ticket.rel='noopener';
        jobs.append(ticket);
      }
      row.append(jobs);
      if(user.role!=='garcom'&&!detail.tab.closed_at&&!detail.paid){
        const returned=element('input');returned.type='checkbox';
        const condition=field('Itens voltaram ao estoque',returned);condition.className='room-returned';
        row.append(condition,action('Cancelar rodada',()=>perform(async()=>{
          if(!window.confirm('Cancelar a rodada '+round.id+'?'))return;
          await showTab(await api(base+'/comandas/'+detail.tab.id+'/cancelar',{order:round.id,returned:returned.checked}));
          status('Rodada cancelada.'+(returned.checked?' Estoque devolvido.':' A baixa foi mantida.'));
        })));
      }
    }
    section.append(row);
  }
  return section;
}
function drawPicker(detail){
  const tabId=detail.tab.id;
  const stored=draft(tabId);
  const area=element('section',null,'card room-orders');
  const search=element('input');search.type='search';search.placeholder='Ex. picanha, cerveja';
  const items=element('div');
  const summary=element('p',null,'note');
  let inFlight=false;
  const send=action(stored.key?'Reenviar mesma rodada':'Enviar rodada',()=>perform(async()=>{
    const lines=Object.values(stored.lines);
    if(!lines.length)return;
    stored.key??=crypto.randomUUID();
    saveDraft(tabId,stored);
    inFlight=true;render();
    try{
      const result=await api(base+'/comandas/'+tabId+'/rodadas',{key:stored.key,lines});
      drafts.delete(tabId);
      try{sessionStorage.removeItem('araras-rodada-'+tabId);}catch{}
      await showTab(result);
      status('Rodada enviada. Confira as vias pendentes por estação.');
    }catch(error){
      if(error.status&&error.status<500)stored.key=null;
      saveDraft(tabId,stored);
      throw error;
    }finally{inFlight=false;if(area.isConnected)render();}
  }),'primary');
  function render(){
    const normalize=value=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
    const query=normalize(search.value);
    const match=catalog.filter(product=>normalize(product.name).includes(query)).sort((a,b)=>b.sold-a.sold);
    items.replaceChildren(...match.map(product=>{
      const row=element('article',null,'room-order-item');
      const top=element('div',null,'tools');
      const line=stored.lines[product.id];
      const quantity=line?.qty||0;
      const controls=element('div',null,'qty');
      const change=amount=>{
        if(stored.key)return;
        if(amount)stored.lines[product.id]={...(line||{id:product.id,note:''}),qty:amount};
        else delete stored.lines[product.id];
        saveDraft(tabId,stored);
        render();
      };
      const minus=action('−',()=>change(quantity-1));
      minus.setAttribute('aria-label','Remover '+product.name);
      minus.disabled=!quantity||Boolean(stored.key);
      const plus=action('+',()=>change(quantity+1));
      plus.setAttribute('aria-label','Adicionar '+product.name);
      plus.disabled=Boolean(stored.key)||quantity>=Math.min(20,product.available);
      controls.append(minus,element('span',quantity),plus);
      if(product.image)top.append(productPhoto(product));
      top.append(element('strong',product.name),controls);
      row.append(top,element('small',money(product.cents)+' · '+stationNames[product.station]+' · '+(product.available?product.available+' disponíveis':'Esgotado'),'note'));
      if(line){
        const note=element('input');note.maxLength=140;note.value=line.note;note.disabled=Boolean(stored.key);
        note.oninput=()=>{line.note=note.value;saveDraft(tabId,stored);};
        row.append(field('Observação de '+product.name,note));
      }
      return row;
    }));
    const count=Object.values(stored.lines).reduce((sum,line)=>sum+line.qty,0);
    summary.textContent=stored.key?'Envio pendente de confirmação. Repita a mesma rodada.':count+' itens nesta rodada.';
    send.textContent=stored.key?'Reenviar mesma rodada':'Enviar rodada';
    send.disabled=inFlight||!count;
  }
  search.oninput=render;
  area.append(heading('h3','Nova rodada'),field('Buscar item',search),items,summary,send);
  render();
  return area;
}
function drawCash(detail){
  const {tab}=detail;
  const area=element('section',null,'card room-cash');
  const list=element('dl');
  for(const [label,value] of [['Total',detail.total],['Recebido',detail.paid],['Saldo',detail.due]]){
    const row=element('div');row.append(element('dt',label),element('dd',money(value)));list.append(row);
  }
  area.append(heading('h3','Pagamentos de teste'),list);
  if(detail.payments.length){
    const entries=element('ul');
    for(const entry of detail.payments)entries.append(element('li',methodNames[entry.method]+' · '+money(entry.cents)+' · '+entry.actor));
    area.append(entries);
  }
  if(tab.closed_at)return area;
  if(detail.due>0){
    const form=element('form');
    const amount=element('input');amount.inputMode='decimal';amount.required=true;amount.placeholder='Ex. 25,00';
    const method=options(Object.entries(methodNames));
    const submit=element('button','Registrar recebimento','primary');submit.type='submit';
    let pending;
    try{pending=JSON.parse(sessionStorage.getItem('araras-pagamento-'+tab.id));}catch{}
    if(pending){
      amount.value=(pending.cents/100).toFixed(2).replace('.',',');
      method.value=pending.method;submit.textContent='Conferir lançamento pendente';
    }
    form.onsubmit=event=>{
      event.preventDefault();
      perform(async()=>{
        const value=cents(amount.value);
        if(!Number.isSafeInteger(value)||value<1){status('Informe um valor válido.');return;}
        const data=pending||{cents:value,method:method.value,key:crypto.randomUUID()};
        pending=data;
        try{sessionStorage.setItem('araras-pagamento-'+tab.id,JSON.stringify(data));}catch{}
        amount.readOnly=method.disabled=true;submit.textContent='Conferir lançamento pendente';
        let result;
        try {result=await api(base+'/comandas/'+tab.id+'/pagamentos',data);}
        catch(error){
          if(error.status&&error.status<500){
            pending=null;amount.readOnly=method.disabled=false;submit.textContent='Registrar recebimento';
            try{sessionStorage.removeItem('araras-pagamento-'+tab.id);}catch{}
          }
          throw error;
        }
        try{sessionStorage.removeItem('araras-pagamento-'+tab.id);}catch{}
        await showTab(result);
        status(result.due?'Parcial registrado. A mesa continua ocupada.':'Total recebido. Confira e feche a comanda.');
      });
    };
    if(pending)amount.readOnly=method.disabled=true;
    form.append(field('Forma de pagamento',method),field('Valor recebido (R$)',amount),submit);
    area.append(form);
  }
  const close=action('Fechar comanda e liberar mesa',()=>perform(async()=>{
    await api(base+'/comandas/'+tab.id+'/fechar',{});
    await home();
    status(tableName(tab.table_id)+' liberada. Venda registrada no histórico.');
  }),'primary');
  close.disabled=detail.due!==0;
  area.append(close);
  return area;
}
function drawTab(){
  const grid=element('div',null,'room-grid');
  if(user.role==='garcom'&&!current.tab.closed_at)grid.append(drawPicker(current));
  if(user.role!=='garcom')grid.append(drawCash(current));
  const history=element('div',null,'card');
  history.append(drawRounds(current));
  grid.append(history);
  $('tab-contents').replaceChildren(grid);
}
async function showOnline(){
  const state=await api('/api/painel/loja');
  const titles={delivery:'Delivery',pickup:'Retirada'};
  $('room-channel-toggles').replaceChildren(...Object.entries(titles).map(([channel,title])=>action(
    (state.flags[channel]?'Fechar ':'Abrir ')+title,
    ()=>perform(async()=>{await api('/api/painel/loja',{channel,enabled:!state.flags[channel]});await showOnline();status(title+' atualizado.');})
  )));
  const queue=await api('/api/painel');
  $('room-queue').textContent='Pedidos novos ('+queue.filter(order=>order.status==='novo').length+') · Ver fila';
}
async function showHistory(){
  const closed=await api(base+'/historico');
  $('history-list').replaceChildren(...closed.map(row=>action(tableName(row.table_id)+' · '+new Date(row.closed_at).toLocaleString('pt-BR'),()=>perform(async()=>{
    await showTab(await api(base+'/comandas/'+row.id));
  }))));
  if(!closed.length)$('history-list').append(element('p','Nenhuma venda fechada.','note'));
}
async function showStock(){
  const inputs=element('form',null,'room-stock-form');
  const items=await api(base+'/catalogo');
  const sku=options(items.map(item=>[item.id,item.name+' · '+item.available]));
  const kind=options([['entrada','Entrada'],['perda','Perda'],['contagem','Contagem']]);
  const count=element('input');count.type='number';count.min='0';count.max='10000';count.required=true;
  const submit=element('button','Registrar ajuste');
  let pending;
  inputs.onsubmit=event=>{
    event.preventDefault();
    perform(async()=>{
      pending??={sku:sku.value,kind:kind.value,quantity:Number(count.value),key:crypto.randomUUID()};
      try{await api(base+'/estoque',pending);}catch(error){if(error.status&&error.status<500)pending=null;throw error;}
      await showStock();status('Ajuste registrado.');
    });
  };
  inputs.append(field('Produto',sku),field('Movimento',kind),field('Quantidade',count),submit);
  const history=element('ul');
  for(const entry of await api(base+'/estoque')){
    history.append(element('li',items.find(item=>item.id===entry.sku)?.name+' · '+entry.kind+' · '+entry.delta+' un. · '+entry.actor));
  }
  $('stock-controls').replaceChildren(inputs,history);
}
async function home(){
  current=null;
  $('room-tab').hidden=true;$('room-tables').hidden=false;
  $('room-online').hidden=$('room-history').hidden=user.role==='garcom';
  $('room-stock').hidden=true;
  await loadTables();
  if(user.role!=='garcom')await Promise.all([showOnline(),showHistory()]);
  if(user.role==='gestor'){
    await showStock();
    $('room-stock').hidden=false;
  }
}
async function ready(identity){
  user=identity;
  if(location.pathname!==paths[user.role])history.replaceState(null,'',paths[user.role]);
  $('room-title').textContent=({garcom:'Salão',caixa:'Caixa',gestor:'Gestão'})[user.role];
  $('identity').textContent=user.preview?user.name+' · Sem login':user.name+' · Conta de teste';
  $('room-login').hidden=true;$('room-app').hidden=false;
  $('room-nav').replaceChildren(action('Atualizar',()=>perform(async()=>{
    if(current){
      await showTab(await api(base+'/comandas/'+current.tab.id));
      status('Comanda atualizada.');
    } else await home();
  })));
  if(user.role!=='garcom')$('room-nav').prepend(link('Painel de pedidos','/painel'));
  if(!user.preview)$('room-nav').append(action('Sair',()=>perform(async()=>{await api(base+'/sair',{});location.reload();})));
  await home();
  const requested=new URLSearchParams(location.search).get('mesa');
  const table=tables.find(item=>item.id===requested&&item.tab);
  if(table&&user.role!=='garcom')await openTable(table);
  if(location.hash==='#room-history'&&user.role!=='garcom')$('room-history').scrollIntoView();
}
$('table-search').oninput=drawTables;
$('back-tables').onclick=()=>perform(home);
$('room-login').onsubmit=async event=>{
  event.preventDefault();
  const form=event.currentTarget;
  form.querySelector('button').disabled=true;
  try{await ready(await api(base+'/login',Object.fromEntries(new FormData(form))));}
  catch(error){$('login-status').textContent=error.message;}
  finally{form.querySelector('button').disabled=false;}
};
try{await ready(await api(base+'/sessao'));}
catch(error){
  if(!user)$('room-login').hidden=false;
  if(error.status!==401){
    if(user)status(error.message);
    else $('login-status').textContent=error.message;
  }
}
setInterval(()=>{
  if(user&&!current&&!busy&&!document.hidden){
    loadTables().catch(()=>{});
    if(user.role!=='garcom')showOnline().catch(()=>{});
  }
},5000);
