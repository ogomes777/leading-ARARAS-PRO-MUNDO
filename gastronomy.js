import data from './cardapio-araras.js?v=casarao';

(()=>{
'use strict';
const root=document.getElementById('ar-hvh'),journey=document.getElementById('sabores');if(!root||!journey)return;
const experienceSection=document.getElementById('experiencias-araras');
const {catalog,menu}=data,$=s=>root.querySelector(s),screen=$('.screen'),track=$('.horizontal'),vertical=$('.vertical'),rail=experienceSection.querySelector('.feature-rail'),sketch=$('.sketch'),drinkLayer=$('.drinks'),video=$('video'),dialog=experienceSection.querySelector('.album-dialog'),menuSection=document.getElementById('cardapio');
const dishesByName=new Map(catalog.map(item=>[item.name,item]));
const foods=data.foods.map(name=>dishesByName.get(name));
const drinksByName=new Map(Object.values(menu).flat().map(item=>[item.name,item]));
const drinks=data.drinks.map(name=>drinksByName.get(name));
const albumOrder=[...foods,...catalog.filter(item=>!data.foods.includes(item.name))];
const angleDishes=['Traíra Desossada','Picanha do Araras','Linguiça Mineira','Panceta Romeu e Julieta','Bolinho 4 Queijos'].map(name=>dishesByName.get(name));
const eventDrinks=Object.entries(menu).filter(([name])=>name.startsWith('Drinks ')).flatMap(([,items])=>items)
 .map(item=>item.src?item:{...item,...(item.variants?.[0]||{}),name:item.name});
const openDrinks=eventDrinks.map(drink=>({...drink,name:'Open · '+drink.name,unlimited:true}));
const eventCatalog=[...catalog,...eventDrinks,...openDrinks];
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches,clamp=v=>Math.max(0,Math.min(1,v)),ease=v=>{v=clamp(v);return v*v*(3-2*v)};
let p=0,target=0,width=1,height=1,hMax=1,vMax=1,origin=0,distance=12000,active=false,frame=0,last=0,selected=0;const cuts=[],vCuts=[],panels=[];let hChildren=[],vChildren=[],segments=[];
let drawing=false;
const drawingStart=.44, drawingReady=.495, drinksStart=.59;
const drawingFrame=2;
const facadeAnchor=journey.querySelector('#fachada');
const bombomAnchor=document.createElement('span');
bombomAnchor.id='bombom';
bombomAnchor.className='gastro-anchor';
bombomAnchor.setAttribute('aria-hidden','true');
facadeAnchor.before(bombomAnchor);
const text=(tag,value,cls)=>{const el=document.createElement(tag);el.textContent=value;if(cls)el.className=cls;return el};
function loadPhoto(img,item,sizes='100vw'){
 if(item.srcset){img.sizes=sizes;img.srcset=item.srcset}
 img.src=item.src;
}
function photo(item,small=false,defer=false){
 const img=document.createElement('img');
 img.alt=item.name;
 img.width=item.width||1672;
 img.height=item.height||941;
 img.loading='lazy';
 img.decoding='async';
 img.draggable=false;
 if(defer)return img;
 if(small)img.src=item.thumb||item.src;
 else loadPhoto(img,item);
 return img;
}
const pendingPictures=new WeakMap();
function picture(item){
 const el=document.createElement('section');
 el.className='picture';
 el.setAttribute('aria-label',item.name);
 const img=photo(item,false,!reduced);
 if(!reduced)pendingPictures.set(el,{img,item});
 el.append(img);
 return el;
}
function preparePicture(el){
 const pending=pendingPictures.get(el);
 if(!pending)return;
 pendingPictures.delete(el);
 pending.img.loading='eager';
 loadPhoto(pending.img,pending.item);
}
function reveal(el,value){
 el.setAttribute('aria-label',value);
 const letters=[];
 value.split(/\s+/).forEach((word,i)=>{
  if(i)el.append(' ');
  const group=document.createElement('span');
  group.className='word';
  group.setAttribute('aria-hidden','true');
  for(const char of word){const span=text('span',char,'letter');group.append(span);letters.push(span)}
  el.append(group);
 });
 return letters;
}
function story(item,category){
 const copy=document.createElement('div');
 const title=document.createElement('h3');
 const body=document.createElement('p');
 const letters=[...reveal(title,item.name),...reveal(body,item.story||'')];
 copy.append(text('p',category,'kicker'),title,body);
 if(item.seal)copy.append(text('span','CANASTRA','seal'));
 return {copy,letters,start:0,last:0};
}
for(const dish of foods){
 track.append(picture(dish));
 if(!reduced&&dish===foods.at(-1))break;
 const el=document.createElement('section');
 el.className='cut';
 const copy=story(dish,dish.category);
 el.append(copy.copy);
 track.append(el);
 cuts.push({...copy,el});
}
for(const drink of drinks){
 const el=document.createElement('section');
 el.className='drink-scene';
 el.classList.toggle('drink-scene-text',!drink.src);
 const category=Object.entries(menu).find(([,items])=>items.includes(drink))[0];
 const copy=story(drink,drink.label||category);
 if(drink.src){
  const stage=document.createElement('div');
  stage.className='drink-cutout';
  const img=photo(drink,false,!reduced);
  if(!reduced)pendingPictures.set(el,{img,item:drink});
  stage.append(img);
  el.append(stage);
 }
 el.append(copy.copy);
 vertical.append(el);
 vCuts.push({...copy,el});
}
const tableSelection=new Map();
const actions=['Veja cada ângulo','Bartender Araras'];
const featureHeadings=['Veja cada <em>ângulo.</em>','Bartender <em>Araras.</em>'];

function button(label,handler,cls='ag-action'){
 const el=text('button',label,cls);
 el.type='button';
 el.addEventListener('click',handler);
 return el;
}

function tile(item,index,callback){
 const el=button('',()=>callback(index),'ag-tile');
 el.dataset.index=index;
 if(item.src){
  const image=photo(item,true);
  image.alt='';
  el.append(image);
 }
 el.append(text('span',item.name));
 return el;
}

function updateSelection(){
 rail.querySelectorAll('.ag-tile[data-index]').forEach(el=>{
  const index=+el.dataset.index;
  const active=el.closest('.table-builder')?tableSelection.has(index):index===selected;
  el.setAttribute('aria-pressed',String(active));
 });
}

function openAlbum(items,choose,label){
 dialog.querySelector('.dialog-album').replaceChildren(...items.map(item=>{
  const index=eventCatalog.indexOf(item);
  const el=tile(item,index,n=>{dialog.close();choose(n)});
  el.setAttribute('aria-pressed',String(tableSelection.has(index)));
  return el;
 }));
 dialog.querySelector('h3').textContent=label;
 dialog.setAttribute('aria-label',label);
 dialog.showModal();
}

function selectDish(index){
 selected=index;
 updateSelection();
 renderViewer();
}

function album(container,picks,choose,label){
 const head=document.createElement('div');
 head.className='ag-selector-head';
 head.append(text('p',label));
 const grid=document.createElement('div');
 grid.className='ag-gallery';
 grid.setAttribute('aria-label',label);
 for(const dish of picks)grid.append(tile(dish,catalog.indexOf(dish),choose));
 container.append(head,grid);
}

function renderViewer(){
 const dish=catalog[selected];
 const panel=panels[0];
 const stage=panel.querySelector('.ag-stage');
 const name=panel.querySelector('.ag-current-dish');
 name.textContent=dish.name;
 const image=photo(dish);
 image.loading='eager';
 image.sizes='(max-width:600px) 92vw, 56vw';
 image.className='ag-image';
 const visual=document.createElement('div');
 visual.className='ag-viewer';
 visual.append(image);
 stage.replaceChildren(visual);
}

function makePreview(body){
 const toolbar=document.createElement('div');
 toolbar.className='ag-preview-toolbar';
 const name=text('p','','ag-name ag-current-dish');
 name.setAttribute('aria-live','polite');
 toolbar.append(name);
 toolbar.append(text('span','3D e realidade aumentada em preparação','ag-subtle'));
 const stage=document.createElement('div');
 stage.className='ag-stage';
 const selector=document.createElement('div');
 selector.className='ag-selector';
 selector.classList.add('featured-plates');
 album(selector,angleDishes,selectDish,'Experiência Araras completa');
 body.append(toolbar,stage,selector);
 renderViewer();
}

function optionField(label,options){
 const field=text('label',label);
 const select=document.createElement('select');
 for(const opt of options){
  const [value,caption]=Array.isArray(opt)?opt:[opt,opt];
  const entry=text('option',caption);
  entry.value=value;
  select.append(entry);
 }
 field.append(select);
 return {field,select};
}

function makeBartender(body){
 const visual=document.createElement('div');
 visual.className='bartender-visual';
 const result=text('div','','bartender-result');
 result.setAttribute('aria-live','polite');
 const stage=document.createElement('div');
 stage.className='bartender-stage';
 stage.append(visual,result);

 const profiles=[...drinksByName.values()].filter(drink=>drink.style&&drink.src);
 const fruits=[...new Set(profiles.map(drink=>drink.fruit).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
 const questions=[
  ['Como começa seu brinde?',['Sem álcool','Com álcool']],
  ['Que sensação você procura?',['Bem refrescante','Cremosa','Intensa','Me surpreenda']],
  ['Qual fruta tem a sua cara?',['Sem preferência',...fruits]],
  ['Clássico ou criação da casa?',['Clássico','Autoral','Tanto faz']],
  ['Qual é o momento?',['Primeiro brinde','Pra acompanhar petiscos','Pra fechar a noite']],
 ];
 const answers=[];
 let step=0;
 const quiz=document.createElement('div');
 quiz.className='bartender-questions';
 const layout=document.createElement('div');
 layout.className='bartender-layout bartender-immersive';
 layout.append(quiz,stage);
 body.append(layout);
 function revealDrink(drink,title,lines){
  const image=photo(drink);
  image.loading='eager';
  visual.replaceChildren(image);
  result.replaceChildren(title?text('strong',title):text('span',drink.name,'ag-eyebrow'));
  for(const line of lines)result.append(text('span',line));
  if(!reduced)image.animate([
   {opacity:0,transform:'translateY(22px) scale(.94)'},
   {opacity:1,transform:'none'}
  ],{duration:480,easing:'cubic-bezier(.2,.75,.3,1)'});
 }

 function focusQuestion(){
  quiz.querySelector('h4')?.focus({preventScroll:true});
 }

 function showQuestion(){
  quiz.replaceChildren();
  const progress=document.createElement('div');
  progress.className='bartender-steps';
  progress.setAttribute('aria-label','Pergunta '+(step+1)+' de '+questions.length);
  for(const [index] of questions.entries()){
   const marker=text('span','');
   marker.setAttribute('aria-hidden','true');
   marker.classList.toggle('is-lit',index<=step);
   progress.append(marker);
  }
  const prompt=text('h4',questions[step][0]);
  prompt.tabIndex=-1;
  const choices=document.createElement('div');
  choices.className='bartender-chips';
  for(const value of questions[step][1]){
   const choice=button(value,()=>{
    answers[step]=value;
    if(step<questions.length-1){
     step++;
     showQuestion();
    }else recommend();
    focusQuestion();
   });
   choice.setAttribute('aria-pressed',String(answers[step]===value));
   choices.append(choice);
  }
  quiz.append(progress,prompt,choices);
  if(step)quiz.append(button('Voltar uma pergunta',()=>{step--;showQuestion();focusQuestion()},'ag-toggle'));
 }

 const styles={'Bem refrescante':'refrescante','Cremosa':'cremoso','Intensa':'intenso'};
 const momentStyles={'Primeiro brinde':'refrescante','Pra acompanhar petiscos':'refrescante','Pra fechar a noite':'cremoso'};
 const typeMenus={'Clássico':'Drinks Clássicos','Autoral':'Drinks Autorais'};
 function recommend(){
  const [base,taste,fruit,type,moment]=answers;
  const withAlcohol=base==='Com álcool';
  const options=profiles.filter(item=>item.alcohol===withAlcohol);
  const category=menu[typeMenus[type]];
  const selectedStyle=styles[taste];
  const ranked=options.map(drink=>({
   drink,
   score:Number(drink.fruit===fruit)*5+Number(drink.style===selectedStyle)*4+
    Number(Boolean(category?.includes(drink)))*3+
    Number(drink.style===momentStyles[moment])+
    Number(moment==='Pra acompanhar petiscos'&&['Limão','Maracujá','Laranja'].includes(drink.fruit))
  })).sort((a,b)=>b.score-a.score);
  const drink=ranked[0]?.drink;
  if(!drink)return;
  const matches=(!selectedStyle||drink.style===selectedStyle)&&(fruit==='Sem preferência'||drink.fruit===fruit)&&(!category||category.includes(drink));
  const traits=[base];
  if(drink.style===selectedStyle)traits.push(taste.toLowerCase());
  if(drink.fruit===fruit)traits.push(fruit);
  if(category?.includes(drink))traits.push(type);
  const description=drink.story&&!drink.story.includes('confirmar')?drink.story:'Uma sugestão da carta do Araras.';
  revealDrink(drink,drink.name,[description,(matches?'Combina com: ':'Opção mais próxima: ')+traits.join(' · ')]);
  const title=text('h4','O balcão escolheu.');
  title.tabIndex=-1;
  quiz.replaceChildren(text('p','SUA SUGESTÃO','ag-eyebrow'),title,
   button('Refazer minhas escolhas',()=>{
    step=0;
    answers.length=0;
    showQuestion();
    start();
    focusQuestion();
   }),
   button('Ver na carta',()=>{
    openCocktail(drink);
   },'ag-toggle'));
 }

 function start(){
  revealDrink(drinksByName.get('Lindolândia')||drinks[0],null,[]);
 }
 showQuestion();
 start();
}

function makeTableBuilder(body){
 body.classList.add('table-builder');
 const mural=document.createElement('div');
 mural.className='event-mural';
 const count=text('p','','table-count');
 count.setAttribute('role','status');
 const occasion=optionField('Ocasião',['Aniversário','Confraternização','Casamento','Outro encontro']);
 const eventName=eventField('Nome do evento','text');
 const eventDate=eventField('Data','date');
 const guests=eventField('Convidados','number',{min:1,max:999,step:1});
 const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
 const quote=document.createElement('dialog');
 quote.className='event-quote';
 quote.setAttribute('aria-label','Orçamento de evento');
 const paper=document.createElement('div');
 paper.id='event-quote-print';
 paper.hidden=true;
 document.body.append(quote,paper);
 const generate=button('Ver orçamento',openQuote);
 generate.classList.add('event-generate');
 const presetAmounts=new Map();
 let drawnItems=new Set();

 function eventField(label,type,attrs={}){
  const field=text('label',label);
  const input=document.createElement('input');
  input.type=type;
  Object.assign(input,attrs);
  field.append(input);
  return {field,input};
 }

 function render(){
  mural.replaceChildren();
  count.textContent=tableSelection.size
   ? tableSelection.size+(tableSelection.size===1?' item no orçamento':' itens no orçamento')
   : 'Comece por uma sugestão ou escolha os itens acima.';
  generate.disabled=!tableSelection.size;
  actions.hidden=!tableSelection.size;
  for(const [index,item] of tableSelection){
   const dish=eventCatalog[index];
   const card=document.createElement('article');
   card.className='event-polaroid';
   card.classList.toggle('event-arrival',!drawnItems.has(index));
   card.classList.toggle('event-drink',index>=catalog.length);
   if(dish.src){
    const image=photo(dish,true);
    image.alt='';
    card.append(image);
   }
   const lower=document.createElement('div');
   lower.className='event-quantity';
   if(dish.unlimited){
    lower.append(text('span','Por consumo'),button('Tirar',()=>change(index,-1),'event-step'));
   }else{
    for(const delta of [-1,1]){
     const adjust=button(delta<0?'−':'+',()=>change(index,delta),'event-step');
     adjust.setAttribute('aria-label',(delta<0?'Retirar uma unidade de ':'Adicionar uma unidade de ')+dish.name);
     adjust.disabled=delta>0&&item.quantity>=99;
     if(delta===1)lower.append(text('span',String(item.quantity)));
     lower.append(adjust);
    }
   }
   card.append(text('h4',dish.name),lower);
   mural.append(card);
  }
  drawnItems=new Set(tableSelection.keys());
  updateSelection();
 }
 function change(index,delta){
  const item=tableSelection.get(index)||{quantity:0,price:null};
  item.quantity=Math.min(eventCatalog[index].unlimited?1:99,item.quantity+delta);
  if(presetAmounts.has(index))presetAmounts.set(index,Math.min(presetAmounts.get(index),Math.max(0,item.quantity)));
  if(item.quantity<1)tableSelection.delete(index);
  else tableSelection.set(index,item);
  render();
 }

 function makeQuoteContent(){
  const content=document.createElement('section');
  content.className='event-quote-sheet';
  content.append(text('p','ARARAS BAR','event-brand'),text('h2','Orçamento · '+(eventName.input.value.trim()||occasion.select.value)));
  const date=eventDate.input.value?eventDate.input.value.split('-').reverse().join('/'):'Data a combinar';
  const people=guests.input.value?guests.input.value+' convidados':'Convidados a confirmar';
  content.append(text('p',[occasion.select.value,date,people].join(' · ')));
  const list=document.createElement('ul');
  let total=0,priced=0;
  for(const [index,item] of tableSelection){
   const dish=eventCatalog[index],row=document.createElement('li');
   if(dish.src){
    const image=photo(dish,true);
    image.alt='';
    image.loading='eager';
    row.append(image);
   }
   const info=document.createElement('div');
   const unit=index<catalog.length?(item.quantity===1?' porção':' porções'):(item.quantity===1?' drink':' drinks');
   info.append(text('strong',dish.name),text('span',dish.unlimited?'Consumo lançado na comanda do anfitrião, conforme combinado.':item.quantity+unit));
   if(dish.unlimited){
    info.append(text('span','Consumo a apurar · fora do total estimado'));
   }else if(item.price!==null){
    const subtotal=item.price*item.quantity;
    total+=subtotal;
    priced++;
    info.append(text('span',money.format(item.price/100)+' cada · '+money.format(subtotal/100)));
   }else info.append(text('span','Valor a confirmar'));
   row.append(info);
   list.append(row);
  }
  content.append(list);
  const amount=priced===tableSelection.size?'Total · '+money.format(total/100):priced?'Subtotal dos itens com preço · '+money.format(total/100):'Total a confirmar';
  content.append(text('p',amount,'event-quote-total'),text('p','Orçamento sujeito à confirmação de valores e disponibilidade pela equipe do Araras.'));
  return content;
 }

 function openQuote(){
  const editor=document.createElement('form');
  editor.className='event-quote-editor';
  const details=document.createElement('div');
  details.className='event-fields';
  details.append(occasion.field,eventName.field,eventDate.field,guests.field);
  const prices=document.createElement('details');
  prices.append(text('summary','Informar preços unitários'));
  for(const [index,item] of tableSelection){
   if(eventCatalog[index].unlimited)continue;
   const {field,input}=eventField(eventCatalog[index].name+' · R$', 'number',{min:0,max:99999,step:'0.01'});
   input.value=item.price===null?'':String(item.price/100);
   input.oninput=()=>{
    item.price=input.value!==''&&input.validity.valid?Math.round(Number(input.value)*100):null;
    refresh();
   };
   prices.append(field);
  }
  const preview=document.createElement('div');
  const refresh=()=>preview.replaceChildren(makeQuoteContent());
  details.oninput=refresh;
  const print=text('button','Imprimir / salvar PDF','event-quote-print-button');
  print.type='submit';
  editor.onsubmit=event=>{
   event.preventDefault();
   paper.replaceChildren(makeQuoteContent());
   paper.hidden=false;
   document.body.classList.add('printing-event-quote');
   const ready=[...paper.querySelectorAll('img')].map(img=>img.decode().catch(()=>{}));
   print.disabled=true;
   Promise.all(ready).then(()=>{
    try{window.print()}finally{
     document.body.classList.remove('printing-event-quote');
     paper.hidden=true;
     print.disabled=false;
    }
   });
  };
  const top=document.createElement('div');
  top.className='event-quote-top';
  top.append(text('h2','Orçamento para seu evento'),button('Fechar ×',()=>quote.close(),'event-quote-close'));
  editor.append(details,prices,print);
  quote.replaceChildren(top,editor,preview);
  refresh();
  quote.showModal();
 }

 const starter=document.createElement('div');
 starter.className='event-starter';
 const suggestions=[
  ['10 pessoas',10,'Aniversário',[['Traíra Desossada',1],['Linguiça Mineira',1],['Bolinho de Arroz',2],['Batata Frita Completa',1]]],
  ['15 pessoas',15,'Aniversário',[['Picanha do Araras',1],['Panceta Romeu e Julieta',1],['Bolinho 4 Queijos',1],['Bolinho de Arroz',3],['Mandioca Palito Simples',2]]],
  ['20 pessoas',20,'Confraternização',[['Panceta Romeu e Julieta',2],['Traíra Desossada',2],['Linguiça Mineira',1],['Bolinho de Arroz',5],['Batata Frita Completa',2],['Mandioca Palito Simples',2]]],
  ['Confraternização',25,'Confraternização',[['Linguiça Mineira',2],['Picanha do Araras',2],['Bolinho 4 Queijos',2],['Bolinho de Arroz',5],['Batata Frita Completa',3],['Mandioca Palito Completa',2]]],
  ['Casamento',30,'Casamento',[['Traíra Desossada',3],['Picanha do Araras',3],['Panceta Romeu e Julieta',2],['Bolinho de Arroz',5],['Batata Frita Completa',3],['Mandioca Palito Simples',3]]]
 ];
 const presetCards=suggestions.map(([label,people,type,dishes],position)=>{
  const card=button('',()=>{
   const oldPrices=new Map();
   for(const [index,quantity] of presetAmounts){
    const current=tableSelection.get(index);
    if(!current)continue;
    oldPrices.set(index,current.price);
    current.quantity-=quantity;
    if(current.quantity<=0)tableSelection.delete(index);
   }
   presetAmounts.clear();
   for(const [name,quantity] of dishes){
    const index=catalog.indexOf(dishesByName.get(name));
    if(index<0)continue;
    const previous=tableSelection.get(index);
    const added=Math.min(quantity,99-(previous?.quantity||0));
    tableSelection.set(index,{quantity:(previous?.quantity||0)+added,price:previous?.price??oldPrices.get(index)??null});
    presetAmounts.set(index,added);
   }
   presetCards.forEach((preset,i)=>preset.setAttribute('aria-pressed',String(i===position)));
   guests.input.value=people;
   occasion.select.value=type;
   render();
  },'event-preset');
  card.setAttribute('aria-pressed','false');
  const image=photo(dishesByName.get(dishes[0][0]),true);
  image.alt='';
  const caption=text('span',label,'event-preset-caption');
  if(position>2)caption.append(text('small',people+' pessoas'));
  card.append(image,caption);
  return card;
 });
 starter.append(...presetCards);
 const picks=document.createElement('div');
 picks.className='event-picks';
 picks.append(
  button('Porções',()=>openAlbum(albumOrder,index=>change(index,1),'Porções para o seu evento'),'event-link'),
  button('Drinks',()=>openAlbum(eventDrinks,index=>change(index,1),'Drinks para o seu evento'),'event-link'),
  button('Open de drinks',()=>openAlbum(openDrinks,index=>change(index,1),'Escolha os drinks para o open'),'event-link')
 );
 const actions=document.createElement('div');
 actions.className='table-actions';
 const pairing=document.createElement('details');
 pairing.id='combinacoes';
 pairing.className='table-pairings';
 const wineLink=text('a','Ver harmonizações na carta de vinhos');
 wineLink.href='#vinhos';
 pairing.append(text('summary','Boas companhias à mesa'),wineLink);
 actions.append(generate,pairing);

 const layout=document.createElement('div');
 layout.className='event-layout';
 const presets=document.createElement('section');
 presets.className='event-presets';
 presets.append(text('h4','Sugestões para o grupo'),starter);
 const choices=document.createElement('section');
 choices.className='event-choices';
 choices.append(text('h4','Seu orçamento'),picks,count,mural,actions);
 layout.append(presets,choices);
 body.append(layout);
 render();
}

for(const [index,label] of actions.entries()){
 const panel=document.createElement('section');
 panel.className='feature';
 panel.id=index===2?'monte-sua-experiencia':'araras-experiencia-'+index;
 panel.dataset.mode=index;
 panel.setAttribute('aria-label',label);
 const head=document.createElement('div');
 head.className='ag-heading';
 const title=document.createElement('h3');
 title.innerHTML=featureHeadings[index];
 head.append(title);
 const body=document.createElement('div');
 body.className='ag-body';
 panel.append(head,body);
 rail.append(panel);
 panels.push(panel);
 [makePreview,makeBartender][index](body);
}
const plannerBody=document.querySelector('#monte-sua-experiencia .planner-body');
if(plannerBody)makeTableBuilder(plannerBody);
const featureButtons=[...experienceSection.querySelectorAll('[data-feature]')];
function showFeature(index){
 panels.forEach((panel,i)=>{panel.hidden=i!==index;panel.inert=i!==index;});
 featureButtons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
}
featureButtons.forEach((button,index)=>{
 button.setAttribute('aria-controls',panels[index].id);
 button.onclick=()=>showFeature(index);
});
showFeature(0);

updateSelection();
dialog.querySelector('.close-album').onclick=()=>dialog.close();
dialog.addEventListener('click',event=>{
 if(event.target!==dialog)return;
 const r=dialog.getBoundingClientRect();
 if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
});
const featuredDish = menuSection.querySelector('.menu-featured');
const featuredMedia = featuredDish.querySelector('.menu-featured-media');
const featuredName = featuredDish.querySelector('#menu-dish-name');
const featuredCategory = featuredDish.querySelector('.menu-dish-category');
const featuredDescription = featuredDish.querySelector('.menu-dish-description');
const featuredSeal = featuredDish.querySelector('.canastra');
const featuredVersion = featuredDish.querySelector('.menu-dish-version');
const menuAlbum = menuSection.querySelector('.menu-album');
const menuCards = new Map();
const foodCategories = new Set(catalog.map(dish => dish.category));
let currentMenuDish = null;
const menuLink = ['#cardapio','#carta-drinks','#carta-bebidas','#vinhos','#bombom','#fachada','#drinks','#patrocinadores','#experiencias-araras'].includes(location.hash) ? location.hash : '';
let openingMenuFromLink = Boolean(menuLink);

if (openingMenuFromLink) {
  const firstInteraction = new AbortController();
  const cancelInitialAlignment = () => {
    openingMenuFromLink = false;
    firstInteraction.abort();
  };
  for (const event of ['wheel', 'pointerdown', 'keydown']) {
    addEventListener(event, cancelInitialAlignment, { passive: true, signal: firstInteraction.signal });
  }
}

function alignInitialMenuLink() {
  if (openingMenuFromLink && location.hash === menuLink) {
    document.querySelector(menuLink).scrollIntoView({ block: 'start', behavior: 'instant' });
  }
}

function showDish(dish, fromCard = false) {
  if (currentMenuDish?.name !== dish.name) {
    menuCards.get(currentMenuDish?.name)?.setAttribute('aria-pressed', 'false');
    menuCards.get(dish.name)?.setAttribute('aria-pressed', 'true');
    currentMenuDish = dish;
    featuredName.textContent = dish.name;
    featuredCategory.textContent = dish.category;
    featuredDescription.textContent = dish.story;
    featuredVersion.replaceChildren();
    const extra=dish.alternate||dish.detail;
    featuredVersion.hidden=!extra;
    const image=photo(dish);
    image.sizes='(max-width: 700px) 94vw, 700px';
    featuredMedia.replaceChildren(image);
    if(extra){
      const toggle=button(extra.name,()=>{
        const pressed=toggle.getAttribute('aria-pressed')==='true';
        const item=pressed?dish:extra;
        const updated=photo(item);
        updated.sizes=image.sizes;
        featuredMedia.replaceChildren(updated);
        toggle.setAttribute('aria-pressed',String(!pressed));
      });
      toggle.className='menu-version-toggle';
      toggle.setAttribute('aria-pressed','false');
      featuredVersion.append(toggle);
    }
  }
  featuredDescription.hidden = !fromCard;
  featuredSeal.hidden = !fromCard || !dish.seal;
  if (!fromCard) return;
  const bounds = featuredDish.getBoundingClientRect();
  const headerHeight = document.querySelector('#experience > header')?.offsetHeight || 0;
  if (bounds.top < headerHeight || bounds.bottom > innerHeight) {
    featuredName.focus({ preventScroll: true });
    featuredDish.scrollIntoView({ block: 'start', behavior: reduced ? 'instant' : 'smooth' });
  }
}

function makeMovingAlbum(rail,{speed=.03,onCenter}={}){
 const hoverPointer=matchMedia('(hover: hover)');
 const fullBleed=rail.classList.contains('full-bleed-album');
 let tiles=[],geometry=[],period=0,position=0,selected=0;
 let inView=false,frame=0,last=0,drag=null,skipClick=false;

 function wrap(value){return ((value%period)+period)%period;}
 function place(value){
  if(!period)return;
  position=wrap(value);
  geometry.forEach(({tile,left,anchor,width})=>{
   const edge=width+11;
   const wrappedLeft=wrap(left-position+edge)-edge;
   tile.style.translate=(wrappedLeft-anchor)+'px';
  });
 }
 function center(index){
  if(!geometry[index])return;
  selected=index;
  const {left,width}=geometry[index];
  place(left+(width-rail.clientWidth)/2);
 }
 function canRun(){
  return !reduced&&inView&&!document.hidden&&period>0&&tiles.length>1&&!drag
   &&!(hoverPointer.matches&&rail.querySelector('[data-album-index]:hover'))&&!rail.querySelector(':focus-visible');
 }
 function wake(){if(!frame&&canRun())frame=requestAnimationFrame(tick);}
 function tick(now){
  frame=0;
  if(!canRun()){last=0;return;}
  place(position+(last?Math.min(40,now-last):16)*speed);
  last=now;
  if(onCenter){
   const centerPoint=position+rail.clientWidth/2;
   let distance=Infinity;
   geometry.forEach(({left,width},index)=>{
    const delta=wrap(left+width/2-centerPoint);
    const gap=Math.min(delta,period-delta);
    if(gap<distance){selected=index;distance=gap;}
   });
   onCenter(selected);
  }
  wake();
 }
 function measure(){
  if(!tiles.length||!rail.clientWidth)return;
  if(fullBleed)rail.style.setProperty('--album-page-width',document.documentElement.clientWidth+'px');
  geometry=tiles.map(tile=>({tile,left:tile.offsetLeft,anchor:tile.offsetLeft,width:tile.offsetWidth}));
  const maximum=Math.max(...geometry.map(item=>item.width));
  if(!maximum)return;
  const gap=parseFloat(getComputedStyle(rail).columnGap)||0;
  const lastTile=geometry.at(-1);
  const natural=lastTile.left+lastTile.width-geometry[0].left+gap;
  period=fullBleed?Math.max(natural,rail.clientWidth+maximum+24):natural;
  if(fullBleed){
   const spare=(period-natural)/tiles.length;
   geometry.forEach((item,index)=>item.left+=spare*index);
  }else rail.style.maxWidth=Math.max(maximum+24,period-maximum-16)+'px';
  center(selected);
  wake();
 }
 function load(items,index=0){
  tiles=items;
  selected=index;
  geometry=[];
  period=0;
  tiles.forEach((tile,position)=>tile.dataset.albumIndex=position);
  rail.replaceChildren(...tiles);
  measure();
 }

 rail.addEventListener('wheel',event=>{
  if(event.ctrlKey)return;
  const delta=event.deltaX||(event.shiftKey?event.deltaY:0);
  if(!delta)return;
  event.preventDefault();
  place(position+delta*(event.deltaMode===1?16:1));
 },{passive:false});
 rail.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0)return;
  skipClick=false;
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,claimed:false};
 });
 rail.addEventListener('pointermove',event=>{
  if(drag?.id!==event.pointerId)return;
  if(!drag.claimed){
   const x=Math.abs(event.clientX-drag.x),y=Math.abs(event.clientY-drag.y);
   if(x<7||x<y)return;
   drag.claimed=skipClick=true;
   rail.setPointerCapture(event.pointerId);
   rail.classList.add('is-dragging');
  }
  place(position+drag.x-event.clientX);
  drag.x=event.clientX;
 });
 function release(event){
  if(drag?.id!==event.pointerId)return;
  drag=null;
  rail.classList.remove('is-dragging');
  wake();
 }
 for(const event of ['pointerup','pointercancel','lostpointercapture'])rail.addEventListener(event,release);
 rail.addEventListener('pointerleave',event=>{if(drag&&!drag.claimed)release(event);wake();});
 rail.addEventListener('pointerout',()=>requestAnimationFrame(wake));
 rail.addEventListener('focusin',event=>{
  if(event.target.matches('[data-album-index]:focus-visible'))center(Number(event.target.dataset.albumIndex));
 });
 rail.addEventListener('focusout',()=>requestAnimationFrame(wake));
 rail.addEventListener('click',event=>{
  if(!skipClick)return;
  skipClick=false;
  event.stopPropagation();
  event.preventDefault();
 },true);
 document.addEventListener('visibilitychange',wake);
 if(window.ResizeObserver){
  let observedWidth=0;
  new ResizeObserver(([entry])=>{
   if(observedWidth===entry.contentRect.width)return;
   observedWidth=entry.contentRect.width;
   measure();
  }).observe(fullBleed?document.documentElement:rail.parentElement||rail);
 }
 if(window.IntersectionObserver)new IntersectionObserver(([entry])=>{
  inView=entry.isIntersecting;
  if(inView&&!period)measure();
  wake();
 }).observe(rail);
 else inView=true;
 return {load,center};
}

