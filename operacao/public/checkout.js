const $=id=>document.getElementById(id);
const form=$('order'), send=$('send'), status=$('message');
const cash=cents=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents/100);
const counts=new Map();
const pdv=document.body.hasAttribute('data-pdv');
let catalog=[],zones={},cards={},pending=false,channels={},key=crypto.randomUUID();
const refs=new Map();
const mode=()=>form.elements.mode.value;
const change=()=>{key=crypto.randomUUID();status.textContent='';draw();};
function el(tag,text,cls){const node=document.createElement(tag);if(text!=null)node.textContent=text;if(cls)node.className=cls;return node;}
function setup(){
  const menu=$('menu');
  for(const p of catalog){
    const controls=el('div',null,'qty');
    const sub=el('button','−'), qty=el('span','0'), add=el('button','+');
    sub.type=add.type='button';
    sub.setAttribute('aria-label','Remover '+p.name);add.setAttribute('aria-label','Adicionar '+p.name);
    for(const [button,delta] of [[sub,-1],[add,1]])button.addEventListener('click',()=>{counts.set(p.id,Math.max(0,Math.min(20,(counts.get(p.id)||0)+delta)));change();});
    refs.set(p.id,{add,sub,qty});controls.append(sub,qty,add);
    const info=el('div');info.append(el('h3',p.name),el('p',p.note,'note'),el('strong',cash(p.cents)),el('p',p.available+' disponíveis no início do pedido','note'));
    const row=el('article',null,'item');
    if(p.image){
      const photo=el('img',null,'room-photo');
      photo.src='/'+p.image;
      photo.alt='';
      info.prepend(photo);
    }
    row.append(info,controls);menu.append(row);
  }
  const select=$('zone');
  const prompt=new Option(pdv?'Selecione a comanda':'Selecione uma zona', '',true,true);prompt.disabled=true;select.add(prompt);
  if(pdv)for(const [id,name] of Object.entries(cards))select.add(new Option(name+' · '+id,id));
  else for(const [id,z] of Object.entries(zones))select.add(new Option(z.name+' · '+cash(z.cents),id));
  draw();
}
function draw(){
  const lines=catalog.filter(p=>counts.get(p.id)>0);
  $('review').replaceChildren(...(lines.length?lines.map(p=>el('p',counts.get(p.id)+' × '+p.name,'note')):[el('p','O carrinho está vazio.','note')]));
  for(const [id,r] of refs){const n=counts.get(id)||0;r.qty.textContent=n;r.sub.disabled=pending||n===0;r.add.disabled=pending||n>=Math.min(20,catalog.find(p=>p.id===id).available);}
  const needsPlace=['delivery','table'].includes(mode());
  $('zones').hidden=!needsPlace;
  $('zone').required=needsPlace;
  $('zone').disabled=!needsPlace||pending;
  for(const radio of form.querySelectorAll('[name="mode"]'))radio.disabled=pending;
  const sub=lines.reduce((sum,p)=>sum+counts.get(p.id)*p.cents,0);
  const fee=mode()==='delivery' && sub && zones[$('zone').value] ? zones[$('zone').value].cents : 0;
  $('subtotal').textContent=cash(sub);$('fee').textContent=cash(fee);$('total').textContent=cash(sub+fee);
  send.disabled=pending || !sub || (!pdv && !channels[mode()]);
  if (!pdv) { let note=$('openState'); if(!note){note=el('p',null,'note');note.id='openState';note.setAttribute('role','status');send.before(note);} note.textContent=channels[mode()]?'':'Pedidos online fechados no momento.'; }
}
form.addEventListener('change',change);
form.addEventListener('submit',async e=>{
  e.preventDefault();if(pending||send.disabled)return;
  const input={key,mode:mode(),zone:$('zone').value,card:pdv?$('zone').value:null,lines:catalog.filter(p=>counts.get(p.id)>0).map(p=>({id:p.id,qty:counts.get(p.id)}))};
  pending=true;draw();status.textContent='Enviando ao painel de teste…';
  try{
    const r=await fetch(pdv?'/api/pdv':'/api/pedidos',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});
    const data=await r.json();if(!r.ok)throw Error(data.error);
    counts.clear();key=crypto.randomUUID();
    for(const row of input.lines){const p=catalog.find(p=>p.id===row.id);if(p)p.available=Math.max(0,p.available-row.qty);}
    status.textContent='Pedido de teste '+data.id+' enviado ao painel. Total: '+cash(data.total)+'. Nenhuma cobrança feita.';
  }catch(e){status.textContent=e.message||'Falha ao enviar. Tente novamente.';}
  finally{pending=false;draw();}
});
try{const r=await fetch('/api/catalogo');if(!r.ok)throw Error();({catalog,zones,cards,channels}=await r.json());setup();}
catch{status.textContent='O cardápio de teste não carregou. Atualize a página.';}

if(!pdv)setInterval(async()=>{try{const r=await fetch('/api/status');if(r.ok){const data=await r.json();if(JSON.stringify(channels)!==JSON.stringify(data.channels)){channels=data.channels;draw();}}}catch{}},5000);
