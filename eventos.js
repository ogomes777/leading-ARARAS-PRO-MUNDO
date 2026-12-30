import { visitRequest } from './visitas.js';
import { advanceRail, enableRail, holdRail } from './galerias.js';
import { agendaAraras, eventCategories } from './agenda-araras.js?v=ninho';

const section = document.querySelector('#eventos');
const agenda = section.querySelector('.events-agenda');
const status = section.querySelector('.events-status');
const dialog = section.querySelector('dialog');
const form = dialog.querySelector('form');
const details = dialog.querySelector('.events-details');
const feedback = dialog.querySelector('.events-feedback');
const submit = form.querySelector('button');
const filters = section.querySelector('.events-categories');
const arrows = section.querySelector('.events-arrows');
let selected;
let category = 'all';
let events = [];
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function openEvent(event) {
  selected = event;
  feedback.textContent = '';
  dialog.querySelector('.events-date').textContent = event.dateLabel;
  dialog.querySelector('h3').textContent = event.title;
  details.replaceChildren();
  if (event.details?.length) {
    details.append(element('p', event.description, 'events-intro'));
    for (const part of event.details) {
      details.append(element('h4', part.title), element('p', part.text));
    }
  }
  dialog.classList.toggle('has-details', Boolean(event.details?.length));
  dialog.querySelector('.events-session').textContent = event.details?.length
    ? 'O dia e o horário serão confirmados em breve. Peça um aviso por e-mail.'
    : 'Deixe seu e-mail para receber a programação deste evento.';
  dialog.showModal();
  dialog.scrollTop = 0;
}

dialog.querySelector('.events-close').onclick = () => dialog.close();
form.onsubmit = async e => {
  e.preventDefault();
  submit.disabled = true;
  feedback.textContent = '';
  try {
    const result = await visitRequest('/api/eventos/avisos', {eventId:selected.id, email:form.elements.email.value.trim()});
    feedback.textContent = result.message;
  } catch {
    feedback.textContent = 'Não foi possível registrar o aviso. Tente novamente.';
  } finally {
    submit.disabled = false;
  }
};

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
  const button = element('button', event.id === 'ninho' ? 'Conhecer o Ninho' : 'Avise-me por e-mail', 'house-button');
  button.setAttribute('aria-haspopup', 'dialog');
  button.type = 'button';
  button.onclick = () => openEvent(event);
  copy.append(date, element('h3', event.title));
  if(event.description)copy.append(element('p',event.description));
  copy.append(button);
  card.append(copy);
  return card;
}

function renderAgenda(reset = false) {
  const month = new Intl.DateTimeFormat('en-CA', { month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' });
  const now = new Date();
  const {year, month: number} = Object.fromEntries(month.formatToParts(now).map(part => [part.type, part.value]));
  const matches = events.filter(event => {
    if (category === 'all') return true;
    if (category !== 'month') return event.categories.includes(category);
    if (event.month) return event.month === year + '-' + number;
    return event.at && month.format(new Date(event.at)) === month.format(now);
  });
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

loadAgenda();
