import { connectHelp } from './connect-view.js';
import { dayKey } from './dates.js';
import { zoneSettings } from './heart.js';
import { LANGUAGES, LOCALE, language, setLanguage, tr } from './i18n.js';
import { contactLink, legalLink } from './legal-view.js';
import { AUTHOR } from './legal.js';
import { PDF_PARTS, TEXT_SIZES, THEMES, applyLook, changeSettings, createBackup, getSettings, polarBackup, restoreBackup } from './settings.js';
import { confirmButton, h, run, shareFile, show, tabs } from './ui.js';

export function showSettings({ nav, client, athlete, disconnect, sync }) {
  const settings = getSettings();
  const change = (changes) => {
    const { scrollY } = window;
    changeSettings(changes);
    applyLook();
    showSettings({ nav, client, athlete, disconnect, sync });
    scrollTo(0, scrollY);
  };
  show(
    h('h1', {}, tr('Nastavenia')),
    // Nadpis v oboch jazykoch, aby sa dalo prepnúť aj z jazyka, ktorému človek nerozumie.
    h('section', { class: 'card' }, h('h2', {}, 'Jazyk / Language'),
      tabs('Jazyk / Language', LANGUAGES, language, (value) => { if (value !== language) setLanguage(value); })),
    h('section', { class: 'card' }, h('h2', {}, tr('Vzhľad')),
      tabs(tr('Vzhľad'), THEMES, settings.theme, (theme) => change({ theme })),
      h('h2', {}, tr('Veľkosť písma')),
      tabs(tr('Veľkosť písma'), TEXT_SIZES, settings.text, (text) => change({ text }))),
    h('section', { class: 'card' }, h('h2', {}, tr('Predvolený bazén')),
      tabs(tr('Predvolený bazén'), { 25: '25 m', 50: '50 m' }, String(settings.pool), (pool) => change({ pool: Number(pool) })),
      h('p', { class: 'muted' }, tr('Je predvolený pri novom tréningu a použije sa aj tam, kde bazén v popise nie je.'))),
    pdfCard(settings, athlete),
    zoneSettings(client.polar),
    !client.polar && syncCard(sync),
    backupCard(client),
    h('section', { class: 'card' }, h('h2', {}, tr('Účet')),
      h('p', {}, client.polar ? tr('Pripojený cez Polar: {0}', athlete || 'Polar') : tr('Pripojený: {0}', athlete)),
      client.polar && h('p', { class: 'muted' }, tr('Po odpojení ostanú tréningy uložené v tomto zariadení a po prihlásení tým istým účtom sa znova ukážu.')),
      confirmButton(client.polar ? tr('Odpojiť Polar') : tr('Odpojiť účet a zmazať kľúč'), tr('Naozaj odpojiť?'), disconnect)),
    connectHelp(),
    aboutCard(client.polar),
    nav,
  );
}

function pdfCard(settings, athlete) {
  const name = h('input', { id: 's-name', maxlength: 80, placeholder: athlete, autocomplete: 'name' });
  name.value = settings.pdfName;
  name.addEventListener('input', () => changeSettings({ pdfName: name.value.trim() }));
  const boxes = Object.entries(PDF_PARTS).map(([part, title]) => {
    const box = h('input', { type: 'checkbox', id: `s-${part}` });
    box.checked = settings.pdf[part];
    box.addEventListener('change', () => {
      changeSettings({ pdf: { ...getSettings().pdf, [part]: box.checked } });
      syncSets();
    });
    return h('label', { class: 'check', for: box.id }, box, title);
  });
  // Bez zoznamu tréningov nemajú série kam ísť.
  const syncSets = () => { boxes.at(-1).firstChild.disabled = !boxes.at(-2).firstChild.checked; };
  syncSets();
  return h('section', { class: 'card' }, h('h2', {}, tr('Súhrn v PDF')),
    h('div', { class: 'form' }, h('label', { for: 's-name' }, tr('Meno v hlavičke'), name), boxes));
}

