import { lastReservationDate, localDate, reservationTimes, reservationZones as zones } from './mapa-reservas.js';
import { locale } from './idioma.js';
import { sendVisit, visitRequest } from './visitas.js';

(() => {
 'use strict';
 const $ = (selector, root = document) => root.querySelector(selector);
 const section = $('#reserva');
 const quick = $('#rsv-quick');
 if (!section || !quick) return;

 const form = $('.rsv-quick-form', quick);
 const output = form.elements.guestsOut;
 const time = form.elements.time;
 const quickSubmit = form.querySelector('[type=submit]');
 const quickError = $('.rsv-quick-error', quick);
 const floor = $('#rsv-floor');
 const tabs = $('.rsv-zone-tabs', section);
 const summary = $('.rsv-summary-text', section);
 const editButton = $('.rsv-edit', section);
 const windowImage = $('.rsv-window img', section);
 const windowCaption = $('.rsv-window figcaption', section);
 const tableTitle = $('#rsv-table');
 const tableInfo = $('.rsv-table-info', section);
 const booking = $('.rsv-booking', section);
 const confirm = $('.rsv-confirm', booking);
 const tableList = $('#rsv-table-list', section);
 const status = $('.rsv-status', section);
 const reduced = matchMedia('(prefers-reduced-motion: reduce)');
 const photo = src => (window.ararasPhotoSrc ? window.ararasPhotoSrc(src) : src);
 const MAX_GUESTS = 20;
 const views = { all: { s: 1, x: 0 }, entrada: { s: 1.5, x: -32 }, salao: { s: 1.25, x: 18 }, parreiras: { s: 1.25, x: -12 }, calcada: { s: 1, x: 0 }, externa: { s: 1, x: 0 } };
 const send = sendVisit('/api/reservas');

 let choice = load() || null;
 let selected = null;
 let view = 'all';
 let availability = null;
 let bookingPending = false;
 let searchPending = false;
 let quickRevision = 0;
 let bookedId = null;
 const tables = new Map();
 const tour = $('#rsv-tour', section), tourFrame = $('iframe', tour);
 const tourOpen = $('.rsv-tour-open', section), tourClose = $('.rsv-tour-close', section);
 const flat = $('.rsv-flat', section);
 let pendingTourTable = null;
 function syncTour() {
   if (tour.hidden || !tourFrame.contentWindow) return;
   tourFrame.contentWindow.postMessage({type:'araras-tour:state',states:Object.fromEntries(
     [...tables.values()].map(t=>[t.id,t.state])),selected,busy:bookingPending},location.origin);
 }
 tourOpen.onclick = () => {
   tour.hidden=false;flat.hidden=true;tourOpen.hidden=true;tourClose.hidden=false;
   tourOpen.setAttribute('aria-expanded','true');
   if (!tourFrame.getAttribute('src')) tourFrame.src=tourFrame.dataset.src;
   tourClose.focus({preventScroll:true});
 };
 tourClose.onclick = () => {
   tour.hidden=true;flat.hidden=false;tourOpen.hidden=false;tourClose.hidden=true;
   tourOpen.setAttribute('aria-expanded','false');tourFrame.removeAttribute('src');tourOpen.focus();
 };
 tourFrame.addEventListener('load',syncTour);
 window.addEventListener('message',event=>{
   if(tour.hidden||event.origin!==location.origin||event.source!==tourFrame.contentWindow)return;
   if(event.data?.type==='araras-tour:ready'){syncTour();return;}
   if(event.data?.type!=='araras-tour:select'||typeof event.data.id!=='string'||!tables.has(event.data.id)||bookingPending)return;
   const id=event.data.id;
   if(!availability){pendingTourTable=id;openQuick(tourClose);return;}
   pick(id);
   if(selected===id) $('.rsv-panel',section).scrollIntoView({block:'nearest',behavior:reduced.matches?'instant':'smooth'});
 });

 function load() {
  try { return JSON.parse(sessionStorage.getItem('araras-reserva')); } catch { return null; }
 }
 function save() {
  try { sessionStorage.setItem('araras-reserva', JSON.stringify(choice)); } catch {}
 }
 function niceDate(value) {
  const [y, m, d] = value.split('-').map(Number);
  return new Intl.DateTimeFormat(locale(), { weekday: 'short', day: '2-digit', month: '2-digit' }).format(new Date(y, m - 1, d));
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
  if (bookingPending) return;
  lastTrigger = trigger || null;
  form.elements.date.min = localDate();
  form.elements.date.max = lastReservationDate();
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
  quickRevision++;
  quick.classList.remove('is-open');
  document.documentElement.classList.remove('rsv-quick-open');
  setTimeout(() => { if (!quick.classList.contains('is-open')) quick.hidden = true; }, reduced.matches ? 0 : 240);
  if (restoreFocus) { pendingTourTable=null; lastTrigger?.focus({ preventScroll: true }); }
 }
 time.append(...reservationTimes.map(value => new Option(value, value)));
 quick.querySelectorAll('[data-step]').forEach(button => {
  button.onclick = () => setGuests(Number(form.dataset.guests) + Number(button.dataset.step));
 });
 $('.rsv-quick-close', quick).onclick = () => closeQuick();
 document.addEventListener('keydown', event => { if (event.key === 'Escape' && !quick.hidden) closeQuick(); });
 document.addEventListener('pointerdown', event => {
  if (quick.hidden || quick.contains(event.target) || event.target.closest('[data-reserve-open],.nav-reserve')) return;
  pendingTourTable=null;
  closeQuick(false);
 });
 form.onsubmit = async event => {
  event.preventDefault();
  if (searchPending) return;
  if (!form.reportValidity()) return;
  const date = form.elements.date.value;
  const next = { date, time: time.value, guests: Number(form.dataset.guests) };
  const revision = quickRevision;
  searchPending = quickSubmit.disabled = true;
  quickError.textContent = '';
  try {
   const available = await findTables(next);
   if (revision !== quickRevision) return;
   choice = next;
   availability = available;
   selected = bookedId = null;
   booking.reset();
   status.textContent = '';
   save();
   closeQuick(false);
   fly('all');
   render();
   const wanted=pendingTourTable;pendingTourTable=null;
   if(wanted){
     pick(wanted);
     if(selected!==wanted)status.textContent='A mesa escolhida no 3D não está disponível para este grupo e horário.';
   }
   section.scrollIntoView({ block: 'start', behavior: reduced.matches ? 'instant' : 'smooth' });
   $('#reserve-title').focus({ preventScroll: true });
  } catch (error) {
   if (revision === quickRevision) quickError.textContent = error.message;
  } finally {
   searchPending = quickSubmit.disabled = false;
  }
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
 async function findTables(criteria) {
  try {
   const result = await visitRequest('/api/reservas/disponibilidade?' + new URLSearchParams(criteria));
   return new Set(result.available);
  } catch (error) {
   if (error.status === 404 || error.status === 200) throw new Error('Reservas online em breve.');
   throw error;
  }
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
   for (const [id, seats, tx, ty, shape] of zone.tables) {
    const table = document.createElement('button');
    table.type = 'button';
    table.className = 'rsv-table seats-' + seats;
    if (shape) table.classList.add('rsv-' + shape);
    table.style.left = tx + '%';
    table.style.top = ty + '%';
    const top = document.createElement('span');
    top.className = 'rsv-top';
    const chairs = document.createElement('span');
    chairs.className = 'rsv-chairs';
    const markers = Math.min(seats, 10);
    for (let i = 0; i < markers; i++) {
     const chair = document.createElement('i');
     chair.style.setProperty('--a', (360 / markers * i) + 'deg');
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
  const ready = Boolean(availability);
  section.classList.toggle('rsv-ready', ready);
  if (ready) {
   summary.textContent = niceDate(choice.date) + ' às ' + choice.time + ' · ' + people(choice.guests);
   editButton.textContent = 'Alterar';
  } else {
   summary.textContent = 'Escolha data, horário e pessoas para ver as mesas livres.';
   editButton.textContent = 'Escolher data e horário';
  }
  const free = [];
  for (const table of tables.values()) {
   let state = 'idle';
   let note = 'escolha data e horário';
   if (ready) {
    if (table.seats < choice.guests) { state = 'small'; note = 'pequena para ' + people(choice.guests); }
    else if (!availability.has(table.id)) { state = 'taken'; note = 'reservada'; }
    else { state = 'free'; note = 'disponível'; free.push(table); }
   }
   if (selected === table.id && state === 'free') state = 'mine';
   table.state = state;
   table.el.dataset.state = state;
   table.el.disabled = bookingPending || state === 'taken' || state === 'small';
   table.el.setAttribute('aria-pressed', String(state === 'mine'));
   table.el.setAttribute('aria-label', `Mesa ${table.id}, ${table.zone.name}, ${table.seats} lugares, ${state === 'mine' ? 'sua escolha' : note}`);
  }
  if (selected && tables.get(selected).state !== 'mine') selected = null;
  tableList.replaceChildren(new Option('Escolha uma mesa', ''), ...free.map(table =>
   new Option(`Mesa ${table.id} · ${table.zone.name} · ${table.seats} lugares`, table.id)
  ));
  tableList.value = selected || '';
  tableList.parentElement.hidden = !free.length;
  tableList.disabled = bookingPending;
  booking.hidden = !selected;
  confirm.disabled = bookingPending || !selected;
  if (!selected) {
   tableTitle.textContent = bookedId ? 'Reserva registrada' :
    (ready && !free.length ? 'Nenhuma mesa livre nesse horário' : 'Escolha uma mesa no mapa');
   tableInfo.textContent = ready && !bookedId ? (free.length
    ? free.length + (free.length === 1 ? ' mesa livre' : ' mesas livres') + ' para ' + people(choice.guests) + '.'
    : 'Tente outro horário.') : '';
  } else {
   const table = tables.get(selected);
   tableTitle.textContent = 'Mesa ' + table.id + ' · ' + table.zone.name;
   tableInfo.textContent = table.seats + ' lugares · ' + niceDate(choice.date) + ' às ' + choice.time + ' · ' + people(choice.guests);
  }
  syncTour();
 }
 function pick(id) {
  if (bookingPending) return;
  if (!availability) { openQuick(editButton); return; }
  const table = tables.get(id);
  if (!table) return;
  if (table.state !== 'free' && table.state !== 'mine') return;
  selected = id;
  bookedId = null;
  status.textContent = '';
  render();
  if (view !== table.zone.id) fly(table.zone.id);
 }
 tableList.onchange = () => {
  if (tableList.value) pick(tableList.value);
  else { selected = null; render(); }
 };
 booking.onsubmit = async event => {
  event.preventDefault();
  if (!selected || bookingPending) return;
  const input = new FormData(booking);
  bookingPending = true;
  render();
  status.textContent = 'Confirmando a mesa…';
  try {
   const receipt = await send({ ...choice, tableId: selected, name: input.get('name'), phone: input.get('phone') });
   availability.delete(receipt.table.id);
   bookedId = receipt.id;
   selected = null;
   booking.reset();
   status.textContent = `Código ${receipt.id} · Mesa ${receipt.table.id} · ${niceDate(receipt.date)} às ${receipt.time} · ${people(receipt.guests)}.`;
  } catch (error) {
   status.textContent = error.message;
   if (error.status === 409) {
    try { availability = await findTables(choice); } catch {}
   }
  } finally {
   bookingPending = false;
   render();
   status.focus({ preventScroll: true });
  }
 };

 build();
 fly('all');
 render();
 if (choice) {
  const stored = choice;
  findTables(stored).then(available => {
   if (choice === stored) { availability = available; render(); }
  }).catch(() => {});
 }
})();
