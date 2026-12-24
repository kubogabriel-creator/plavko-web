// Preteky z kalendára Intervals.icu: kategórie RACE_A (vrcholová), RACE_B a RACE_C.
import { addDays, dayKey, daysBetween, fromKey, longDate, shortDate } from './dates.js';
import { language, tr } from './i18n.js';

export const PRIORITIES = { A: tr('Vrcholová'), B: tr('Dôležitá'), C: tr('Bežná') };

export const isRace = (event) => /^RACE_[ABC]$/.test(event.category ?? '');

export function raceFrom(event) {
  const day = event.start_date_local.slice(0, 10);
  let endDay = event.end_date_local?.slice(0, 10) ?? day;
  // Koniec o polnoci znamená, že posledným dňom je deň predtým.
  if (endDay > day && event.end_date_local.slice(11, 19) === '00:00:00') endDay = dayKey(addDays(fromKey(endDay), -1));
  return {
    id: event.id, name: event.name || tr('Preteky'), day, endDay: endDay < day ? day : endDay,
    priority: event.category.at(-1), text: event.description ?? '', own: Boolean(event.external_id?.startsWith('plavko-')),
  };
}

/** Polia udalosti pre Intervals.icu. */
export const eventFrom = ({ name, day, endDay, priority, text }) => ({
  category: `RACE_${priority}`, type: 'Swim', name, description: text,
  start_date_local: `${day}T00:00:00`, end_date_local: `${dayKey(addDays(fromKey(endDay || day), 1))}T00:00:00`,
});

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

export const raceDates = ({ day, endDay }) => (day === endDay ? longDate(fromKey(day))
  : `${shortDate(fromKey(day))} – ${longDate(fromKey(endDay))}`);
