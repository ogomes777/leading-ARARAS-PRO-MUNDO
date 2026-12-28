import { phrases, fragments } from './idioma-textos.js';

const localeByCode = {pt:'pt-BR', en:'en', es:'es'};
const attributes = ['alt', 'title', 'placeholder', 'aria-label', 'aria-valuetext'];
const skipped = 'script,style,textarea,code,[contenteditable],[data-no-translate]';
const exact = new Map(phrases.trim().split('\n').filter(Boolean).map(line => {
  const [pt, en, es] = line.split('|');
  return [pt, {pt, en, es}];
}));
const affordances = fragments.map(([pattern, en, es]) => [
  new RegExp(pattern, 'gu'), {en, es}
]);
const textSources = new WeakMap();
const attributeSources = new WeakMap();
export const language = () => document.documentElement.lang.slice(0, 2);
export const locale = () => localeByCode[language()] || 'pt-BR';

export function translate(value, code = language()) {
  if (!value || !['en','es'].includes(code)) return value;
  const match = value.match(/^(\s*)([\s\S]*?)(\s*)$/);
  const [, before, core, after] = match;
  const direct = exact.get(core)?.[code];
  if (direct) return before + direct + after;
  const withName = core.match(/^(Escolher|Adicionar|Observação para|Remover uma unidade de|Adicionar uma unidade de|Editar opções de|Retirar uma unidade de) (.+)$/u);
  if (withName) {
    const prefixes = {
      'Escolher':['Choose','Elegir'],
      'Adicionar':['Add','Añadir'],
      'Observação para':['Note for','Nota para'],
      'Remover uma unidade de':['Remove one','Quitar una unidad de'],
      'Retirar uma unidade de':['Remove one','Quitar una unidad de'],
      'Adicionar uma unidade de':['Add one','Añadir una unidad de'],
      'Editar opções de':['Edit options for','Editar opciones de']
    };
    return before + prefixes[withName[1]][code === 'en' ? 0 : 1] + ' ' + translate(withName[2],code) + after;
  }
  // Preserve item names, quantities and prices in composed captions.
  let output = core.split(/(\s+·\s+|\n)/).map(part => exact.get(part)?.[code] || part).join('');
  for (const [pattern, replacements] of affordances) {
    output = output.replace(pattern, replacements[code]);
  }
  return before + output + after;
}
window.ararasTranslate = translate;

function translationRecord(value, previous) {
  const source = previous?.output === value ? previous.source : value;
  return { source, output: translate(source) };
}

function visitText(node) {
  if (!node.parentElement || node.parentElement.closest(skipped)) return;
  const result = translationRecord(node.nodeValue, textSources.get(node));
  textSources.set(node, result);
  if (node.nodeValue !== result.output) {
    const option = node.parentElement;
    if (option.tagName === 'OPTION' && !option.hasAttribute('value')) option.value = option.value;
    node.nodeValue = result.output;
  }
}

function visitAttributes(node) {
  if (node.closest(skipped)) return;
  const records = attributeSources.get(node) || new Map();
  for (const attr of attributes) {
    if (!node.hasAttribute(attr)) { records.delete(attr); continue; }
    const value = node.getAttribute(attr);
    const result = translationRecord(value, records.get(attr));
    records.set(attr, result);
    if (result.output !== value) node.setAttribute(attr, result.output);
  }
  attributeSources.set(node, records);
}

function visit(node) {
  if (node.nodeType === Node.TEXT_NODE) { visitText(node); return; }
  if (node.nodeType !== Node.ELEMENT_NODE || node.closest(skipped)) return;
  visitAttributes(node);
  const tree = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode(child) {
      if (child.nodeType === Node.ELEMENT_NODE && child.matches(skipped)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  for (let child = tree.nextNode(); child; child = tree.nextNode()) {
    if (child.nodeType === Node.TEXT_NODE) visitText(child);
    else visitAttributes(child);
  }
}

function syncLanguage() {
  const title = document.querySelector('title')?.firstChild;
  if (title) visitText(title);
  visit(document.body);
  document.querySelectorAll('[data-local-lang]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.localLang === language()));
  });
}
if (!document.querySelector('#experience')) {
  let saved;
  try { saved = localStorage.getItem('araras-idioma'); } catch {}
  document.documentElement.lang = localeByCode[saved] || 'pt-BR';
}
document.querySelectorAll('[data-local-lang]').forEach(button => {
  button.onclick = () => {
    const code = button.dataset.localLang;
    document.documentElement.lang = localeByCode[code] || 'pt-BR';
    try { localStorage.setItem('araras-idioma', code); } catch {}
  };
});
new MutationObserver(syncLanguage).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
new MutationObserver(records => {
  for (const record of records) {
    if (record.type === 'characterData') visitText(record.target);
    else if (record.type === 'attributes') visitAttributes(record.target);
    else for (const node of record.addedNodes) if (node.isConnected) visit(node);
  }
}).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes});
syncLanguage();
