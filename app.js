import { showCode, showConnectView } from './connect-view.js';
import { addDays, dayKey, fromKey, kilograms, km, shortDate, startOfWeek, weekday } from './dates.js';
import { disciplineName } from './disciplines.js';
import { clearDraft, copyForm, draftOf, getDraft, newDraft, showEditor } from './editor.js';
import { exerciseLink } from './exercise-view.js';
import { formatSet, parseGym } from './gym.js';
import { heartCards } from './heart.js';
import { LEGAL_LINK, showLegal } from './legal-view.js';
import { LOCALE, language, tr } from './i18n.js';
import { IntervalsClient } from './intervals.js';
import { formatDuration } from './parser.js';
import { POLAR, PolarClient, connectPolar, savedPolar, takeReturn } from './polar.js';
import { openStore } from './polar-store.js';
import { raceCalendar } from './races-view.js';
import { getRaces, importRaces, racesImported } from './races-store.js';
import { countdown, mainRace, programOf, raceToRefresh, racesBetween } from './races.js';
import { getRecords, recordsLoadedOn, showRecords } from './records-view.js';
import { applyLook } from './settings.js';
import { showSettings } from './settings-view.js';
import { showStats } from './stats-view.js';
import { eraseDevice, save } from './storage.js';
import { createSync } from './sync.js';
import { back, confirmButton, h, root, run, show, tabBar, tabs } from './ui.js';
import { wheel } from './wheel.js';

const KEY = 'plavko.apiKey';
const NAME = 'plavko.athleteName';
// Poradie zodpovedá Intervals.icu, kde je pocit 1 najlepší a 5 najhorší.
const FEEL = [['😄', tr('výborný')], ['🙂', tr('dobrý')], ['😐', tr('normálny')], ['🙁', tr('slabý')], ['😫', tr('veľmi slabý')]];
const EFFORT = ['veľmi ľahké', 'veľmi ľahké', 'ľahké', 'ľahké', 'stredné', 'stredné', 'ťažké', 'ťažké', 'veľmi ťažké', 'maximum'].map((name) => tr(name));
const KIND = { swim: tr('Plávanie'), gym: 'Gym', cardio: tr('Kardio') };
const TYPES = { swim: 'Swim', gym: 'WeightTraining', cardio: 'Other' }; // čo sa zapíše do Intervals.icu

let client = null;
let monday = startOfWeek(new Date());
let trainings = [];
let weights = null; // váha po dňoch, null = nenačítaná
let weightDay = null; // deň s otvoreným zápisom váhy
let weightDraft = 0; // váha na kolieskach v stovkách gramov
let races = [];
const sync = createSync({ getClient: () => (client?.polar ? null : client), onreceived: refresh });
let request = 0; // odpoveď staršieho načítania sa zahodí

// MARK: Obrazovky

const nav = (current) => tabBar({
  Tréningy: showWeek, Štatistiky: openStats, Rekordy: () => openRecords(), Nastavenia: openSettings,
}, current);

