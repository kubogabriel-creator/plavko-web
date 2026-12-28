// Nový tréning, úprava popisu, zápis gymu a kopírovanie na iný deň.
import { addDays, dayKey } from './dates.js';
import { exerciseLink } from './exercise-view.js';
import { CATALOG, formatGym, isTimed, parseGym } from './gym.js';
import { decimal, tr } from './i18n.js';
import { isRecorded } from './intervals.js';
import { parseWorkout, withPool } from './parser.js';
import { getSettings } from './settings.js';
import { load, save } from './storage.js';
import { back, h, run, show, tabs } from './ui.js';

const DRAFT = 'plavko.draft';
const CARDIO = { Ride: tr('Bicykel'), Run: tr('Beh'), Rowing: tr('Veslovanie'), Elliptical: tr('Eliptický trenažér'), Walk: tr('Chôdza'), Other: tr('Iné') };

export const getDraft = () => load(DRAFT, null);
export const clearDraft = () => localStorage.removeItem(DRAFT);

export const newDraft = (kind = 'swim') => {
  const now = new Date();
  return {
    kind, id: null, day: dayKey(now), time: `${String(now.getHours()).padStart(2, '0')}:00`,
    minutes: '', meters: '', pool: null, cardio: 'Ride', text: '', gym: { exercises: [], notes: [] }, planned: false,
  };
};
export const draftOf = (training) => ({
  ...newDraft(training.kind), id: training.id, day: training.day, name: training.name, planned: training.planned,
  text: training.text, gym: parseGym(training.text),
});

/**
 * Formulár tréningu. Rozpísaný stav sa priebežne ukladá, aby prežil zavretie appky.
 * `training` je upravovaný tréning, alebo null pre nový.
 */
export function showEditor({ client, draft, training = null, sameDay = async () => [], onclose, onsaved }) {
  const remember = () => save(DRAFT, draft);
  const field = (label, name, props = {}) => {
    const input = h('input', { id: `f-${name}`, ...props });
    input.value = draft[name];
    input.addEventListener('input', () => { draft[name] = input.value; remember(); });
    return h('label', { for: `f-${name}` }, label, input);
  };
  const status = h('p', { class: 'warn', role: 'alert' });
  const hint = h('p', { class: 'warn', role: 'status' });
  const redraw = () => { remember(); showEditor({ client, draft, training, sameDay, onclose, onsaved }); };

  const today = dayKey(new Date());
  const isFuture = () => draft.day > today;
  const plannedBox = h('input', { type: 'checkbox', id: 'f-planned' });
  const syncPlanned = () => {
    plannedBox.disabled = isFuture();
    plannedBox.checked = isFuture() || draft.planned;
  };
  plannedBox.addEventListener('change', () => { draft.planned = plannedBox.checked; remember(); checkDay(); });
  syncPlanned();

  // Keď je v daný deň záznam zo snímača bez zápisu, čas sa berie z neho a zápis sa uloží k nemu.
  let recording = null;
  const source = h('div');
  const showSource = (found) => {
    const suggested = found.filter((t) => t.kind === draft.kind);
    const before = suggested.filter((t) => t.time <= draft.time);
    const chosen = draft.recording ?? (before.at(-1) ?? suggested[0])?.id;
    recording = found.find((t) => t.id === chosen) ?? null;
    for (const item of [start, minutes]) {
      item.hidden = Boolean(recording);
      item.querySelector('input').disabled = Boolean(recording);
    }
    if (!found.length) return source.replaceChildren();
    const select = h('select', { id: 'f-recording' },
      found.map((t) => h('option', { value: t.id, selected: t === recording }, `${t.time} – ${t.end} · ${t.name}`)),
      h('option', { value: '', selected: !recording }, tr('Zadať čas ručne')));
    select.addEventListener('change', () => { draft.recording = select.value; remember(); checkDay(); });
    source.replaceChildren(h('label', { for: 'f-recording' }, tr('Čas zo záznamu'), select),
      recording ? h('p', { class: 'muted' }, tr('Začiatok a koniec sú zo záznamu, zápis sa uloží k nemu.')) : '');
  };

  // Hodinky pošlú plávanie samy; ručná kópia by sa v štatistikách počítala dvakrát.
  async function checkDay() {
    hint.textContent = '';
    if (training) return;
    if (plannedBox.checked) return showSource([]);
    const day = draft.day;
    const done = (await sameDay(day).catch(() => [])).filter((t) => !t.planned);
    if (day !== draft.day || plannedBox.checked) return;
    showSource(done.filter((t) => isRecorded(t.activity) && !t.text && (t.kind === draft.kind || t.activity.type === 'Workout')));
    const same = done.filter((t) => t.kind === draft.kind);
    if (same.length && !recording) {
      hint.textContent = tr('V tento deň už máš: {0}. Ak ide o ten istý tréning, uprav radšej ten, aby sa nerátal dvakrát.',
        same.map((t) => t.name).join(', '));
    }
  }

  const day = field(tr('Deň'), 'day', { type: 'date', required: true });
  day.querySelector('input').addEventListener('input', () => { delete draft.recording; syncPlanned(); checkDay(); });

  const start = field(tr('Začiatok'), 'time', { type: 'time', required: true });
  const when = !training && [
    tabs(tr('Druh tréningu'), { swim: tr('Plávanie'), gym: 'Gym', cardio: tr('Kardio') }, draft.kind,
      (kind) => { draft.kind = kind; delete draft.recording; redraw(); }),
    h('div', { class: 'pair' }, day, start),
    h('label', { class: 'check', for: 'f-planned' }, plannedBox, tr('Len naplánovať')),
    source, hint,
  ];
  const minutes = !training && field(tr('Trvanie (min)'), 'minutes', { type: 'number', inputmode: 'numeric', min: 1, max: 1440 });

  let body;
  if (draft.kind === 'gym') body = [minutes, gymForm(draft, redraw, remember)];
  else if (draft.kind === 'swim') body = [swimForm(draft, remember), !training && h('div', { class: 'pair' }, minutes,
    field(tr('Metre (ak nie sú série)'), 'meters', { type: 'number', inputmode: 'numeric', min: 0, max: 50000 }))];
  else {
    const type = h('select', { id: 'f-cardio' }, Object.entries(CARDIO).map(([value, text]) =>
      h('option', { value, selected: value === draft.cardio }, text)));
    type.addEventListener('change', () => { draft.cardio = type.value; remember(); });
    body = [!training && h('label', { for: 'f-cardio' }, tr('Druh'), type), minutes, textArea(draft, remember, tr('Poznámka'))];
  }

  const submit = h('button', { class: 'primary' }, client.polar ? tr('Uložiť') : tr('Uložiť do Intervals.icu'));
  const form = h('form', { class: 'form' }, when, body, status, submit);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    run(submit, status, async () => {
      const text = draft.kind === 'gym' ? formatGym(draft.gym) : draft.text.trim();
      if (training) await client.updateText(training, draft.pool ? describe(draft, text) : text);
      else if (recording) await saveToRecording(client, recording, draft, text);
      else await client.create(newTraining(draft, text, plannedBox.checked));
      clearDraft();
      onsaved(draft.day);
    });
  });

  show(
    back(tr('Zrušiť'), () => { clearDraft(); onclose(); }),
    h('h1', {}, training ? training.name : tr('Nový tréning')),
    form,
  );
  checkDay();
}

