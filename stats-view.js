import { dayKey, fromKey, hours, km, longDate, period, shiftPeriod, shortDate } from './dates.js';
import { STROKES } from './parser.js';
import { formatTime } from './records.js';
import { GEAR, analyze, percent, trainingTimes, yearsOf } from './stats.js';
import { h, run, show, tabs } from './ui.js';

const state = { type: 'week', date: new Date(), times: null };
let request = 0;

/** `history(years)` vráti tréningy za celé roky, `records()` osobné rekordy. */
export async function showStats({ history, records, nav, onerror }) {
  const again = () => showStats({ history, records, nav, onerror });
  const current = ++request;
  const range = period(state.type, state.date);
  const head = [
    h('h1', {}, 'Štatistiky'),
    tabs('Obdobie', { week: 'Týždeň', month: 'Mesiac', year: 'Rok' }, state.type, (type) => { state.type = type; again(); }),
    h('nav', { class: 'week' },
      h('button', { 'aria-label': 'Predchádzajúce obdobie', onclick: () => { state.date = shiftPeriod(range, -1); again(); } }, '‹'),
      h('strong', {}, range.title),
      h('button', { 'aria-label': 'Nasledujúce obdobie', onclick: () => { state.date = shiftPeriod(range, 1); again(); } }, '›')),
  ];
  show(head, h('p', { class: 'muted', role: 'status' }, 'Načítavam…'), nav);
  let trainings;
  try {
    trainings = await history(yearsOf(range));
  } catch (error) {
    if (current !== request) return;
    if (onerror(error)) return;
    show(head, h('div', { class: 'card' }, h('p', { class: 'warn', role: 'alert' }, error.message),
      h('button', { onclick: again }, 'Skúsiť znova')), nav);
    return;
  }
  if (current !== request) return;

  const result = analyze(trainings, range);
  const { summary } = result;
  show(head,
    h('dl', { class: 'facts three' }, [
      ['Objem', `${km(summary.meters)} km`], ['Čas', hours(summary.seconds)],
      ['Tréningy', String(summary.count)],
    ].map(([name, value]) => h('div', {}, h('dt', {}, name), h('dd', {}, value)))),
    volumeCard(result),
    shareCard('Štýly', summary.strokes, STROKES, summary),
    shareCard('Pomôcky a nohy', summary.gear, GEAR, summary),
    timesCard(trainings, again),
    pdfCard({ range, result, records }),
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
  return h('section', { class: 'card' }, h('h2', {}, 'Objem'),
    h('div', { class: 'bars' }, bars.map((bar) => h('div', {
      role: 'img', 'aria-label': `${bar.label}: ${km(bar.meters)} km, vlani ${km(bar.lastYear)} km`,
    }, h('small', {}, bar.meters ? short(bar.meters) : ''),
    h('span', {}, column(bar.lastYear, 'old'), column(bar.meters, 'new')), h('small', {}, bar.label)))),
    h('p', { class: 'muted' }, lastYear.meters
      ? `Vlani ${running ? 'k rovnakému dňu' : 'v rovnakom období'}: ${km(lastYear.meters)} km (${change > 0 ? '+' : ''}${change} %). Sivé stĺpce sú minulý rok.`
      : 'Z rovnakého obdobia vlani nie sú v Intervals.icu žiadne plávania.'));
}

function shareCard(title, values, names, { meters, parsedMeters }) {
  const rows = Object.entries(values).sort((a, b) => b[1] - a[1]);
  if (!rows.length) return title === 'Štýly' && meters
    ? h('section', { class: 'card' }, h('h2', {}, title), h('p', { class: 'muted' }, 'V tomto období nemajú plávania zapísané série.')) : null;
  return h('section', { class: 'card' }, h('h2', {}, title), rows.map(([key, value]) => {
    const bar = h('i');
    bar.style.width = `${(value / parsedMeters) * 100}%`;
    return h('div', { class: 'share' }, h('span', {}, names[key]), h('span', { class: 'track' }, bar),
      h('span', {}, `${km(value)} km · ${Math.round((value / parsedMeters) * 100)} %`));
  }), h('p', { class: 'muted' }, `Počítané zo zapísaných sérií (${km(parsedMeters)} km).`));
}

function timesCard(trainings, again) {
  const times = trainingTimes(trainings);
  const keys = Object.keys(times).sort((a, b) => parseInt(a, 10) - parseInt(b, 10) || a.localeCompare(b));
  if (!keys.length) return null;
  if (!keys.includes(state.times)) state.times = keys.reduce((a, b) => (times[b].length > times[a].length ? b : a));
  const label = (key) => `${key.split(' ')[0]} m ${STROKES[key.split(' ')[1]]}`;
  const select = h('select', { 'aria-label': 'Úsek' }, keys.map((key) =>
    h('option', { value: key, selected: key === state.times }, label(key))));
  select.addEventListener('change', () => { state.times = select.value; again(); });
  const list = [...times[state.times]].sort((a, b) => b.day.localeCompare(a.day));
  const best = Math.min(...list.map((item) => item.best));
  return h('section', { class: 'card' }, h('h2', {}, 'Časy v tréningu'), select,
    h('ul', {}, list.slice(0, 15).map((item) => h('li', { class: 'lap' }, h('span', {}, longDate(fromKey(item.day))),
      h('span', { class: 'muted' }, item.count > 1 ? `najlepší z ${item.count}` : ''),
      h(item.best === best ? 'b' : 'span', {}, formatTime(item.best).replace(/,00$/, ''))))),
    h('p', { class: 'muted' }, 'Časy, ktoré si dopísal k sériám. Najrýchlejší je zvýraznený.'));
}

function pdfCard({ range, result, records }) {
  const status = h('p', { class: 'warn', role: 'alert' });
  const done = h('div', { class: 'form' });
  const button = h('button', { class: 'primary' }, 'Vytvoriť PDF');
  button.addEventListener('click', () => run(button, status, async () => {
    const { buildPdf } = await import('./pdf.js');
    const blob = await buildPdf({ range, result, records: records().filter((r) => r.day >= dayKey(range.start) && r.day <= dayKey(range.end)) });
    const file = new File([blob], `Plavko-${dayKey(range.start)}-${dayKey(range.end)}.pdf`, { type: 'application/pdf' });
    // Zdieľanie musí spustiť samostatné ťuknutie.
    done.replaceChildren(navigator.canShare?.({ files: [file] })
      ? h('button', { onclick: () => navigator.share({ files: [file] }).catch(() => {}) }, 'Uložiť alebo poslať PDF')
      : h('a', { href: URL.createObjectURL(file), download: file.name }, 'Stiahnuť PDF'));
  }));
  return h('section', { class: 'card' }, h('h2', {}, 'Súhrn v PDF', h('span', { class: 'muted' }, range.type === 'week'
    ? `${shortDate(range.start)} – ${shortDate(range.end)}` : range.title)), button, done, status);
}
