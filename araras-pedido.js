import {comboGifts} from './combos.js';

import { translate } from './idioma.js';
import { advanceRail, disableRail, enableRail, holdRail, reducedMotion } from './galerias.js';

const by = id => document.getElementById(id);
const dialog = by('araras-sacola');
const form = by('ar-pedido-form');
const mode = by('pedido-modo');
const cep = by('pedido-cep');
const number = by('pedido-numero');
const options = by('pedido-opcoes');
const notice = by('pedido-aviso');
const review = by('pedido-revisar');
const send = by('pedido-enviar');
const recover = by('pedido-recibo');
const open = by('abrir-sacola');
const checkout=by('pedido-checkout');
const confirmation=by('pedido-confirmado');
const title=by('ar-sacola-title');
const editOrder=by('pedido-editar');
const menu = by('delivery-menu');
const menuToggle = by('delivery-toggle');
const themeButtons = document.querySelectorAll('[data-theme]');
function setTheme(theme) {
  const yellow = theme === 'yellow';
  document.body.classList.toggle('yellow-theme', yellow);
  document.querySelector('meta[name="theme-color"]').content = yellow ? '#e8b323' : '#124c85';
  for(const button of themeButtons)button.setAttribute('aria-pressed', String(button.dataset.theme === theme));
}
try {
  if(localStorage.getItem('araras-delivery-theme')==='yellow')setTheme('yellow');
} catch {}
for(const button of themeButtons)button.onclick=()=>{
  setTheme(button.dataset.theme);
  try { localStorage.setItem('araras-delivery-theme',button.dataset.theme); } catch {}
};
menuToggle.onclick=()=>{
  menu.showModal();
  menuToggle.setAttribute('aria-expanded','true');
};
by('delivery-close').onclick=()=>menu.close();
menu.addEventListener('close',()=>menuToggle.setAttribute('aria-expanded','false'));
menu.addEventListener('click',event=>{
  const link=event.target.closest('a');
  if(!link)return;
  menu.close();
  if(link.dataset.category){
    event.preventDefault();
    by('pedido-busca').value='';
    category=link.dataset.category;
    portionSection='';
    renderProducts();
    by('pedido-categorias').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
    by('pedido-filtros').scrollIntoView({block:'start',behavior:reducedMotion.matches?'instant':'smooth'});
  }
  if(link.id==='delivery-tracking-link')by('delivery-progress').open=true;
});
const money = new Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL'});
const brl = cents => money.format(cents / 100);
const cartKey = 'araras-delivery-cart-v1';
const pendingKey = 'araras-delivery-recibo';
const trackingKey = 'araras-delivery-tracking';
let tracked;
try { tracked=sessionStorage.getItem(trackingKey); } catch {}
const keyOf = line => JSON.stringify([line.id, line.variant, line.addons]);
let products = new Map();
let offers = [];
let channels = {pickup:false, delivery:false};
let loaded = false;
let busy = false;
let loadingCatalog = false;
let quote = null;
let pending = null;
let category = 'Tudo';
let portionSection = '';
let catalogVersion = '';
const cart = new Map();
let selectedAddress=null;
let accountEmail=null;
let savedAddresses=[];
function selectAddress(item){
  selectedAddress=item||null;
  cep.value=item?.cep||'';
  number.value=item?.number||'';
  if(item)mode.value='delivery';
  by('delivery-hint').textContent=item?item.street+', '+item.number+(item.extra?' · '+item.extra:''):'Use o CEP 00000-001 ou 00000-002 e um número fictício.';
  for(const control of by('saved-addresses').children)control.setAttribute('aria-pressed',String(control.dataset.id===item?.id));
  clearQuote();
  const link=by('delivery-address').firstElementChild;
  if(link)link.textContent=item?item.label+' · '+item.street+', '+item.number:'Meus endereços';
  renderCart();
}
document.addEventListener('araras:conta',event=>{
  const {profile,selected}=event.detail;
  const changed=accountEmail!==profile.email;
  accountEmail=profile.email;
  savedAddresses=profile.addresses;
  const list=by('saved-addresses');
  list.hidden=!savedAddresses.length;
  by('login-address').textContent=profile.email?'Gerenciar endereços':'Entrar para usar meus endereços';
  const addressMenu=by('delivery-address');
  addressMenu.hidden=!profile.email;
  addressMenu.replaceChildren();
  if(profile.email){
    const change=button('Meus endereços',()=>document.querySelector('[data-house-account]').click());
    addressMenu.append(change);
  }
  list.replaceChildren(...savedAddresses.map(item=>{
    const control=button(item.label,()=>selectAddress(item));
    control.dataset.id=item.id;
    return control;
  }));
  const current=savedAddresses.find(item=>item.id===selectedAddress?.id);
  if(selected||changed||selectedAddress)selectAddress(selected||current||savedAddresses[0]);

});
const giftChoices = {};
const displayGroup = product => product.category || product.group;
const deliveryInterval = 4000;
const railSizes = new ResizeObserver(entries => {
  for (const {target} of entries) {
    target.previousElementSibling.querySelector('.ar-pedido-setas').hidden =
      target.scrollWidth <= target.clientWidth + 4;
  }
});
function railArrow(rail, direction, label) {
  const arrow = button('', () => {
    holdRail(rail, deliveryInterval);
    advanceRail(rail, direction);
  }, label);
  arrow.className = 'ar-pedido-seta';
  arrow.dataset.direction = direction;
  return arrow;
}

