import { dayKey, daysBetween, fromKey, hours, kilograms, km, longDate, period, shiftPeriod, shortDate } from './dates.js';
import { tr } from './i18n.js';
import { STROKES } from './parser.js';
import { racesBetween } from './races.js';
import { formatTime } from './records.js';
import { getSettings } from './settings.js';
import { GEAR, analyze, percent, trainingTimes, yearsOf } from './stats.js';
import { h, run, show, svg, tabs } from './ui.js';

const state = { type: 'week', date: new Date(), times: null };
let request = 0;

/** `history(years)` vráti tréningy za celé roky, `records()` osobné rekordy. */
export async function showStats({ history, races, weights, records, athlete, nav, onerror }) {
  const again = () => showStats({ history, races, weights, records, athlete, nav, onerror });
  const current = ++request;
  const range = period(state.type, state.date);
  const head = [
    h('h1', {}, tr('Štatistiky')),
    tabs(tr('Obdobie'), { week: tr('Týždeň'), month: tr('Mesiac'), year: tr('Rok') }, state.type, (type) => { state.type = type; again(); }),
    h('nav', { class: 'week' },
      h('button', { 'aria-label': tr('Predchádzajúce obdobie'), onclick: () => { state.date = shiftPeriod(range, -1); again(); } }, '‹'),
      h('strong', {}, range.title),
      h('button', { 'aria-label': tr('Nasledujúce obdobie'), onclick: () => { state.date = shiftPeriod(range, 1); again(); } }, '›')),
  ];
  show(head, h('p', { class: 'muted', role: 'status' }, tr('Načítavam…')), nav);
  let trainings;
  try {
    trainings = await history(yearsOf(range));
  } catch (error) {
    if (current !== request) return;
    if (onerror(error)) return;
    show(head, h('div', { class: 'card' }, h('p', { class: 'warn', role: 'alert' }, error.message),
      h('button', { onclick: again }, tr('Skúsiť znova'))), nav);
    return;
  }
  if (current !== request) return;

  const result = analyze(trainings, range);
  const { summary } = result;
  show(head,
    h('dl', { class: 'facts three' }, [
      [tr('Objem'), `${km(summary.meters)} km`], [tr('Čas'), hours(summary.seconds)],
      [tr('Tréningy'), String(summary.count)],
    ].map(([name, value]) => h('div', {}, h('dt', {}, name), h('dd', {}, value)))),
    volumeCard(result),
    shareCard(tr('Štýly'), summary.strokes, STROKES, summary),
    shareCard(tr('Pomôcky a nohy'), summary.gear, GEAR, summary),
    timesCard(trainings, again),
    weightCard(weights, range),
    pdfCard({ range, result, races, records, athlete }),
    nav);
}

function volumeCard({ bars, summary, lastYear, running }) {
  const top = Math.max(1, ...bars.flatMap((bar) => [bar.meters, bar.lastYear]));
  const column = (meters, name) => {
    const bar = h('i', { class: name });
    bar.style.height = `${(meters / top) * 100}%`;
    return bar;
  };
  // Dvanásť mesiacov vedľa seba sa zmestí len bez desatín.
  const short = (meters) => (bars.length > 7 ? String(Math.round(meters / 1000)) : km(meters));
  const change = percent(summary.meters, lastYear.meters);
  return h('section', { class: 'card' }, h('h2', {}, tr('Objem')),
    h('div', { class: 'bars' }, bars.map((bar) => h('div', {
      role: 'img', 'aria-label': tr('{0}: {1} km, vlani {2} km', bar.label, km(bar.meters), km(bar.lastYear)),
    }, h('small', {}, bar.meters ? short(bar.meters) : ''),
    h('span', {}, column(bar.lastYear, 'old'), column(bar.meters, 'new')), h('small', {}, bar.label)))),
    h('p', { class: 'muted' }, lastYear.meters
      ? tr(running ? 'Vlani k rovnakému dňu: {0} km ({1} %). Sivé stĺpce sú minulý rok.'
        : 'Vlani v rovnakom období: {0} km ({1} %). Sivé stĺpce sú minulý rok.', km(lastYear.meters), `${change > 0 ? '+' : ''}${change}`)
      : tr('Z rovnakého obdobia vlani tu nie sú žiadne plávania.')));
}

function shareCard(title, values, names, { meters, parsedMeters }) {
  const rows = Object.entries(values).sort((a, b) => b[1] - a[1]);
  if (!rows.length) return names === STROKES && meters
    ? h('section', { class: 'card' }, h('h2', {}, title), h('p', { class: 'muted' }, tr('V tomto období nemajú plávania zapísané série.'))) : null;
  return h('section', { class: 'card' }, h('h2', {}, title), rows.map(([key, value]) => {
    const bar = h('i');
    bar.style.width = `${(value / parsedMeters) * 100}%`;
    return h('div', { class: 'share' }, h('span', {}, names[key]), h('span', { class: 'track' }, bar),
      h('span', {}, `${km(value)} km · ${Math.round((value / parsedMeters) * 100)} %`));
  }), h('p', { class: 'muted' }, tr('Počítané zo zapísaných sérií ({0} km).', km(parsedMeters))));
}

