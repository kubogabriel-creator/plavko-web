import { IntervalsClient } from './intervals.js';
import { describeSet, formatDuration } from './parser.js';

const KEY = 'plavko.apiKey';
const NAME = 'plavko.athleteName';
const root = document.getElementById('app');
const FEEL = ['', 'výborný', 'dobrý', 'normálny', 'slabý', 'veľmi slabý']; // v Intervals.icu je 1 najlepší
const KIND = { swim: 'Plávanie', gym: 'Gym', cardio: 'Kardio' };

let client = null;
let monday = startOfWeek(new Date());
let trainings = [];
let request = 0; // odpoveď staršieho načítania sa zahodí

/** Prvok s textom; dáta z Intervals.icu sa nikdy nevkladajú ako HTML. */
function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
    else if (value !== false && value != null) node.setAttribute(name, value === true ? '' : value);
  }
  node.append(...children.flat().filter((child) => child != null && child !== false));
  return node;
}

function show(...children) {
  root.replaceChildren(...children.filter((child) => child instanceof Node));
}

// MARK: Dátumy

function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}
function startOfWeek(date) { return addDays(date, -((date.getDay() + 6) % 7)); }
function dayKey(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
const shortDate = (date) => `${date.getDate()}. ${date.getMonth() + 1}.`;
const weekday = (date, style) => date.toLocaleDateString('sk-SK', { weekday: style });
const km = (meters) => (meters / 1000).toLocaleString('sk-SK', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// MARK: Pripojenie

function showConnect(message = '') {
  const input = h('input', {
    id: 'key', type: 'password', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', required: true,
  });
  const button = h('button', { class: 'primary' }, 'Pripojiť účet');
  const status = h('p', { class: 'warn', role: 'alert' }, message);
  const connect = async (event) => {
    event.preventDefault();
    const key = input.value.trim();
    if (!key) return;
    button.disabled = true;
    button.textContent = 'Overujem…';
    status.textContent = '';
    try {
      if (!/^[\x21-\x7e]+$/.test(key)) throw new Error('Kľúč obsahuje nepovolené znaky. Skopíruj ho znova.');
      const candidate = new IntervalsClient(key);
      const athlete = await candidate.athlete();
      localStorage.setItem(KEY, key);
      localStorage.setItem(NAME, athlete.name || athlete.id);
      client = candidate;
      showWeek();
    } catch (error) {
      status.textContent = error.message;
      button.disabled = false;
      button.textContent = 'Pripojiť účet';
    }
  };
  show(
    h('h1', {}, 'Plavko'),
    !navigator.standalone && /iPhone|iPad/.test(navigator.userAgent) && h('section', { class: 'card' },
      h('h2', {}, 'Najprv na plochu'),
      h('p', {}, 'V Safari ťukni na Zdieľať a Pridať na plochu. Kľúč vlož až v appke otvorenej z plochy.')),
    h('form', { class: 'card', onsubmit: connect },
      h('h2', {}, 'Pripojiť Intervals.icu'),
      h('ol', {},
        h('li', {}, 'Otvor ', h('a', { href: 'https://intervals.icu/settings', target: '_blank', rel: 'noopener' },
          'nastavenia Intervals.icu'), '.'),
        h('li', {}, 'Úplne dole v Developer Settings vytvor API Key a skopíruj ho.'),
        h('li', {}, 'Vlož ho sem.')),
      h('label', { for: 'key' }, 'API kľúč'), input, button, status,
      h('p', { class: 'muted' }, 'Kľúč zostane uložený len v tomto telefóne a posiela sa iba na intervals.icu. Plavko z účtu iba číta.')),
  );
}

function disconnect() {
  localStorage.removeItem(KEY);
  localStorage.removeItem(NAME);
  client = null;
  trainings = [];
  request++;
  showConnect();
}

// MARK: Týždeň

function showWeek() {
  renderWeek({ loading: true });
  loadWeek();
}

async function loadWeek() {
  const current = ++request;
  try {
    const loaded = await client.trainings(dayKey(monday), dayKey(addDays(monday, 6)));
    if (current !== request) return;
    trainings = loaded;
    renderWeek();
  } catch (error) {
    if (current !== request) return;
    if (error.invalidKey) return showConnect(error.message);
    renderWeek({ error: error.message });
  }
}

function moveWeek(weeks) {
  monday = addDays(monday, 7 * weeks);
  trainings = [];
  showWeek();
}

function renderWeek({ loading = false, error = '' } = {}) {
  const today = dayKey(new Date());
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((date) => {
    const items = trainings.filter((training) => training.day === dayKey(date));
    const meters = items.filter((t) => !t.planned).reduce((sum, t) => sum + t.meters, 0);
    return { date, items, meters, key: dayKey(date) };
  });
  const done = trainings.filter((training) => !training.planned);
  const summary = loading ? 'Načítavam…'
    : `${km(done.reduce((sum, t) => sum + t.meters, 0))} km · tréningy: ${done.length}`;

  show(
    h('header', {}, h('h1', {}, 'Tréningy'), h('button', { onclick: showSettings }, 'Účet')),
    h('nav', { class: 'week' },
      h('button', { 'aria-label': 'Predchádzajúci týždeň', onclick: () => moveWeek(-1) }, '‹'),
      h('div', {}, h('strong', {}, `${shortDate(monday)} – ${shortDate(addDays(monday, 6))}`),
        h('span', { class: 'muted', role: 'status' }, summary)),
      h('button', { 'aria-label': 'Nasledujúci týždeň', onclick: () => moveWeek(1) }, '›')),
    h('div', { class: 'strip' }, days.map(({ date, items, meters, key }) => {
      const kind = !items.length ? '' : items.some((t) => t.kind === 'swim') ? 'swim' : 'gym';
      return h('a', { href: `#d-${key}`, class: `${kind}${key === today ? ' today' : ''}` },
        h('span', {}, weekday(date, 'short')), h('b', {}, String(date.getDate())),
        h('span', {}, meters ? km(meters) : '\u00a0'));
    })),
    error && h('div', { class: 'card' }, h('p', { class: 'warn', role: 'alert' }, error),
      h('button', { onclick: showWeek }, 'Skúsiť znova')),
    ...days.map(({ date, items, key }) => h('section', { id: `d-${key}`, class: items.length ? 'card' : 'card free' },
      h('h2', {}, `${weekday(date, 'long')} ${shortDate(date)}`, !items.length && !loading && !error
        && h('span', { class: 'muted' }, 'voľno')),
      items.map(trainingRow))),
  );
}

function trainingRow(training) {
  const { workout, activity } = training;
  let note = '';
  if (training.planned) note = 'naplánované';
  else if (training.kind === 'swim' && !workout) note = 'bez sérií v popise';
  else if (workout && !workout.matchesDeclared) note = 'skontroluj súčet';
  const amount = training.meters ? `${training.meters.toLocaleString('sk-SK')} m`
    : activity?.moving_time ? `${Math.round(activity.moving_time / 60)} min` : '';
  return h('button', { class: `row ${training.kind}`, onclick: () => showTraining(training) },
    h('span', { class: 'what' }, h('b', {}, training.name),
      h('small', {}, [KIND[training.kind], !training.planned && training.time].filter(Boolean).join(' · '),
        note && h('em', {}, ` · ${note}`))),
    h('span', { class: 'amount' }, amount));
}

// MARK: Detail

function showTraining(training) {
  const { activity, workout } = training;
  const facts = [
    training.meters && ['Vzdialenosť', `${training.meters.toLocaleString('sk-SK')} m`],
    activity?.moving_time && ['Čas', formatDuration(activity.moving_time)],
    activity?.feel && ['Pocit', FEEL[activity.feel] ?? String(activity.feel)],
    activity?.icu_rpe && ['Náročnosť (RPE)', `${activity.icu_rpe}/10`],
    activity?.average_heartrate && ['Priemerný tep', String(Math.round(activity.average_heartrate))],
    activity?.max_heartrate && ['Maximálny tep', String(Math.round(activity.max_heartrate))],
  ].filter(Boolean);
  const chart = h('div');
  const watch = h('div');
  const status = h('p', { class: 'warn', role: 'alert' });

  show(
    h('header', {}, h('button', { onclick: () => { renderWeek(); scrollTo(0, 0); } }, '‹ Týždeň')),
    h('h1', {}, training.name),
    h('p', { class: 'muted' }, [`${Number(training.day.slice(8))}. ${Number(training.day.slice(5, 7))}.`,
      training.planned ? 'naplánované' : training.time].join(' · ')),
    facts.length && h('dl', { class: 'facts' }, facts.map(([name, value]) =>
      h('div', {}, h('dt', {}, name), h('dd', {}, value)))),
    chart, zones(activity?.icu_hr_zone_times ?? []), workout && setList(workout), watch, status,
    training.text && h('details', { class: 'card' }, h('summary', {}, 'Pôvodný popis'), h('pre', {}, training.text)),
  );
  scrollTo(0, 0);
  if (!activity) return;

  const fail = (error) => { status.textContent = error.message; };
  client.heartRate(activity.id).then((points) => {
    if (points.length > 1) chart.replaceChildren(heartChart(points));
  }).catch(fail);
  client.intervals(activity.id).then((intervals) => {
    if (intervals.length) watch.replaceChildren(intervalList(intervals));
  }).catch(fail);
}

function heartChart(points) {
  const [width, height] = [340, 130];
  const step = Math.max(Math.floor(points.length / 300), 1);
  const bpm = points.map((point) => Math.round(point.bpm));
  const low = bpm.reduce((a, b) => Math.min(a, b));
  const high = bpm.reduce((a, b) => Math.max(a, b));
  const start = points[0].seconds;
  const end = points.at(-1).seconds;
  const line = points.filter((_, i) => i % step === 0).map((point) => {
    const x = ((point.seconds - start) / (end - start || 1)) * width;
    const y = height - 4 - ((Math.round(point.bpm) - low) / (high - low || 1)) * (height - 8);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Tep od ${low} do ${high}`);
  const polyline = document.createElementNS(svg.namespaceURI, 'polyline');
  polyline.setAttribute('points', line);
  svg.append(polyline);
  return h('section', { class: 'card' }, h('h2', {}, 'Tep', h('span', { class: 'muted' }, `${low}–${high}`)), svg,
    h('p', { class: 'muted axis' }, h('span', {}, '0 min'), h('span', {}, `${Math.round((end - start) / 60)} min`)));
}

function zones(seconds) {
  const total = seconds.reduce((a, b) => a + b, 0);
  if (!total) return null;
  return h('section', { class: 'card' }, h('h2', {}, 'Tepové zóny'), seconds.map((value, i) => {
    const bar = h('i');
    bar.style.width = `${(value / total) * 100}%`;
    return h('div', { class: 'zone' }, h('b', {}, `Z${i + 1}`), h('span', { class: 'track' }, bar),
      h('span', {}, formatDuration(value)));
  }));
}

function setList(workout) {
  const total = workout.matchesDeclared
    ? h('p', { class: 'muted' }, `Súčet sérií: ${workout.meters} m`)
    : h('p', { class: 'warn' }, `Súčet sérií je ${workout.meters} m, v zápise je ${workout.declaredMeters} m.`);
  return h('section', { class: 'card' },
    h('h2', {}, 'Série', h('span', { class: 'muted' }, `${workout.poolLength} m bazén`)),
    h('ul', {}, workout.lines.map(({ set, note }) => (set
      ? h('li', {}, describeSet(set), h('code', {}, set.source),
        set.needsReview && h('small', { class: 'warn' }, 'Skontroluj rozdelenie štýlov'))
      : h('li', {}, note, h('small', { class: 'warn' }, 'Nerozpoznané, neráta sa'))))),
    total);
}

function intervalList(intervals) {
  return h('details', { class: 'card' }, h('summary', {}, `Úseky z hodiniek (${intervals.length})`),
    h('ul', {}, intervals.map((item) => h('li', { class: 'lap' },
      h('span', {}, item.type === 'RECOVERY' ? 'prestávka' : `${Math.round(item.distance ?? 0)} m`),
      h('span', { class: 'muted' }, item.average_heartrate ? `tep ${Math.round(item.average_heartrate)}` : ''),
      h('span', {}, formatDuration(item.moving_time ?? 0))))));
}

// MARK: Účet

function showSettings() {
  show(
    h('header', {}, h('button', { onclick: () => showWeek() }, '‹ Týždeň')),
    h('h1', {}, 'Účet'),
    h('section', { class: 'card' }, h('h2', {}, 'Intervals.icu'),
      h('p', {}, `Pripojený: ${localStorage.getItem(NAME) ?? '–'}`),
      h('button', { onclick: disconnect }, 'Odpojiť účet a zmazať kľúč')),
  );
}

// Po návrate do appky z pozadia načíta nové tréningy, ak je otvorený týždeň.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && client && root.querySelector('.week')) loadWeek();
});

const saved = localStorage.getItem(KEY);
if (saved) {
  client = new IntervalsClient(saved);
  showWeek();
} else {
  showConnect();
}
