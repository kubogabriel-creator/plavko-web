import { addDays, dayKey, fromKey, km, shortDate, startOfWeek, weekday } from './dates.js';
import { clearDraft, copyForm, draftOf, getDraft, newDraft, showEditor } from './editor.js';
import { formatSet, parseGym } from './gym.js';
import { IntervalsClient } from './intervals.js';
import { describeSet, formatDuration } from './parser.js';
import { getRecords, showRecords } from './records-view.js';
import { showStats } from './stats-view.js';
import { back, confirmButton, h, root, run, show, tabBar, tabs } from './ui.js';

const KEY = 'plavko.apiKey';
const NAME = 'plavko.athleteName';
const FEEL = ['', 'výborný', 'dobrý', 'normálny', 'slabý', 'veľmi slabý']; // v Intervals.icu je 1 najlepší
const KIND = { swim: 'Plávanie', gym: 'Gym', cardio: 'Kardio', other: 'Druh neurčený' };
const TYPES = { swim: 'Swim', gym: 'WeightTraining', cardio: 'Other' }; // čo sa zapíše do Intervals.icu

let client = null;
let monday = startOfWeek(new Date());
let trainings = [];
let request = 0; // odpoveď staršieho načítania sa zahodí

// MARK: Obrazovky

const nav = (current) => tabBar({ Tréningy: showWeek, Štatistiky: openStats, Rekordy: openRecords }, current);

const openRecords = () => { leaveWeek(); showRecords({ nav: nav('Rekordy') }); };
const openStats = () => {
  leaveWeek();
  showStats({
    history, records: getRecords, nav: nav('Štatistiky'),
    onerror: (error) => error.invalidKey && (showConnect(error.message), true),
  });
};
const leaveWeek = () => { request++; };

/** Tréningy za celé roky pre štatistiky; po zmene sa načítajú znova. */
const years = new Map();
async function history(wanted) {
  const loaded = await Promise.all(wanted.map((year) => {
    if (!years.has(year)) {
      const promise = client.trainings(`${year}-01-01`, `${year}-12-31`);
      years.set(year, promise);
      promise.catch(() => years.delete(year));
    }
    return years.get(year);
  }));
  return loaded.flat();
}

function openEditor(draft, training) {
  leaveWeek();
  showEditor({
    client, draft, training, sameDay: (day) => client.trainings(day, day), onclose: showWeek, onsaved: changed,
  });
  scrollTo(0, 0);
}

/** Po zápise zahodí staré dáta a otvorí týždeň so zmeneným dňom. */
function changed(day) {
  years.clear();
  monday = startOfWeek(fromKey(day));
  trainings = [];
  showWeek();
  scrollTo(0, 0);
}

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
      h('p', { class: 'muted' }, 'Kľúč zostane uložený len v tomto telefóne a posiela sa iba na intervals.icu. Plavko z účtu číta tréningy a zapisuje len to, čo v ňom sám uložíš.')),
  );
}