function renderDishChapter(category) {
  const chapter = document.createElement('section');
  chapter.className = 'menu-album-chapter';
  chapter.classList.toggle('house-specials',category==='Especiais da Casa');
  chapter.append(text('h3', category));
  const grid = document.createElement('div');
  grid.className = 'menu-photo-grid moving-album full-bleed-album';
  grid.setAttribute('role','group');
  grid.setAttribute('aria-label',category);
  const dishes=catalog.filter(item=>item.category===category);
  const cards=dishes.map((dish,index)=>{
    const card=button('',()=>showDish(dish,true),'menu-photo-tile');
    card.dataset.tilt=index%3;
    card.setAttribute('aria-label',dish.name);
    card.title=dish.name;
    card.setAttribute('aria-pressed', 'false');
    const image=photo(dish,true);
    image.alt='';
    const caption=text('span',dish.name,'menu-polaroid-name');
    caption.setAttribute('aria-hidden','true');
    card.append(image,caption);
    menuCards.set(dish.name, card);
    if (!currentMenuDish) showDish(dish);
    return card;
  });
  chapter.append(grid);
  menuAlbum.append(chapter);
  const movesRight=category==='Especiais da Casa'||category==='Carnes';
  makeMovingAlbum(grid,{speed:movesRight?-.026:.026}).load(cards);
}

