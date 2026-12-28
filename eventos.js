import { visitRequest } from './visitas.js';
import { advanceRail, enableRail, holdRail } from './galerias.js';
import { agendaAraras, eventCategories } from './agenda-araras.js';

const section = document.querySelector('#eventos');
const agenda = section.querySelector('.events-agenda');
const status = section.querySelector('.events-status');
const dialog = section.querySelector('dialog');
const form = dialog.querySelector('form');
const quantity = form.elements.quantity;
const total = dialog.querySelector('.events-total');
const feedback = dialog.querySelector('.events-feedback');
const finish = dialog.querySelector('.events-finish');
const submit = form.querySelector('[type="submit"]');
const payment = dialog.querySelector('.events-payment');
const simulate = dialog.querySelector('.events-simulate');
const tickets = dialog.querySelector('.events-tickets');
const filters = section.querySelector('.events-categories');
const arrows = section.querySelector('.events-arrows');
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
let selected;
let pending = false;
let category = 'all';
let events = [];
let currentKey;
const attempts = new Map();

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function showTotal() {
  total.textContent = 'Total de teste  ·  ' + currency.format(selected.cents * Number(quantity.value) / 100);
}

function openEvent(event) {
  selected = event;
  tickets.hidden = payment.hidden = true;
  tickets.replaceChildren();
  feedback.textContent = event.available ? '' : [event.dateLabel, event.description, event.details].filter(Boolean).join('\n');
  dialog.querySelector('h3').textContent = event.title;
  finish.hidden = Boolean(event.available);
  form.hidden = !event.available;
  if (!event.available) { dialog.showModal(); return; }
  form.hidden = false;
  dialog.querySelector('.events-session').textContent = event.dateLabel;
  quantity.replaceChildren(...Array.from({ length: Math.min(6, event.available) }, (_, i) => new Option(i + 1, i + 1)));
  showTotal();
  dialog.showModal();
}

function eventCard(event) {
  const card = element('article', '', 'events-card');
  const image = event.image ? element('img') : null;
  if (image) {
    image.src = event.image;
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    card.append(image);
    card.classList.add('has-photo');
  }
  const copy = element('div', '', 'events-copy');
  const date = element('p', event.dateLabel, 'events-date');
  const button = element('button', event.available ? 'Testar ingresso' : event.id === 'ninho' ? 'Conhecer o Ninho' : 'Ver programação', 'house-button');
  button.type = 'button';
  if (event.available === 0) button.textContent = 'Lote de teste esgotado';
  button.onclick = () => openEvent(event);
  copy.append(date, element('h3', event.title), element('p', event.description));
  if (event.available !== null && event.available !== undefined) {
    copy.append(element('p', currency.format(event.cents / 100) + ' · valor de teste', 'events-price'));
  }
  copy.append(button);
  card.append(copy);
  return card;
}

function renderAgenda(reset = false) {
  const month = new Intl.DateTimeFormat('en-CA', { month: 'numeric', year: 'numeric', timeZone: 'America/Sao_Paulo' });
  const current = month.format(new Date());
  const matches = events.filter(event => category === 'all' ||
    (category === 'month' ? event.at && month.format(new Date(event.at)) === current : event.categories.includes(category)));
  const left = reset ? 0 : agenda.scrollLeft;
  agenda.replaceChildren(...matches.map(eventCard));
  agenda.scrollLeft = left;
  holdRail(agenda);
  arrows.hidden = matches.length < 2;
  status.textContent = matches.length ? '' : 'Nenhum evento previsto para este mês.';
}

async function loadAgenda() {
  try {
    const result = await visitRequest('/api/eventos');
    events = result.events;
  } catch {
    events = agendaAraras.filter(event => !event.at || Date.parse(event.at) > Date.now()).map(event => ({ ...event, available: null }));
  }
  renderAgenda();
}

filters.append(...eventCategories.map(([id, label]) => {
  const button = element('button', label);
  button.type = 'button';
  button.setAttribute('aria-pressed', String(id === category));
  button.onclick = () => {
    category = id;
    for (const control of filters.children) control.setAttribute('aria-pressed', String(control === button));
    renderAgenda(true);
  };
  return button;
}));
arrows.onclick = event => {
  const direction = event.target.closest('[data-direction]')?.dataset.direction;
  if (direction) {
    holdRail(agenda);
    advanceRail(agenda, Number(direction));
  }
};
enableRail(agenda);

function showReceipt(receipt) {
  form.hidden = true;
  if (receipt.paymentStatus === 'aguardando_pix') {
    payment.hidden = false;
    payment.querySelector('input').value = receipt.pixCode;
    feedback.textContent = 'Aguardando pagamento de teste · validade de 15 minutos.';
    simulate.focus();
    return;
  }
  payment.hidden = true;
  tickets.hidden = false;
  finish.hidden = false;
  feedback.textContent = 'Pix simulado aprovado. Apresente um QR por pessoa na entrada de teste.';
  tickets.replaceChildren(...receipt.admissions.map((token, index) => {
    const item = element('figure');
    const qr = element('img');
    qr.src = '/api/eventos/entrada/' + token + '.svg';
    qr.alt = 'QR do ingresso ' + (index + 1);
    const link = element('a', 'Abrir ingresso ' + (index + 1));
    link.href = '/ingresso.html?codigo=' + token;
    const caption = element('figcaption');
    caption.append(link);
    item.append(qr, caption);
    return item;
  }));
  finish.focus();
}

quantity.onchange = showTotal;
dialog.querySelector('.events-close').onclick = () => { if (!pending) dialog.close(); };
finish.onclick = () => dialog.close();
dialog.addEventListener('cancel', event => { if (pending) event.preventDefault(); });
dialog.addEventListener('close', loadAgenda);
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (pending) return;
  const count = Number(quantity.value);
  pending = true;
  submit.disabled = quantity.disabled = true;
  feedback.textContent = 'Confirmando…';
  try {
    const attempt = [selected.id, count].join(':');
    currentKey = attempts.get(attempt) || crypto.randomUUID();
    attempts.set(attempt, currentKey);
    try {
      showReceipt(await visitRequest('/api/eventos/ingressos', {
        key: currentKey, eventId: selected.id, quantity: count, expectedCents: selected.cents
      }));
    } catch (error) {
      if (error.status === 410) attempts.delete(attempt);
      throw error;
    }
  } catch (error) {
    feedback.textContent = error.message + (error.status === 409 ? ' Volte à agenda para atualizar as opções.' : '');
  } finally {
    pending = false;
    submit.disabled = quantity.disabled = false;
  }
});
simulate.onclick = async () => {
  pending = simulate.disabled = true;
  try {
    showReceipt(await visitRequest('/api/eventos/pix-teste', { key: currentKey }));
  } catch (error) {
    feedback.textContent = error.message;
    if (error.status === 410) { payment.hidden = true; finish.hidden = false; }
  } finally {
    pending = simulate.disabled = false;
  }
};
loadAgenda();
