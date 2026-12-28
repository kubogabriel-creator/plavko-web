// Gym tréning je text v popise aktivity, aby ho v Intervals.icu prečítal aj tréner:
//   Bench press: 8×60 kg, 6×65 kg
//   Zhyby: 10×, 8×
//   Plank: 45 s, 45 s
import { decimal, tr } from './i18n.js';

export const CATALOG = {
  Hrudník: ['Bench press', 'Šikmý bench press', 'Tlaky s jednoručkami', 'Rozpažovanie', 'Kliky', 'Dipy'],
  Chrbát: ['Zhyby', 'Sťahovanie kladky', 'Príťahy v predklone', 'Príťahy na kladke', 'Pullover', 'Hyperextenzie', 'Stláčanie vystretými rukami', 'Príťahy v ľahu na lavičke', 'Príťah jednoručky'],
  Nohy: ['Drep', 'Predný drep', 'Mŕtvy ťah', 'Rumunský mŕtvy ťah', 'Výpady', 'Leg press', 'Výskoky na debnu', 'Hip thrust', 'Výpony na lýtka', 'Kozácky drep', 'Predkopy', 'Zákopy', 'Fred combo'],
  Ramená: ['Tlak nad hlavu', 'Upažovanie', 'Face pull', 'Vonkajšia rotácia ramena', 'Vnútorná rotácia ramena', 'Zdvihy do Y', 'Klik plus'],
  Ruky: ['Bicepsový zdvih', 'Kladivový zdvih', 'Tricepsové stláčanie kladky', 'Francúzsky tlak'],
  Core: ['Plank', 'Bočný plank', 'Hollow hold', 'Prednožovanie vo vise', 'Russian twist', 'Dead bug', 'Hody medicinbalom', 'Kraulové nohy v ľahu', 'Plank s kraulovým záberom'],
  Výbušnosť: ['Výskok z drepu', 'Skok do diaľky', 'Vysoký ťah'],
  Expandery: ['Expander kraul', 'Expander motýľ', 'Expander znak', 'Expander prsia', 'Expander záchyt', 'Expander dotiahnutie', 'Expander rozpažovanie'],
};
const TIMED = ['Plank', 'Bočný plank', 'Hollow hold', 'Kraulové nohy v ľahu'];
export const isTimed = (name) => TIMED.some((timed) => name === timed || name === tr(timed));

const number = (value) => Number(String(value).replace(',', '.'));

export function formatSet({ reps, kg, seconds }) {
  if (seconds) return `${seconds} s`;
  return kg ? `${reps}×${decimal(kg)} kg` : `${reps}×`;
}

export function formatGym({ exercises, notes = [] }) {
  return [
    ...exercises.filter((e) => e.sets.length).map((e) => `${e.name}: ${e.sets.map(formatSet).join(', ')}`),
    ...notes,
  ].join('\n');
}

/** Riadky, ktoré nie sú cvik, ostanú v `notes` a pri uložení sa zachovajú. */
export function parseGym(text) {
  const exercises = [];
  const notes = [];
  for (const line of text.split(/\r\n|\r|\n/).map((l) => l.trim()).filter(Boolean)) {
    const match = line.match(/^([^:]+):\s*(.+)$/);
    // Čiarka v „62,5 kg“ sérií neoddeľuje, za oddeľovačom je medzera.
    const sets = match?.[2].split(/,\s+/).map(parseSet);
    if (sets?.every(Boolean)) exercises.push({ name: match[1].trim(), sets });
    else notes.push(line);
  }
  return { exercises, notes };
}

function parseSet(text) {
  const timed = text.match(/^(\d+)\s*s$/i);
  if (timed) return { seconds: Number(timed[1]) };
  const match = text.match(/^(\d+)\s*[x×](?:\s*(\d+(?:[.,]\d+)?)\s*kg)?$/i);
  return match && { reps: Number(match[1]), ...(match[2] && { kg: number(match[2]) }) };
}