const openRecords = (message = '', openImport = false) => {
  leaveWeek();
  showRecords({
    nav: nav('Rekordy'), message, openImport, calendar: raceCalendar({ load: loadRaces }),
  });
};
const openStats = () => {
  leaveWeek();
  showStats({
    history, races: getRaces, weights: (start, end) => client.weights(dayKey(start), dayKey(end)), records: getRecords, athlete: athleteName(), nav: nav('Štatistiky'),
    onerror: (error) => error.invalidKey && (showConnect(error.message), true),
  });
};
const athleteName = () => (client?.polar ? savedPolar()?.name : localStorage.getItem(NAME)) ?? '';
const openSettings = () => {
  leaveWeek();
  showSettings({ nav: nav('Nastavenia'), client, athlete: athleteName(), disconnect, sync });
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

/** Preteky zo zariadenia. Prvýkrát prevezme aj tie, čo staršia verzia uložila do Intervals.icu. */
async function loadRaces() {
  if (client.polar) return getRaces();
  // Preteky zmazané na druhom zariadení sa nesmú prevziať znova.
  if (!racesImported()) await sync.quietly();
  const today = new Date();
  await importRaces(() => client.races(dayKey(addDays(today, -365)), dayKey(addDays(today, 730)))).catch(() => {});
  return getRaces();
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
  weights = null;
  weightDay = null;
  showWeek();
  scrollTo(0, 0);
}

/** Ukáže údaje, ktoré prišli z druhého zariadenia; rozpísaný formulár neprekreslí. */
function refresh() {
  const busy = weightDay || root.querySelector('.race-day') || document.activeElement?.matches('input, textarea, select');
  if (busy) return;
  const current = root.querySelector('.bar [aria-current=page]')?.textContent;
  const { scrollY } = window;
  if (root.querySelector('.strip')) loadWeek();
  else if (current === tr('Rekordy')) openRecords();
  else if (current === tr('Nastavenia')) openSettings();
  scrollTo(0, scrollY);
}

// MARK: Pripojenie

function showConnect(message = '', open = localStorage.getItem(KEY) ? 'intervals' : '') {
  showConnectView({
    message, open, onpolar: usePolar,
    onintervals: async (key) => {
      const candidate = new IntervalsClient(key);
      const athlete = await candidate.athlete();
      localStorage.removeItem(POLAR);
      localStorage.setItem(KEY, key);
      localStorage.setItem(NAME, athlete.name || athlete.id);
      client = candidate;
      sync.quietly();
      showWeek();
    },
  });
}

function usePolar(account) {
  save(POLAR, account);
  client = new PolarClient(account, openStore(account.user));
  navigator.storage?.persist?.().catch(() => {}); // tréningy sú len tu, prehliadač ich nemá mazať
  showWeek();
}

/** Dokončí prihlásenie po návrate z Polaru. */
async function finishPolar({ code, mine }) {
  if (!code) return showConnect(tr('Prihlásenie cez Polar sa nedokončilo.'), 'polar');
  if (!mine) return showCode(code, () => showConnect());
  show(h('h1', {}, 'Plavko'), h('p', { role: 'status' }, tr('Pripájam Polar…')));
  try {
    usePolar(await connectPolar(code));
  } catch (error) {
    showConnect(error.message, 'polar');
  }
}

function disconnect() {
  if (client?.polar) client.revoke().catch(() => {}); // bez internetu sa prístup dá zrušiť v účte Polar
  localStorage.removeItem(POLAR);
  localStorage.removeItem(KEY);
  localStorage.removeItem(NAME);
  client = null;
  trainings = [];
  years.clear();
  clearDraft();
  sync.reset();
  request++;
  showConnect();
}

const closeLegal = () => {
  window.history.replaceState(null, '', location.pathname);
  if (client) openSettings(); else showConnect();
};
const openLegal = () => {
  leaveWeek();
  showLegal({ onback: closeLegal, erase });
};

/** Odpojí účet a zmaže všetko v zariadení; reload zahodí aj to, čo je v pamäti. */
async function erase() {
  const connected = client;
  client = null; // prenos ani obnova už nesmú nič zapísať
  if (connected?.polar) await connected.revoke().catch(() => {});
  sync.reset();
  await eraseDevice();
  window.history.replaceState(null, '', location.pathname);
  location.reload();
}

addEventListener('hashchange', () => {
  if (location.hash === LEGAL_LINK) openLegal();
  else if (root.querySelector('.legal')) closeLegal();
});

// MARK: Týždeň

function showWeek() {
  renderWeek({ loading: true });
  loadWeek();
}

async function loadWeek() {
  const current = ++request;
  try {
    const [first, last] = [dayKey(monday), dayKey(addDays(monday, 6))];
    // Váha a preteky sú doplnok, ich výpadok nesmie skryť tréningy.
    const loaded = await Promise.all([
      client.trainings(first, last), client.weights(first, last).catch(() => null), loadRaces(),
    ]);
    if (current !== request) return;
    [trainings, weights, races] = loaded;
    renderWeek({ error: client.notice });
  } catch (error) {
    if (current !== request) return;
    if (error.invalidKey) return showConnect(error.message);
    renderWeek({ error: error.message });
  }
}

function moveWeek(weeks) {
  monday = addDays(monday, 7 * weeks);
  trainings = [];
  weights = null;
  weightDay = null;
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
  const summary = loading ? tr('Načítavam…')
    : tr('{0} km · tréningy: {1}', km(done.reduce((sum, t) => sum + t.meters, 0)), done.length);

  show(
    h('header', {}, h('h1', {}, tr('Tréningy')), h('div', { class: 'actions' },
      h('button', { class: 'primary', 'aria-label': `+ ${tr('Pridať tréning')}`, onclick: () => openEditor(newDraft(), null) }, `+ ${tr('Pridať')}`))),
    draft && h('div', { class: 'card' }, h('p', {}, tr('Máš neuložený tréning{0}.', draft.name ? `: ${draft.name}` : '')),
      h('div', { class: 'pair' }, h('button', { onclick: () => resumeDraft(draft) }, tr('Pokračovať')),
        h('button', { onclick: () => { clearDraft(); showWeek(); } }, tr('Zahodiť')))),
    h('nav', { class: 'week' },
      h('button', { 'aria-label': tr('Predchádzajúci týždeň'), onclick: () => moveWeek(-1) }, '‹'),
      h('div', {}, h('strong', {}, `${shortDate(monday)} – ${shortDate(addDays(monday, 6))}`),
        h('span', { class: 'muted', role: 'status' }, summary)),
      h('button', { 'aria-label': tr('Nasledujúci týždeň'), onclick: () => moveWeek(1) }, '›')),
    raceBanner(), recordsReminder(),
    h('div', { class: 'strip' }, days.map(({ date, items, meters, key }) => {
      const kind = !items.length ? '' : items.some((t) => t.kind === 'swim') ? 'swim' : 'gym';
      return h('a', { href: `#d-${key}`, class: `${kind}${key === today ? ' today' : ''}` },
        h('span', {}, weekday(date, 'short')), h('b', {}, String(date.getDate())),
        h('span', {}, meters ? km(meters) : '\u00a0'));
    })),
    error && h('div', { class: 'card' }, h('p', { class: 'warn', role: 'alert' }, error),
      h('button', { onclick: showWeek }, tr('Skúsiť znova'))),
    ...days.map(({ date, items, key }) => h('section', { id: `d-${key}`, class: items.length ? 'card' : 'card free' },
      h('h2', {}, `${weekday(date, 'long')} ${shortDate(date)}`, !items.length && !racesOn(key).length && !loading && !error
        && h('span', { class: 'muted' }, tr('voľno')), weights && key <= today && key !== weightDay && weightButton(key)),
      key === weightDay && weightForm(key),
      racesOn(key).map((race) => h('button', { class: 'row race-row', onclick: () => openRecords() },
        h('span', { class: 'what' }, h('b', {}, race.name), h('small', {}, programOn(race, key) || tr('Preteky'))), h('span', { class: 'amount' }, '🏁'))),
      items.map(trainingRow))),
    nav('Tréningy'),
  );
}

const racesOn = (day) => racesBetween(races, day, day);
const programOn = (race, day) => programOf(race).find((item) => item.day === day).disciplines.map(disciplineName).join(', ');

function raceBanner() {
  const race = mainRace(races);
  return race && h('button', { class: 'banner', onclick: () => openRecords() },
    h('span', {}, `🏁 ${race.name}`), h('b', {}, countdown(race)));
}

/** Po pretekoch pripomenie obnovu rekordov, kým ju človek nespraví. */
function recordsReminder() {
  const race = raceToRefresh(races, recordsLoadedOn());
  return race && h('button', { class: 'banner', onclick: () => openRecords('', true) },
    h('span', {}, tr('Po pretekoch {0} si obnov rekordy', race.name)), h('b', {}, '›'));
}

const START_WEIGHT = 75; // kde stojí koliesko, keď deň ešte nemá váhu
const KILOGRAMS = Array.from({ length: 171 }, (_, i) => 30 + i);

const weightButton = (day) => h('button', {
  class: 'weight', 'aria-label': `${weights[day] ? `${tr('Váha')} ${kilograms(weights[day])}` : tr('+ váha')}, ${weekday(fromKey(day), 'long')}`, onclick: () => {
    weightDay = day;
    weightDraft = Math.round((weights[day] ?? START_WEIGHT) * 10);
    renderWeek();
  },
}, weights[day] ? kilograms(weights[day]) : tr('+ váha'));

/** Váha na dvoch kolieskach: kilogramy a stovky gramov. `weightDraft` je v stovkách gramov. */
function weightForm(day) {
  const button = h('button', { class: 'primary' }, tr('Uložiť'));
  const status = h('p', { class: 'warn', role: 'alert' });
  const value = h('p', { class: 'weight-value', role: 'status' }, kilograms(weightDraft / 10));
  const change = (tenths) => { weightDraft = tenths; value.textContent = kilograms(tenths / 10); };
  const kg = Math.min(Math.max(Math.floor(weightDraft / 10), KILOGRAMS[0]), KILOGRAMS.at(-1));
  const form = h('form', { class: 'form weight-form' }, value,
    h('div', { class: 'wheels' },
      wheel(tr('Kilogramy'), KILOGRAMS.map((n) => `${n} kg`), kg - KILOGRAMS[0], (i) => change(KILOGRAMS[i] * 10 + (weightDraft % 10))),
      wheel(tr('Gramy'), Array.from({ length: 10 }, (_, i) => `${i * 100} g`), weightDraft % 10, (i) => change(Math.floor(weightDraft / 10) * 10 + i))),
    h('div', { class: 'pair' }, h('button', { type: 'button', onclick: () => { weightDay = null; renderWeek(); } }, tr('Zrušiť')), button), status);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    run(button, status, async () => {
      const weight = weightDraft / 10;
      await client.setWeight(day, weight);
      if (weightDay !== day) return; // medzitým sa otvoril iný týždeň
      weights[day] = weight;
      weightDay = null;
      if (root.querySelector('.strip')) renderWeek();
    });
  });
  return form;
}

