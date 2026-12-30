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
 const summary = $('.rsv-summary-text', section);
 const editButton = $('.rsv-edit', section);
 const tableTitle = $('#rsv-table');
 const tableInfo = $('.rsv-table-info', section);
 const booking = $('.rsv-booking', section);
 const confirm = $('.rsv-confirm', booking);
 const panel = $('.rsv-panel', section);
 const status = $('.rsv-status', section);
 const reduced = matchMedia('(prefers-reduced-motion: reduce)');
 const MAX_GUESTS = 20;
 const send = sendVisit('/api/reservas');

 let choice = load() || null;
 let selected = null;
 let availability = null;
 let bookingPending = false;
 let searchPending = false;
 let quickRevision = 0;
 let bookedId = null;
 const tables = new Map();
 for (const zone of zones) {
  for (const [id,seats] of zone.tables) tables.set(id,{id,seats,zone,state:'idle'});
 }
 const tour = $('#rsv-tour', section), tourFrame = $('iframe', tour);
 let pendingTourTable = null;
 function syncTour() {
   if (!tourFrame.contentWindow) return;
   tourFrame.contentWindow.postMessage({type:'araras-tour:state',states:Object.fromEntries(
     [...tables.values()].map(t=>[t.id,t.state])),selected,busy:bookingPending},location.origin);
 }
 tourFrame.addEventListener('load',syncTour);
 window.addEventListener('message',event=>{
   if(event.origin!==location.origin||event.source!==tourFrame.contentWindow)return;
   if(event.data?.type==='araras-tour:height'){
     const height=event.data.height;
     if(Number.isInteger(height)&&height>=300&&height<=1400)tourFrame.style.height=height+'px';
     return;
   }
   if(event.data?.type==='araras-tour:ready'){syncTour();return;}
   if(event.data?.type!=='araras-tour:select'||typeof event.data.id!=='string'||!tables.has(event.data.id)||bookingPending)return;
   const id=event.data.id;
   if(!availability){pendingTourTable=id;openQuick(tourFrame);return;}
   pick(id);
   if(selected===id) panel.scrollIntoView({block:'nearest',behavior:reduced.matches?'instant':'smooth'});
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
   render();
   const wanted=pendingTourTable;pendingTourTable=null;
   if(wanted){
     pick(wanted);
     if(selected!==wanted){
      panel.hidden=false;
      status.textContent='A mesa escolhida no 3D não está disponível para este grupo e horário.';
     }
   }
   const target=panel.hidden ? section : panel;
   target.scrollIntoView({ block: 'start', behavior: reduced.matches ? 'instant' : 'smooth' });
   (selected ? booking.elements.name : panel.hidden ? $('#reserve-title') : status).focus({ preventScroll: true });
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

 // ---------- disponibilidade ----------
 async function findTables(criteria) {
  try {
   const result = await visitRequest('/api/reservas/disponibilidade?' + new URLSearchParams(criteria));
   return new Set(result.available);
  } catch (error) {
   if (error.status === 404 || error.status === 200) throw new Error('Reservas online em breve.');
   throw error;
  }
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
   if (ready) {
    if (table.seats < choice.guests) state = 'small';
    else if (!availability.has(table.id)) state = 'taken';
    else { state = 'free'; free.push(table); }
   }
   if (selected === table.id && state === 'free') state = 'mine';
   table.state = state;
  }
  if (selected && tables.get(selected).state !== 'mine') selected = null;
  panel.hidden = !selected && !bookedId && !(ready && !free.length);
  booking.hidden = !selected;
  confirm.disabled = bookingPending || !selected;
  if (!selected) {
   tableTitle.textContent = bookedId ? 'Reserva registrada' :
    (ready && !free.length ? 'Nenhuma mesa livre nesse horário' : 'Escolha uma mesa');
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
 }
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

 render();
 if (choice) {
  const stored = choice;
  findTables(stored).then(available => {
   if (choice === stored) { availability = available; render(); }
  }).catch(() => {});
 }
})();