function drinkOptions(items,label,select){
 const options=document.createElement('div');
 options.className='drink-options';
 options.setAttribute('role','group');
 options.setAttribute('aria-label',label);
 const buttons=items.map((item,index)=>button(item,()=>{
  buttons.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)));
  select(index);
 },'drink-option'));
 buttons.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===0)));
 options.append(...buttons);
 return options;
}

const beveragePrice=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
function drinkCard(drink){
 const card=document.createElement('article');
 card.className='menu-drink-item';
 const copy=document.createElement('div');
 let visual;
 copy.className='menu-drink-copy';
 if(drink.label)copy.append(text('span',drink.label,'drink-classification'));
 copy.append(text('h4',drink.name));
 if(Number.isInteger(drink.cents))copy.append(text('strong',beveragePrice.format(drink.cents/100),'beverage-price'));
 if(drink.story)copy.append(text('p',drink.story));
 if(drink.variants){
  const carousel=document.createElement('div');
  carousel.className='drink-carousel';
  carousel.tabIndex=0;
  carousel.setAttribute('aria-label','Fotos do Cozumel. Deslize para trocar a cerveja.');
  drink.variants.forEach(item=>carousel.append(photo(item)));
  const controls=drinkOptions(drink.variants.map(item=>item.name),'Cerveja do Cozumel',index=>{
   carousel.scrollTo({left:carousel.clientWidth*index,behavior:reduced?'instant':'smooth'});
  });
  carousel.addEventListener('scroll',()=>{
   const index=Math.round(carousel.scrollLeft/Math.max(1,carousel.clientWidth));
   [...controls.children].forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)));
  },{passive:true});
  card.append(carousel);
  copy.append(controls);
 }else if(drink.src){
  visual=document.createElement('div');
  visual.className='menu-drink-photo';
  const image=photo(drink);
  image.alt='';
  visual.append(image);
  card.append(visual);
 }
 if(drink.preparations){
  card.classList.add('drink-caipi');
  let base=0, creamy=false;
  const description=text('p',drink.preparations[0],'drink-preparation');
  description.setAttribute('aria-live','polite');
  function describe(){
   description.textContent=creamy
    ? (base===0?'Caipirinha cremosa com cachaça':'Caipivodka cremosa')
    : drink.preparations[base];
  }
  const baseOptions=drinkOptions(['Cachaça','Vodca'],'Base de '+drink.name,index=>{
   base=index;
   describe();
  });
  const textureOptions=drinkOptions(['Clássica','Cremosa'],'Textura de '+drink.name,index=>{
   creamy=index===1;
   const item=creamy?drink.creamyPhoto:drink;
   if(visual){
    if(item?.src){
     const image=photo(item);
     image.alt='';
     visual.replaceChildren(image);
    }else{
     visual.replaceChildren(text('span','Foto da versão cremosa em breve','drink-photo-pending'));
    }
   }
   describe();
  });
  copy.append(textureOptions,baseOptions,description);
 }
 card.append(copy);
 return card;
}

