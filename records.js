// Pretekové osobné rekordy. swimrankings.net nedovolí čítanie z inej stránky,
// preto sa tabuľka rekordov vkladá skopírovaným textom.
import { language } from './i18n.js';

const STYLES = { 'voľný spôsob': 'free', znak: 'back', prsia: 'breast', 'motýlik': 'fly', 'polohové preteky': 'medley', polohy: 'medley' };
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export const recordKey = (record) => `${record.pool}-${record.distance}-${record.stroke}${record.lap ? '-lap' : ''}`;

export function parseTime(text) {
  const match = text.trim().match(/^(?:(\d+):)?(?:(\d+):)?(\d+)(?:[.,](\d{1,2}))?$/);
  if (!match) return null;
  const [, a, b, seconds, fraction = '0'] = match;
  const minutes = b === undefined ? Number(a ?? 0) : Number(a) * 60 + Number(b);
  return minutes * 60 + Number(seconds) + Number(`0.${fraction}`);
}

export function formatTime(seconds) {
  const hundredths = Math.round(seconds * 100);
  const pad = (n) => String(n).padStart(2, '0');
  const minutes = Math.floor(hundredths / 6000);
  const rest = `${Math.floor(hundredths / 100) % 60}`;
  const end = `${language === 'en' ? '.' : ','}${pad(hundredths % 100)}`;
  if (!minutes) return rest + end;
  const hours = Math.floor(minutes / 60);
  return `${hours ? `${hours}:${pad(minutes % 60)}` : minutes}:${pad(rest)}${end}`;
}

export function parseRecords(text) {
  const styles = Object.keys(STYLES).join('|');
  const row = new RegExp(
    `(\\d{2,4})\\s?m\\s+(${styles})(\\s+Lap)?\\s+(25|50)\\s?m\\s+([\\d:.,]+)M?\\s+(\\d+|-)\\s+(\\d{1,2})\\.?\\s+(\\S+)\\s+(\\d{4})[ \\t]*([^\\n]*)`,
    'giu');
  const records = [];
  for (const m of text.normalize('NFC').replace(/\u00a0/g, ' ').matchAll(row)) {
    const seconds = parseTime(m[5]);
    const month = MONTHS.indexOf(plain(m[8]).slice(0, 3));
    if (!seconds || month < 0) continue;
    records.push({
      distance: Number(m[1]), stroke: STYLES[m[2].toLowerCase()], lap: Boolean(m[3]), pool: Number(m[4]), seconds,
      day: `${m[9]}-${String(month + 1).padStart(2, '0')}-${m[7].padStart(2, '0')}`,
      meet: m[10].split('\t').map((part) => part.trim()).filter(Boolean).join(' · '),
    });
  }
  return records;
}

/** Nové rekordy nahradia staré pre tú istú disciplínu a bazén, len keď sú rýchlejšie. */
export function mergeRecords(current, added) {
  const all = new Map(current.map((record) => [recordKey(record), record]));
  for (const record of added) {
    const old = all.get(recordKey(record));
    if (!old || record.seconds <= old.seconds) all.set(recordKey(record), record);
  }
  const order = ['free', 'back', 'breast', 'fly', 'medley'];
  return [...all.values()].sort((a, b) =>
    order.indexOf(a.stroke) - order.indexOf(b.stroke) || a.distance - b.distance || Number(a.lap) - Number(b.lap));
}