function syncCard(sync) {
  const when = h('p', { role: 'status' });
  const status = h('p', { class: 'warn', role: 'alert' });
  const draw = () => {
    const time = sync.lastTime();
    when.textContent = time ? tr('Naposledy prenesené {0}.', new Date(time).toLocaleString(LOCALE, { dateStyle: 'medium', timeStyle: 'short' }))
      : tr('Zatiaľ neprenesené.');
  };
  draw();
  return h('section', { class: 'card' }, h('h2', {}, tr('Prenos medzi zariadeniami')),
    h('p', { class: 'muted' }, tr('Preteky, rekordy, zóny, predvolený bazén a nastavenia PDF sa prenášajú samé cez poznámku „Plavko“ v Intervals.icu (1. 1. 2020). Môže ju vidieť aj tréner s prístupom k tvojmu kalendáru.')),
    when, h('button', { onclick: ({ target }) => run(target, status, async () => { await sync.now(); draw(); }) }, tr('Preniesť teraz')), status);
}

function backupCard(client) {
  const status = h('p', { role: 'status' });
  const picker = h('input', { type: 'file', id: 's-backup', accept: '.txt,.json,text/plain,application/json' });
  picker.addEventListener('change', async () => {
    try {
      const text = await picker.files[0].text();
      const trainings = polarBackup(text);
      if (trainings && !client.polar) throw new Error(tr('V zálohe sú tréningy z Polaru. Najprv odpoj Intervals.icu a prihlás sa cez Polar.'));
      const count = restoreBackup(text);
      if (trainings) await client.restore(trainings);
      sessionStorage.setItem('plavko.restored', String(count));
      location.reload(); // jazyk a vzhľad sa nastavujú pri štarte
    } catch (error) {
      status.textContent = error.message;
      picker.value = '';
    }
  });
  const share = async () => shareFile(new File([createBackup(client.polar ? await client.backup() : undefined)], `Plavko-zaloha-${dayKey(new Date())}.txt`, { type: 'text/plain' }));
  return h('section', { class: 'card' }, h('h2', {}, tr('Záloha')),
    h('p', { class: 'muted' }, client.polar
      ? tr('Tréningy, tep, váha, preteky, rekordy, zóny a nastavenia v súbore. Tréningy sú len v tomto zariadení, preto zálohu rob pravidelne.')
      : tr('Preteky, rekordy, zóny a nastavenia v súbore. Tréningy sú v Intervals.icu a API kľúč v zálohe nie je.')),
    h('button', { onclick: ({ target }) => run(target, status, share) }, tr('Uložiť alebo poslať zálohu')),
    h('label', { class: 'button', for: 's-backup' }, tr('Obnoviť zo zálohy'), picker), status);
}

function aboutCard(polar) {
  // Čas nasadenia stránky z hlavičky Last-Modified, takže verziu netreba nikde prepisovať.
  const version = new Date(document.lastModified).toLocaleString(LOCALE, { dateStyle: 'medium', timeStyle: 'short' });
  return h('section', { class: 'card' }, h('h2', {}, tr('O aplikácii')),
    h('p', {}, polar ? tr('Plavko je plavecký denník nad tréningami z Polaru.') : tr('Plavko je plavecký denník nad tréningami z Intervals.icu.')),
    h('p', {}, tr('Autor: {0}', AUTHOR.name)), contactLink(),
    h('p', { class: 'muted' }, tr('Verzia z {0}', version)),
    h('h2', {}, tr('Tvoje údaje')),
    h('p', {}, polar
      ? tr('Plavko nemá reklamy ani sledovanie. Tréningy a váha sú len v tomto zariadení. S Polarom sa appka spája cez malý server, ktorý údaje len posúva a nič neukladá.')
      : tr('Plavko nemá vlastný server, reklamy ani sledovanie. Tréningy a váha sú v Intervals.icu a appka si údaje vymieňa len s ním.')),
    h('p', {}, polar ? tr('Prístup k Polaru zostáva v tomto zariadení. PDF aj záloha vznikajú priamo v ňom a odídu, len keď ich niekomu pošleš.')
      : tr('API kľúč zostáva v tomto zariadení. PDF aj záloha vznikajú priamo v ňom a odídu, len keď ich niekomu pošleš.')),
    legalLink());
}
