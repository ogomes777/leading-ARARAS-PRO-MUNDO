import {localDay} from './faturamento.mjs';

const categories=['Compras','Equipe','Pró-labore','Aluguel','Energia','Impostos','Outras'];
const normalize=value=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
const initialNames=['Flávio','Marcela','Siqueira','Pedro Masson','Gustavo','Grazi','Bin'];
const amount=value=>Number.isSafeInteger(value)&&value>0&&value<=100000000;
const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&
  Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;

export function management({db,fail,orderKey,sign,room,stock,custom}){
  db.exec(`CREATE TABLE IF NOT EXISTS team_members (id INTEGER PRIMARY KEY,name TEXT NOT NULL, alias TEXT UNIQUE);
    CREATE TABLE IF NOT EXISTS management_ledger (
      id TEXT PRIMARY KEY, signature TEXT NOT NULL, kind TEXT NOT NULL, person INTEGER REFERENCES team_members(id),
      description TEXT NOT NULL, cents INTEGER NOT NULL CHECK(cents>0), sku TEXT, quantity INTEGER,
      due TEXT, category TEXT, order_id TEXT UNIQUE, created_at TEXT NOT NULL, actor TEXT NOT NULL,
      paid_at TEXT, paid_by TEXT, reversed_at TEXT, reversed_by TEXT
    );`);
  const register=db.prepare('INSERT OR IGNORE INTO team_members(name,alias) VALUES (?,?)');
  if(!custom)for(const name of initialNames)register.run(name,normalize(name));
  const team=db.prepare('SELECT id,name FROM team_members ORDER BY name');
  const ledger=db.prepare(`SELECT id,kind,person,description,cents,sku,quantity,due,category,order_id,
    created_at,actor,paid_at,paid_by,reversed_at,reversed_by FROM management_ledger ORDER BY rowid DESC`);
  const one=db.prepare('SELECT * FROM management_ledger WHERE id=?');
  const insert=db.prepare(`INSERT INTO management_ledger
    (id,signature,kind,person,description,cents,sku,quantity,due,category,order_id,created_at,actor,paid_at,paid_by)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const balance=db.prepare(`SELECT COALESCE(SUM(CASE WHEN kind='consumo' THEN cents ELSE -cents END),0) AS cents
    FROM management_ledger WHERE person=? AND reversed_at IS NULL`);
  const receipts=db.prepare('SELECT created_at,cents FROM tab_payments');
  function snapshot(sales,orders){
    const entries=ledger.all();
    const members=team.all().map(member=>({...member,balance:balance.get(member.id).cents}));
    const months=sales.months.map(month=>{
      const totals={month,delivery:0,pickup:0,table:0,counter:0,received:0,paid:0,proLabore:0,staffReceived:0};
      for(const day of sales.daily)if(day.day.startsWith(month))totals[day.mode]+=day.total;
      return totals;
    });
    const period=date=>months.find(row=>row.month===localDay(date).slice(0,7));
    for(const payment of receipts.all()){
      const row=period(payment.created_at);
      if(row)row.received+=payment.cents;
    }
    for(const entry of entries){
      if(entry.reversed_at||!entry.paid_at)continue;
      const row=period(entry.paid_at);
      if(!row)continue;
      if(entry.kind==='conta'){
        row.paid+=entry.cents;
        if(entry.category==='Pró-labore')row.proLabore+=entry.cents;
      }else if(entry.kind==='acerto')row.staffReceived+=entry.cents;
      else if(entry.kind==='recebimento')row.received+=entry.cents;
    }
    for(const row of months){
      row.gross=row.delivery+row.pickup+row.table+row.counter;
      row.net=row.received+row.staffReceived-row.paid;
    }
    const collected=new Set(entries.filter(item=>item.kind==='recebimento').map(item=>item.order_id));
    const uncollected=orders.filter(order=>order.status==='concluido'&&order.details.mode!=='table'&&!collected.has(order.id))
      .map(order=>({id:order.id,mode:order.details.mode,cents:order.details.total,date:order.history.at(-1).at}));
    return {entries,members,months,uncollected,categories};
  }
  function write(input,actor,orders){
    const {action,id}=input;
    const now=new Date().toISOString();
    if(action==='cadastrar'){
      const name=typeof input.name==='string'?input.name.trim():'';
      if(name.length<2||name.length>60||!/[a-z]/.test(normalize(name)))throw fail(400,'Confira o nome do funcionário.');
      if(!register.run(name,normalize(name)).changes)throw fail(409,'Esse funcionário já está cadastrado.');
      return {name};
    }
    if(action==='pagar'||action==='estornar'){
      const row=one.get(id);
      if(!row)throw fail(404,'Lançamento não encontrado.');
      if(action==='pagar'){
        if(row.kind!=='conta'||row.reversed_at)throw fail(409,'Essa conta não pode ser paga.');
        if(!row.paid_at)db.prepare('UPDATE management_ledger SET paid_at=?,paid_by=? WHERE id=?').run(now,actor,id);
      }else{
        if(row.kind!=='consumo'||row.reversed_at||balance.get(row.person).cents<row.cents)throw fail(409,'Confira o saldo antes de estornar.');
        room.movement({key:orderKey(input.key),sku:row.sku,kind:'entrada',quantity:row.quantity},{id:actor},stock);
        db.prepare('UPDATE management_ledger SET reversed_at=?,reversed_by=? WHERE id=?').run(now,actor,id);
      }
      return {id};
    }
    const key=orderKey(input.key);
    const signature=sign([actor,input]);
    const existing=one.get(key);
    if(existing){
      if(existing.signature!==signature)throw fail(409,'Já existe outro lançamento com esse identificador.');
      return {id:key,cents:existing.cents,description:existing.description};
    }
    let {cents}=input;
    let person=null,description='',sku=null,quantity=null,due=null,category=null,order=null,paid=false;
    if(action==='consumo'||action==='acerto'){
      const member=team.all().find(employee=>employee.id===input.person);
      if(!member)throw fail(400,'Escolha um funcionário cadastrado.');
      person=member.id;
      if(action==='consumo'){
        const item=stock.get(input.sku);
        quantity=input.quantity;
        if(!item||item.pending||!item.cents||!Number.isInteger(quantity)||quantity<1||quantity>20)throw fail(400,'Escolha um produto e até 20 unidades.');
        sku=item.id;
        description=item.displayName||item.name;
        cents=item.cents*quantity;
        room.movement({key,sku,kind:'consumo',quantity},{id:actor},stock);
      }else{
        if(!amount(cents)||cents>balance.get(person).cents)throw fail(400,'Confira o valor e o saldo do funcionário.');
        description='Acerto de '+member.name;
        paid=true;
      }
    }else if(action==='conta'){
      description=typeof input.description==='string'?input.description.trim():'';
      category=input.category;
      due=input.due;
      if(!description||description.length>100||!amount(cents)||!validDate(due)||!categories.includes(category)||typeof input.paid!=='boolean')
        throw fail(400,'Confira a descrição, o valor, a categoria e o vencimento.');
      paid=input.paid;
    }else if(action==='recebimento'){
      const sale=orders.find(item=>item.id===input.order&&item.status==='concluido'&&item.details.mode!=='table');
      if(!sale||db.prepare('SELECT 1 FROM management_ledger WHERE order_id=?').get(sale.id))throw fail(409,'Confira se o pedido já foi recebido.');
      order=sale.id;
      cents=sale.details.total;
      description='Recebimento · '+sale.id;
      paid=true;
    }else throw fail(400,'Selecione uma operação.');
    insert.run(key,signature,action,person,description,cents,sku,quantity,due,category,order,now,actor,paid?now:null,paid?actor:null);
    return {id:key,cents,description};
  }
  return {snapshot,write};
}
