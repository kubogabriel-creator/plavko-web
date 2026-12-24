// Tepová krivka s posuvnou čiarou a päť tepových zón ako v Polare.
import { LOCALE, tr } from './i18n.js';
import { formatDuration } from './parser.js';
import { forget, load, save } from './storage.js';
import { h } from './ui.js';

const KEY = 'plavko.zones';
const NAMES = ['veľmi ľahká', 'ľahká', 'stredná', 'ťažká', 'maximálna'].map((name) => tr(name));
const COLORS = ['#9aa3b0', '#4fb3e8', '#6cc04a', '#f0b43c', '#ee5a86'];
const [WIDTH, HEIGHT] = [340, 210];

/** Spodné hranice zón: 50, 60, 70, 80 a 90 % maximálneho tepu. */
export const zonesFromMax = (max) => [50, 60, 70, 80, 90].map((percent) => Math.round((max * percent) / 100));

/** Index zóny 0–4, alebo -1 pod prvou zónou. */
export const zoneOf = (bpm, lows) => lows.findLastIndex((low) => Math.round(bpm) >= low);

/** Sekundy v zónach. Dlhšia medzera v zázname (pauza) sa neráta. */
export function zoneTimes(points, lows) {
  const times = lows.map(() => 0);
  points.forEach((point, i) => {
    const seconds = points[i + 1]?.seconds - point.seconds;
    const zone = zoneOf(point.bpm, lows);
    if (zone >= 0 && seconds > 0 && seconds <= 30) times[zone] += seconds;
  });
  return times;
}

/** Bod záznamu najbližší k danému času. */
export function nearest(points, seconds) {
  let [low, high] = [0, points.length - 1];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (points[middle].seconds <= seconds) low = middle; else high = middle;
  }
  return seconds - points[low].seconds <= points[high].seconds - seconds ? low : high;
}

/** Graf a zóny; po zmene zón sa prekreslia. `maxHeartRate` je z Intervals.icu. */
export function heartCards({ points, start, maxHeartRate }) {
  const box = h('div', { class: 'stack' });
  const draw = () => {
    const custom = load(KEY, null);
    const max = custom?.max ?? maxHeartRate ?? null;
    const lows = custom?.lows ?? (max ? zonesFromMax(max) : null);
    box.replaceChildren(chart(points, start, lows ?? []), zoneCard(points, max, lows, draw));
  };
  draw();
  return box;
}

function svg(tag, props, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(props)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

function chart(points, start, lows) {
  const bpm = points.map((point) => Math.round(point.bpm));
  const low = bpm.reduce((a, b) => Math.min(a, b));
  const high = bpm.reduce((a, b) => Math.max(a, b));
  const [bottom, top] = [low - 5, high + 5];
  const first = points[0].seconds;
  const length = points.at(-1).seconds - first || 1;
  const x = (seconds) => ((seconds - first) / length) * WIDTH;
  const y = (value) => HEIGHT - ((value - bottom) / (top - bottom)) * HEIGHT;

  const bands = lows.flatMap((from, i) => {
    const [a, b] = [Math.max(from, bottom), Math.min(lows[i + 1] ?? top, top)];
    if (b <= a) return [];
    return [
      svg('rect', { x: 0, width: WIDTH, y: y(b), height: y(a) - y(b), fill: COLORS[i], 'fill-opacity': 0.26 }),
      ...(from > bottom + 2 ? [svg('text', { x: 4, y: y(from) - 3 }, String(from))] : []),
    ];
  });
  const step = Math.max(Math.floor(points.length / 600), 1);
  const line = points.filter((_, i) => i % step === 0)
    .map((point) => `${x(point.seconds).toFixed(1)},${y(point.bpm).toFixed(1)}`).join(' ');
  const cursor = svg('line', { y1: 0, y2: HEIGHT, class: 'cursor' });
  const dot = svg('circle', { r: 5, class: 'dot' });
  const graph = svg('svg', {
    viewBox: `0 0 ${WIDTH} ${HEIGHT}`, class: 'heart', tabindex: 0, role: 'slider', 'aria-label': tr('Tep v čase'),
    'aria-valuemin': 0, 'aria-valuemax': points.length - 1,
  }, ...bands, svg('polyline', { points: line }), cursor, dot);

  const value = h('b');
  const zoneName = h('span', { class: 'chip' });
  const time = h('span', { class: 'muted' });
  let index = 0;
  const select = (next) => {
    index = Math.min(Math.max(next, 0), points.length - 1);
    const point = points[index];
    const zone = zoneOf(point.bpm, lows);
    const at = x(point.seconds);
    cursor.setAttribute('x1', at);
    cursor.setAttribute('x2', at);
    dot.setAttribute('cx', at);
    dot.setAttribute('cy', y(point.bpm));
    value.textContent = String(bpm[index]);
    zoneName.textContent = zone < 0 ? '' : tr('Zóna {0}', zone + 1);
    zoneName.style.background = COLORS[zone] ?? '';
    const clock = new Date(new Date(start).getTime() + point.seconds * 1000)
      .toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });
    time.textContent = `${formatDuration(point.seconds - first)} · ${clock}`;
    graph.setAttribute('aria-valuenow', index);
    graph.setAttribute('aria-valuetext', tr('Tep {0}, čas {1}', bpm[index], formatDuration(point.seconds - first)));
  };
  const follow = (event) => {
    const { left, width } = graph.getBoundingClientRect();
    select(nearest(points, first + ((event.clientX - left) / width) * length));
  };
  graph.addEventListener('pointerdown', (event) => { graph.setPointerCapture(event.pointerId); follow(event); });
  graph.addEventListener('pointermove', follow);
  graph.addEventListener('keydown', (event) => {
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!direction) return;
    event.preventDefault();
    select(index + direction * Math.max(Math.round(points.length / 100), 1));
  });
  select(bpm.indexOf(high)); // na začiatku ukazuje najvyšší tep

  return h('section', { class: 'card' }, h('h2', {}, tr('Tep'), h('span', { class: 'muted' }, `${low}–${high}`)),
    h('p', { class: 'readout' }, value, zoneName, time), graph,
    h('p', { class: 'muted axis' }, h('span', {}, '0:00'), h('span', {}, tr('potiahni prstom po grafe')),
      h('span', {}, formatDuration(length))));
}