const drinkHighlights=new Map([
 ['Drink da Felicidade','Morango e cobertura cremosa'],
 ['Patinho Kids','Morango'],
 ['Lion de Maracujá','Maracujá e hortelã na apresentação'],
 ['Lindolândia','Morango, limão e alecrim na finalização'],
 ['Aperona','Laranja e cerveja Corona'],
 ['Araras Spritz','Laranja e gelo'],
 ['Piña Colada','Abacaxi e coco'],
 ['Mojito','Limão e hortelã']
]);

function attachDrinkNotes(card,drink,category){
 const copy=card.querySelector('.menu-drink-copy');
 const title=copy.querySelector('h4');
 const side=document.createElement('div');
 side.className='cocktail-notes cocktail-notes-left';
 const detail=document.createElement('div');
 detail.className='cocktail-notes cocktail-notes-right';

 function note(label,value,rises=false){
  const item=document.createElement('div');
  item.className='cocktail-note';
  const svgNS='http://www.w3.org/2000/svg';
  const arrow=document.createElementNS(svgNS,'svg');
  arrow.classList.add('cocktail-leader');
  arrow.setAttribute('viewBox','0 0 110 42');
  arrow.setAttribute('preserveAspectRatio','none');
  arrow.setAttribute('aria-hidden','true');
  const line=document.createElementNS(svgNS,'path');
  line.setAttribute('d',rises
   ?'M4 21H31C54 21 54 5 80 5H107M101 2L107 5L101 8'
   :'M4 21H31C54 21 54 37 80 37H107M101 34L107 37L101 40');
  const diamond=document.createElementNS(svgNS,'path');
  diamond.setAttribute('d','M1 21L4 18L7 21L4 24Z');
  arrow.append(line,diamond);
  item.append(arrow,text('span',label,'cocktail-note-label'),value);
  return item;
 }

 const family={'Drinks Especiais':'Especial da casa','Drinks Autorais':'Autoral','Drinks Clássicos':'Clássico'}[category];
 const ingredients=drinkHighlights.get(drink.name)||drink.fruit;
 const mood=drink.story&&!drink.story.toLowerCase().includes('a confirmar')?drink.story:
  {cremoso:'Cremoso, pra beber sem pressa.',intenso:'Um brinde de sabor marcante.',refrescante:'Uma pedida fresca pra abrir a rodada.'}[drink.style]||'Uma escolha pra brindar à mesa.';
 side.append(note('Na taça',title),note('Categoria',text('p',drink.label==='Clássico autoral'?drink.label:[family,drink.label].filter(Boolean).join(' · ')),true));
 const ingredientsNote=note(ingredients?'Ingredientes em destaque':drink.variants?'Preparo':'Receita',text('p',ingredients||(drink.variants?'Escolha a cerveja.':'Consulte a equipe.')));
 detail.append(ingredientsNote,note('Clima do brinde',text('p',mood),true));

 const visual=card.querySelector('.menu-drink-photo,.drink-carousel');
 if(visual){
  const stage=document.createElement('div');
  stage.className='cocktail-stage';
  stage.append(visual);
  card.prepend(stage);
 }
 const variations=copy.querySelectorAll('.drink-options,.drink-preparation');
 if(variations.length){
  const controls=document.createElement('div');
  controls.className='cocktail-preparations';
  controls.append(...variations);
  ingredientsNote.append(controls);
 }
 copy.remove();
 card.append(side,detail);
}