function timesCard(trainings, again) {
  const times = trainingTimes(trainings);
  const keys = Object.keys(times).sort((a, b) => parseInt(a, 10) - parseInt(b, 10) || a.localeCompare(b));
  if (!keys.length) return null;
  if (!keys.includes(state.times)) state.times = keys.reduce((a, b) => (times[b].length > times[a].length ? b : a));
  const label = (key) => `${key.split(' ')[0]} m ${STROKES[key.split(' ')[1]]}`;
  const select = h('select', { 'aria-label': tr('Úsek') }, keys.map((key) =>
    h('option', { value: key, selected: key === state.times }, label(key))));
  select.addEventListener('change', () => { state.times = select.value; again(); });
  const list = [...times[state.times]].sort((a, b) => b.day.localeCompare(a.day));
  const best = Math.min(...list.map((item) => item.best));
  return h('section', { class: 'card' }, h('h2', {}, tr('Časy v tréningu')), select,
    h('ul', {}, list.slice(0, 15).map((item) => h('li', { class: 'lap' }, h('span', {}, longDate(fromKey(item.day))),
      h('span', { class: 'muted' }, item.count > 1 ? tr('najlepší z {0}', item.count) : ''),
      h(item.best === best ? 'b' : 'span', {}, formatTime(item.best).replace(/[.,]00$/, ''))))),
    h('p', { class: 'muted' }, tr('Časy, ktoré si dopísal k sériám. Najrýchlejší je zvýraznený.')));
}

/** Vývoj váhy v období; doplní sa po načítaní, bez dvoch meraní ostane skrytý. */
function weightCard(weights, { start, end }) {
  const box = h('div');
  weights(start, end).then((byDay) => {
    const list = Object.entries(byDay).sort(([a], [b]) => a.localeCompare(b));
    if (list.length < 2) return;
    const values = list.map(([, kg]) => kg);
    const [low, high] = [Math.min(...values), Math.max(...values)];
    const span = daysBetween(start, end);
    const [width, height] = [340, 110];
    const points = list.map(([day, kg]) => [
      6 + (daysBetween(start, fromKey(day)) / span) * (width - 12), height - 8 - ((kg - low) / (high - low || 1)) * (height - 16)]);
    const change = values.at(-1) - values[0];
    box.replaceChildren(h('section', { class: 'card' }, h('h2', {}, tr('Váha'), h('span', { class: 'muted' }, kilograms(values.at(-1)))),
      svg('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': `${tr('Váha')}: ${kilograms(low)} – ${kilograms(high)}` },
        svg('polyline', { points: points.map((point) => point.join(',')).join(' ') }),
        ...points.map(([cx, cy]) => svg('circle', { cx, cy, r: list.length > 40 ? 1.5 : 3.5, class: 'weight-dot' }))),
      h('p', { class: 'muted' }, tr('Najnižšia {0}, najvyššia {1}, zmena {2}.', kilograms(low), kilograms(high),
        `${change > 0 ? '+' : ''}${kilograms(change)}`))));
  }).catch(() => {}); // váha je len doplnok štatistík
  return box;
}

function pdfCard({ range, result, races, records, athlete }) {
  const status = h('p', { class: 'warn', role: 'alert' });
  const done = h('div', { class: 'form' });
  const button = h('button', { class: 'primary' }, tr('Vytvoriť PDF'));
  button.addEventListener('click', () => run(button, status, async () => {
    const { buildPdf } = await import('./pdf.js');
    const { pdfName, pdf } = getSettings();
    const blob = await buildPdf({ range, result, name: pdfName || athlete, parts: pdf,
      races: racesBetween(races(), dayKey(range.start), dayKey(range.end)), records: records().filter((r) => r.day >= dayKey(range.start) && r.day <= dayKey(range.end)) });
    const file = new File([blob], `Plavko-${dayKey(range.start)}-${dayKey(range.end)}.pdf`, { type: 'application/pdf' });
    // Zdieľanie musí spustiť samostatné ťuknutie.
    done.replaceChildren(navigator.canShare?.({ files: [file] })
      ? h('button', { onclick: () => navigator.share({ files: [file] }).catch(() => {}) }, tr('Uložiť alebo poslať PDF'))
      : h('a', { href: URL.createObjectURL(file), download: file.name }, tr('Stiahnuť PDF')));
  }));
  return h('section', { class: 'card' }, h('h2', {}, tr('Súhrn v PDF'), h('span', { class: 'muted' }, range.type === 'week'
    ? `${shortDate(range.start)} – ${shortDate(range.end)}` : range.title)), button, done, status);
}
