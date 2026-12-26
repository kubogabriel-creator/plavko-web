import { dayKey, fromKey, longDate } from './dates.js';
import { language, tr } from './i18n.js';
import { STROKES } from './parser.js';
import { formatTime, mergeRecords, parseRecords, parseTime, recordKey } from './records.js';
import { load, save } from './storage.js';
import { confirmButton, h, show, tabs } from './ui.js';

const KEY = 'plavko.records';
const LOADED_ON = 'plavko.recordsLoadedOn';
const SOURCE = 'https://www.swimrankings.net/svk.php?language=sk&page=athleteDetail&athleteId=';
const state = { pool: '50' };

export const getRecords = () => load(KEY, []);
/** Deň posledného načítania rekordov, prázdny, keď ešte neprebehlo. */
export const recordsLoadedOn = () => load(LOADED_ON, '');

export function showRecords({ nav, calendar, message = '', openImport = false }) {
  const again = (text) => showRecords({ nav, calendar, message: text });
  const records = getRecords();
  const visible = records.filter((record) => String(record.pool) === state.pool);
  const table = (title, list) => list.length > 0 && h('section', { class: 'card' }, h('h2', {}, title),
    h('ul', {}, list.map((record) => h('li', { class: 'record' },
      h('span', {}, `${record.distance} m ${STROKES[record.stroke]}`), h('b', {}, formatTime(record.seconds)),
      h('small', { class: 'muted' }, [longDate(fromKey(record.day)), record.meet].filter(Boolean).join(' · ')),
      confirmButton(tr('Zmazať'), tr('Naozaj?'), () => {
        save(KEY, getRecords().filter((other) => recordKey(other) !== recordKey(record)));
        again();
      }, `${record.distance} m ${STROKES[record.stroke]}`)))));

  show(h('h1', {}, tr('Preteky a rekordy')),
    message && h('p', { role: 'status' }, message),
    calendar,
    h('h2', {}, tr('Osobné rekordy')),
    tabs(tr('Bazén'), { 50: tr('{0} m bazén', 50), 25: tr('{0} m bazén', 25) }, state.pool, (pool) => { state.pool = pool; again(); }),
    table(tr('Preteky'), visible.filter((record) => !record.lap)),
    table(tr('Medzičasy z dlhších tratí'), visible.filter((record) => record.lap)),
    !visible.length && h('p', { class: 'muted' }, tr('Zatiaľ tu nie sú žiadne rekordy.')),
    importForm(records, again, openImport), manualForm(again), nav);
  if (openImport) document.getElementById('records-import').scrollIntoView({ block: 'start' });
}

function importForm(records, again, open) {
  const link = h('a', { target: '_blank', rel: 'noopener' }, tr('svoj profil na swimrankings.net'));
  const id = h('input', { id: 'r-id', inputmode: 'numeric', placeholder: tr('napr. 1234567') });
  id.value = load('plavko.swimrankings', '');
  const sync = () => { link.href = SOURCE + encodeURIComponent(id.value.trim()); };
  sync();
  id.addEventListener('input', () => { save('plavko.swimrankings', id.value.trim()); sync(); });
  const area = h('textarea', { id: 'r-text', rows: 4, placeholder: tr('Sem vlož skopírovaný text') });
  const status = h('p', { class: 'warn', role: 'alert' });
  const read = (text) => {
    const found = parseRecords(text);
    if (!found.length) { status.textContent = tr('V texte som nenašiel žiadny rekord. Skopíruj celú stránku profilu.'); return; }
    const records = getRecords(); // medzitým mohli prísť z druhého zariadenia
    const merged = mergeRecords(records, found);
    const improved = merged.filter((record) => !records.some((old) => recordKey(old) === recordKey(record) && old.seconds <= record.seconds));
    save(KEY, merged);
    save(LOADED_ON, dayKey(new Date()));
    again(tr('Načítané rekordy: {0}, nové alebo rýchlejšie: {1}.', found.length, improved.length));
  };
  area.addEventListener('input', () => { if (area.value.trim()) read(area.value); });
  const paste = h('button', { type: 'button', class: 'primary', onclick: async () => {
    try {
      read(await navigator.clipboard.readText());
    } catch {
      status.textContent = tr('Schránku sa nepodarilo prečítať. Vlož text do poľa nižšie.');
    }
  } }, tr('Vložiť skopírované'));
  const loadedOn = recordsLoadedOn();
  return h('details', { class: 'card', id: 'records-import', open: open || !records.length },
    h('summary', {}, tr('Obnoviť zo swimrankings.net')),
    h('div', { class: 'form' },
      loadedOn && h('p', { class: 'muted' }, tr('Naposledy obnovené {0}.', longDate(fromKey(loadedOn)))),
      h('label', { for: 'r-id' }, tr('Číslo profilu'), id),
      h('ol', {}, h('li', {}, tr('Otvor '), link, '.'),
        h('li', {}, tr('Podrž prst na texte, daj Vybrať všetko a Kopírovať.')), h('li', {}, tr('Vráť sa sem a ťukni na Vložiť skopírované.'))),
      paste, status,
      h('label', { for: 'r-text' }, tr('Alebo vlož text sem'), area)));
}

function manualForm(again) {
  const select = (id, options) => h('select', { id }, Object.entries(options).map(([value, text]) => h('option', { value }, text)));
  const distance = h('input', { id: 'm-distance', type: 'number', inputmode: 'numeric', min: 25, max: 25000, required: true });
  const stroke = select('m-stroke', STROKES);
  const pool = select('m-pool', { 50: '50 m', 25: '25 m' });
  const time = h('input', { id: 'm-time', placeholder: tr('1:55,64'), required: true });
  const day = h('input', { id: 'm-day', type: 'date', required: true });
  const status = h('p', { class: 'warn', role: 'alert' });
  const form = h('form', { class: 'form' },
    h('div', { class: 'pair' }, h('label', { for: 'm-distance' }, tr('Vzdialenosť (m)'), distance), h('label', { for: 'm-stroke' }, tr('Štýl'), stroke)),
    h('div', { class: 'pair' }, h('label', { for: 'm-pool' }, tr('Bazén'), pool), h('label', { for: 'm-time' }, tr('Čas'), time)),
    h('label', { for: 'm-day' }, tr('Dátum'), day), status, h('button', { class: 'primary' }, tr('Uložiť rekord')));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const seconds = parseTime(time.value);
    if (!seconds) { status.textContent = tr('Čas zapíš ako 54,30 alebo 1:55,64.'); return; }
    const record = {
      distance: Number(distance.value), stroke: stroke.value, lap: false, pool: Number(pool.value), seconds, day: day.value, meet: '',
    };
    const records = getRecords();
    const old = records.find((other) => recordKey(other) === recordKey(record));
    if (old && old.seconds < seconds) { status.textContent = tr('Uložený rekord {0} je rýchlejší.', formatTime(old.seconds)); return; }
    save(KEY, mergeRecords(records, [record]));
    state.pool = pool.value;
    again(tr('Rekord je uložený.'));
  });
  return h('details', { class: 'card' }, h('summary', {}, tr('Pridať rekord ručne')), form);
}
