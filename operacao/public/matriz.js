const by=id=>document.getElementById(id);
const el=(tag,text,cls)=>{
  const node=document.createElement(tag);
  node.textContent=text;
  if(cls)node.className=cls;
  return node;
};
const time=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'medium',timeZone:'America/Sao_Paulo'});
let units=[],loading=false;
function metric(label,value){
  const cell=el('div','');
  cell.append(el('span',label),el('strong',value));
  return cell;
}
function render(){
  const count=state=>units.filter(unit=>unit.state===state).length;
  by('summary').replaceChildren(metric('Estabelecimentos',units.length),metric('Conectados',count('Conectada')),
    metric('Sem sinal',count('Sem sinal')),metric('Pausados',count('Pausada')));
  const selected=by('filter').value;
  const filtered=units.filter(unit=>!selected||unit.state===selected);
  by('units').replaceChildren(...filtered.map(unit=>{
    const card=el('article','');
    const heading=el('div','','toolbar');
    const title=el('div','');
    title.append(el('h3',unit.name),el('span',unit.city+(unit.demo?' · Simulação':'')));
    const status=el('strong',unit.state,'connection');
    status.dataset.state=unit.state;
    heading.append(title,status);
    card.append(heading);
    const now=unit.state==='Conectada';
    if(now){
      const channels=el('div','','channels');
      channels.append(el('span','Delivery '+(unit.delivery?'aberto':'fechado')),
        el('span','Retirada '+(unit.pickup?'aberta':'fechada')));
      card.append(channels);
      if(unit.operations){
        const stats=el('div','','metrics');
        stats.append(metric('Pedidos ativos',unit.operations.orders),metric('Mesas ocupadas',unit.operations.tables),
          metric('Reservas hoje',unit.operations.reservations));
        card.append(stats);
      }
    }
    card.append(el('small',unit.seen?'Último sinal · '+time.format(unit.seen):'Aguardando a primeira conexão.'));
    return card;
  }));
  if(!filtered.length)by('units').append(el('p','Nenhum estabelecimento nesse filtro.'));
}
async function load(){
  if(loading)return;
  loading=true;
  try{
    const result=await fetch('/api/matriz',{cache:'no-store',signal:AbortSignal.timeout(5000)});
    if(!result.ok)throw Error();
    units=await result.json();
    by('status').textContent='';
    render();
  }catch{
    by('status').textContent='A matriz está indisponível. Os dados abaixo são da última consulta.';
  }finally{loading=false;}
}
by('filter').onchange=render;
by('refresh').onclick=load;
load();
setInterval(load,5000);
