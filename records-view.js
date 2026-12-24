import { fromKey, longDate } from './dates.js';
import { STROKES } from './parser.js';
import { formatTime, mergeRecords, parseRecords, parseTime, recordKey } from './records.js';
import { confirmButton, h, load, save, show, tabs } from './ui.js';

const KEY = 'plavko.records';
const SOURCE = 'https://www.swimrankings.net/svk.php?language=sk&page=athleteDetail&athleteId=';
const state = { pool: '50' };

export const getRecords = () => load(KEY, []);

export function showRecords({ nav, message = '' }) {
  const again = (text) => showRecords({ nav, message: text });
  const records = getRecords();
  const visible = records.filter((record) => String(record.pool) === state.pool);
  const table = (title, list) => list.length > 0 && h('section', { class: 'card' }, h('h2', {}, title),
    h('ul', {}, list.map((record) => h('li', { class: 'record' },
      h('span', {}, `${record.distance} m ${STROKES[record.stroke]}`), h('b', {}, formatTime(record.seconds)),
      h('small', { class: 'muted' }, [longDate(fromKey(record.day)), record.meet].filter(Boolean).join(' · ')),
      confirmButton('✕', 'Zmazať?', () => {
        save(KEY, records.filter((other) => recordKey(other) !== recordKey(record)));
        again();
      })))));

  show(h('h1', {}, 'Osobné rekordy'),
    message && h('p', { role: 'status' }, message),
    tabs('Bazén', { 50: '50 m bazén', 25: '25 m bazén' }, state.pool, (pool) => { state.pool = pool; again(); }),
    table('Preteky', visible.filter((record) => !record.lap)),
    table('Medzičasy z dlhších tratí', visible.filter((record) => record.lap)),
    !visible.length && h('p', { class: 'muted' }, 'Zatiaľ tu nie sú žiadne rekordy.'),
    importForm(records, again), manualForm(records, again), nav);
}

function importForm(records, again) {
  const link = h('a', { target: '_blank', rel: 'noopener' }, 'svoj profil na swimrankings.net');
  const id = h('input', { id: 'r-id', inputmode: 'numeric', placeholder: 'napr. 1234567' });
  id.value = load('plavko.swimrankings', '');
  const sync = () => { link.href = SOURCE + encodeURIComponent(id.value.trim()); };
  sync();
  id.addEventListener('input', () => { save('plavko.swimrankings', id.value.trim()); sync(); });
  const area = h('textarea', { id: 'r-text', rows: 4, placeholder: 'Sem vlož skopírovaný text' });
  const status = h('p', { class: 'warn', role: 'alert' });
  area.addEventListener('input', () => {
    if (!area.value.trim()) return;
    const found = parseRecords(area.value);
    if (!found.length) { status.textContent = 'V texte som nenašiel žiadny rekord. Skopíruj celú stránku profilu.'; return; }
    save(KEY, mergeRecords(records, found));
    again(`Načítané rekordy: ${found.length}.`);
  });
  return h('details', { class: 'card', open: !records.length }, h('summary', {}, 'Načítať zo swimrankings.net'),
    h('div', { class: 'form' },
      h('label', { for: 'r-id' }, 'Číslo profilu', id),
      h('p', {}, 'Otvor ', link, ', podrž prst na texte, daj Vybrať všetko a Kopírovať.'),
      h('label', { for: 'r-text' }, 'Skopírovaná stránka', area), status));
}

function manualForm(records, again) {
  const select = (id, options) => h('select', { id }, Object.entries(options).map(([value, text]) => h('option', { value }, text)));
  const distance = h('input', { id: 'm-distance', type: 'number', inputmode: 'numeric', min: 25, max: 25000, required: true });
  const stroke = select('m-stroke', STROKES);
  const pool = select('m-pool', { 50: '50 m', 25: '25 m' });
  const time = h('input', { id: 'm-time', placeholder: '1:55,64', required: true });
  const day = h('input', { id: 'm-day', type: 'date', required: true });
  const status = h('p', { class: 'warn', role: 'alert' });
  const form = h('form', { class: 'form' },
    h('div', { class: 'pair' }, h('label', { for: 'm-distance' }, 'Vzdialenosť (m)', distance), h('label', { for: 'm-stroke' }, 'Štýl', stroke)),
    h('div', { class: 'pair' }, h('label', { for: 'm-pool' }, 'Bazén', pool), h('label', { for: 'm-time' }, 'Čas', time)),
    h('label', { for: 'm-day' }, 'Dátum', day), status, h('button', { class: 'primary' }, 'Uložiť rekord'));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const seconds = parseTime(time.value);
    if (!seconds) { status.textContent = 'Čas zapíš ako 54,30 alebo 1:55,64.'; return; }
    const record = {
      distance: Number(distance.value), stroke: stroke.value, lap: false, pool: Number(pool.value), seconds, day: day.value, meet: '',
    };
    const old = records.find((other) => recordKey(other) === recordKey(record));
    if (old && old.seconds < seconds) { status.textContent = `Uložený rekord ${formatTime(old.seconds)} je rýchlejší.`; return; }
    save(KEY, mergeRecords(records, [record]));
    state.pool = pool.value;
    again('Rekord je uložený.');
  });
  return h('details', { class: 'card' }, h('summary', {}, 'Pridať rekord ručne'), form);
}