function renderBeverageLibrary(section,title,groups,rotate=false){
 const drinkSection=section.querySelector('.menu-beverages');
 const view=document.createElement('div');
 view.className='beverage-controls';
 const sub=document.createElement('div');
 sub.className='beverage-subcategories';
 const preview=document.createElement('div');
 preview.className='beverage-preview';
 preview.setAttribute('aria-label','Bebida em destaque');
 const list=document.createElement('div');
 list.className='menu-drink-list';
 list.setAttribute('role','group');
 list.setAttribute('aria-label','Escolher uma bebida no balcão');
 const details=new WeakMap();
 const markers=new Map();
 let category=groups[0][1][0];
 let activeDrink=null;
 let revealObserver=null;
 let visibleDrinks=[],holdDrinkUntil=0;
 if(rotate)list.classList.add('full-bleed-album');
 const album=rotate?makeMovingAlbum(list,{
  onCenter:index=>{
   if(performance.now()<holdDrinkUntil||preview.querySelector('.cocktail-preparations :focus'))return;
   const next=visibleDrinks[index];
   if(next&&next!==activeDrink){showDrink(next);serveDrink();}
  }
 }):null;
 preview.addEventListener('pointerdown',event=>{
  if(event.target.closest('.cocktail-preparations'))holdDrinkUntil=performance.now()+7500;
 });

 function serveDrink(){
  const visual=preview.querySelector('.menu-drink-photo img,.drink-carousel');
  if(reduced||!visual?.animate)return;

  function reveal(){
   if(!preview.contains(visual))return;
   visual.animate([
    {opacity:0,transform:'translateY(7px) scale(.99)'},
    {opacity:1,transform:'none'}
   ],{duration:510,easing:'cubic-bezier(.23,.69,.28,1)'});
  }
  if(!window.IntersectionObserver){
   reveal();
   return;
  }
  revealObserver=new IntersectionObserver(([entry],observer)=>{
   if(entry.intersectionRatio<.55)return;
   observer.disconnect();
   if(visual instanceof HTMLImageElement&&visual.decode)visual.decode().catch(()=>{}).then(reveal);
   else reveal();
  },{threshold:.55});
  revealObserver.observe(visual);
 }

 function showDrink(drink,fromChoice=false){
  if(activeDrink!==drink){
   revealObserver?.disconnect();
   markers.get(activeDrink)?.setAttribute('aria-pressed','false');
   list.querySelectorAll('.is-current').forEach(tile=>tile.classList.remove('is-current'));
   activeDrink=drink;
   if(drink){
    if(!details.has(drink)){
     const card=drinkCard(drink);
     if(rotate){
      attachDrinkNotes(card,drink,category);
     }
     details.set(drink,card);
    }
    preview.replaceChildren(details.get(drink));
    markers.get(drink)?.setAttribute('aria-pressed','true');
    list.querySelectorAll('[data-index="'+visibleDrinks.indexOf(drink)+'"]').forEach(tile=>tile.classList.add('is-current'));
    if(fromChoice)serveDrink();
   }
  }
  if(!fromChoice||!drink)return;
  if(rotate)holdDrinkUntil=performance.now()+7500;
  const heading=preview.querySelector('h4');
  heading.tabIndex=-1;
  heading.focus({preventScroll:true});
  const bounds=preview.getBoundingClientRect();
  const headerHeight=document.querySelector('#experience > header')?.offsetHeight||0;
  if(bounds.top<headerHeight||bounds.bottom>innerHeight){
   preview.scrollIntoView({block:'start',behavior:reduced?'instant':'smooth'});
  }
 }

 function render(){
  const visible=menu[category];
  visibleDrinks=visible;
  markers.clear();
  const tiles=visible.map((drink,index)=>{
   const tile=button('',()=>showDrink(drink,true),'beverage-pick');
   tile.dataset.index=index;
   tile.dataset.tilt=index%3;
   tile.setAttribute('aria-pressed',String(drink===activeDrink));
   tile.classList.toggle('is-current',drink===activeDrink);
   if(drink.src||drink.variants?.length){
    const image=photo(drink.variants?.[0]||drink,true);
    image.alt='';
    tile.append(image);
   }
   tile.append(text('span',drink.name));
   markers.set(drink,tile);
   return tile;
  });
  const next=visible.includes(activeDrink)?activeDrink:visible[0];
  if(album)album.load(tiles,visible.indexOf(next));
  else{
   list.replaceChildren(...tiles);
   list.scrollLeft=0;
  }
  showDrink(next);
 }
 function showGroup(index){
  const [group,categories]=groups[index];
  section.classList.toggle('beer-fridge',group==='Cervejas');
  list.setAttribute('aria-label',group==='Cervejas'?'Escolher uma cerveja na prateleira':'Escolher uma bebida');
  category=categories[0];
  sub.hidden=categories.length<2;
  sub.replaceChildren(...(sub.hidden?[]:[drinkOptions(categories,'Tipos de '+groups[index][0].toLowerCase(),position=>{
   category=categories[position];
   render();
  })]));
  render();
 }
 const tabs=drinkOptions(groups.map(([name])=>name),'Categorias de '+title.toLowerCase(),showGroup);
 view.append(tabs,sub);
 const titleElement=text('h2',title,rotate?'cocktail-title':'');
 if(rotate)titleElement.replaceChildren(document.createTextNode('Drinks '),text('em','Araras'));
 drinkSection.append(titleElement,view,preview);
 if(album){
  list.classList.add('moving-album');
  list.addEventListener('keydown',event=>{
   const direction=event.key==='ArrowRight'?1:event.key==='ArrowLeft'?-1:0;
   if(!direction||!visibleDrinks.length)return;
   event.preventDefault();
   const index=(visibleDrinks.indexOf(activeDrink)+direction+visibleDrinks.length)%visibleDrinks.length;
   const next=visibleDrinks[index];
   showDrink(next);
   serveDrink();
   album.center(index);
   markers.get(next)?.focus({preventScroll:true});
  });
 }
 drinkSection.append(list);
 showGroup(0);
 return drink=>{
  const index=groups.findIndex(([,categories])=>categories.some(name=>menu[name].includes(drink)));
  if(index<0)return;
  tabs.children[index].click();
  showDrink(drink);
  if(album)album.center(visibleDrinks.indexOf(drink));
  section.scrollIntoView({block:'start',behavior:reduced?'instant':'smooth'});
 };
}

