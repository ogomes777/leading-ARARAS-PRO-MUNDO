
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
const cartKey = 'araras-pedido-teste-cart-v2';
const pendingKey = 'araras-pedido-teste-recibo';
const keyOf = line => JSON.stringify([line.id, line.variant, line.addons]);
let products = new Map();
let channels = {pickup:false, delivery:false};
let loaded = false;
let busy = false;
let loadingCatalog = false;
let quote = null;
let pending = null;
const cart = new Map();

try {
  const saved = JSON.parse(localStorage.getItem(cartKey) || '[]');
  for (const line of saved) {
    if (typeof line.id === 'string' && Array.isArray(line.addons) && Number.isInteger(line.qty) && line.qty > 0 && line.qty <= 20) cart.set(keyOf(line), line);
  }
  for (const [id, qty] of JSON.parse(localStorage.getItem('araras-pedido-teste-v1') || '{}').cart || []) {
    if (!localStorage.getItem(cartKey) && typeof id === 'string' && Number.isInteger(qty) && qty > 0 && qty <= 20) {
      const line = {id, qty, variant:null, addons:[]};
      cart.set(keyOf(line), line);
    }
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
function launch() {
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
  renderCardapio();
}
function selectOptions(product, oldLine) {
  launch();
  const variant = element('select');
  variant.id = 'pedido-variante';
  const variantLabel = element('label', 'Variante');
  variantLabel.htmlFor = variant.id;
  product.variants.forEach(option => variant.add(new Option(option.name + (option.cents ? ' · +' + brl(option.cents) : ''), option.id)));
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
    options.hidden = true;
    renderCart();
    if (oldLine) by('pedido-itens').querySelector('button')?.focus();
    else review.focus();
  });
  const apply = button(oldLine ? 'Salvar opções' : 'Adicionar à sacola', () => {
    const line = {
      id:product.id,
      variant:variant.value || null,
      addons:extras.filter(extra => extra.input.checked).map(extra => extra.id),
      note:oldLine?.note
    };
    const current = products.get(product.id);
    if (!oldLine && (!current || countProduct(product.id) >= limitFor(current))) {
      notice.textContent = 'Não há mais unidades disponíveis dessa porção.';
      return;
    }
    if (oldLine) cart.delete(keyOf(oldLine));
    options.hidden = true;
    updateLine(line, (cart.get(keyOf(line))?.qty || 0) + (oldLine?.qty || 1));
    by('pedido-itens').querySelector('button')?.focus();
  });
  options.replaceChildren(element('legend', product.name));
  if (product.variants.length) options.append(variantLabel, variant);
  options.append(...extras.map(extra => extra.label), apply, cancel);
  options.hidden = false;
  renderCart();
  (product.variants.length ? variant : extras[0]?.input)?.focus();
}
function pick(product) {
  if (busy || countProduct(product.id) >= limitFor(product)) return;
  if (product.variants.length || product.addons.length) return selectOptions(product);
  const line = {id:product.id, variant:null, addons:[]};
  updateLine(line, (cart.get(keyOf(line))?.qty || 0) + 1);
  by('pedido-mensagem').textContent = 'Sacola atualizada.';
}
function renderCardapio() {
  const hook = by('pedido-cardapio');
  const name = by('menu-dish-name')?.textContent?.trim();
  if (!hook || !name) return;
  const link = element('a', 'Pedir para entrega ou retirada ↓');
  link.className = 'ar-pedido-link';
  link.href = '#delivery';
  const product = [...products.values()].find(item => item.menuName === name);
  if (!product) return hook.replaceChildren(link);
  const add = button(brl(product.cents) + ' · Adicionar à sacola', () => {
    pick(product);
    if (!dialog.open) hook.querySelector('button')?.focus();
  }, 'Adicionar ' + product.name + ' à sacola');
  add.disabled = countProduct(product.id) >= limitFor(product);
  hook.replaceChildren(add, button(open.textContent, launch), link);
}
function renderProducts() {
  by('pedido-produtos').replaceChildren(...[...products.values()].map(product => {
    const row = element('article');
    const add = button('Adicionar à sacola', () => pick(product), 'Adicionar ' + product.name + ' ao pedido');
    add.disabled = product.available < 1;
    row.append(element('h3', product.name), element('p', product.note), element('p', product.available ? brl(product.cents) : 'Esgotado'), add);
    return row;
  }));
  renderCardapio();
}
function linePrice(product, line) {
  const variant = product.variants.find(option => option.id === line.variant);
  const extras = product.addons.filter(option => line.addons.includes(option.id));
  return product.cents + (variant?.cents || 0) + extras.reduce((sum, extra) => sum + extra.cents, 0);
}
function renderCart() {
  open.textContent = 'Sacola (' + [...cart.values()].reduce((sum, line) => sum + line.qty, 0) + ')';
  let valid = cart.size > 0;
  let subtotal = 0;
  const rows = [...cart.values()].map(line => {
    const product = products.get(line.id);
    const available = product && countProduct(line.id) <= product.available;
    valid &&= Boolean(available);
    const label = product?.name || 'Item indisponível';
    const row = element('div');
    row.className = 'ar-pedido-row';
    const description = element('div');
    description.className = 'ar-pedido-item-text';
    description.append(element('strong', label + (available ? '' : ' · indisponível')));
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
    more.disabled = busy || !product || countProduct(line.id) >= limitFor(product);
    controls.append(less, element('span', line.qty), more);
    row.append(description, controls);
    return row;
  });
  by('pedido-itens').replaceChildren(...(rows.length ? rows : [element('p', 'Sua sacola está vazia.')]));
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
    const data = await getJson('/api/catalogo');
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
      ? 'Retirada ' + (channels.pickup ? 'aberta' : 'fechada') + ' · Delivery ' + (channels.delivery ? 'aberto' : 'fechado') + ' · Ambiente de teste.'
      : 'Pedidos pelo site indisponíveis no momento. Você ainda pode conferir o cardápio.';
    renderCart();
    renderProducts();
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
by('fechar-sacola').onclick = () => { if (!busy) dialog.close(); };
dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
dialog.addEventListener('close', () => { options.hidden = true; });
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
    quote = await getJson('/api/cotacao', content);
    notice.textContent = 'Confira o total e o prazo antes de enviar.';
  } catch (error) {
    notice.textContent = error.status ? error.message : 'Não foi possível calcular agora. Tente novamente.';
  } finally {
    busy = false;
    renderCart();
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
    showReceipt(await getJson('/api/pedidos', content));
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
const dish = by('menu-dish-name');
if (dish) new MutationObserver(renderCardapio).observe(dish, {childList:true, subtree:true});
renderCart();
refreshCatalog();
setInterval(() => { if (!document.hidden && !busy) refreshCatalog(); }, 12000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && !busy) refreshCatalog(); });
