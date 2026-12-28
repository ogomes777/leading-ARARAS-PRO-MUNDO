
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
const money = new Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL'});
const brl = cents => money.format(cents / 100);
const cartKey = 'araras-delivery-cart-v1';
const pendingKey = 'araras-delivery-recibo';
const keyOf = line => JSON.stringify([line.id, line.variant, line.addons]);
let products = new Map();
let channels = {pickup:false, delivery:false};
let loaded = false;
let busy = false;
let loadingCatalog = false;
let quote = null;
let pending = null;
let category = 'Tudo';
let catalogVersion = '';
const cart = new Map();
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
banner.replaceChildren(...deliveryBanners.map(([file, alt]) => {
  const slide = element('figure');
  const image = element('img');
  image.src = '/assets/gastronomy/' + file;
  image.alt = alt;
  image.loading = 'lazy';
  image.decoding = 'async';
  slide.append(image);
  return slide;
}));
const dots = [...banner.children].map((slide, index) => button('', () => {
  holdRail(banner, deliveryInterval);
  banner.scrollTo({ left: index * banner.clientWidth, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
}, 'Ver destaque ' + (index + 1) + ' · ' + slide.querySelector('img').alt));
document.querySelector('.ar-pedido-banner-nav').append(
  railArrow(banner, -1, 'Destaque anterior'), ...dots, railArrow(banner, 1, 'Próximo destaque')
);
function updateBanner() {
  const active = Math.round(banner.scrollLeft / banner.clientWidth) || 0;
  dots.forEach((dot, index) => dot.setAttribute('aria-pressed', String(index === active)));
}
banner.addEventListener('scroll', updateBanner, { passive: true });
updateBanner();
if (dots.length > 1) enableRail(banner, deliveryInterval);

try {
  const saved = JSON.parse(localStorage.getItem(cartKey) || '[]');
  for (const line of saved) {
    if (typeof line.id === 'string' && Array.isArray(line.addons) && Number.isInteger(line.qty) && line.qty > 0 && line.qty <= 20) cart.set(keyOf(line), line);
  }
  pending = sessionStorage.getItem(pendingKey);
} catch {}

function saveCart() {
  try { localStorage.setItem(cartKey, JSON.stringify([...cart.values()].map(({note,...line})=>line))); } catch {}
}
function setPending(key) {
  pending = key;
  try {
    if (key) sessionStorage.setItem(pendingKey, key);
    else sessionStorage.removeItem(pendingKey);
  } catch {}
}
function element(tag, text) {
  const node = document.createElement(tag);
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
  by('pedido-checkout').hidden = false;
  by('ar-sacola-title').textContent = 'Sua sacola';
}
function launch() {
  showCheckout();
  if (!dialog.open) dialog.showModal();
  renderCart();
  refreshCatalog();
}
function clearQuote() {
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
function selectOptions(product, oldLine) {
  if (!dialog.open) dialog.showModal();
  by('ar-sacola-title').textContent = product.displayName || product.name;
  by('pedido-checkout').hidden = true;
  const variant = element('select');
  variant.id = 'pedido-variante';
  const variantLabel = element('label', product.variantLabel || 'Versão');
  variantLabel.htmlFor = variant.id;
  product.variants.forEach(option => variant.add(new Option(
    option.name + (product.variantRequired ? ' · '+brl(product.cents+option.cents) : option.cents ? ' · +'+brl(option.cents) : ''),
    option.id
  )));
  if(product.variantRequired)variant.add(new Option('Selecione um tamanho',''),0);
  if(product.variantRequired)variant.value='';
  if (oldLine?.variant) variant.value = oldLine.variant;
  const extras = product.addons.map(addon => {
    const input = element('input');
    input.type = 'checkbox';
    input.checked = oldLine?.addons.includes(addon.id) ?? false;
    const label = element('label');
    label.append(input, ' ' + addon.name + ' · +' + brl(addon.cents));
    return {label, input, id:addon.id};
  });
  const cancel = button('Voltar à sacola', () => {
    showCheckout();
    renderCart();
    if (oldLine) by('pedido-itens').querySelector('button')?.focus();
    else review.focus();
  });
  let quantity = oldLine?.qty || 1;
  const qty = element('output', quantity);
  const breakdown = element('strong');
  const maximum = Math.max(1, limitFor(product) - countProduct(product.id) + (oldLine?.qty || 0));
  const minus = button('−', () => { quantity--; price(); }, 'Diminuir quantidade');
  const plus = button('+', () => { quantity++; price(); }, 'Aumentar quantidade');
  const amount = element('div');
  amount.className = 'ar-pedido-quantidade';
  amount.append(minus,qty,plus);
  const observation = element('textarea');
  observation.rows = 2;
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
    by('pedido-itens').querySelector('button')?.focus();
  });
  apply.className = 'ar-pedido-confirmar';
  function price(){
    qty.value = quantity;
    minus.disabled = quantity<=1;
    plus.disabled = quantity>=maximum;
    apply.disabled = product.variantRequired&&!variant.value;
    breakdown.textContent=apply.disabled?'Selecione o tamanho':brl(quantity*linePrice(product,{variant:variant.value,addons:extras.filter(extra=>extra.input.checked).map(extra=>extra.id)}));
  }
  variant.onchange=price;
  for(const extra of extras)extra.input.onchange=price;
  options.replaceChildren();
  if(product.image){
    const picture=element('img');picture.src='/'+(product.detailImage||product.image);picture.alt='';picture.className='ar-pedido-detalhe-foto';
    if(product.group==='Bebidas')picture.classList.add('ar-pedido-bebida');
    options.append(picture);
  }
  options.append(element('p',product.note));
  if (product.variants.length) options.append(variantLabel, variant);
  const footer=element('div');footer.className='ar-pedido-editor-footer';
  footer.append(amount,breakdown);
  options.append(...extras.map(extra => extra.label),noteLabel, inlineStatus, footer, apply, cancel);
  options.hidden = false;
  price();
  renderCart();
  (product.variants.length ? variant : observation).focus();
}
function pick(product) {
  if (busy || countProduct(product.id) >= limitFor(product)) return;
  selectOptions(product);
}
function renderProducts() {
  const groups = ['Tudo',...new Set([...products.values()].map(item=>item.group))];
  if(groups.includes('Bebidas'))groups.push('Sucos');
  by('pedido-filtros').hidden = !products.size;
  by('pedido-sacola-fixa').hidden = !products.size;
  by('pedido-categorias').replaceChildren(...groups.map(group=>{
    const control=button(group,()=>{
      category=group;
      renderProducts();
      by('pedido-categorias').querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
    });
    control.setAttribute('aria-pressed',String(category===group));
    return control;
  }));
  const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const term=normalize(by('pedido-busca').value.trim());
  const filtered=[...products.values()].filter(item=>{
    const name=item.displayName || item.name;
    const group=displayGroup(item);
    const matches=category==='Tudo'||category===item.group||(category==='Sucos'&&group.startsWith('Sucos'));
    return matches && normalize([name,item.note,group,translate(name),translate(item.note),translate(group)].join(' ')).includes(term);
  });
  const sections=[...new Set(filtered.map(displayGroup))].map(group=>{
    const section=element('section');
    const grid=element('div');grid.className='ar-pedido-grade';
    grid.tabIndex=0;
    grid.setAttribute('aria-label',group);
    if (!term) enableRail(grid, deliveryInterval);
    for(const product of filtered.filter(item=>displayGroup(item)===group)){
      const row=element('article');
      if(product.group==='Bebidas')row.classList.add('ar-pedido-bebida');
      const copy=element('div');
      const price=product.cents === null ? 'Preço a confirmar' : (product.starting||product.variantRequired?'A partir de ':'')+brl(product.cents);
      const choose=button(product.deliveryPaused?'Só retirada':product.variantRequired?'Escolher tamanho':'Escolher',()=>{
        if(product.deliveryPaused && mode.value==='delivery'){
          mode.value='pickup';
          mode.dispatchEvent(new Event('change'));
        }
        pick(product);
      },'Escolher '+(product.displayName || product.name));
      choose.className='ar-pedido-escolher';
      const state=product.pending?'Opções em revisão':product.available<1?'Esgotado':null;
      copy.append(element('h3',product.displayName || product.name),element('strong',price));
      if(product.deliveryPaused && state)copy.append(element('small','Entrega pausada'));
      else if (product.cents !== null) copy.append(state?element('small',state):choose);
      const photo=element('div');photo.className='ar-pedido-foto';
      if(product.image){
        const image=element('img');image.alt='';image.src='/'+product.image;image.loading='lazy';image.decoding='async';
        photo.append(image);
      }else photo.append(element('span','Foto em breve'));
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
    const available = product && !paused && countProduct(line.id) <= product.available;
    valid &&= Boolean(available);
    const label = product?.displayName || product?.name || 'Item indisponível';
    const row = element('div');
    row.className = 'ar-pedido-row';
    const description = element('div');
    description.className = 'ar-pedido-item-text';
    description.append(element('strong', label + (paused?' · Entrega pausada':available?'':' · indisponível')));
    if (product) {
      subtotal += linePrice(product, line) * line.qty;
      const flavor = product.variants.find(option => option.id === line.variant)?.name;
      const extras = product.addons.filter(option => line.addons.includes(option.id)).map(option => option.name);
      description.append(element('small', [flavor, ...extras].filter(Boolean).join(' · ')));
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
  if(!valid && quote)clearQuote();
  open.setAttribute('aria-label', count ? 'Abrir sacola, ' + count + (count === 1 ? ' item' : ' itens') : 'Abrir sacola vazia');
  const delivery = mode.value === 'delivery';
  by('pedido-area').hidden = !delivery;
  for (const field of [cep, number]) {
    field.required = delivery;
    field.disabled = !delivery || busy;
  }
  mode.disabled = busy;
  by('pedido-subtotal').textContent = brl(quote?.subtotal ?? subtotal);
  by('pedido-taxa').textContent = delivery ? (quote ? brl(quote.fee) : 'A calcular') : brl(0);
  by('pedido-total').textContent = quote ? brl(quote.total) : delivery ? 'A calcular' : brl(subtotal);
  by('pedido-prazo').textContent = quote ? 'Prazo estimado de teste: ' + quote.minutes.join(' a ') + ' min.' : '';
  review.disabled = !loaded || busy || !options.hidden || !valid || !channels[mode.value] || (delivery && (!cep.value.trim() || !number.value.trim()));
  send.disabled = review.disabled || !quote;
  recover.hidden = !pending;
  recover.disabled = busy;
}
function requestContent() {
  return {
    mode:mode.value,
    ...(mode.value === 'delivery' && {address:{cep:cep.value, number:number.value}}),
    lines:[...cart.values()]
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
    products = new Map(data.catalog.map(product => [product.id, product]));
    for (const [key, line] of cart) {
      const product = products.get(line.id);
      if (!line.variant && product?.variants.length) {
        cart.delete(key);
        line.variant = product.variants[0].id;
        cart.set(keyOf(line), line);
      }
    }
    channels = data.channels;
    loaded = true;
  } catch {
    products.clear();
    channels = {pickup:false, delivery:false};
    loaded = false;
    quote = null;
  } finally {
    loadingCatalog = false;
    by('pedido-estado').textContent = loaded
      ? 'Entrega ' + (channels.delivery ? 'aberta' : 'fechada') + ' · Retirada ' + (channels.pickup ? 'aberta' : 'fechada')
      : 'Pedidos pelo site indisponíveis no momento. Você ainda pode conferir o cardápio.';
    const nextVersion=JSON.stringify([...products]);
    const changed=catalogVersion!==nextVersion;
    if(!options.hidden||(!changed&&document.activeElement?.closest('#pedido-itens'))){
      review.disabled ||= !channels[mode.value];
      send.disabled ||= !channels[mode.value];
    }else renderCart();
    if(changed){catalogVersion=nextVersion;renderProducts();}
  }
}
function showReceipt(result) {
  cart.clear();
  saveCart();
  setPending(null);
  quote = null;
  options.hidden = true;
  cep.value = number.value = '';
  notice.textContent = 'Pedido de teste ' + result.id + (result.status === 'cancelado' ? ' cancelado. ' : ' recebido. ') + 'Total ' + brl(result.total) + '. Nenhum pagamento foi feito.';
}
open.onclick = launch;
by('pedido-busca').addEventListener('input',renderProducts);
by('fechar-sacola').onclick = () => { if (!busy) dialog.close(); };
dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
dialog.addEventListener('close', showCheckout);
for (const field of [mode, cep, number]) field.addEventListener(field === mode ? 'change' : 'input', () => {
  if (field === mode && mode.value === 'pickup') cep.value = number.value = '';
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
    notice.textContent = 'Confira o total e o prazo antes de enviar.';
  } catch (error) {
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
setInterval(() => { if (!document.hidden && !busy) refreshCatalog(); }, 12000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && !busy) refreshCatalog(); });
