(() => {
 'use strict';

 const $ = selector => document.querySelector(selector);
 const dialog = $('#house-welcome');
 const accountForm = $('#house-account-form');
 const quiz = $('#araras-quiz');
 const quizStatus = quiz.querySelector('[role=status]');
 const publicPreview=document.querySelector('meta[name="araras-mode"]')?.content==='public-preview';
 const guestQuizLink = quiz.querySelector('[data-house-account]');
 let email = null;
 let returnToQuiz = false;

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

 const houseDishes=new Map(JSON.parse($('#gastronomy-data').textContent).catalog.map(dish=>[dish.name,dish]));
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
  const foodFilter=$('#wine-food-filter');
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
   else openingTimer=setTimeout(reveal,1530);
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

 const zones=[
  {name:'Entrada',caption:'Chegada à casa',view:'01',alt:'Fachada iluminada do Araras',tables:[['E1',2,24,34],['E2',4,74,33],['E3',4,28,68]]},
  {name:'Salão',caption:'Mesas no centro do bar',view:'04',alt:'Madeira e mural no interior do Araras',tables:[['S1',4,23,29],['S2',4,76,29],['S3',6,23,68],['S4',8,76,68]]},
  {name:'Parreiras',caption:'Mesas junto ao verde',view:'08',alt:'Vegetação iluminada na decoração do Araras',tables:[['P1',2,27,29],['P2',4,73,39],['P3',6,27,67]]}
 ];
 const form=$('#reservation-form');
 const plan=$('#reservation-plan');
 const people=form.elements.guests;
 const date=form.elements.date;
 const review=form.querySelector('button');
 const reserveStatus=form.querySelector('[role=status]');
 const tour=$('.reservation-view');
 const tourButtons=[...tour.querySelectorAll('[data-tour-step]')];
 let selected,zoneIndex=0;
 const dateInSaoPaulo=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts();
 const dateFields=Object.fromEntries(dateInSaoPaulo.map(x=>[x.type,x.value]));
 date.min=[dateFields.year,dateFields.month,dateFields.day].join('-');
 const moveToZone=switches($('#reserve-zones'),zones.map(zone=>zone.name),index=>{
  zoneIndex=index;
  selected=null;
  review.disabled=true;
  $('#reserve-table').textContent='Escolha uma mesa no mapa';
  reserveStatus.textContent='';
  const zone=zones[index];
  const image=tour.querySelector('img');
  image.src='assets/galeria-inicio/foto-'+zone.view+'-detalhe.avif';
  image.alt=zone.alt;
  tour.querySelector('span').textContent=zone.name;
  tourButtons[0].disabled=index===0;
  tourButtons[1].disabled=index===zones.length-1;
  const tables=zone.tables.map(([id,seats,x,y])=>{
   const table=control(id,()=>{
    tables.forEach(button=>button.setAttribute('aria-pressed',String(button===table)));
    selected={id,seats,zone:zone.name};
    people.max=seats;
    if(+people.value>seats)people.value=seats;
    $('#reserve-table').textContent='Mesa '+id+' · '+seats+' lugares';
    reserveStatus.textContent='';
    review.disabled=false;
   });
   table.setAttribute('aria-pressed','false');
   table.setAttribute('aria-label','Mesa '+id+', '+seats+' lugares');
   table.style.left=x+'%';
   table.style.top=y+'%';
   return table;
  });
  plan.replaceChildren(...tables,element('p',zone.caption));
 });
 tourButtons.forEach(button=>{button.onclick=()=>moveToZone(zoneIndex+Number(button.dataset.tourStep))});
 form.oninput=()=>{reserveStatus.textContent=''};
 form.onsubmit=event=>{
  event.preventDefault();
  if(!selected)return;
  const day=date.value.split('-').reverse().join('/');
  reserveStatus.textContent='Prévia: mesa '+selected.id+' · '+selected.zone+' · '+people.value+' pessoa(s) · '+day+
   ' às '+form.elements.time.value+'. A confirmação de reservas virá com o mapa oficial.';
 };

 async function api(action,data){
  const response=await fetch('/__araras_casa__/'+action,data===undefined?{cache:'no-store'}:{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
  });
  if(!response.headers.get('Content-Type')?.includes('application/json'))throw new Error('Conta disponível na prévia local do Araras.');
  const body=await response.json();
  if(!response.ok)throw new Error(body.message||'Não foi possível concluir agora.');
  return body;
 }

 function changeWelcome(step){
  const active=dialog.querySelector('[data-welcome='+step+']');
  dialog.querySelectorAll('[data-welcome]').forEach(el=>{el.hidden=el!==active});
  dialog.setAttribute('aria-labelledby',active.querySelector('h2').id);
  if(dialog.open)active.querySelector('button,input')?.focus({preventScroll:true});
 }

 function rememberIntro(){
  try{sessionStorage.setItem('araras-intro-seen','1')}catch{}
 }
 function seenIntro(){
  try{return sessionStorage.getItem('araras-intro-seen')==='1'}catch{return false}
 }

 function showWelcome(step){
  if(dialog.open||document.querySelector('dialog[open]'))return;
  changeWelcome(step);
  dialog.showModal();
 }

 function applyAccount(account){
  email=account.email;
  dialog.querySelector('[data-house-logout]').hidden=!email;
 }

 dialog.querySelector('.welcome-close').onclick=()=>dialog.close();
 dialog.querySelector('[data-welcome-close]').onclick=()=>dialog.close();
 dialog.querySelectorAll('[data-welcome-go]').forEach(el=>{el.onclick=()=>changeWelcome(el.dataset.welcomeGo)});
 dialog.addEventListener('close',()=>{
  rememberIntro();
  accountForm.reset();
  if(returnToQuiz){
   returnToQuiz=false;
   quiz.querySelector('button[type=submit]').focus({preventScroll:true});
  }
 });
 document.querySelectorAll('[data-house-account]').forEach(button=>{
  button.onclick=()=>{
   returnToQuiz=button===guestQuizLink;
   showWelcome(email?'news':'account');
  };
 });

 accountForm.onsubmit=async event=>{
  event.preventDefault();
  const status=accountForm.querySelector('[role=status]');
  const data=Object.fromEntries(new FormData(accountForm));
  const submit=event.submitter;
  if(!submit||submit.disabled)return;
  const buttons=[...accountForm.querySelectorAll('button')];
  buttons.forEach(button=>{button.disabled=true});
  try{
   applyAccount(await api(submit.value,data));
   status.textContent='';
   if(returnToQuiz){
    dialog.close();
    quiz.requestSubmit();
   }else changeWelcome('tour');
  }catch(error){status.textContent=error.message}
  finally{buttons.forEach(button=>{button.disabled=false})}
 };

 dialog.querySelector('[data-house-logout]').onclick=async event=>{
  const signout=event.currentTarget;
  signout.disabled=true;
  try{applyAccount(await api('logout',{}));changeWelcome('account')}
  catch(error){signout.textContent=error.message}
  finally{signout.disabled=false}
 };

 quiz.onsubmit=async event=>{
  event.preventDefault();
  if(publicPreview){
   const answers=new FormData(quiz);
   const correct=Object.entries({origem:'garagem',queijo:'canastra',drink:'maracuja'})
    .filter(([question,answer])=>answers.get(question)===answer).length;
   quizStatus.textContent=correct===3?'Você acertou todas!':'Você acertou '+correct+' de 3. Dá para tentar de novo.';
   return;
  }
  const submit=quiz.querySelector('button[type=submit]');
  if(submit.disabled)return;
  submit.disabled=true;
  guestQuizLink.hidden=true;
  try{
   const result=await api('quiz',Object.fromEntries(new FormData(quiz)));
   if(result.correct<3)quizStatus.textContent='Você acertou '+result.correct+' de 3. Dá para tentar de novo.';
   else if(result.code)quizStatus.textContent='Você acertou todas! Código de demonstração: '+result.code+'. O resgate físico será ativado no lançamento.';
   else{
    quizStatus.textContent='Você acertou todas! Entre na conta local para gerar um código de teste.';
    guestQuizLink.hidden=false;
   }
  }catch(error){quizStatus.textContent=error.message}
  finally{submit.disabled=false}
 };

 function startWelcome(){
  const fromTable=new URLSearchParams(location.search).get('entrada')==='mesa';
  if((fromTable||!location.hash||location.hash==='#inicio')&&!seenIntro())showWelcome(email||publicPreview?'tour':'account');
 }
 if(publicPreview)startWelcome();
 else api('session').then(applyAccount).catch(()=>{}).finally(startWelcome);
})();