async function resumeDraft(draft) {
  if (!draft.id) return openEditor(draft, null);
  try {
    const training = (await client.trainings(draft.day, draft.day)).find((item) => item.id === draft.id);
    if (!training) throw new Error(tr('Rozpísaný tréning už neexistuje.'));
    openEditor(draft, training);
  } catch (error) {
    renderWeek({ error: error.message });
  }
}

const timeRange = ({ time, end }) => (end ? `${time} – ${end}` : time);

function trainingRow(training) {
  const { workout, activity } = training;
  let note = '';
  if (training.planned) note = tr('naplánované');
  else if (training.kind === 'swim' && !training.meters) note = tr('doplň série alebo km');
  else if (workout && !workout.matchesDeclared) note = tr('skontroluj súčet');
  const amount = training.meters ? `${training.meters.toLocaleString(LOCALE)} m`
    : activity?.moving_time ? `${Math.round(activity.moving_time / 60)} min` : '';
  return h('button', { class: `row ${training.kind}`, onclick: () => showTraining(training) },
    h('span', { class: 'what' }, h('b', {}, training.name),
      h('small', {}, [KIND[training.kind], !training.planned && timeRange(training)].filter(Boolean).join(' · '),
        note && h('em', {}, ` · ${note}`))),
    h('span', { class: 'amount' }, amount));
}

