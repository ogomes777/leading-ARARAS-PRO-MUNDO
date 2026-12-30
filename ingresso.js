import { visitRequest } from './visitas.js';
import { locale } from './idioma.js';

const status = document.querySelector('#ingresso-status');
const token = new URLSearchParams(location.search).get('codigo');
try {
  if (!/^[a-f0-9]{32}$/.test(token || '')) throw new Error('Código de ingresso inválido.');
  const path = '/api/eventos/entrada/' + token;
  const entry = await visitRequest(path);
  const date = new Intl.DateTimeFormat(locale(), {
    dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Sao_Paulo'
  }).format(new Date(entry.at));
  status.textContent = entry.title + ' · ' + date + ' · Ingresso ' + entry.position + ' de ' + entry.quantity + '. Válido apenas no teste local.';
  const image = document.querySelector('#ingresso-qr');
  image.src = path + '.svg';
  image.hidden = false;
} catch (error) {
  status.textContent = error.message;
}
