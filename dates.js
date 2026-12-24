// Dátumy počítame v miestnom čase; kľúč dňa je `yyyy-MM-dd`.
import { LOCALE, language, tr } from './i18n.js';

const pad = (n) => String(n).padStart(2, '0');

export const dayKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export const fromKey = (key) => new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10)));
export const addDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
export const daysBetween = (from, to) => Math.round((to - from) / 86400000);
export const startOfWeek = (date) => addDays(date, -((date.getDay() + 6) % 7));
export const shortDate = (date) => (language === 'en'
  ? date.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }) : `${date.getDate()}. ${date.getMonth() + 1}.`);
export const longDate = (date) => `${shortDate(date)} ${date.getFullYear()}`;
export const weekday = (date, style) => date.toLocaleDateString(LOCALE, { weekday: style });
export const km = (meters) => (meters / 1000)
  .toLocaleString(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const kilograms = (kg) => `${kg.toLocaleString(LOCALE, { maximumFractionDigits: 1 })} kg`;

/** Dlhší čas bez sekúnd: „12 h 05 min“, „45 min“. */
export function hours(seconds) {
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${pad(minutes % 60)} min`;
}

const dot = language === 'en' ? '' : '.'; // „1.“ po slovensky, „1“ po anglicky
const MONTHS = ['Január', 'Február', 'Marec', 'Apríl', 'Máj', 'Jún', 'Júl', 'August', 'September', 'Október', 'November', 'December'].map((name) => tr(name));

export const monthTitle = (date) => `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;

/**
 * Obdobie `week`, `month` alebo `year`, v ktorom je `date`. `end` je posledný deň vrátane,
 * `bars` sú stĺpce grafu a `lastYear` posunie deň do rovnakého obdobia vlani.
 */
export function period(type, date) {
  if (type === 'week') {
    const start = startOfWeek(date);
    const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    return {
      type, start, end: days[6], title: `${shortDate(start)} – ${longDate(days[6])}`,
      bars: days.map((day) => ({ start: day, end: day, label: weekday(day, 'short') })),
      lastYear: (day) => addDays(day, -364), // rovnaký deň v týždni
    };
  }
  const lastYear = (day) => {
    const last = new Date(day.getFullYear() - 1, day.getMonth() + 1, 0).getDate();
    return new Date(day.getFullYear() - 1, day.getMonth(), Math.min(day.getDate(), last));
  };
  const year = date.getFullYear();
  if (type === 'month') {
    const start = new Date(year, date.getMonth(), 1);
    const end = new Date(year, date.getMonth() + 1, 0);
    const bars = [];
    for (let day = start; day <= end;) {
      const sunday = addDays(startOfWeek(day), 6);
      const last = sunday < end ? sunday : end;
      bars.push({ start: day, end: last, label: `${day.getDate()}${dot}–${last.getDate()}${dot}` });
      day = addDays(last, 1);
    }
    return { type, start, end, title: monthTitle(start), bars, lastYear };
  }
  return {
    type, start: new Date(year, 0, 1), end: new Date(year, 11, 31), title: String(year), lastYear,
    bars: MONTHS.map((_, i) => ({ start: new Date(year, i, 1), end: new Date(year, i + 1, 0), label: `${i + 1}${dot}` })),
  };
}

export function shiftPeriod({ type, start }, by) {
  if (type === 'week') return addDays(start, 7 * by);
  return type === 'month'
    ? new Date(start.getFullYear(), start.getMonth() + by, 1) : new Date(start.getFullYear() + by, 0, 1);
}