const deliveryBanners = [
  ['foto-picanha-1120.avif', 'Picanha do Araras, com mandioca e acompanhamentos'],
  ['foto-linguica-1120.avif', 'Linguiça Mineira com queijo Canastra'],
  ['foto-panceta-1120.avif', 'Panceta Romeu e Julieta com mandioca']
];
const banner = document.querySelector('.ar-pedido-banner-track');
let dots=[];
function showBanners(slides) {
  disableRail(banner);
  banner.hidden=!slides.length;
  document.querySelector('.ar-pedido-banner-nav').hidden=slides.length<2;
  banner.replaceChildren(...slides.map(([file, alt]) => {
    const slide = element('figure');
    const image = element('img');
    image.src = '/'+file;
    image.alt = alt;
    image.loading = 'lazy';
    image.decoding = 'async';
    slide.append(image);
    return slide;
  }));
  dots = [...banner.children].map((slide, index) => button('', () => {
    holdRail(banner, deliveryInterval);
    banner.scrollTo({ left: index * banner.clientWidth, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  }, 'Ver destaque ' + (index + 1) + ' · ' + slide.querySelector('img').alt));
  document.querySelector('.ar-pedido-banner-nav').replaceChildren(
    railArrow(banner, -1, 'Destaque anterior'), ...dots, railArrow(banner, 1, 'Próximo destaque')
  );
  updateBanner();
  if (dots.length > 1) enableRail(banner, deliveryInterval);
}
function updateBanner() {
  const active = Math.round(banner.scrollLeft / banner.clientWidth) || 0;
  dots.forEach((dot, index) => dot.setAttribute('aria-pressed', String(index === active)));
}
banner.addEventListener('scroll', updateBanner, { passive: true });
showBanners(deliveryBanners.map(([file,alt])=>['assets/gastronomy/'+file,alt]));

try {
  const saved = JSON.parse(localStorage.getItem(cartKey) || '[]');
  for (const line of saved) {
    if (typeof line.id === 'string' && Array.isArray(line.addons) && Number.isInteger(line.qty) && line.qty > 0 && line.qty <= 20) cart.set(keyOf(line), line);
  }
  pending = sessionStorage.getItem(pendingKey);
  if(cart.size)Object.assign(giftChoices,JSON.parse(sessionStorage.getItem('araras-brindes')||'{}'));
} catch {}

function saveCart() {
  if(!cart.size)for(const id of Object.keys(giftChoices))delete giftChoices[id];
  try { sessionStorage.setItem('araras-brindes',JSON.stringify(giftChoices)); } catch {}
  try { localStorage.setItem(cartKey, JSON.stringify([...cart.values()].map(({note,...line})=>line))); } catch {}
}
function setPending(key) {
  pending = key;
  try {
    if (key) sessionStorage.setItem(pendingKey, key);
    else sessionStorage.removeItem(pendingKey);
  } catch {}
}
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}
function button(text, action, label) {
  const node = element('button', text);
  node.type = 'button';
  node.onclick = action;
  if (label) node.setAttribute('aria-label', label);
  return node;
}
function showCheckout() {
  options.hidden = true;
  confirmation.hidden=true;
  checkout.hidden = false;
  showStep();
}
function showStep(){
  const reviewing=Boolean(quote);
  by('pedido-dados').hidden=reviewing;
  by('pedido-conferencia').hidden=!reviewing;
  review.hidden=reviewing||!cart.size;
  editOrder.hidden=send.hidden=!reviewing;
  editOrder.disabled=busy;
  by('pedido-destino').hidden=by('pedido-valores').hidden=!cart.size;
  if(checkout.hidden)return;
  const heading=reviewing?'Revise seu pedido':'Sua sacola';
  if(title.textContent!==translate(heading))title.textContent=heading;
}
function focusStep(){
  dialog.scrollTop=0;
  title.focus({preventScroll:true});
}
function showReview(){
  by('pedido-local').textContent=quote.destination;
  const lines=[...cart.values()].map(line=>{
    const item=products.get(line.id);
    const row=element('li');
    const details=element('div');
    details.append(element('strong',line.qty+' × '+(item.displayName||item.name)));
    const labels=[item.variants.find(v=>v.id===line.variant)?.name,
      ...item.addons.filter(a=>line.addons.includes(a.id)).map(a=>a.name),line.note].filter(Boolean);
    if(labels.length)details.append(element('small',labels.join(' · ')));
    if(item.image)row.append(productPhoto(item.image,'pedido-foto-resumo'));
    row.append(details,element('span',brl(linePrice(item,line)*line.qty)));
    return row;
  });
  for(const gift of quote.gifts||[]){
    const row=element('li');
    if(gift.image)row.append(productPhoto(gift.image,'pedido-foto-resumo'));
    const details=element('div',gift.qty+' × ');
    details.append(element('span',gift.name));
    row.append(details,element('span',translate('Grátis')));
    lines.push(row);
  }
  by('pedido-conferencia-itens').replaceChildren(...lines);
}
function launch() {
  showCheckout();
  if (!dialog.open) dialog.showModal();
  renderCart();
  refreshCatalog();
}
function clearQuote() {
  delete notice.dataset.channel;
  quote = null;
  notice.textContent = '';
}
function countProduct(id) {
  return [...cart.values()].filter(line => line.id === id).reduce((sum, line) => sum + line.qty, 0);
}
function limitFor(product) {
  return Math.min(20, product.available);
}
function updateLine(line, qty) {
  const key = keyOf(line);
  if (qty) cart.set(key, {...line, qty});
  else cart.delete(key);
  saveCart();
  clearQuote();
  renderCart();
}
function productPhoto(image,className){
  const photo=element('img');
  photo.src='/'+image;
  photo.alt='';
  photo.className=className;
  return photo;
}
function mealBox(product){
  const box=element('div',null,'marmita-view');
  const photo=productPhoto(product.detailImage,'marmita-photo');
  photo.alt=product.name;
  const caption=element('p','Toque nos pontos para conhecer a marmita.','marmita-caption');
  caption.setAttribute('aria-live','polite');
  const portions=[
    ['Arroz branco','rice'],
    ['Batata frita','fries'],
    [product.name+' · '+product.note,'main']
  ];
  const spots=portions.map(([description,position])=>{
    const spot=button('+',()=>{
      const selected=spot.getAttribute('aria-pressed')!=='true';
      for(const other of spots)other.setAttribute('aria-pressed',String(selected&&other===spot));
      caption.textContent=selected?description:'Toque nos pontos para conhecer a marmita.';
    },description);
    spot.className='marmita-point';
    spot.dataset.position=position;
    spot.setAttribute('aria-pressed','false');
    return spot;
  });
  box.append(photo,...spots);
  return [box,caption];
}
function partySizePicker(product, variant) {
  const group=element('fieldset',null,'ar-pedido-pessoas');
  group.append(element('legend',product.variantLabel));
  for(const option of product.variants){
    const label=element('label');
    const input=element('input');
    input.type='radio';
    input.name='pedido-pessoas';
    input.value=option.id;
    input.checked=variant.value===option.id;
    input.onchange=()=>{
      variant.value=input.value;
      variant.dispatchEvent(new Event('change'));
    };
    label.append(input,element('span',option.name));
    group.append(label);
  }
  return group;
}
function selectOptions(product, oldLine) {
  if (!dialog.open) dialog.showModal();
  title.textContent = product.displayName || product.name;
  checkout.hidden = true;
  const preview=product.pending||!product.available;
  const family=product.group==='Pratos'&&product.variantRequired;
  const variant = element('select');
  variant.id = 'pedido-variante';
  const variantLabel = element('label', product.variantLabel || 'Versão');
  variantLabel.htmlFor = variant.id;
  product.variants.forEach(option => variant.add(new Option(
    option.name + (product.variantRequired ? ' · '+brl(product.cents+option.cents) : option.cents ? ' · +'+brl(option.cents) : ''),
    option.id
  )));
  if(product.variantRequired&&!family)variant.add(new Option('Selecione um tamanho',''),0);
  if(product.variantRequired)variant.value='';
  if (oldLine?.variant) variant.value = oldLine.variant;
  const extras = product.addons.map(addon => {
    const input = element('input');
    input.type = 'checkbox';
    input.checked = oldLine?.addons.includes(addon.id) ?? false;
    const label = element('label');
    label.className='ar-pedido-extra';
    label.append(input);
    if(addon.photo){
      const image=element('span',null,'ar-pedido-molho');
      image.dataset.sauce=addon.photo;
      image.style.backgroundImage='url("/'+addon.image+'")';
      label.append(image);
      input.disabled=addon.available<1;
    }
    const caption=element('span');
    caption.append(element('span',addon.name));
    if(addon.cents)caption.append(' · +'+brl(addon.cents));
    if(input.disabled)caption.append(' · ',element('span','Esgotado'));
    label.append(caption);
    return {label, input, id:addon.id,choice:addon.choice,photo:addon.photo};
  });
  const cancel = button(oldLine?'Voltar à sacola':'Voltar ao cardápio', () => {
    if(!oldLine){dialog.close();return;}
    showCheckout();
    renderCart();
    if (oldLine) by('pedido-itens').querySelector('button')?.focus();
  });
  let quantity = oldLine?.qty || 1;
  const qty = element('output', quantity);
  const breakdown = element('strong');
  breakdown.setAttribute('aria-live','polite');
  const maximum = Math.max(1, limitFor(product) - countProduct(product.id) + (oldLine?.qty || 0));
  const minus = button('−', () => { quantity--; price(); }, 'Diminuir quantidade');
  const plus = button('+', () => { quantity++; price(); }, 'Aumentar quantidade');
  const amount = element('div');
  amount.className = 'ar-pedido-quantidade';
  amount.append(minus,qty,plus);
  const observation = element('textarea');
  observation.rows = 1;
  observation.maxLength = 140;
  observation.value = oldLine?.note || '';
  const noteLabel = element('label','Observação (opcional)');
  noteLabel.append(observation);
  const inlineStatus = element('p');
  inlineStatus.setAttribute('role','status');
  const apply = button(oldLine ? 'Salvar opções' : 'Adicionar à sacola', () => {
    const line = {
      id:product.id,
      variant:variant.value || null,
      addons:extras.filter(extra => extra.input.checked).map(extra => extra.id),
      note:observation.value.trim()
    };
    const current = products.get(product.id);
    if (!current || countProduct(product.id) - (oldLine?.qty || 0) + quantity > limitFor(current)) {
      inlineStatus.textContent = 'Não há unidades suficientes para esta quantidade.';
      return;
    }
    if (oldLine) cart.delete(keyOf(oldLine));
    showCheckout();
    updateLine(line, (cart.get(keyOf(line))?.qty || 0) + quantity);
    focusStep();
  });
  apply.className = 'ar-pedido-confirmar';
  function price(){
    qty.value = quantity;
    minus.disabled = quantity<=1;
    plus.disabled = quantity>=maximum;
    apply.disabled = product.variantRequired&&!variant.value;
    breakdown.textContent=apply.disabled?'':brl(quantity*linePrice(product,{variant:variant.value,addons:extras.filter(extra=>extra.input.checked).map(extra=>extra.id)}));
  }
  variant.onchange=price;
  for(const extra of extras)extra.input.onchange=()=>{
    if(extra.choice&&extra.input.checked){
      for(const other of extras)if(other!==extra&&other.choice===extra.choice)other.input.checked=false;
    }
    price();
  };
  options.replaceChildren();
  if(product.group==='Parmegianas'&&product.detailImage){
    options.append(...mealBox(product));
  }else if(product.image){
    const picture=element('img');picture.src='/'+(product.detailImage||product.image);picture.alt='';picture.className='ar-pedido-detalhe-foto';
    if(product.group==='Bebidas')picture.classList.add('ar-pedido-bebida');
    if(product.group==='Pratos')picture.classList.add('ar-pedido-prato');
    options.append(picture);
    const separate=extras.find(extra=>extra.id==='goiabada-parte');
    if(separate&&product.alternateImage){
      const caption=element('small','Foto ilustrativa da versão com muçarela.','ar-pedido-photo-note');
      options.append(caption);
      const updatePicture=()=>{
        const src='/'+(separate.input.checked?product.alternateImage:product.detailImage);
        if(picture.getAttribute('src')!==src)picture.src=src;
        caption.hidden=variant.value==='mucarela'&&!extras.some(extra=>extra.id==='sem-goiabada'&&extra.input.checked);
      };
      variant.addEventListener('change',updatePicture);
      for(const extra of extras)extra.input.addEventListener('change',updatePicture);
      updatePicture();
    }
  }
  if(preview){
    options.append(element('p',product.note),element('p',product.pending?'Preço a confirmar':'Esgotado'),cancel);
    options.hidden=false;
    focusStep();
    return;
  }
  if(product.group==='Pratos'){
    if(product.serves)options.append(element('h3','Serve até 6 pessoas','ar-pedido-extra-title'));
    options.append(element('p',product.note));
  }
  if(family)options.append(partySizePicker(product,variant),breakdown);
  else if(product.variants.length)options.append(variantLabel,variant);
  const footer=element('div');footer.className='ar-pedido-editor-footer';
  footer.append(amount);
  if(!family)footer.append(breakdown);
  const adjustments=extras.filter(extra=>!extra.photo);
  const sauces=extras.filter(extra=>extra.photo);
  if(adjustments.length)options.append(element('h3','Personalize seu pedido','ar-pedido-extra-title'),...adjustments.map(extra=>extra.label));
  if(sauces.length)options.append(element('h3','Molhos à parte','ar-pedido-extra-title'),...sauces.map(extra=>extra.label));
  options.append(noteLabel, inlineStatus, footer, apply, cancel);
  options.hidden = false;
  price();
  renderCart();
  focusStep();
}
function pick(product) {
  if (busy || product.available && countProduct(product.id) >= limitFor(product)) return;
  selectOptions(product,null);
}
let promotionTimer, promotionIndex=0;
function renderOffers(){
  const area=by('pedido-ofertas');
  const visible=offers.filter(offer=>offer.eligible);
  clearInterval(promotionTimer);
  area.hidden=!visible.length;
  area.replaceChildren();
  if(!visible.length)return;
  for(const offer of visible)if(offer.image){
    const preload=new Image();
    preload.src='/'+offer.image;
  }
  const slots=element('div',null,'ofertas-faixas');
  const navigation=element('div',null,'ofertas-nav');
  const display=()=>{
    const offer=visible[promotionIndex];
    area.dataset.active=offer.id;
    const card=element('article',null,'oferta-criativo');
    card.dataset.offer=offer.id;
    const images=element('div',null,'oferta-imagens');
    const copy=element('div',null,'oferta-texto');
    const selected=[];
    for(const group of offer.requires||[]){
      const product=group.map(id=>products.get(id)).find(item=>item?.available&&!item.deliveryPaused);
      if(!product)continue;
      selected.push(product);
      const photo=productPhoto(product.detailImage||product.image,offer.id==='parme-coca'?'oferta-marmita':'oferta-prato');
      images.append(photo);
    }
    if(offer.image){
      const photo=productPhoto(offer.image,'oferta-entrega');
      photo.alt='Mobilete do Araras';
      images.append(photo);
    }
    if(offer.extra)images.append(productPhoto(offer.extra.image,'oferta-extra'));
    const gift=offer.options.find(option=>option.balance>=offer.units);
    if(gift){
      const bottles=element('div',null,'oferta-bebidas');
      for(let i=0;i<offer.units;i++)bottles.append(productPhoto(gift.image,'oferta-garrafa'));
      images.append(bottles);
    }
    const label=offer.freeDelivery?'Entrega grátis':offer.always?'Parmegiana Araras':offer.id==='picanha-coca'?'Picanha do Araras':offer.name;
    copy.append(element('strong',label));
    if(gift){
      const reward=offer.units===3?'3 Coca-Cola 200 ml grátis':offer.extra?'Coca-Cola 2 L grátis':'Coca-Cola 200 ml grátis';
      const detail=offer.always?'Uma por parmegiana, na entrega ou na retirada.':offer.extra?'E uma porção de dadinhos de bacon por conta da casa.':'';
      copy.append(element('span',reward,'oferta-premio'));
      if(detail)copy.append(element('p',detail));
    }else copy.append(element('p',offer.description));
    if(offer.always)copy.append(button('Ver parmegianas',()=>menu.querySelector('[data-category="Parmegianas"]').click()));
    else for(const product of selected){
      copy.append(button(product.displayName||product.name,()=>{
        if(mode.value!=='delivery'){mode.value='delivery';mode.dispatchEvent(new Event('change'));}
        pick(product);
      }));
    }
    if(offer.freeDelivery)copy.append(button('Ver cardápio',()=>menu.querySelector('[data-category="Tudo"]').click()));
    card.append(images,copy);
    slots.replaceChildren(card);
    for(const [i,dot] of [...navigation.children].entries())dot.setAttribute('aria-pressed',String(i===promotionIndex));
  };
  if(visible.length>1){
    visible.forEach((offer,index)=>navigation.append(button('',()=>{
      promotionIndex=index;
      display();
    },offer.name)));
    promotionTimer=setInterval(()=>{
      if(document.hidden||reducedMotion.matches||area.matches(':hover,:focus-within')||document.querySelector('dialog[open]'))return;
      promotionIndex=(promotionIndex+1)%visible.length;
      display();
    },6500);
  }
  promotionIndex=Math.max(0,visible.findIndex(offer=>offer.id===area.dataset.active));
  area.append(slots,navigation);
  display();
}
function showSuggestions(){
  const suggestion=by('pedido-sugestao');
  const gifts=by('pedido-brindes');
  suggestion.hidden=gifts.hidden=true;
  suggestion.replaceChildren();
  gifts.replaceChildren();
  const items=[...cart.values()].map(line=>products.get(line.id)).filter(Boolean);
  if(!items.some(item=>item.group!=='Bebidas'))return true;
  const awarded=comboGifts(offers,mode.value,countProduct,giftChoices);
  let sufficient=true;
  for(const {offer,qty,selected,options} of awarded){
    const gift=element('div',null,'ar-pedido-brinde');
    const info=element('div');
    info.append(element('strong',qty+' × '),element('span',selected.name));
    const choice=element('div',null,'ar-pedido-escolha-cola');
    choice.setAttribute('role','group');
    choice.setAttribute('aria-label',offer.name);
    for(const option of options){
      const label=option.flavor==='zero'?'Zero':'Original';
      const control=button(label,()=>{
        giftChoices[offer.id]=option.flavor;
        saveCart();
        clearQuote();
        renderCart();
        gifts.querySelector('[data-choice="'+offer.id+'-'+option.flavor+'"]')?.focus({preventScroll:true});
      });
      control.dataset.choice=offer.id+'-'+option.flavor;
      control.disabled=busy||option.remaining<qty;
      control.setAttribute('aria-pressed',String(option===selected));
      if(option.remaining<qty)control.append(element('small','Sem estoque'));
      choice.append(control);
    }
    info.append(choice);
    if(selected.remaining<qty){
      sufficient=false;
      info.append(element('small','Escolha outra versão ou reduza a quantidade.'));
    }
    if(offer.extra){
      const extra=element('div',null,'ar-pedido-brinde');
      extra.append(productPhoto(offer.extra.image,''),element('span',offer.extra.name));
      gifts.append(extra);
    }
    gift.append(productPhoto(selected.image,''),info);
    gifts.append(gift);
  }
  gifts.hidden=!awarded.length;
  if(awarded.length||items.some(item=>item.group==='Bebidas'))return sufficient;
  const colas=['delivery-coca-cola','delivery-coca-cola-zero'].map(id=>products.get(id))
    .filter(item=>item?.available&&!(mode.value==='delivery'&&item.deliveryPaused));
  if(!colas.length)return sufficient;
  suggestion.append(element('strong','Que tal uma Coca-Cola?'));
  for(const cola of colas){
    const label=cola.id.endsWith('zero')?'Zero':'Original';
    const add=button('',()=>{
      updateLine({id:cola.id,variant:null,addons:[],note:''},1);
      by('pedido-itens').lastElementChild?.querySelector('button')?.focus({preventScroll:true});
    },'Adicionar Coca-Cola '+label);
    add.append(productPhoto(cola.image,''),element('span',label),element('small','310 ml · '+brl(cola.cents)));
    add.disabled=busy;
    suggestion.append(add);
  }
  suggestion.hidden=false;
  return sufficient;
}
function renderProducts() {
  const groups = ['Tudo',...new Set([...products.values()].map(item=>item.group))];
  if(groups.includes('Bebidas'))groups.push('Sucos');
  by('pedido-filtros').hidden = !products.size;
  by('pedido-sacola-fixa').hidden = !products.size;
  open.hidden=!products.size;
  for(const link of menu.querySelectorAll('[data-category]'))link.hidden=!groups.includes(link.dataset.category);
  by('pedido-categorias').replaceChildren(...groups.map(group=>{
    const control=button(group,()=>{
      category=group;
      portionSection='';
      renderProducts();
      by('pedido-categorias').querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
    });
    control.setAttribute('aria-pressed',String(category===group));
    return control;
  }));
  const portionTabs=by('pedido-porcoes');
  const portionSections=[...new Set([...products.values()]
    .filter(item=>item.group==='Porções'&&item.category).map(item=>item.category))];
  portionTabs.hidden=category!=='Porções'||portionSections.length<2;
  if(!portionTabs.hidden){
    const tabs=['',...portionSections].map(section=>{
      const control=button(section||'Todas as porções',()=>{
        portionSection=section;
        renderProducts();
        portionTabs.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
      });
      control.setAttribute('aria-pressed',String(section===portionSection));
      return control;
    });
    portionTabs.replaceChildren(...tabs);
  }
  const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const term=normalize(by('pedido-busca').value.trim());
  const filtered=[...products.values()].filter(item=>{
    const name=item.displayName || item.name;
    const group=displayGroup(item);
    const matches=category==='Tudo'||category===item.group||(category==='Sucos'&&group.startsWith('Sucos'));
    if(category==='Porções'&&portionSection&&group!==portionSection)return false;
    return matches && normalize([name,item.note,group,translate(name),translate(item.note),translate(group)].join(' ')).includes(term);
  });
  const sections=[...new Set(filtered.map(displayGroup))].map(group=>{
    const section=element('section');
    if(group==='Especiais da Casa')section.classList.add('ar-pedido-especiais');
    const grid=element('div');grid.className='ar-pedido-grade';
    grid.tabIndex=0;
    grid.setAttribute('aria-label',group);
    if (!term) enableRail(grid, deliveryInterval);
    const items=filtered.filter(item=>displayGroup(item)===group);
    for(const product of items){
      const row=element('article');
      if(product.group==='Bebidas')row.classList.add('ar-pedido-bebida');
      const copy=element('div');
      const price=product.cents === null ? 'Preço a confirmar' : (product.starting||product.variantRequired?'A partir de ':'')+brl(product.cents);
      const title=product.displayName||product.name;
      const state=product.pending?'Opções em revisão':product.available<1?'Esgotado':null;
      const family=group==='Pratos'&&product.variantRequired;
      const choose=button(state?'Ver detalhes':product.deliveryPaused?'Só retirada':family?'Escolher porção':'Escolher',()=>{
        if(!state&&product.deliveryPaused && mode.value==='delivery'){
          mode.value='pickup';
          mode.dispatchEvent(new Event('change'));
        }
        pick(product);
      },(state?'Ver detalhes de ':'Escolher ')+title);
      choose.className='ar-pedido-escolher';
      copy.append(element('h3',title));
      if(family)copy.append(element('small','2 ou 4 pessoas','ar-pedido-bonus'));
      else copy.append(element('strong',price));
      if(product.serves)copy.append(element('small','Serve até 6 pessoas','ar-pedido-bonus'));
      const promotion=offers.find(offer=>offer.eligible&&offer.requires?.[0].includes(product.id)&&(offer.always||offer.extra));
      if(group==='Parmegianas')copy.append(element('small','Tamanho único'));
      if(!state&&promotion)copy.append(element('small',promotion.extra?'Coca 2 L + dadinhos de bacon grátis':'+ Coca-Cola 200 ml grátis','ar-pedido-bonus'));
      if(state&&product.cents!==null)copy.append(element('small',state));
      copy.append(choose);
      const photo=element('div');photo.className='ar-pedido-foto';
      if(group==='Parmegianas'||group==='Pratos')photo.classList.add('ar-pedido-prato');
      if(product.image){
        const image=element('img');image.alt='';image.src='/'+product.image;image.loading='lazy';image.decoding='async';
        photo.append(image);

      }
      row.append(photo,copy);
      grid.append(row);
    }
    const heading = element('div');
    heading.className = 'ar-pedido-linha';
    const arrows = element('div');
    arrows.className = 'ar-pedido-setas';
    arrows.hidden = true;
    arrows.append(
      railArrow(grid, -1, 'Voltar em ' + group),
      railArrow(grid, 1, 'Avançar em ' + group)
    );
    heading.append(element('h3',group), arrows);
    section.append(heading,grid);
    railSizes.observe(grid);
    return section;
  });
  for (const rail of by('pedido-produtos').querySelectorAll('.ar-pedido-grade')) {
    railSizes.unobserve(rail);
    disableRail(rail);
  }
  by('pedido-produtos').replaceChildren(...(sections.length?sections:products.size?[element('p','Nenhum item encontrado.')]:[]));
}
function linePrice(product, line) {
  const variant = product.variants.find(option => option.id === line.variant);
  const extras = product.addons.filter(option => line.addons.includes(option.id));
  return product.cents + (variant?.cents || 0) + extras.reduce((sum, extra) => sum + extra.cents, 0);
}
function renderCart() {
  const count=[...cart.values()].reduce((sum,line)=>sum+line.qty,0);
  let valid = cart.size > 0;
  let subtotal = 0;
  const rows = [...cart.values()].map(line => {
    const product = products.get(line.id);
    const paused = mode.value==='delivery' && product?.deliveryPaused;
    const available = product && !paused && countProduct(line.id) <= product.available && (!product.variantRequired||line.variant);
    valid &&= Boolean(available);
    const label = product?.displayName || product?.name || 'Item indisponível';
    const row = element('div');
    row.className = 'ar-pedido-row';
    const description = element('div');
    description.className = 'ar-pedido-item-text';
    description.append(element('strong', label + (paused?' · Entrega pausada':available?'':' · indisponível')));
    if (product) {
      const total=linePrice(product,line)*line.qty;
      for(const addon of product.addons){
        if(addon.photo&&line.addons.includes(addon.id)){
          const needed=[...cart.values()].reduce((sum,entry)=>sum+(entry.addons.includes(addon.id)?entry.qty:0),0);
          if(needed>addon.available){
            valid=false;
            description.append(element('small',addon.name+' · Estoque insuficiente'));
          }
        }
      }
      subtotal += total;
      if(product.image){
        const picture=element('img');
        picture.className='ar-pedido-mini';
        picture.src='/'+product.image;
        picture.alt='';
        row.append(picture);
      }
      const flavor = product.variants.find(option => option.id === line.variant)?.name;
      const extras = product.addons.filter(option => line.addons.includes(option.id)).map(option => option.name);
      const details=[flavor,...extras].filter(Boolean);
      if(details.length)description.append(element('small',details.join(' · ')));
      description.append(element('span',brl(total),'ar-pedido-item-total'));
      if (product.variants.length || product.addons.length) {
        const edit = button('Editar opções', () => selectOptions(product, line), 'Editar opções de ' + label);
        edit.disabled = busy;
        description.append(edit);
      }
      const note = element('input');
      note.maxLength = 140;
      note.value = line.note || '';
      note.placeholder = 'Observação (opcional)';
      note.setAttribute('aria-label', 'Observação para ' + label);
      note.disabled = busy;
      note.oninput = () => {
        line.note = note.value;
        clearQuote();
        send.disabled = true;
        by('pedido-prazo').textContent = '';
      };
      description.append(note);
    }
    const controls = element('div');
    const less = button('−', () => updateLine(line, line.qty - 1), 'Remover uma unidade de ' + label);
    less.disabled = busy;
    const more = button('+', () => updateLine(line, line.qty + 1), 'Adicionar uma unidade de ' + label);
    more.disabled = busy || !available || countProduct(line.id) >= limitFor(product);
    controls.append(less, element('span', line.qty), more);
    row.append(description, controls);
    return row;
  });
  by('pedido-itens').replaceChildren(...(rows.length ? rows : [element('p', 'Sua sacola está vazia.')]));
  by('pedido-resumo').textContent = count || '';
  if(showSuggestions()===false)valid=false;
  if(!valid && quote)clearQuote();
  open.setAttribute('aria-label', count ? 'Abrir sacola, ' + count + (count === 1 ? ' item' : ' itens') : 'Abrir sacola vazia');
  const delivery = mode.value === 'delivery';
  by('pedido-area').hidden = !delivery;
  for (const field of [cep, number]) {
    field.required = delivery;
    field.disabled = !delivery || busy;
  }
  mode.disabled = busy;
  by('pedido-frete').hidden=!delivery;
  by('pedido-subtotal').textContent = brl(quote?.subtotal ?? subtotal);
  by('pedido-taxa').textContent = delivery ? (quote?.freeDelivery?'Grátis':quote ? brl(quote.fee) : 'A calcular') : brl(0);
  by('pedido-total').textContent = quote ? brl(quote.total) : delivery ? 'A calcular' : brl(subtotal);
  by('pedido-prazo').textContent = quote ? translate('Prazo estimado')+' · '+quote.minutes.join('–')+' min' : '';
  review.disabled = !loaded || busy || !options.hidden || !valid || !channels[mode.value] || (delivery && (!cep.value.trim() || !number.value.trim()));
  send.disabled = review.disabled || !quote;
  recover.hidden = !pending;
  showStep();
  if(notice.dataset.channel==='closed'&&channels[mode.value]){
    notice.textContent='';
    delete notice.dataset.channel;
  }
  if(!busy&&cart.size&&!channels[mode.value]&&loaded&&!notice.textContent){
    notice.dataset.channel='closed';
    notice.textContent='Canal fechado no momento.';
  }
  recover.disabled = busy;
}
function requestContent() {
  return {
    mode:mode.value,
    ...(mode.value === 'delivery' && {address:selectedAddress?{id:selectedAddress.id}:{cep:cep.value, number:number.value}}),
    lines:[...cart.values()],
    giftChoices:{...giftChoices}
  };
}
async function getJson(path, body) {
  const init = {cache:'no-store', signal:AbortSignal.timeout(8000)};
  if (body) Object.assign(init, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)});
  const response = await fetch(path, init);
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error || 'Serviço indisponível.'), {status:response.status});
  return result;
}
async function refreshCatalog() {
  if (document.querySelector('meta[name="araras-checkout"][content="closed"]')) {
    by('pedido-estado').textContent = 'Pedidos online em preparação. Você pode explorar o cardápio.';
    open.hidden = true;
    return;
  }
  if (loadingCatalog) return;
  loadingCatalog = true;
  try {
    const data = await getJson('/api/loja/catalogo');
    if(data.house && !loaded && data.house.name!=='Araras'){
      by('delivery-house').textContent=data.house.name;
      by('delivery-house').hidden=false;
      document.querySelectorAll('.delivery-brand img,.delivery-menu-top img,.delivery-site-links,.ar-pedido-bar img').forEach(node=>node.hidden=true);
      const signature=document.querySelector('.ar-pedido-signature');
      signature.textContent=data.house.name;
      signature.hidden=false;
      by('ar-pedido-title').querySelector('em').textContent=data.house.name;
      by('ar-pedido-title').nextElementSibling.textContent='Peça para receber em casa ou retire no local.';
      document.title='Delivery '+data.house.name;
      if(data.house.custom)showBanners(data.catalog.filter(item=>item.group!=='Bebidas'&&item.image)
        .slice(0,3).map(item=>[item.detailImage||item.image,item.name]));
    }
    products = new Map(data.catalog.map(product => [product.id, product]));
    offers = data.offers||[];
    for (const [key, line] of cart) {
      const product = products.get(line.id);
      if(product&&line.variant&&!product.variants.some(option=>option.id===line.variant)){
        cart.delete(key);
        line.variant=null;
        cart.set(keyOf(line),line);
      }
      if (!line.variant && product?.variants.length&&!product.variantRequired) {
        cart.delete(key);
        line.variant = product.variants[0].id;
        cart.set(keyOf(line), line);
      }
    }
    channels = data.channels;
    loaded = true;
  } catch {
    products.clear();
    offers=[];
    channels = {pickup:false, delivery:false};
    loaded = false;
    quote = null;
  } finally {
    loadingCatalog = false;
    by('pedido-estado').textContent = loaded
      ? 'Entrega ' + (channels.delivery ? 'aberta' : 'fechada') + ' · Retirada ' + (channels.pickup ? 'aberta' : 'fechada')
      : 'Pedidos pelo site indisponíveis no momento. Você ainda pode conferir o cardápio.';
    const nextVersion=JSON.stringify([[...products],offers]);
    const changed=catalogVersion!==nextVersion;
    if(changed&&quote&&!busy){
      clearQuote();
      notice.textContent='O cardápio mudou. Revise seu pedido novamente.';
    }
    if(!options.hidden||(!changed&&document.activeElement?.closest('#pedido-itens'))){
      review.disabled ||= !channels[mode.value];
      send.disabled ||= !channels[mode.value];
    }else if(!busy)renderCart();
    if(changed){catalogVersion=nextVersion;renderProducts();renderOffers();}
  }
}
const progress=by('delivery-progress');
const time=new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'});
const trackingLabels={
  novo:'Pedido recebido',preparo:'Em preparo',pronto:'Pronto para retirada',
  em_entrega:'Saiu para entrega',concluido:'Pedido concluído',cancelado:'Pedido cancelado'
};
async function updateTracking(){
  if(!tracked||document.hidden||document.querySelector('meta[name="araras-checkout"][content="closed"]'))return;
  const key=tracked;
  try{
    const order=await getJson('/api/pedidos/acompanhar',{key});
    if(key!==tracked)return;
    const label=status=>status==='pronto'&&order.mode==='delivery'?'Aguardando entregador':trackingLabels[status];
    by('delivery-summary').textContent=order.id+' · '+translate(label(order.status));
    const range=order.minutes.map(n=>time.format(new Date(Date.parse(order.createdAt)+n*60000)));
    by('delivery-estimate').textContent=['concluido','cancelado'].includes(order.status)?'':
      translate('Previsão inicial')+' · '+range.join(' – ');
    by('delivery-history').replaceChildren(...order.history.map(event=>{
      const row=element('li');
      row.textContent=time.format(new Date(event.at))+' · '+translate(label(event.status));
      return row;
    }));
    progress.hidden=false;
    by('delivery-tracking-link').hidden=false;
  }catch(error){
    if(key!==tracked)return;
    if(error.status===404)progress.hidden=by('delivery-tracking-link').hidden=true;
    else if(!progress.hidden)by('delivery-summary').textContent=translate('Aguardando atualização');
  }
}
function showReceipt(result) {
  tracked=pending;
  try { sessionStorage.setItem(trackingKey,tracked); } catch {}
  progress.open=true;
  updateTracking();
  cart.clear();
  saveCart();
  setPending(null);
  quote = null;
  options.hidden = true;
  if(!selectedAddress)cep.value = number.value = '';
  notice.textContent='';
  checkout.hidden=true;
  confirmation.hidden=false;
  title.textContent=result.status==='cancelado'?'Pedido cancelado':'Pedido recebido';
  by('pedido-codigo').textContent=result.id;
  by('pedido-confirmado-total').textContent=translate('Total')+' · '+brl(result.total);
  focusStep();
}
open.onclick = launch;
by('pedido-continuar').onclick=()=>dialog.close();
by('pedido-acompanhar').onclick=()=>{
  dialog.close();
  progress.hidden=false;
  progress.open=true;
  progress.scrollIntoView({block:'start',behavior:reducedMotion.matches?'instant':'smooth'});
};
editOrder.onclick=()=>{
  clearQuote();
  renderCart();
  focusStep();
};
by('pedido-busca').addEventListener('input',renderProducts);
by('fechar-sacola').onclick = () => { if (!busy) dialog.close(); };
dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
dialog.addEventListener('close',()=>{
  if(dialog.open)return;
  clearQuote();
  showCheckout();
});
for (const field of [mode, cep, number]) field.addEventListener(field === mode ? 'change' : 'input', () => {
  if(field!==mode&&selectedAddress){
    selectedAddress=null;
    by('delivery-hint').textContent='Use o CEP 00000-001 ou 00000-002 e um número fictício.';
    for(const control of by('saved-addresses').children)control.setAttribute('aria-pressed','false');
  }
  if (field === mode && mode.value === 'pickup'&&!selectedAddress) cep.value = number.value = '';
  clearQuote();
  renderCart();
});
review.onclick = async () => {
  if (review.disabled || !form.reportValidity()) return;
  const content = requestContent();
  clearQuote();
  busy = true;
  renderCart();
  try {
    quote = await getJson('/api/loja/cotacao', content);
    showReview();
    focusStep();
  } catch (error) {
    quote=null;
    notice.textContent = error.status ? error.message : 'Não foi possível calcular agora. Tente novamente.';
  } finally {
    busy = false;
    renderCart();
    if(!quote)refreshCatalog();
  }
};
recover.onclick = async () => {
  if (!pending || busy) return;
  busy = true;
  renderCart();
  try {
    showReceipt(await getJson('/api/pedidos/recibo', {key:pending}));
  } catch (error) {
    notice.textContent = error.status === 404
      ? 'Pedido ainda não localizado. Você pode revisar e reenviar pela mesma sacola.'
      : 'Não foi possível verificar o recibo. Tente novamente.';
  } finally {
    busy = false;
    renderCart();
  }
};
form.onsubmit = async event => {
  event.preventDefault();
  if (send.disabled) return;
  const content = {...requestContent(), quote:quote.quote, key:pending || crypto.randomUUID()};
  const wasPending = Boolean(pending);
  setPending(content.key);
  busy = true;
  renderCart();
  notice.textContent = 'Enviando…';
  try {
    showReceipt(await getJson('/api/loja/pedidos', content));
  } catch (error) {
    if (error.status && error.status < 500 && !wasPending) setPending(null);
    quote = null;
    notice.textContent = pending
      ? 'Não consegui confirmar o envio. Confira o recibo antes de tentar novamente.'
      : error.message;
  } finally {
    busy = false;
    renderCart();
    refreshCatalog();
  }
};
renderCart();
refreshCatalog();
updateTracking();
setInterval(updateTracking,6000);
setInterval(() => { if (!document.hidden && !busy) refreshCatalog(); }, 12000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && !busy) refreshCatalog(); });