[...foodCategories].forEach(renderDishChapter);
const openCocktail=renderBeverageLibrary(document.getElementById('carta-drinks'),'Drinks Araras',[
 ['Especiais',['Drinks Especiais']],['Autorais',['Drinks Autorais']],['Clássicos',['Drinks Clássicos']]
],true);
renderBeverageLibrary(document.getElementById('carta-bebidas'),'Carta de bebidas',[
 ['Cervejas',['Cervejas 600 ml','Long Necks','Cervejas artesanais']],
 ...['Sucos naturais','Refrigerantes','Águas','Energéticos','Sucos em lata','Doses'].map(name=>[name,[name]])
].map(([label,names])=>[label,names.filter(name=>menu[name]?.length)]).filter(([,names])=>names.length));
const sponsors=[
 {name:'777',logo:'/assets/set77-print.png'},
 {name:'Fênix',logo:'/fenix.png'}
];
document.querySelectorAll('.sponsor-strip').forEach((rail,row)=>{
 const slots=Array.from({length:5},(_,index)=>{
  const card=document.createElement('div');
  card.className='sponsor-polaroid';
  card.setAttribute('role','img');
  const sponsor=index===0?sponsors[row]:null;
  if(sponsor){
   const logo=document.createElement('img');
   logo.src=sponsor.logo;
   logo.alt='';
   logo.draggable=false;
   card.append(logo);
   card.setAttribute('aria-label',sponsor.name);
  }else card.setAttribute('aria-label','Espaço '+(row*5+index+1)+' aguardando patrocinador');
  return card;
 });
 makeMovingAlbum(rail,{speed:row===0?.028:-.028}).load(slots);
});
function openMenu(){menuSection.scrollIntoView({behavior:reduced?'instant':'smooth',block:'start'})}
function hide(el,value){if(el.inert!==value)el.inert=value;const str=String(value);if(el.getAttribute('aria-hidden')!==str)el.setAttribute('aria-hidden',str)}
const inkStep=5;
function ink(c,progress){
 const limit=c.letters.length+inkStep;
 const next=Math.round(clamp(progress)*limit*2)/2;
 if(next===c.last)return;
 const start=Math.max(0,Math.floor(Math.min(c.last,next)-inkStep));
 const end=Math.min(c.letters.length,Math.ceil(Math.max(c.last,next)));
 for(let i=start;i<end;i++){
  const letter=c.letters[i];
  letter.style.opacity=.22+.78*ease((next-i)/inkStep);
 }
 c.last=next;
}
const hero=track.firstElementChild;
const heroImage=hero.querySelector('img');
const title=$('.gastro-title');
const heading=title.querySelector('h2');
const titleLines=[heading.querySelector('.gastro-title-line span'),heading.querySelector('em')];
const header=document.querySelector('#experience>header');
const marquee=document.querySelector('.flight-marquee');
const styleCache=new WeakMap();
hero.classList.add('gastro-hero');
let walked=0,openingDistance=1,openingProgress=-1,openingPictureHeight=1,measuringFrame=0;