// MARK: Detail

function showTraining(training) {
  const { activity, workout } = training;
  const facts = [
    training.meters && [tr('Vzdialenosť'), `${training.meters.toLocaleString(LOCALE)} m`],
    training.meters && Math.round(activity?.distance ?? 0) > 0 && Math.round(activity.distance) !== training.meters
      && [tr('Podľa hodiniek'), `${Math.round(activity.distance).toLocaleString(LOCALE)} m`],
    activity?.moving_time && [tr('Čas'), formatDuration(activity.moving_time)],
    activity?.average_heartrate && [tr('Priemerný tep'), String(Math.round(activity.average_heartrate))],
    activity?.max_heartrate && [tr('Maximálny tep'), String(Math.round(activity.max_heartrate))],
  ].filter(Boolean);
  const chart = h('div');
  const watch = h('div');
  const status = h('p', { class: 'warn', role: 'alert' });

  const gym = training.kind === 'gym' ? parseGym(training.text) : null;
  const wasPlanned = training.planned && training.day <= dayKey(new Date());

  show(
    back(tr('Týždeň'), () => { renderWeek(); scrollTo(0, 0); }),
    h('h1', {}, training.name),
    h('p', { class: 'muted' }, [shortDate(fromKey(training.day)),
      training.planned ? tr('naplánované') : timeRange(training)].join(' · ')),
    facts.length && h('dl', { class: 'facts' }, facts.map(([name, value]) =>
      h('div', {}, h('dt', {}, name), h('dd', {}, value)))),
    activity && ratingCard(activity),
    chart, workout && setList(workout), gym?.exercises.length > 0 && gymList(gym),
    h('button', { onclick: () => openEditor(draftOf(training), training) },
      training.kind === 'swim' ? tr('Upraviť série') : training.kind === 'gym' ? tr('Upraviť cviky') : tr('Upraviť poznámku')),
    gym?.exercises.length > 0 && copyForm(client, training, changed),
    wasPlanned && training.kind !== 'swim' && h('button', {
      onclick: ({ target }) => run(target, status, async () => { await client.markDone(training); changed(training.day); }),
    }, tr('Označiť ako hotový')),
    training.own && confirmButton(tr('Zmazať tréning'), tr('Naozaj zmazať?'), (button) =>
      run(button, status, async () => { await client.remove(training); changed(training.day); })),
    activity && h('details', { class: 'card' }, h('summary', {}, tr('Zmeniť druh tréningu')), kindTabs(training)),
    watch, status, client.polar && activity && !training.own && h('p', { class: 'muted' }, tr('Zdroj údajov: Polar')),
    training.text && h('details', { class: 'card' }, h('summary', {}, tr('Pôvodný popis')), h('pre', {}, training.text)),
  );
  scrollTo(0, 0);
  if (!activity) return;

  const fail = (error) => { status.textContent = error.message; };
  client.heartRate(activity.id).then((points) => {
    if (points.length > 1) {
      chart.replaceChildren(heartCards({ points, start: training.start, maxHeartRate: activity.athlete_max_hr }));
    }
  }).catch(fail);
  client.intervals(activity.id).then((intervals) => {
    if (intervals.length) watch.replaceChildren(intervalList(intervals));
  }).catch(fail);
}

