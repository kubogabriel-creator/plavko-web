import { addDays, dayKey, daysBetween, fromKey, monthTitle, startOfWeek, weekday } from './dates.js';
import { LOCALE, tr } from './i18n.js';
import { h, keepFocus } from './ui.js';

/**
 * Jeden kalendár pre začiatok aj koniec: prvé ťuknutie vyberie prvý deň, druhé posledný.
 * `onchange(day, endDay)` sa volá po každom ťuknutí, jednodňová udalosť má oba dni rovnaké.
 */
export function dateRange({ day, endDay, maxDays, onchange }) {
  let [from, to] = [day, endDay];
  let choosingEnd = false;
  let month = fromKey(day ?? dayKey(new Date()));
  month = new Date(month.getFullYear(), month.getMonth(), 1);
  const box = h('div', { class: 'range' });

  const pick = (key) => {
    const extends_ = choosingEnd && key >= from && daysBetween(fromKey(from), fromKey(key)) < maxDays;
    if (extends_) to = key; else from = to = key;
    choosingEnd = !extends_;
    draw();
    onchange(from, to);
  };
  const move = (by) => { month = new Date(month.getFullYear(), month.getMonth() + by, 1); draw(); };

  const draw = () => {
    const first = startOfWeek(month);
    const next = new Date(month.getFullYear(), month.getMonth() + 1, 1);
    const count = Math.ceil(daysBetween(first, next) / 7) * 7;
    const today = dayKey(new Date());
    keepFocus(box, () => box.replaceChildren(
      h('div', { class: 'week' },
        h('button', { type: 'button', 'aria-label': tr('Predchádzajúci mesiac'), onclick: () => move(-1) }, '‹'),
        h('strong', { role: 'status' }, monthTitle(month)),
        h('button', { type: 'button', 'aria-label': tr('Nasledujúci mesiac'), onclick: () => move(1) }, '›')),
      h('div', { class: 'month' },
        Array.from({ length: 7 }, (_, i) => h('small', { class: 'muted' }, weekday(addDays(first, i), 'short'))),
        Array.from({ length: count }, (_, i) => {
          const date = addDays(first, i);
          const key = dayKey(date);
          if (date.getMonth() !== month.getMonth()) return h('span');
          const inside = from && key >= from && key <= to;
          const edge = key === from || key === to;
          return h('button', {
            type: 'button', class: [inside && 'inside', edge && 'edge', key === today && 'today'].filter(Boolean).join(' '),
            'aria-pressed': String(Boolean(inside)), 'aria-label': date.toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' }), onclick: () => pick(key),
          }, String(date.getDate()));
        })),
      h('p', { class: 'muted' }, choosingEnd ? tr('Teraz ťukni na posledný deň. Jednodňové preteky nechaj tak.')
        : tr('Ťukni na prvý deň a potom na posledný.'))));
  };
  draw();
  return box;
}
