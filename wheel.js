import { h } from './ui.js';

const ROW = 44; // výška riadku v px, rovnaká ako --row v style.css

/**
 * Koliesko ako pri nastavovaní budíka. `options` sú texty, `index` vybraný riadok
 * a `onchange(index)` sa volá pri každom posunutí.
 */
export function wheel(label, options, index, onchange) {
  const rows = options.map((text, i) => h('div', { onclick: () => list.scrollTo({ top: i * ROW, behavior: 'smooth' }) }, text));
  const list = h('div', { class: 'wheel', tabindex: 0, role: 'spinbutton', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': options.length - 1 }, rows);
  let current = -1;
  const mark = (next) => {
    if (next === current) return false;
    rows[current]?.classList.remove('selected');
    current = next;
    rows[current].classList.add('selected');
    list.setAttribute('aria-valuenow', current);
    list.setAttribute('aria-valuetext', options[current]);
    return true;
  };
  mark(index);
  list.addEventListener('scroll', () => {
    const next = Math.min(Math.max(Math.round(list.scrollTop / ROW), 0), rows.length - 1);
    if (mark(next)) onchange(next);
  });
  list.addEventListener('keydown', (event) => {
    const step = { ArrowUp: -1, ArrowDown: 1, PageUp: -10, PageDown: 10 }[event.key];
    if (!step) return;
    event.preventDefault();
    list.scrollTop = (current + step) * ROW;
  });
  // Posunúť sa dá až koliesko vložené do stránky.
  queueMicrotask(() => { list.scrollTop = index * ROW; });
  return list;
}