/** Pocit a náročnosť; ťuknutie sa hneď zapíše do Intervals.icu. */
function ratingCard(activity) {
  const status = h('p', { class: 'warn', role: 'alert' });
  const scale = (title, field, options, describe) => {
    let saving = false;
    const label = h('span', { class: 'muted', role: 'status' });
    const buttons = options.map(([text, name], i) => h('button', {
      type: 'button', 'aria-label': `${title}: ${name}`, onclick: () => choose(i + 1),
    }, text));
    const paint = () => {
      label.textContent = activity[field] ? describe(activity[field]) : tr('nezadané');
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i + 1 === activity[field])));
    };
    const choose = async (value) => {
      if (saving || value === activity[field]) return;
      saving = true;
      status.textContent = '';
      label.textContent = tr('Ukladám…');
      try {
        await client.rate(activity.id, { [field]: value });
        activity[field] = value;
        years.clear();
      } catch (error) {
        status.textContent = tr('Neuložené: {0}', error.message);
      }
      saving = false;
      paint();
    };
    paint();
    return [h('h2', {}, title, label), h('div', { class: 'scale' }, buttons)];
  };
  return h('section', { class: 'card' },
    scale(tr('Pocit'), 'feel', FEEL, (value) => FEEL[value - 1]?.[1] ?? String(value)),
    scale(tr('Náročnosť'), 'icu_rpe', EFFORT.map((name, i) => [String(i + 1), `${i + 1}, ${name}`]),
      (value) => `${value}/10${EFFORT[value - 1] ? ` · ${EFFORT[value - 1]}` : ''}`),
    status);
}

