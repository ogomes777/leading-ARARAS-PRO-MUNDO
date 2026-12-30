import { default as menuData } from './cardapio-araras.js';

(() => {
 'use strict';

 const $ = selector => document.querySelector(selector);
 const publicPreview=document.querySelector('meta[name="araras-mode"]')?.content==='public-preview';


 function element(tag,content,cls){
  const node=document.createElement(tag);
  if(content)node.textContent=content;
  if(cls)node.className=cls;
  return node;
 }

 function control(label,callback){
  const button=element('button',label);
  button.type='button';
  button.onclick=callback;
  return button;
 }

 function switches(container,entries,change){
  const buttons=entries.map((label,index)=>control(label,()=>activate(index)));
  function activate(index){
   buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
   change(index);
  }
  container.append(...buttons);
  activate(0);
  return activate;
 }

 const houseDishes=new Map(menuData.catalog.map(dish=>[dish.name,dish]));
 const winePairings=[
  [['Traíra Desossada','Anéis de Cebola'],'As borbulhas refrescam entre uma mordida e outra.'],
  [['Panceta Romeu e Julieta','Bolinho 4 Queijos'],'A doçura acompanha a goiabada e o queijo.'],
  [['Traíra Desossada','Bombom de Camarão'],'Brut fresco para peixe e camarão empanados.'],
  [['Panceta Romeu e Julieta','Saladinha Canastra'],'A doçura acompanha a goiabada e realça o Canastra.'],
  [['Bombom de Camarão','Linguiça Mineira'],'As borbulhas equilibram o empanado e o molho Canastra.'],
  [['Ceviche de Tilápia','Filé de Tilápia'],'Um branco leve para a tilápia e o limão.'],
  [['Linguiça Mineira','Bolinho 4 Queijos'],'Chardonnay para o molho Canastra e os recheios cremosos.'],
  [['Ceviche de Salmão','Saladinha Canastra'],'Um branco para entradas frescas de limão, tomate e queijo.'],
  [['Bombom de Camarão','Quibe Recheado'],'Rosé para uma mesa que divide camarão e quibe.'],
  [['Ceviche de Salmão','Salaminho Araras'],'Um rosé entre o frescor do ceviche e o sal do salaminho.'],
  [['Lombo Suíno Simples','Bombom de Camarão'],'Rosé versátil para lombo e camarão.'],
  [['Quibe Recheado','Frios Araras'],'Tinto para quibe e frios de sabor mais presente.'],
  [['Picanha do Araras','Contrafilé Completo'],'Malbec para o sabor dourado da carne na chapa.'],
  [['Picanha Completa','Fraldinha Completa'],'O lado frutado do Malbec acompanha a chapa.'],
  [['Fraldinha Completa','Croquete de Costela'],'Um tinto para fraldinha e costela desfiada.'],
  [['Contrafilé Completo','Picanha do Araras'],'O sal e a gordura equilibram os taninos.'],
  [['Lombo Suíno Completo','Linguiça Mineira'],'Tinto para carne suína e molho Canastra.'],
  [['Fraldinha Completa','Lombo Suíno Simples'],'Uma escolha para fraldinha e lombo com mandioca.'],
  [['Contrafilé Completo','Croquete de Filé Mignon'],'Bordeaux para o picadinho e o croquete de filé.'],
  [['Picanha do Araras','Contrafilé Completo'],'A carne de chapa equilibra a estrutura do Bordeaux.'],
  [['Linguiça Mineira','Fraldinha Completa'],'As notas de ervas do Carménère acompanham a linguiça.'],
  [['Picanha Completa','Contrafilé Completo'],'O sal da chapa faz contraponto ao tanino do Cabernet.'],
  [['Croquete de Carne Seca','Lombo Suíno Completo'],'Merlot para carne seca e lombo ao Canastra.'],
  [['Lombo Suíno Completo','Croquete de Costela'],'Tinto para lombo ou costela desfiada.'],
  [['Picanha do Araras','Fraldinha Completa'],'Cabernet para carnes de sabor mais intenso.'],
  [['Linguiça Mineira','Salaminho Araras'],'O frescor do Sangiovese combina com tomate e frios.'],
  [['Picanha Completa','Fraldinha Completa'],'Cabernet para picanha e fraldinha de chapa.']
 ];

 async function loadWineRoom(){
  const counter=$('#wine-count');
  const response=await fetch(publicPreview?'assets/wine-catalog.json':'wine-catalog.json');
  if(!response.ok)throw new Error('Carta indisponível');
  const wines=(await response.json()).map(wine=>{
   const [names,note]=winePairings[wine.id-1]||[[],''];
   return {...wine,note,pairings:names.map(name=>houseDishes.get(name)).filter(Boolean)};
  });
  const categories=['Todos',...new Set(wines.map(wine=>wine.category))];
  const foodFilter=$('#wine-food-filter')||{value:'',append(){}};
  const theater=$('.wine-theater');
  const wineCase=$('#wine-case');
  const open=$('.wine-open');
  const close=$('.wine-close');
  const navigation=$('.wine-navigation');
  const hint=$('#wine-stage-hint');
  const image=$('#wine-bottle');
  const profile=$('#wine-profile');
  const left=$('#wine-rack-left');
  const right=$('#wine-rack-right');
  const prev=$('#wine-prev');
  const next=$('#wine-next');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  let available=[],markers=[],active=-1,category='Todos';
  let flight=null,openingTimer;
  if(window.IntersectionObserver){
   const observer=new IntersectionObserver(([entry])=>theater.classList.toggle('is-in-view',entry.isIntersecting));
   observer.observe(theater);
  }else theater.classList.add('is-in-view');

  const servedDishes=[...new Set(wines.flatMap(wine=>wine.pairings.map(dish=>dish.name)))];
  servedDishes.sort((a,b)=>a.localeCompare(b,'pt-BR')).forEach(name=>{
   const choice=element('option',name);
   choice.value=name;
   foodFilter.append(choice);
  });

  function showPairings(wine){
   const title=element('h3',wine.name);
   const label=element('span',wine.volume+' ml','wine-meta');
   const identity=element('div',null,'wine-identity');
   identity.append(title,label);
   const heading=element('p','Harmonização sugerida','wine-pairing-label');
   const dishes=element('div','','wine-pairings');
   for(const dish of wine.pairings){
    const pick=control(null,()=>window.ararasGastronomy.openDish(dish.name));
    const photo=element('img');
    photo.alt='';
    photo.src=dish.thumb;
    photo.loading='lazy';
    photo.decoding='async';
    pick.append(photo,element('span',dish.name));
    dishes.append(pick);
   }
   profile.replaceChildren(identity);
   if(wine.note)profile.append(element('p',wine.note,'wine-pairing-note'));
   if(wine.pairings.length)profile.append(heading,dishes);
  }

  function setMarkerState(){
   prev.disabled=active<=0;
   next.disabled=active>=available.length-1;
   markers.forEach((marker,i)=>marker.setAttribute('aria-pressed',String(i===active)));
  }

  function bottleBox(node,wine){
   const rect=node.getBoundingClientRect();
   const ratio=wine.width/wine.height;
   const width=Math.min(rect.width,rect.height*ratio);
   const height=width/ratio;
   return {left:rect.left+(rect.width-width)/2,top:rect.bottom-height,width,height};
  }

  function selectBottle(index){
   const wine=available[index];
   if(!wine)return;
   flight?.cancel();
   active=index;
   setMarkerState();
   hint.hidden=true;
   image.hidden=false;
   image.src=wine.thumb;
   image.alt='Garrafa de '+wine.name;
   theater.classList.add('is-lit');
   const detailed=new Image();
   detailed.src=wine.src;
   detailed.decode().then(()=>{
    if(available[active]===wine)image.src=wine.src;
   }).catch(()=>{});

   if(reduced.matches||!image.animate){
    flight=null;
    image.style.opacity='';
    showPairings(wine);
    return;
   }
   const start=bottleBox(markers[index].querySelector('img'),wine);
   const end=bottleBox(image,wine);
   const frame=theater.getBoundingClientRect();
   if(!start.height||!end.height){
    flight=null;
    image.style.opacity='';
    showPairings(wine);
    return;
   }
   const sprite=element('img',null,'wine-flying-bottle');
   sprite.src=wine.thumb;
   sprite.alt='';
   Object.assign(sprite.style,{left:start.left-frame.left-theater.clientLeft+'px',top:start.top-frame.top-theater.clientTop+'px',width:start.width+'px',height:start.height+'px'});
   const dx=end.left-start.left;
   const dy=end.top-start.top;
   const scale=end.height/start.height;
   image.style.opacity='0';
   theater.append(sprite);
   const motion=sprite.animate([
    {transform:'translate(0,0) scale(1)'},
    {transform:`translate(${dx*.18}px,-16px) rotate(${dx>0?-7:7}deg) scale(1.17)`,offset:.28},
    {transform:`translate(${dx}px,${dy}px) scale(${scale})`}
   ],{duration:700,easing:'cubic-bezier(.24,.65,.24,1)'});
   flight=motion;
   motion.finished.catch(()=>{}).then(()=>{
    sprite.remove();
    if(flight!==motion)return;
    flight=null;
    image.style.opacity='';
    showPairings(wine);
   });
  }

  function filter(){
   const dish=foodFilter.value;
   const previous=available[active];
   flight?.cancel();
   flight=null;
   image.style.opacity='';
   available=wines.filter(wine=>(category==='Todos'||wine.category===category)&&(!dish||wine.pairings.some(plate=>plate.name===dish)));
   active=available.indexOf(previous);
   counter.textContent=available.length===1?'1 rótulo':available.length+' rótulos';
   if(!available.length)counter.textContent='Nenhum rótulo desta categoria para esse prato. Experimente Todos.';
   markers=available.map((wine,index)=>{
    const button=control(null,()=>selectBottle(index));
    button.className='wine-tile';
    button.setAttribute('aria-label',wine.name);
    button.title=wine.name;
    const thumb=element('img');
    thumb.src=wine.thumb;
    thumb.alt='';
    thumb.loading='lazy';
    thumb.decoding='async';
    button.append(thumb);
    return button;
   });
   const middle=Math.ceil(markers.length/2);
   left.replaceChildren(...markers.slice(0,middle));
   right.replaceChildren(...markers.slice(middle));
   setMarkerState();
   if(active>=0){
    showPairings(previous);
   }else{
    image.hidden=true;
    theater.classList.remove('is-lit');
    hint.hidden=false;
    hint.textContent=available.length?'Escolha uma garrafa':'Nenhum rótulo neste filtro';
    profile.replaceChildren();
   }
  }

  const selectCategory=switches($('#wine-styles'),categories,index=>{category=categories[index];filter()});
  foodFilter.onchange=()=>selectCategory(0);
  prev.onclick=()=>selectBottle(active-1);
  next.onclick=()=>selectBottle(active+1);
  open.onclick=()=>{
   clearTimeout(openingTimer);
   theater.classList.add('is-open');
   open.setAttribute('aria-expanded','true');
   close.hidden=false;
   close.focus({preventScroll:true});
   const reveal=()=>{
    wineCase.inert=false;
    navigation.hidden=false;
    profile.hidden=false;
   };
   if(reduced.matches)reveal();
   else openingTimer=setTimeout(reveal,1250);
  };
  close.onclick=()=>{
   clearTimeout(openingTimer);
   flight?.cancel();
   wineCase.inert=true;
   theater.classList.remove('is-open');
   navigation.hidden=true;
   profile.hidden=true;
   close.hidden=true;
   open.setAttribute('aria-expanded','false');
   open.focus({preventScroll:true});
  };
  open.disabled=false;
  $('.wine-load-status').hidden=true;
 }
 loadWineRoom().catch(()=>{
  $('.wine-load-status').textContent='Não foi possível carregar a carta de vinhos. Recarregue a página para tentar novamente.';
 });

})();
