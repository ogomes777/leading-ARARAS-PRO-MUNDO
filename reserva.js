(() => {
 'use strict';
 // Reserva do Araras: card rápido (data, horário, pessoas) e mapa ilustrativo das mesas.
 // Prévia sem sistema oficial: a disponibilidade é ilustrativa e nada é enviado.
 const $ = (selector, root = document) => root.querySelector(selector);
 const section = $('#reserva');
 const quick = $('#rsv-quick');
 if (!section || !quick) return;

 const form = $('.rsv-quick-form', quick);
 const output = form.elements.guestsOut;
 const quickError = $('.rsv-quick-error', quick);
 const floor = $('#rsv-floor');
 const camera = $('.rsv-camera', section);
 const tabs = $('.rsv-zone-tabs', section);
 const summary = $('.rsv-summary-text', section);
 const editButton = $('.rsv-edit', section);
 const windowImage = $('.rsv-window img', section);
 const windowCaption = $('.rsv-window figcaption', section);
 const tableTitle = $('#rsv-table');
 const tableInfo = $('.rsv-table-info', section);
 const confirm = $('.rsv-confirm', section);
 const status = $('.rsv-status', section);
 const reduced = matchMedia('(prefers-reduced-motion: reduce)');
 const photo = src => (window.ararasPhotoSrc ? window.ararasPhotoSrc(src) : src);
 const MAX_GUESTS = 8;

 // Mesas da prévia anterior, agora numa única planta (x/y em % de cada ambiente).
 const zones = [
  { id: 'entrada', name: 'Entrada', caption: 'Chegada à casa', view: '01', alt: 'Fachada iluminada do Araras', box: [0, 0, 30, 100],
   tables: [['E1', 2, 30, 30], ['E2', 4, 72, 30], ['E3', 4, 34, 70]] },
  { id: 'salao', name: 'Salão', caption: 'Mesas no centro do bar', view: '04', alt: 'Madeira e mural no interior do Araras', box: [30, 0, 39, 100],
   tables: [['S1', 4, 25, 28], ['S2', 4, 75, 28], ['S3', 6, 25, 70], ['S4', 8, 75, 70]] },
  { id: 'parreiras', name: 'Parreiras', caption: 'Mesas junto ao verde', view: '08', alt: 'Vegetação iluminada na decoração do Araras', box: [69, 0, 31, 100],
   tables: [['P1', 2, 32, 28], ['P2', 4, 70, 46], ['P3', 6, 32, 74]] }
 ];
 const views = { all: { s: 1, x: 0, y: 0 }, entrada: { s: 1.85, x: 34, y: 0 }, salao: { s: 1.6, x: 0, y: 0 }, parreiras: { s: 1.8, x: -32, y: 0 } };

 let choice = load() || null;
 let selected = null;
 let view = 'all';
 const tables = new Map();

 function load() {
  try { return JSON.parse(sessionStorage.getItem('araras-reserva')); } catch { return null; }
 }
 function save() {
  try { sessionStorage.setItem('araras-reserva', JSON.stringify(choice)); } catch {}
 }
 function today() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts();
  const f = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return f.year + '-' + f.month + '-' + f.day;
 }
 function niceDate(value) {
  const [y, m, d] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).format(new Date(y, m - 1, d));
 }
 function people(n) { return n + (n === 1 ? ' pessoa' : ' pessoas'); }

 // ---------- card rápido ----------
 let lastTrigger = null;
 function setGuests(n) {
  n = Math.max(1, Math.min(MAX_GUESTS, n));
  output.value = String(n);
  form.dataset.guests = String(n);
  quick.querySelector('[data-step="-1"]').disabled = n <= 1;
  quick.querySelector('[data-step="1"]').disabled = n >= MAX_GUESTS;
 }
 function openQuick(trigger) {
  lastTrigger = trigger || null;
  form.elements.date.min = today();
  form.elements.date.value = choice?.date || '';
  form.elements.time.value = choice?.time || '';
  setGuests(choice?.guests || 2);
  quickError.textContent = '';
  quick.hidden = false;
  requestAnimationFrame(() => quick.classList.add('is-open'));
  document.documentElement.classList.add('rsv-quick-open');
  (form.elements.date.value ? form.querySelector('[type=submit]') : form.elements.date).focus({ preventScroll: true });
 }
 function closeQuick(restoreFocus = true) {
  if (quick.hidden) return;
  quick.classList.remove('is-open');
  document.documentElement.classList.remove('rsv-quick-open');
  setTimeout(() => { if (!quick.classList.contains('is-open')) quick.hidden = true; }, reduced.matches ? 0 : 240);
  if (restoreFocus) lastTrigger?.focus({ preventScroll: true });
 }
 quick.querySelectorAll('[data-step]').forEach(button => {
  button.onclick = () => setGuests(Number(form.dataset.guests) + Number(button.dataset.step));
 });
 $('.rsv-quick-close', quick).onclick = () => closeQuick();
 document.addEventListener('keydown', event => { if (event.key === 'Escape' && !quick.hidden) closeQuick(); });
 document.addEventListener('pointerdown', event => {
  if (quick.hidden || quick.contains(event.target) || event.target.closest('[data-reserve-open],.nav-reserve')) return;
  closeQuick(false);
 });
 form.onsubmit = event => {
  event.preventDefault();
  const date = form.elements.date.value;
  const time = form.elements.time.value;
  if (!date || !time) { quickError.textContent = 'Escolha a data e o horário.'; (date ? form.elements.time : form.elements.date).focus(); return; }
  if (date < today()) { quickError.textContent = 'Escolha uma data a partir de hoje.'; form.elements.date.focus(); return; }
  choice = { date, time, guests: Number(form.dataset.guests) };
  save();
  closeQuick(false);
  render();
  const header = document.querySelector('#experience > header');
  const top = section.getBoundingClientRect().top + scrollY - (header?.offsetHeight || 0);
  window.scrollTo({ top, behavior: reduced.matches ? 'instant' : 'smooth' });
  $('#reserve-title').focus({ preventScroll: true });
 };

 // Botão Reservar da barra, links "Reservar mesa" do rodapé e "Alterar" da seção abrem o card.
 document.addEventListener('click', event => {
  const trigger = event.target.closest('.nav-reserve,[data-reserve-open],footer a[href="#reserva"]');
  if (!trigger) return;
  event.preventDefault();
  if (!quick.hidden && lastTrigger === trigger) { closeQuick(); return; }
  openQuick(trigger);
 });

 // ---------- planta ----------
 function seeded(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 1000) / 1000;
 }
 function build() {
  for (const zone of zones) {
   const [x, y, w, h] = zone.box;
   const area = document.createElement('div');
   area.className = 'rsv-zone rsv-zone-' + zone.id;
   area.style.cssText = `left:${x}%;top:${y}%;width:${w}%;height:${h}%`;
   const label = document.createElement('span');
   label.className = 'rsv-zone-label';
   label.textContent = zone.name;
   area.append(label);
   for (const [id, seats, tx, ty] of zone.tables) {
    const table = document.createElement('button');
    table.type = 'button';
    table.className = 'rsv-table seats-' + seats;
    table.style.left = tx + '%';
    table.style.top = ty + '%';
    const top = document.createElement('span');
    top.className = 'rsv-top';
    const chairs = document.createElement('span');
    chairs.className = 'rsv-chairs';
    for (let i = 0; i < seats; i++) {
     const chair = document.createElement('i');
     chair.style.setProperty('--a', (360 / seats * i + (seats === 2 ? 90 : 0)) + 'deg');
     chairs.append(chair);
    }
    const pin = document.createElement('span');
    pin.className = 'rsv-pin';
    pin.innerHTML = `<b>${id}</b><small>${seats} lugares</small>`;
    table.append(chairs, top, pin);
    table.onclick = () => pick(id);
    area.append(table);
    tables.set(id, { id, seats, zone, el: table, state: 'idle' });
   }
   floor.append(area);
  }
  const all = document.createElement('button');
  all.type = 'button';
  all.textContent = 'Casa inteira';
  all.dataset.view = 'all';
  tabs.append(all, ...zones.map(zone => {
   const button = document.createElement('button');
   button.type = 'button';
   button.textContent = zone.name;
   button.dataset.view = zone.id;
   return button;
  }));
  tabs.addEventListener('click', event => {
   const button = event.target.closest('[data-view]');
   if (button) fly(button.dataset.view);
  });
 }
 function fly(target) {
  view = target;
  const v = views[target];
  floor.style.setProperty('--zoom', v.s);
  floor.style.setProperty('--pan-x', v.x + '%');
  floor.style.setProperty('--pan-y', v.y + '%');
  tabs.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === target)));
  const zone = zones.find(z => z.id === target) || (selected && tables.get(selected).zone) || zones[1];
  showWindow(zone);
  floor.querySelectorAll('.rsv-zone').forEach(z => z.classList.toggle('is-focus', target !== 'all' && z.classList.contains('rsv-zone-' + target)));
 }
 function showWindow(zone) {
  const src = photo('assets/galeria-inicio/foto-' + zone.view + '-detalhe.avif');
  if (windowImage.getAttribute('src') !== src) {
   windowImage.src = src;
   windowImage.alt = zone.alt;
  }
  windowCaption.textContent = zone.name + ' · ' + zone.caption;
 }
 function render() {
  const ready = Boolean(choice);
  section.classList.toggle('rsv-ready', ready);
  if (ready) {
   summary.innerHTML = `<b>${niceDate(choice.date)}</b> às <b>${choice.time}</b> · <b>${people(choice.guests)}</b>`;
   editButton.textContent = 'Alterar';
  } else {
   summary.textContent = 'Escolha data, horário e pessoas para ver as mesas livres.';
   editButton.textContent = 'Escolher data e horário';
  }
  let free = 0;
  for (const table of tables.values()) {
   let state = 'idle';
   let note = 'escolha data e horário';
   if (ready) {
    if (table.seats < choice.guests) { state = 'small'; note = 'pequena para ' + people(choice.guests); }
    else if (seeded(choice.date + choice.time + table.id) < .34) { state = 'taken'; note = 'reservada'; }
    else { state = 'free'; note = 'disponível'; free++; }
   }
   if (selected === table.id && state === 'free') state = 'mine';
   table.state = state;
   table.el.dataset.state = state;
   table.el.disabled = state === 'taken' || state === 'small';
   table.el.setAttribute('aria-pressed', String(state === 'mine'));
   table.el.setAttribute('aria-label', `Mesa ${table.id}, ${table.zone.name}, ${table.seats} lugares, ${state === 'mine' ? 'sua escolha' : note}`);
  }
  if (selected && tables.get(selected).state !== 'mine') selected = null;
  if (!selected) {
   tableTitle.textContent = ready ? (free ? 'Escolha uma mesa no mapa' : 'Nenhuma mesa livre nesse horário') : 'Escolha uma mesa no mapa';
   tableInfo.textContent = ready ? (free ? free + (free === 1 ? ' mesa livre' : ' mesas livres') + ' para ' + people(choice.guests) + '.' : 'Tente outro horário.') : '';
   confirm.disabled = true;
  }
 }
 function pick(id) {
  if (!choice) { openQuick(editButton); return; }
  const table = tables.get(id);
  if (table.state !== 'free' && table.state !== 'mine') return;
  selected = id;
  status.textContent = '';
  render();
  tableTitle.textContent = 'Mesa ' + id + ' · ' + table.zone.name;
  tableInfo.textContent = table.seats + ' lugares · ' + niceDate(choice.date) + ' às ' + choice.time + ' · ' + people(choice.guests);
  confirm.disabled = false;
  if (view !== table.zone.id) fly(table.zone.id);
  else showWindow(table.zone);
 }
 confirm.onclick = () => {
  if (!selected || !choice) return;
  const table = tables.get(selected);
  status.textContent = 'Prévia: mesa ' + table.id + ' · ' + table.zone.name + ' · ' + people(choice.guests) + ' · ' +
   choice.date.split('-').reverse().join('/') + ' às ' + choice.time + '. A confirmação de reservas virá com o mapa oficial.';
 };

 build();
 fly('all');
 render();
})();