function transform(el,x,y,unit='px'){
 const value=`translate3d(${x}${unit},${y}${unit},0)`;
 if(styleCache.get(el)===value)return;
 styleCache.set(el,value);
 el.style.transform=value;
}

function drawOpening(){
 const progress=clamp(walked/openingDistance);
 if(progress===openingProgress&&hero.style.clipPath)return;
 openingProgress=progress;
 const expanded=ease(progress);
 const horizontalInset=30*(1-expanded);
 const verticalInset=(100-openingPictureHeight/height*(40+60*expanded))/2;
 hero.style.clipPath=progress===1?'none':`inset(${verticalInset}% ${horizontalInset}% round ${40*(1-expanded)}px)`;
 heroImage.style.transform=progress===1?'none':`scale(${1.35-.35*expanded})`;
 const out=ease((progress-.40)/.48);
 title.style.opacity=String(1-out);
 title.style.transform=`translate3d(0,${-28*out}px,0) scale(${1+.06*out})`;
 hide(title,progress>=.88);
}

function renderTrack(children,position,length,visible){
 for(const panel of children){
  const onscreen=visible&&panel.end>=position&&panel.start<=position+length;
  hide(panel.el,!onscreen);
  if(visible&&panel.end>=position-length*.35&&panel.start<=position+length*2.1){
   preparePicture(panel.el);
  }
 }
}

function draw(){
 if(reduced)return;
 p=scrollProgress(walked-openingDistance);
 drawOpening();
 const entry=ease((p-drawingStart)/(drawingReady-drawingStart));
 const x=clamp(p/drawingStart)*hMax+entry*width;
 const y=clamp((p-drinksStart)/(1-drinksStart))*vMax;
 const exit=ease((p-.525)/(drinksStart-.525));
 transform(track,-x,0);
 transform(sketch,(1-entry)*100,-exit*19,'%');
 sketch.style.opacity=1-exit;
 transform(drinkLayer,0,(1-exit)*32,'%');
 drinkLayer.style.opacity=exit;
 transform(vertical,0,-y);

 renderTrack(hChildren,x,width,p<drawingReady&&active);
 renderTrack(vChildren,y,height,p>=.49&&active);
 for(const cut of cuts){
  if(p<drawingStart&&cut.start<=x+width&&cut.end>=x)ink(cut,(x+width*.86-cut.start)/(width*.72));
 }
 for(const cut of vCuts){
  if(p>=.49&&cut.start<=y+height&&cut.end>=y)ink(cut,(y+height*.82-cut.start)/(height*.72));
 }
 hide(sketch,entry===0||exit===1);
 hide(drinkLayer,exit===0);

 if(active&&p>.39&&video.preload==='none'){
  video.preload='auto';
  video.load();
 }
 const showDrawing=active&&!document.hidden&&entry>0&&exit<1;
 if(showDrawing!==drawing){
  drawing=showDrawing;
  if(drawing){
   video.playbackRate=.8;
   video.play().catch(()=>{if(drawing)video.controls=true});
  }else{
   video.pause();
   if(video.readyState)video.currentTime=drawingFrame;
  }
 }
}

