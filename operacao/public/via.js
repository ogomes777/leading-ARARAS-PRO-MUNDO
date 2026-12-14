const by=id=>document.getElementById(id);
const url='/api/salao/vias/'+encodeURIComponent(new URLSearchParams(location.search).get('id')||'');
const print=by('via-imprimir'), confirm=by('via-confirmar'), status=by('via-status');
let job, key, busy=false;
async function request(input){
  const response=await fetch(url,input?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}:{cache:'no-store'});
  const data=await response.json();
  if(!response.ok)throw Error(data.error);
  return data;
}
function show(){
  const details=by('via-detalhes');
  const lines=[job.station+' · '+job.table,job.order+' · '+job.waiter,
    ...job.items.map(item=>item.qty+' × '+item.name+' '+[item.variant?.name,...item.addons.map(extra=>extra.name),item.note].filter(Boolean).join(' · ')),
    ...(job.reprints?['Reimpressão '+job.reprints]:[])];
  details.replaceChildren(...lines.map(line=>{const p=document.createElement('p');p.textContent=line;return p;}));
  print.textContent=job.printedAt?'Registrar e imprimir nova via':'Imprimir via';
  print.disabled=busy;
  confirm.disabled=busy||Boolean(job.printedAt);
}
async function update(kind){
  if(busy)return;
  key??=crypto.randomUUID();
  busy=true;show();
  try{
    job=await request({key,kind});
    key=null;
    show();
    if(kind==='reimpressao')window.print();
    status.textContent=kind==='confirmacao'?'Impressão simulada registrada.':'Reimpressão registrada.';
  }catch(error){status.textContent=error.message;}
  finally{busy=false;show();}
}
print.onclick=()=>job.printedAt?update('reimpressao'):window.print();
confirm.onclick=()=>update('confirmacao');
try{job=await request();show();}catch(error){status.textContent=error.message;}