function disconnect() {
  localStorage.removeItem(KEY);
  localStorage.removeItem(NAME);
  client = null;
  trainings = [];
  years.clear();
  clearDraft();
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
  const draft = getDraft();
  const summary = loading ? 'Načítavam…'
    : `${km(done.reduce((sum, t) => sum + t.meters, 0))} km · tréningy: ${done.length}`;

  show(
    h('header', {}, h('h1', {}, 'Tréningy'), h('div', { class: 'actions' },
      h('button', { onclick: showSettings }, 'Účet'),
      h('button', { class: 'primary', 'aria-label': 'Pridať tréning', onclick: () => openEditor(newDraft(), null) }, '+'))),
    draft && h('div', { class: 'card' }, h('p', {}, `Máš neuložený tréning${draft.name ? `: ${draft.name}` : ''}.`),
      h('div', { class: 'pair' }, h('button', { onclick: () => resumeDraft(draft) }, 'Pokračovať'),
        h('button', { onclick: () => { clearDraft(); showWeek(); } }, 'Zahodiť'))),
    h('nav', { class: 'week' },
      h('button', { 'aria-label': 'Predchádzajúci týždeň', onclick: () => moveWeek(-1) }, '‹'),
      h('div', {}, h('strong', {}, `${shortDate(monday)} – ${shortDate(addDays(monday, 6))}`),
        h('span', { class: 'muted', role: 'status' }, summary)),
      h('button', { 'aria-label': 'Nasledujúci týždeň', onclick: () => moveWeek(1) }, '›')),
    h('div', { class: 'strip' }, days.map(({ date, items, meters, key }) => {
      const kind = !items.length ? '' : items.some((t) => t.kind === 'swim') ? 'swim' : items.every((t) => t.kind === 'other') ? 'other' : 'gym';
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
    nav('Tréningy'),
  );
}

async function resumeDraft(draft) {
  if (!draft.id) return openEditor(draft, null);
  try {
    const training = (await client.trainings(draft.day, draft.day)).find((item) => item.id === draft.id);
    if (!training) throw new Error('Rozpísaný tréning už v Intervals.icu nie je.');
    openEditor(draft, training);
  } catch (error) {
    renderWeek({ error: error.message });
  }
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

  const gym = training.kind === 'gym' ? parseGym(training.text) : null;
  const wasPlanned = training.planned && training.day <= dayKey(new Date());

  show(
    back('Týždeň', () => { renderWeek(); scrollTo(0, 0); }),
    h('h1', {}, training.name),
    h('p', { class: 'muted' }, [`${Number(training.day.slice(8))}. ${Number(training.day.slice(5, 7))}.`,
      training.planned ? 'naplánované' : training.time].join(' · ')),
    facts.length && h('dl', { class: 'facts' }, facts.map(([name, value]) =>
      h('div', {}, h('dt', {}, name), h('dd', {}, value)))),
    training.kind === 'other' && kindCard(training),
    chart, zones(activity?.icu_hr_zone_times ?? []), workout && setList(workout), gym?.exercises.length > 0 && gymList(gym),
    h('button', { onclick: () => openEditor(draftOf(training), training) },
      training.kind === 'swim' ? 'Upraviť série' : training.kind === 'gym' ? 'Upraviť cviky' : 'Upraviť poznámku'),
    gym?.exercises.length > 0 && copyForm(client, training, changed),
    wasPlanned && training.kind !== 'swim' && h('button', {
      onclick: ({ target }) => run(target, status, async () => { await client.markDone(training); changed(training.day); }),
    }, 'Označiť ako hotový'),
    training.own && confirmButton('Zmazať tréning', 'Naozaj zmazať?', (button) =>
      run(button, status, async () => { await client.remove(training); changed(training.day); })),
    activity && training.kind !== 'other' && h('details', { class: 'card' }, h('summary', {}, 'Zmeniť druh tréningu'), kindTabs(training)),
    watch, status,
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

const kindCard = (training) => h('section', { class: 'card' }, h('h2', {}, 'Čo to bolo?'),
  h('p', { class: 'muted' }, 'Intervals.icu tu nemá presný druh. Vyber ho a Plavko ho tam opraví.'), kindTabs(training));

function kindTabs(training) {
  const status = h('p', { class: 'warn', role: 'alert' });
  const choices = tabs('Druh tréningu', { swim: 'Plávanie', gym: 'Gym', cardio: 'Kardio' }, training.kind, (kind) => {
    if (kind === training.kind) return;
    run(choices, status, async () => { await client.setType(training, TYPES[kind]); changed(training.day); });
  });
  return h('div', { class: 'form' }, choices, status);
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

function gymList({ exercises, notes }) {
  const sets = exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0);
  return h('section', { class: 'card' },
    h('h2', {}, 'Cviky', h('span', { class: 'muted' }, `cviky: ${exercises.length} · série: ${sets}`)),
    h('ul', {}, exercises.map((exercise) => h('li', {}, h('b', {}, exercise.name),
      h('span', { class: 'muted' }, exercise.sets.map(formatSet).join(', '))))),
    notes.map((note) => h('p', { class: 'muted' }, note)));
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
  leaveWeek();
  show(
    back('Týždeň', showWeek),
    h('h1', {}, 'Účet'),
    h('section', { class: 'card' }, h('h2', {}, 'Intervals.icu'),
      h('p', {}, `Pripojený: ${localStorage.getItem(NAME) ?? '–'}`),
      h('button', { onclick: disconnect }, 'Odpojiť účet a zmazať kľúč')),
  );
}

// Po návrate do appky z pozadia načíta nové tréningy, ak je otvorený týždeň.
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !client) return;
  years.clear();
  if (root.querySelector('.strip')) loadWeek();
});

const saved = localStorage.getItem(KEY);
if (saved) {
  client = new IntervalsClient(saved);
  showWeek();
} else {
  showConnect();
}
