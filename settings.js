// Nastavenia appky a záloha údajov, ktoré nie sú v Intervals.icu.
import { tr } from './i18n.js';
import { getRaces, mergeRaces } from './races-store.js';
import { mergeRecords } from './records.js';
import { load, save } from './storage.js';

const KEY = 'plavko.settings';
const [RECORDS, ZONES, PROFILE, LANGUAGE] = ['plavko.records', 'plavko.zones', 'plavko.swimrankings', 'plavko.language'];

export const THEMES = { dark: tr('Tmavý'), light: tr('Svetlý') };
export const TEXT_SIZES = { normal: tr('Normálne'), large: tr('Väčšie'), huge: tr('Najväčšie') };
export const PDF_PARTS = {
  races: tr('Preteky'), chart: tr('Graf objemu'), strokes: tr('Štýly'), gear: tr('Pomôcky a nohy'), records: tr('Osobné rekordy'),
  workouts: tr('Zoznam tréningov'), sets: tr('Série a cviky v tréningoch'),
};

/** Uložené nastavenia; neznáme alebo pokazené hodnoty nahradia predvolené. */
export function getSettings() {
  const saved = load(KEY, {});
  const oneOf = (value, options, fallback) => (Object.hasOwn(options, value) ? value : fallback);
  return {
    theme: oneOf(saved.theme, THEMES, 'dark'),
    text: oneOf(saved.text, TEXT_SIZES, 'normal'),
    pool: saved.pool === 25 ? 25 : 50,
    pdfName: typeof saved.pdfName === 'string' ? saved.pdfName.slice(0, 80) : '',
    pdf: Object.fromEntries(Object.keys(PDF_PARTS).map((part) => [part, saved.pdf?.[part] !== false])),
  };
}

export const changeSettings = (changes) => save(KEY, { ...getSettings(), ...changes });

/** Prepne farby a veľkosť písma celej appky. */
export function applyLook() {
  const { theme, text } = getSettings();
  Object.assign(document.documentElement.dataset, { theme, text });
  document.querySelector('meta[name=theme-color]').content = theme === 'light' ? '#f2f4f7' : '#000000';
}

/** Text zálohy. API kľúč v nej zámerne nie je. `polar` sú tréningy z Polaru, ktoré sú len v zariadení. */
export const createBackup = (polar) => JSON.stringify({
  plavko: 1, records: load(RECORDS, []), races: getRaces(), zones: load(ZONES, null), swimrankings: load(PROFILE, ''),
  language: load(LANGUAGE, 'sk'), settings: getSettings(), polar,
}, null, 1);

/** Tréningy z Polaru v zálohe, alebo null. */
export function polarBackup(text) {
  try { return JSON.parse(text).polar ?? null; } catch { return null; }
}

/** Obnoví zálohu a vráti počet rekordov v nej. Uložené rýchlejšie rekordy ostanú. */
export function restoreBackup(text) {
  let backup;
  try { backup = JSON.parse(text); } catch { /* spracuje sa nižšie */ }
  if (backup?.plavko !== 1 || !Array.isArray(backup.records)) throw new Error(tr('Toto nie je záloha z Plavka.'));
  const records = backup.records.filter(isRecord);
  save(RECORDS, mergeRecords(load(RECORDS, []), records));
  mergeRaces(backup.races);
  if (areZones(backup.zones)) save(ZONES, { max: backup.zones.max, lows: backup.zones.lows });
  if (/^\d{1,12}$/.test(backup.swimrankings)) save(PROFILE, backup.swimrankings);
  if (['sk', 'en'].includes(backup.language)) save(LANGUAGE, backup.language);
  if (backup.settings && typeof backup.settings === 'object') {
    save(KEY, backup.settings);
    save(KEY, getSettings()); // uloží len známe hodnoty
  }
  return records.length;
}

export const isRecord = (record) => record && [25, 50].includes(record.pool) && Number.isInteger(record.distance) && record.distance > 0
  && ['free', 'back', 'breast', 'fly', 'medley'].includes(record.stroke) && Number.isFinite(record.seconds) && record.seconds > 0
  && typeof record.lap === 'boolean' && /^\d{4}-\d{2}-\d{2}$/.test(record.day) && typeof record.meet === 'string';

export const areZones = (zones) => Array.isArray(zones?.lows) && zones.lows.length === 5
  && [...zones.lows, zones.max].every((value, i, all) => Number.isInteger(value) && value >= 40 && value <= 240 && (!i || value > all[i - 1]));