function kindTabs(training) {
  const status = h('p', { class: 'warn', role: 'alert' });
  const choices = tabs(tr('Druh tréningu'), { swim: tr('Plávanie'), gym: 'Gym', cardio: tr('Kardio') }, training.kind, (kind) => {
    if (kind === training.kind) return;
    run(choices, status, async () => { await client.setType(training, TYPES[kind]); changed(training.day); });
  });
  return h('div', { class: 'form' }, choices, status);
}

function setList(workout) {
  const total = !workout.sets.length ? null : workout.matchesDeclared
    ? h('p', { class: 'muted' }, tr('Súčet sérií: {0} m', workout.meters))
    : h('p', { class: 'warn' }, tr('Súčet sérií je {0} m, v zápise je {1} m.', workout.meters, workout.declaredMeters));
  return h('section', { class: 'card' },
    h('h2', {}, tr('Série'), h('span', { class: 'muted' }, tr('{0} m bazén', workout.poolLength))),
    // Riadok, ktorý hovorí len to isté čo nadpis, sa neopakuje.
    h('ul', {}, workout.lines.filter(({ text }) => text !== tr('{0} m bazén', workout.poolLength)).map(({ text, source, sets, unread }) => h('li', {}, text,
      text !== source && h('code', {}, source),
      unread && h('small', { class: 'warn' }, sets.length ? tr('Časť riadku sa neráta, série oddeľ znamienkom +') : tr('Nerozpoznané, neráta sa')),
      sets.some((set) => set.needsReview) && h('small', { class: 'warn' }, tr('Skontroluj rozdelenie štýlov'))))),
    total);
}

function gymList({ exercises, notes }) {
  const sets = exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0);
  return h('section', { class: 'card' },
    h('h2', {}, tr('Cviky'), h('span', { class: 'muted' }, tr('cviky: {0} · série: {1}', exercises.length, sets))),
    h('ul', {}, exercises.map((exercise) => h('li', {}, exerciseLink(exercise.name),
      h('span', { class: 'muted' }, exercise.sets.map(formatSet).join(', '))))),
    notes.map((note) => h('p', { class: 'muted' }, note)));
}

function intervalList(intervals) {
  return h('details', { class: 'card' }, h('summary', {}, tr('Úseky z hodiniek ({0})', intervals.length)),
    h('ul', {}, intervals.map((item) => h('li', { class: 'lap' },
      h('span', {}, item.type === 'RECOVERY' ? tr('prestávka') : `${Math.round(item.distance ?? 0)} m`),
      h('span', { class: 'muted' }, item.average_heartrate ? tr('tep {0}', Math.round(item.average_heartrate)) : ''),
      h('span', {}, formatDuration(item.moving_time ?? 0))))));
}

// Po návrate do appky z pozadia načíta nové tréningy, ak je otvorený týždeň.
document.addEventListener('visibilitychange', () => {
  // Prihlásenie do Polaru sa mohlo dokončiť v inom okne appky.
  if (!client && !document.hidden && savedPolar()) return usePolar(savedPolar());
  if (!client) return;
  if (document.hidden) return sync.flush();
  sync.quietly();
  years.clear();
  if (root.querySelector('.strip') && !weightDay) loadWeek();
});

document.documentElement.lang = language;
applyLook();
const saved = localStorage.getItem(KEY);
if (saved) {
  client = new IntervalsClient(saved);
  sync.quietly();
  const restored = sessionStorage.getItem('plavko.restored');
  sessionStorage.removeItem('plavko.restored');
  if (restored === null) showWeek();
  else openRecords(tr('Záloha je obnovená. Rekordy v nej: {0}.', restored));
} else {
  const returned = takeReturn();
  if (returned) finishPolar(returned);
  else if (savedPolar()) usePolar(savedPolar());
  else showConnect();
}
if (location.hash === LEGAL_LINK) openLegal();