/** Popis na uloženie; pri plávaní je v ňom aj bazén, aby ho videl aj tréner. */
function describe(draft, text) {
  if (draft.kind !== 'swim' || parseWorkout(text).poolNamed) return text;
  return withPool(text, draft.pool ?? getSettings().pool);
}

/** Zapíše nový tréning k záznamu zo snímača, ktorý má presný začiatok a koniec. */
async function saveToRecording(client, recording, draft, text) {
  const meters = draft.kind === 'swim' && Number(draft.meters);
  const description = text || (meters ? tr('spolu {0} m', meters) : '');
  const type = { gym: 'WeightTraining', cardio: draft.cardio }[draft.kind];
  const retype = type && recording.activity.type === 'Workout';
  if (!description && !retype) throw new Error(tr('Doplň metre alebo obsah tréningu.'));
  if (retype) await client.setType(recording, type);
  if (description) await client.updateText(recording, describe(draft, description));
}

function newTraining(draft, text, planned) {
  const meters = draft.kind === 'swim' ? parseWorkout(text).total || Number(draft.meters) || 0 : 0;
  const seconds = Math.round(Number(draft.minutes) * 60) || 0;
  if (!text && !meters && !seconds) throw new Error(tr('Doplň aspoň trvanie, metre alebo obsah tréningu.'));
  const [type, name] = {
    swim: ['Swim', tr('Plávanie')], gym: ['WeightTraining', 'Gym'], cardio: [draft.cardio, CARDIO[draft.cardio]],
  }[draft.kind];
  return { planned, type, name, start: `${draft.day}T${draft.time}:00`, seconds, meters, text: describe(draft, text) };
}

