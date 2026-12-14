const area=document.getElementById('ticketContent'), button=document.getElementById('printTicket');
const id=new URLSearchParams(location.search).get('id');
try{
  if(!/^AR-\d{4,}$/.test(id||''))throw Error('Pedido inválido.');
  const r=await fetch('/api/painel/'+id);
  if(!r.ok)throw Error('Pedido indisponível.');
  const o=await r.json();
  if(o.status==='cancelado')throw Error('Não imprima: pedido cancelado.');
  for(const text of [o.id+' · '+o.details.destination,new Date(o.createdAt).toLocaleString('pt-BR'),...o.details.items.map(p=>p.qty+' × '+p.name)]){
    const p=document.createElement('p');p.textContent=text;area.append(p);
  }
  button.disabled=false;button.onclick=()=>window.print();
}catch(e){area.textContent=e.message;}
