// Preteky sú uložené len v Plavku, v tomto zariadení (a v zálohe).
import { load, save } from './storage.js';

const [KEY, IMPORTED] = ['plavko.races', 'plavko.racesImported'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_DAYS = 14;

/** `program[i]` sú disciplíny i-teho dňa pretekov. */
const isRaceRecord = (race) => typeof race?.id === 'string' && typeof race.name === 'string' && DAY.test(race.day)
  && DAY.test(race.endDay) && race.endDay >= race.day && ['A', 'B', 'C'].includes(race.priority) && typeof race.text === 'string'
  && Array.isArray(race.program) && race.program.length <= MAX_DAYS
  && race.program.every((day) => Array.isArray(day) && day.every((key) => typeof key === 'string'));

const store = (races) => save(KEY, [...races].sort((a, b) => a.day.localeCompare(b.day)));

export const getRaces = () => load(KEY, []).filter(isRaceRecord);

export function saveRace(race) {
  const saved = { ...race, id: race.id ?? crypto.randomUUID() };
  store([...getRaces().filter((other) => other.id !== saved.id), saved]);
}

export const removeRace = (id) => store(getRaces().filter((race) => race.id !== id));

/** Pridá preteky zo zálohy; preteky s rovnakým id nahradí. */
export function mergeRaces(races) {
  const added = Array.isArray(races) ? races.filter(isRaceRecord) : [];
  store([...getRaces().filter((race) => !added.some((other) => other.id === race.id)), ...added]);
}

/** Preteky, ktoré predošlá verzia uložila do Intervals.icu, prevezme práve raz. V Intervals.icu nič nemení. */
export async function importRaces(fetchRaces) {
  if (load(IMPORTED, false)) return;
  const races = await fetchRaces();
  if (load(IMPORTED, false)) return; // medzitým dobehlo iné načítanie
  const known = new Set(getRaces().map((race) => race.id));
  mergeRaces(races.filter((race) => !known.has(race.id)));
  save(IMPORTED, true);
}