function textArea(draft, remember, label, onchange = () => {}) {
  const area = h('textarea', { id: 'f-text', rows: 9, autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false' });
  area.value = draft.text;
  area.addEventListener('input', () => { draft.text = area.value; remember(); onchange(); });
  return h('label', { for: 'f-text' }, label, area);
}

/** Text sérií s okamžitým náhľadom, ako ho Plavko prečíta. */
function swimForm(draft, remember) {
  const preview = h('div', { class: 'card', role: 'status' });
  // Bazén napísaný v sériách má prednosť, voľba len zmení text.
  const pools = tabs(tr('Bazén'), { 25: tr('{0} m bazén', 25), 50: tr('{0} m bazén', 50) }, '', (value) => {
    draft.pool = Number(value);
    if (parseWorkout(draft.text).poolNamed) {
      draft.text = withPool(draft.text, draft.pool);
      series.querySelector('textarea').value = draft.text;
    }
    remember();
    refresh();
  });
  const refresh = () => {
    const workout = parseWorkout(draft.text);
    const pool = workout.poolNamed ? workout.poolLength : draft.pool ?? workout.poolLength;
    [25, 50].forEach((value, i) => pools.children[i].setAttribute('aria-pressed', String(value === pool)));
    preview.replaceChildren(
      h('h2', {}, tr('Plavko tomu rozumie takto'), h('span', { class: 'muted' }, `${workout.total} m`)),
      workout.lines.length ? h('ul', {}, workout.lines.map(({ text, sets, unread }) => h('li', {}, text,
        unread && h('small', { class: 'warn' }, sets.length ? tr('Časť riadku sa neráta, série oddeľ znamienkom +') : tr('Nerozpoznané, neráta sa')),
        sets.some((set) => set.needsReview) && h('small', { class: 'warn' }, tr('Rozdelenie štýlov je odhad')))))
        : h('p', { class: 'muted' }, tr('Napíš série, napríklad 12x75K packy /i 15')),
      ...(workout.matchesDeclared ? [] : [
        h('p', { class: 'warn' }, tr('V zápise je {0} m, súčet sérií je {1} m.', workout.declaredMeters, workout.meters))]),
    );
  };
  const series = textArea(draft, remember, tr('Série'), refresh);
  refresh();
  return h('div', { class: 'form' }, pools, series, preview);
}

function gymForm(draft, redraw, remember) {
  const { gym } = draft;
  const addExercise = (name) => {
    gym.exercises.push({ name, sets: [isTimed(name) ? { seconds: 30 } : { reps: 10 }] });
    redraw();
    document.querySelector('.exercise:last-of-type')?.scrollIntoView({ block: 'center' });
  };
  const cell = (set, name, label, value) => {
    const input = h('input', { type: 'text', inputmode: 'decimal', 'aria-label': label, placeholder: label });
    input.value = value;
    input.addEventListener('input', () => {
      const number = Number(input.value.replace(',', '.'));
      if (number > 0) set[name] = name === 'kg' ? number : Math.round(number);
      else if (name === 'kg') delete set.kg;
      remember();
    });
    return input;
  };

  const exercises = gym.exercises.map((exercise, index) => h('section', { class: 'card exercise' },
    h('h2', {}, exerciseLink(exercise.name), h('button', {
      type: 'button', 'aria-label': tr('Odstrániť {0}', exercise.name), onclick: () => { gym.exercises.splice(index, 1); redraw(); },
    }, '✕')),
    exercise.sets.map((set, i) => h('div', { class: 'set' },
      h('span', { class: 'muted' }, `${i + 1}.`),
      set.seconds ? cell(set, 'seconds', tr('sekundy'), set.seconds) : cell(set, 'reps', tr('opakovania'), set.reps),
      set.seconds ? h('span', {}, 's') : cell(set, 'kg', tr('kg (nepovinné)'), set.kg ? decimal(set.kg) : ''),
      h('button', {
        type: 'button', 'aria-label': tr('Odstrániť {0}. sériu', i + 1), onclick: () => {
          exercise.sets.splice(i, 1);
          if (!exercise.sets.length) gym.exercises.splice(index, 1);
          redraw();
        },
      }, '✕'))),
    h('button', { type: 'button', onclick: () => { exercise.sets.push({ ...exercise.sets.at(-1) }); redraw(); } }, tr('+ séria'))));

  const custom = h('input', { id: 'f-custom', placeholder: tr('Vlastný cvik'), maxlength: 60 });
  const addCustom = () => {
    const name = custom.value.replace(/[:\n]/g, ' ').trim();
    if (name) addExercise(name);
  };
  return h('div', { class: 'form' }, exercises,
    h('section', { class: 'card' }, h('h2', {}, tr('Pridať cvik')),
      Object.entries(CATALOG).map(([group, names]) => h('details', {}, h('summary', {}, tr(group)),
        h('ul', { class: 'catalog' }, names.map((name) => h('li', {},
          exerciseLink(name, () => addExercise(tr(name))),
          h('button', { type: 'button', 'aria-label': tr('Pridať {0}', tr(name)), onclick: () => addExercise(tr(name)) }, '+')))))),
      h('div', { class: 'pair' }, custom, h('button', { type: 'button', onclick: addCustom }, tr('Pridať')))));
}

/** Skopíruje gym na iný deň: dnes a neskôr ako plán, do minulosti ako hotový tréning. */
export function copyForm(client, training, onsaved) {
  const day = h('input', { type: 'date', id: 'copy-day', required: true });
  day.value = dayKey(addDays(new Date(), 1));
  const button = h('button', { class: 'primary' }, tr('Skopírovať'));
  const status = h('p', { class: 'warn', role: 'alert' });
  const form = h('form', { class: 'form' }, h('label', { for: 'copy-day' }, tr('Na ktorý deň'), day), button, status);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    run(button, status, async () => {
      await client.create({
        planned: day.value >= dayKey(new Date()), type: (training.activity ?? training.event).type, name: training.name,
        start: `${day.value}T${training.planned && training.time === '00:00' ? '12:00' : training.time}:00`,
        seconds: (training.activity ?? training.event).moving_time, meters: 0, text: training.text,
      });
      onsaved(day.value);
    });
  });
  return h('details', { class: 'card' }, h('summary', {}, tr('Kopírovať na iný deň')), form);
}
