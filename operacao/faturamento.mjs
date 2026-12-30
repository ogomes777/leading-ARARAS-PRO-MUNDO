const calendar = new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Sao_Paulo'});

export const localDay=value=>calendar.format(new Date(value));

export function salesReport(orders, now = new Date()){
  const today=calendar.format(now);
  const months=Array.from({length:12},(_,index)=>{
    const date=new Date(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7))-12+index,1));
    return date.toISOString().slice(0,7);
  });
  const daily=new Map();
  for(const order of orders){
    const {mode,items,subtotal,fee,total}=order.details;
    if(order.status==='cancelado')continue;
    const closed=order.history.find(event=>event.status==='concluido');
    if(mode!=='table'&&!closed)continue;
    const day=localDay(mode==='table'?order.createdAt:closed.at);
    if(!months.includes(day.slice(0,7)))continue;
    const key=day+mode;
    if(!daily.has(key))daily.set(key,{day,mode,total:0,subtotal:0,fee:0,count:0,products:{}});
    const entry=daily.get(key);
    entry.total+=total;
    entry.subtotal+=subtotal;
    entry.fee+=fee;
    entry.count++;
    for(const item of items){
      if(item.gift)continue;
      entry.products[item.id]=(entry.products[item.id]||0)+item.qty;
    }
  }
  return {today,months,daily:[...daily.values()]};
}
