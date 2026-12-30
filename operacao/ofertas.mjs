import {comboGifts} from '../combos.js';
const presets = [
  {id:'parme-coca',type:'Combos',name:'Parmegiana Araras + Coca-Cola',
    description:'Ganhe 1 Coca-Cola de 200 ml por parmegiana, na entrega ou na retirada.',
    requires:[['parme-frango','parme-alcatra','parme-tilapia','parme-mignon']],
    gift:'coca-200ml-brinde',units:1,perUnit:true,always:true},
  {id:'frete-gratis', type:'Promoções', name:'Entrega por conta da casa',
    description:'O Araras leva até você. Frete grátis nas áreas atendidas.', image:'assets/menu-acervo/entrega-gratis.png', freeDelivery:true},
  {id:'linguica-coca', type:'Promoções', name:'Linguiça Mineira + Coca-Cola',
    description:'Na compra da Linguiça Mineira, ganhe 1 Coca-Cola de 200 ml.',
    requires:[['linguica']], gift:'coca-200ml-brinde', units:1},
  {id:'picanha-coca', type:'Combos', name:'Picanha do Araras + Coca-Cola e dadinhos',
    description:'Ganhe uma Coca-Cola de 2 litros e uma porção de dadinhos de bacon.',
    requires:[['picanha']],gift:'coca-2l-brinde',units:1,extra:'dadinho-bacon-brinde'},
  {id:'bolinho-croquete', type:'Combos', name:'Bolinho Quatro Queijos + croquete',
    description:'Na compra de 1 porção de bolinho e 1 de croquete, ganhe 3 garrafinhas de Coca-Cola de 200 ml.',
    requires:[['bolinho'],['croquete-costela','porcao-croquete-de-carne-seca','porcao-croquete-de-file-mignon']],
    gift:'coca-200ml-brinde',units:3}
];

export function offers(db, stock, available, paused, fail, custom) {
  if(!custom){
    stock.set('dadinho-bacon-brinde',{id:'dadinho-bacon-brinde',name:'Dadinho de bacon · Porção de cortesia',group:'Brindes',stock:20,image:'assets/menu-acervo/dadinho-de-bacon.png'});
    for(const [id,size,file,initial] of [['coca-200ml-brinde','200 ml','200ml',60],['coca-2l-brinde','2 L','2l',10]]){
      for(const flavor of ['original','zero']){
        const zero=flavor==='zero';
        const sku=zero?id.replace('coca-','coca-zero-'):id;
        stock.set(sku,{id:sku,name:'Coca-Cola '+(zero?'Zero ':'')+size+' · Brinde',
          group:'Brindes',stock:initial,flavor,image:'assets/menu-acervo/coca-cola-'+(zero?'zero-':'')+file+'.png'});
      }
    }
  }
  db.exec(`CREATE TABLE IF NOT EXISTS delivery_offers (
    id TEXT PRIMARY KEY, enabled INTEGER NOT NULL CHECK(enabled IN (0,1)), actor TEXT NOT NULL, changed_at TEXT NOT NULL
  )`);
  if(!custom){
    const defaultOffer=db.prepare("INSERT OR IGNORE INTO delivery_offers VALUES (?,1,'piloto',?)");
    for(const id of ['parme-coca','bolinho-croquete','picanha-coca'])defaultOffer.run(id,new Date().toISOString());
  }
  const settings=db.prepare('SELECT id,enabled FROM delivery_offers');
  const rules=custom?[]:presets;
  function list(){
    const enabled=new Set(settings.all().filter(row=>row.enabled).map(row=>row.id));
    return rules.map(rule=>{
      const options=rule.gift?[rule.gift,rule.gift.replace('coca-','coca-zero-')].map(id=>{
        const {flavor,name,image}=stock.get(id);
        return {id,flavor,name,image,balance:available(id)};
      }):[];
      const extra=rule.extra?{id:rule.extra,name:stock.get(rule.extra).name,image:stock.get(rule.extra).image,balance:available(rule.extra)}:null;
      const eligible=(!extra||extra.balance>=1)&&(!rule.gift||options.some(option=>option.balance>=rule.units))&&
        (!rule.requires||rule.requires.every(group=>group.some(id=>stock.has(id)&&!stock.get(id).pending&&available(id)>0&&!paused.get(id))));
      return {...rule,enabled:enabled.has(rule.id),eligible,options,extra};
    });
  }
  function toggle({id,enabled},actor){
    if(typeof enabled!=='boolean'||!rules.some(rule=>rule.id===id))throw fail(400,'Oferta inválida.');
    db.prepare('INSERT OR REPLACE INTO delivery_offers VALUES (?,?,?,?)').run(id,Number(enabled),actor,new Date().toISOString());
    return {id,enabled};
  }
  function apply(details,quantities,choices={}){
    const current=list();
    if(!choices||typeof choices!=='object'||Array.isArray(choices)||Object.entries(choices).some(([id,flavor])=>
      !rules.some(rule=>rule.id===id&&rule.gift)||!['original','zero'].includes(flavor)))throw fail(400,'Escolha Coca-Cola Original ou Zero.');
    if(details.mode==='delivery'&&current.some(rule=>rule.enabled&&rule.freeDelivery)){
      details.fee=0;
      details.total=details.subtotal;
      details.freeDelivery=true;
    }
    for(const {offer,selected,qty} of comboGifts(current,details.mode,id=>quantities.get(id)||0,choices)){
      quantities.set(selected.id,(quantities.get(selected.id)||0)+qty);
      if(offer.extra){
        const {id,name}=offer.extra;
        quantities.set(id,1);
        details.items.push({id,name,qty:1,cents:0,variant:null,addons:[],gift:offer.id});
      }
      details.items.push({id:selected.id,name:selected.name,qty,cents:0,variant:null,addons:[],gift:offer.id});
    }
  }
  return {list,toggle,apply,images:rules.map(rule=>rule.image).filter(Boolean)};
}
