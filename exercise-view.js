// Malý obrázok cviku a karta s pohyblivým nákresom a popisom.
import { catalogName, describeExercise } from './exercises.js';
import { drawFigure, figureView, sequenceTime, smooth } from './figures.js';
import { tr } from './i18n.js';
import { h, svg } from './ui.js';

const LOOP = 3600; // ms, tam a späť

const parser = globalThis.DOMParser && new DOMParser();
/** Prekreslí SVG; kresba vzniká len z čísel vo figures.js. */
function paint(node, key, t) {
  const drawn = parser.parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${drawFigure(key, t)}</svg>`, 'image/svg+xml');
  node.replaceChildren(...document.importNode(drawn.documentElement, true).children);
}

/** Malý nehybný obrázok, alebo null pre vlastný cvik. */
export function thumbnail(name) {
  const key = catalogName(name);
  if (!key) return null;
  const node = svg('svg', { class: 'figure thumb', viewBox: figureView(key), fill: 'none', 'aria-hidden': 'true' });
  paint(node, key);
  return node;
}

/** Tlačidlo s obrázkom a názvom, ktoré otvorí kartu; pre vlastný cvik len názov. */
export function exerciseLink(name, onadd) {
  const picture = thumbnail(name);
  if (!picture) return h('span', { class: 'exercise-name' }, tr(name));
  return h('button', { type: 'button', class: 'exercise-link', onclick: () => openExercise(name, onadd) }, picture, h('span', {}, tr(name)));
}

function openExercise(name, onadd) {
  const key = catalogName(name);
  const { muscles, steps, tip } = describeExercise(key);
  const figure = svg('svg', { class: 'figure', viewBox: figureView(key), fill: 'none', role: 'img', 'aria-label': tr('Nákres: {0}', tr(key)) });
  const close = () => dialog.close();
  const dialog = h('dialog', { class: 'sheet', 'aria-label': tr(key) },
    figure,
    h('h2', {}, tr(key), h('button', { type: 'button', 'aria-label': tr('Zavrieť'), onclick: close }, '✕')),
    h('p', {}, h('b', {}, tr('Zapája:')), ` ${muscles}`),
    h('ol', {}, steps.map((step) => h('li', {}, step))),
    h('p', { class: 'muted' }, tip),
    onadd && h('button', { type: 'button', class: 'primary', onclick: () => { close(); onadd(); } }, tr('Pridať cvik')));
  dialog.addEventListener('close', () => dialog.remove());
  dialog.addEventListener('click', (event) => { if (event.target === dialog) close(); }); // ťuknutie mimo karty
  document.body.append(dialog);
  dialog.showModal();
  dialog.scrollTop = 0;

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return paint(figure, key);
  const start = performance.now();
  const sequence = sequenceTime(key);
  const frame = (now) => {
    if (!dialog.open) return;
    // Na oboch koncoch pohyb chvíľu postojí.
    const elapsed = Math.max(0, now - start);
    const wave = Math.max(0, Math.min(1, 0.5 - 0.62 * Math.cos((elapsed / LOOP) * 2 * Math.PI)));
    paint(figure, key, sequence ? (elapsed % sequence) / sequence : smooth(wave));
    requestAnimationFrame(frame);
  };
  frame(start);
}