function pageOffset(progress){
 const segment=segments.find(s=>progress<=s.end)||segments.at(-1);
 return openingDistance+segment.offset+segment.length*clamp((progress-segment.start)/(segment.end-segment.start));
}

function scrollProgress(position){
 const segment=segments.find(s=>position<=s.offset+s.length)||segments.at(-1);
 return segment.start+(segment.end-segment.start)*clamp((position-segment.offset)/segment.length);
}

function measure(){
 measuringFrame=0;
 if(reduced)return;
 const oldWidth=width,oldHeight=height,oldDistance=distance,oldOrigin=origin;
 const oldWalked=scrollY-oldOrigin;
 const oldOpening=openingDistance;
 const oldProgress=segments.length?scrollProgress(oldWalked-oldOpening):0;
 const headerHeight=header?.offsetHeight||0;
 journey.style.setProperty('--gastro-top',headerHeight+'px');
 width=screen.clientWidth;
 height=screen.clientHeight;
 if(!width||!height)return;
 openingPictureHeight=matchMedia('(max-aspect-ratio:4/5)').matches?Math.min(height,width*9/16):height;
 openingProgress=-1;
 root.style.setProperty('--screen-height',height+'px');
 hMax=Math.max(1,track.lastElementChild.offsetLeft);
 vMax=Math.max(1,vertical.scrollHeight-height);
 cuts.forEach(cut=>{cut.start=cut.el.offsetLeft;cut.end=cut.start+cut.el.offsetWidth});
 vCuts.forEach(cut=>{cut.start=cut.el.offsetTop;cut.end=cut.start+cut.el.offsetHeight});
 hChildren=[...track.children].map(el=>({el,start:el.offsetLeft,end:el.offsetLeft+el.offsetWidth}));
 vChildren=[...vertical.children].map(el=>({el,start:el.offsetTop,end:el.offsetTop+el.offsetHeight}));
 openingDistance=Math.min(1050,Math.round(height*1.3));
 let offset=0,start=0;
 const portrait=width<height;
 const verticalDistance=vMax*(portrait ? .58 : .70);
 segments=[[drawingStart,hMax*1.04],[drinksStart,height*1.55],[1,verticalDistance]].map(([end,length])=>{
  const segment={start,end,offset,length};
  offset+=length;
  start=end;
  return segment;
 });
 distance=openingDistance+offset;
 journey.style.height=(height+distance)+'px';
 origin=journey.getBoundingClientRect().top+scrollY-headerHeight;
 bombomAnchor.style.top=pageOffset(drawingStart)+'px';
 facadeAnchor.style.top=pageOffset(.51)+'px';
 journey.querySelector('#drinks').style.top=facadeAnchor.style.top;
 const sausage=foods.findIndex(dish=>dish.name==='Linguiça Mineira');
 if(cuts[sausage]){
  const center=cuts[sausage].start+(cuts[sausage].el.offsetWidth-width)/2;
  journey.querySelector('#canastra').style.top=pageOffset(center/hMax*drawingStart)+'px';
 }
 if(oldWidth>1&&(width!==oldWidth||height!==oldHeight)&&oldWalked>0&&oldWalked<oldDistance){
  const newWalked=oldWalked<oldOpening?oldWalked/oldOpening*openingDistance:pageOffset(oldProgress);
  scrollTo({top:origin+newWalked,behavior:'instant'});
 }
 alignInitialMenuLink();
 walked=target=Math.max(0,Math.min(distance,scrollY-origin));
 draw();
}

function queueMeasure(){
 if(!measuringFrame)measuringFrame=requestAnimationFrame(measure);
}

function tick(now){
 frame=0;
 if(!active||reduced||document.hidden)return;
 target=Math.max(0,Math.min(distance,scrollY-origin));
 const elapsed=last?Math.min(40,now-last):16;
 last=now;
 const delta=(target-walked)*(1-Math.exp(-elapsed/(p>=drinksStart?36:52)));
 // Keep the facade visible during a fast swipe, without slowing down the drinks.
 const crossing=delta>0&&p<drinksStart&&walked+delta>pageOffset(drawingStart)&&target<distance;
 walked+=crossing?Math.min(delta,height*elapsed/460):delta;
 if(Math.abs(walked-target)<.4)walked=target;
 draw();
 if(walked!==target)frame=requestAnimationFrame(tick);
}

function wake(){
 if(active&&!frame&&!reduced&&!document.hidden)frame=requestAnimationFrame(tick);
}

function go(progress){
 if(reduced){
  (progress>=drinksStart?drinkLayer:journey).scrollIntoView({behavior:'instant'});
  return;
 }
 scrollTo({top:Math.ceil(origin+pageOffset(clamp(progress))),behavior:'smooth'});
}

if(reduced){
 root.classList.add('linear');
 journey.classList.add('is-reduced');
 track.querySelector('.gastro-hero').before(title);
 track.querySelector('.picture:last-of-type')?.prepend(bombomAnchor);
 sketch.prepend(facadeAnchor);
 drinkLayer.prepend(journey.querySelector('#drinks'));
 cuts.find(cut=>cut.el.querySelector('.seal'))?.el.prepend(journey.querySelector('#canastra'));
 for(const el of [sketch,drinkLayer])hide(el,false);
 video.controls=true;
 video.preload='metadata';
 requestAnimationFrame(alignInitialMenuLink);
}else{
 new IntersectionObserver(([entry])=>{
  active=entry.isIntersecting;
  if(active){last=0;wake()}
  else{cancelAnimationFrame(frame);frame=0;drawing=false;video.pause();if(video.readyState)video.currentTime=drawingFrame}
 },{rootMargin:'240px'}).observe(journey);
 const revealObserver=new IntersectionObserver(([entry])=>{
  if(!entry.isIntersecting)return;
  root.classList.add('title-ready');
  revealObserver.disconnect();
 },{threshold:.18});
 revealObserver.observe(screen);
 const resizeObserver=new ResizeObserver(queueMeasure);
 resizeObserver.observe(screen);
 if(header)resizeObserver.observe(header);
 addEventListener('scroll',wake,{passive:true});
 addEventListener('load',queueMeasure,{once:true});
 document.fonts.ready.then(queueMeasure);
 document.addEventListener('visibilitychange',()=>{
  last=0;
  if(document.hidden){drawing=false;video.pause()}
  else wake();
 });
 video.addEventListener('loadedmetadata',()=>{
  video.currentTime=drawingFrame;
  draw();
 });
 video.addEventListener('ended',()=>{
  if(!drawing)return;
  video.currentTime=drawingFrame;
  video.play().catch(()=>{if(drawing)video.controls=true});
 });
}

if(marquee){
 new IntersectionObserver(([entry])=>{
  marquee.classList.toggle('marquee-offscreen',!entry.isIntersecting);
 }).observe(marquee);
}

const headings={
 pt:['O Sabor de Minas','do jeitinho Araras'],
 en:['The taste of Minas','the Araras way'],
 es:['El sabor de Minas','al estilo Araras']
};
function language(){
 const lines=headings[document.documentElement.lang.slice(0,2)]||headings.pt;
 lines.forEach((line,index)=>titleLines[index].textContent=line);
 heading.setAttribute('aria-label',lines.join(' '));
}
new MutationObserver(language).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
language();
measure();

window.ararasGastronomy={
 goTo:go,
 refresh:measure,
 openDish:name=>{
  const dish=dishesByName.get(name);
  if(dish)showDish(dish,true);
 },
 getState:()=>({p,target,origin,distance,openingDistance,openingProgress,width,height,hMax,vMax,active,selected,photos:catalog.filter(c=>c.src).length})
};
})();