function zoneCard(points, max, lows, redraw) {
  const times = lows ? zoneTimes(points, lows) : [];
  const total = times.reduce((a, b) => a + b, 0) || 1;
  // Najvyššia zóna je hore, rovnako ako v grafe.
  const rows = times.map((seconds, i) => {
    const bar = h('i');
    bar.style.width = `${(seconds / total) * 100}%`;
    bar.style.background = COLORS[i];
    const range = i === 4 ? tr('od {0}', lows[i]) : `${lows[i]}–${lows[i + 1] - 1}`;
    return h('div', { class: 'zone' }, h('b', {}, `Z${i + 1}`),
      h('small', { class: 'muted' }, `${NAMES[i]} · ${range}`),
      h('span', {}, `${formatDuration(seconds)} · ${Math.round((seconds / total) * 100)} %`),
      h('span', { class: 'track' }, bar));
  }).reverse();
  return h('section', { class: 'card' }, h('h2', {}, tr('Tepové zóny'), max && h('span', { class: 'muted' }, tr('max. tep {0}', max))), rows,
    !lows && h('p', { class: 'warn' }, tr('Zadaj svoj maximálny tep, aby sa zóny dali vypočítať.')),
    h('details', { open: !lows }, h('summary', {}, tr('Upraviť zóny')), zoneForm(max, lows, redraw)));
}

/** Karta v nastaveniach: vlastné zóny alebo návrat k Intervals.icu. */
export function zoneSettings() {
  const card = h('section', { class: 'card' });
  const status = h('p', { role: 'status' });
  const draw = () => {
    const custom = load(KEY, null);
    card.replaceChildren(h('h2', {}, tr('Tepové zóny')),
      h('p', { class: 'muted' }, custom ? tr('Používaš vlastné zóny, platia len v tomto zariadení.')
        : tr('Teraz sa berie maximálny tep z Intervals.icu. Vlastné zóny platia len v tomto zariadení.')),
      zoneForm(custom?.max, custom?.lows, () => { draw(); status.textContent = tr('Uložené.'); }), status,
      ...(custom ? [h('button', { onclick: () => { forget(KEY); status.textContent = ''; draw(); } }, tr('Použiť zóny podľa Intervals.icu'))] : []));
  };
  draw();
  return card;
}

function zoneForm(max, lows, redraw) {
  const input = (id, value) => {
    const node = h('input', { id, type: 'number', inputmode: 'numeric', min: 40, max: 240, required: true });
    node.value = value ?? '';
    return node;
  };
  const maxInput = input('z-max', max);
  const inputs = NAMES.map((_, i) => input(`z-${i + 1}`, lows?.[i]));
  maxInput.addEventListener('input', () => {
    const value = Number(maxInput.value);
    if (value >= 100 && value <= 240) zonesFromMax(value).forEach((low, i) => { inputs[i].value = low; });
  });
  const status = h('p', { class: 'warn', role: 'alert' });
  const form = h('form', { class: 'form' },
    h('label', { for: 'z-max' }, tr('Maximálny tep (zóny sa prepočítajú)'), maxInput),
    h('div', { class: 'five' }, inputs.map((node, i) => h('label', { for: node.id }, tr('Z{0} od', i + 1), node))),
    status, h('button', { class: 'primary' }, tr('Uložiť zóny')));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const values = [...inputs, maxInput].map((node) => Number(node.value));
    if (values.some((value, i) => i && value <= values[i - 1])) {
      status.textContent = tr('Každá zóna musí začínať vyššie ako predošlá a maximum musí byť najvyššie.');
      return;
    }
    save(KEY, { max: values.pop(), lows: values });
    redraw();
  });
  return form;
}
