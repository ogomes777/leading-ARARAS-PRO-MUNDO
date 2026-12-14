const $=id=>document.getElementById(id);
const cash=cents=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents/100);
const words={novo:'Novo',preparo:'Em preparo',pronto:'Pronto',concluido:'Concluído',cancelado:'Cancelado'};
const next={novo:'preparo',preparo:'pronto',pronto:'concluido'};
const action={novo:'Aceitar pedido',preparo:'Marcar pronto',pronto:'Concluir pedido'};
const queue=$('queue'), history=$('history'), note=$('message');
let orders=[],lastVersion='',busy=false;
function el(tag,text,cls){const node=document.createElement(tag);if(text!=null)node.textContent=text;if(cls)node.className=cls;return node;}
function draw(){
  const mode=$('filter').value;
  const visible=orders.filter(o=>!mode||o.details.mode===mode);
  function drawOrder(o){
    const {id,status,details:d}=o;
    const card=el('article',null,'card');
    card.append(el('p',({delivery:'DELIVERY',pickup:'RETIRADA',table:'MESA',counter:'BALCÃO'})[d.mode],'kicker'),el('h3',id+' · '+words[status]),el('p',d.destination,'note'));
    if(d.minutes)card.append(el('p','Prazo informado: '+d.minutes.join(' a ')+' min','note'));
    const list=el('ul');
    for(const item of d.items){
      const options=[item.variant?.name,...(item.addons||[]).map(addon=>addon.name),item.note].filter(Boolean);
      list.append(el('li',item.qty+' × '+item.name+(options.length?' · '+options.join(', '):'')));
    }
    card.append(list,el('p','Total de teste: '+cash(d.total)+' · Sem pagamento'));
    const ticket=el('a','Via de cozinha ↗');ticket.href='/ticket?id='+encodeURIComponent(id);ticket.target='_blank';ticket.rel='noopener';
    const controls=el('div',null,'tools');card.append(controls);
    if(status!=='cancelado')controls.append(ticket);
    if(action[status]){
      const go=el('button',action[status]);go.type='button';
      go.setAttribute('aria-label',action[status]+' '+id);
      const advance=async(newStatus)=>{
        if(busy)return;busy=true;go.disabled=true;
        try{
          const r=await fetch('/api/painel/'+encodeURIComponent(id),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:newStatus})});
          const data=await r.json();if(!r.ok)throw Error(data.error);
          note.textContent=id+': '+words[data.status]+'.';await load(true);
        }catch(e){note.textContent=e.message;await load(true);}
        finally{busy=false;if(go.isConnected)go.disabled=false;}
      };
      go.onclick=()=>advance(next[status]);controls.append(go);
      if(['novo','preparo'].includes(status)){
        const cancel=el('button','Cancelar teste');cancel.type='button';
        cancel.setAttribute('aria-label','Cancelar teste '+id);
        cancel.onclick=()=>{if(window.confirm('Cancelar '+id+' e devolver as porções ao estoque?'))advance('cancelado');};
        controls.append(cancel);
      }
    }
    return card;
  }
  const active=visible.filter(order=>['novo','preparo'].includes(order.status));
  const closed=visible.filter(order=>!active.includes(order));
  queue.replaceChildren(...(active.length?active.map(drawOrder):[el('p','Nenhum pedido aguardando preparo.','note')]));
  history.replaceChildren(...(closed.length?closed.map(drawOrder):[el('p','Nenhum pedido pronto ou encerrado.','note')]));
}
async function load(force=false){
  if(busy&&!force)return;
  try{
    const r=await fetch('/api/painel');
    if(!r.ok)throw Error('Não foi possível carregar a fila da equipe.');
    const version=await r.text();
    if(force||version!==lastVersion){
      const updated=JSON.parse(version);
      const arrived=lastVersion&&updated.some(order=>order.status==='novo'&&!orders.some(old=>old.id===order.id));
      orders=updated;lastVersion=version;draw();
      if(arrived)note.textContent='Novo pedido na fila.';
      const stock=await fetch('/api/painel/estoque');
      if(stock.ok)$('stockItems').textContent=(await stock.json()).map(x=>x.name+': '+x.available).join(' · ');
    }
  }catch(e){note.textContent=e.message;}
}
$('filter').addEventListener('change',draw);
$('refresh').onclick=()=>load(true);
const toggles={delivery:$('storeToggle'),pickup:$('pickupToggle')}, storeState=$('storeState');let store;
async function loadStore(){
 const r=await fetch('/api/painel/loja');if(!r.ok)throw Error('Não foi possível ler o status.');
 store=await r.json();
 const labels={delivery:'Delivery',pickup:'Retirada'};
 storeState.textContent=Object.entries(labels).map(([mode,label])=>label+': '+(store.channels[mode]?'aberto':store.flags[mode]?'fora do horário':'fechado')).join(' · ');
 for(const [mode,btn] of Object.entries(toggles)){btn.textContent=(store.flags[mode]?'Fechar ':'Abrir ')+labels[mode].toLowerCase();btn.disabled=false;}
}
for(const [mode,btn] of Object.entries(toggles))btn.onclick=async()=>{
 btn.disabled=true;
 try{const r=await fetch('/api/painel/loja',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({channel:mode,enabled:!store.flags[mode]})});if(!r.ok)throw Error('Não foi possível mudar o status.');await loadStore();}
 catch(e){storeState.textContent=e.message;btn.disabled=false;}
};
await loadStore().catch(e=>storeState.textContent=e.message);
await load(true);
setInterval(()=>loadStore().catch(()=>{}),5000);
setInterval(()=>load(),3500);
