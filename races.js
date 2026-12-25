// Preteky: priorita A (vrcholová), B a C, odpočet a program po dňoch.
import { addDays, dayKey, daysBetween, fromKey, longDate, shortDate } from './dates.js';
import { language, tr } from './i18n.js';

export const PRIORITIES = { A: tr('Vrcholová'), B: tr('Dôležitá'), C: tr('Bežná') };

export const isRace = (event) => /^RACE_[ABC]$/.test(event.category ?? '');

/** Preteky uložené staršou verziou v kalendári Intervals.icu. */
export function raceFrom(event) {
  const day = event.start_date_local.slice(0, 10);
  let endDay = event.end_date_local?.slice(0, 10) ?? day;
  // Koniec o polnoci znamená, že posledným dňom je deň predtým.
  if (endDay > day && event.end_date_local.slice(11, 19) === '00:00:00') endDay = dayKey(addDays(fromKey(endDay), -1));
  return {
    id: `intervals-${event.id}`, name: event.name || tr('Preteky'), day, endDay: endDay < day ? day : endDay,
    priority: event.category.at(-1), text: event.description ?? '', program: [],
  };
}

/** Dni pretekov s disciplínami: [{ day, disciplines }]. */
export const programOf = ({ day, endDay, program }) => Array.from(
  { length: daysBetween(fromKey(day), fromKey(endDay)) + 1 },
  (_, i) => ({ day: dayKey(addDays(fromKey(day), i)), disciplines: program[i] ?? [] }));

export const racesBetween = (races, first, last) => races.filter((race) => race.day <= last && race.endDay >= first);

export const upcoming = (races, today = dayKey(new Date())) => races.filter((race) => race.endDay >= today);

/** Preteky do odpočtu: najbližšia vrcholová súťaž, inak najbližšie preteky. */
export const mainRace = (races, today) => {
  const next = upcoming(races, today);
  return next.find((race) => race.priority === 'A') ?? next[0] ?? null;
};

/** Posledné skončené preteky, po ktorých sa rekordy ešte neobnovili. Bez prvého načítania nepripomína. */
export const raceToRefresh = (races, loadedOn, today = dayKey(new Date())) => (loadedOn
  ? races.findLast((race) => race.endDay < today && race.endDay >= loadedOn) ?? null : null);

/** „o 23 dní“, „zajtra“, „dnes“, „prebieha“ */
export function countdown(race, today = dayKey(new Date())) {
  const days = daysBetween(fromKey(today), fromKey(race.day));
  if (days < 0) return race.endDay >= today ? tr('prebieha') : tr('skončené');
  if (days < 2) return days ? tr('zajtra') : tr('dnes');
  if (language === 'sk') return days < 5 ? `o ${days} dni` : `o ${days} dní`;
  return `in ${days} days`;
}

/** Koľko dní pred pretekmi začať ladiť formu; 0 znamená neladiť. */
export const TAPERS = { 0: tr('Neladiť'), 7: tr('1 týždeň'), 14: tr('2 týždne'), 21: tr('3 týždne') };

/** Bez vlastnej voľby 2 týždne pred vrcholovou súťažou: https://pubmed.ncbi.nlm.nih.gov/17762369/ */
export const taperDays = ({ taper, priority }) => (Object.hasOwn(TAPERS, taper) ? taper : priority === 'A' ? 14 : 0);

/** „Začni ladiť formu o 12 dní (12. 3. 2027)“, počas ladenia jeho deň, inak prázdny text. */
export function taperStatus(race, today = dayKey(new Date())) {
  const days = taperDays(race);
  if (!days || today >= race.day) return '';
  const start = addDays(fromKey(race.day), -days);
  const day = dayKey(start);
  if (today > day) return tr('Ladíš formu: {0}. deň z {1}', daysBetween(start, fromKey(today)) + 1, days);
  return tr('Začni ladiť formu {0} ({1})', countdown({ day, endDay: day }, today), longDate(start));
}

export const raceDates = ({ day, endDay }) => (day === endDay ? longDate(fromKey(day))
  : `${shortDate(fromKey(day))} – ${longDate(fromKey(endDay))}`);
