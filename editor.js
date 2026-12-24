// Nový tréning, úprava popisu, zápis gymu a kopírovanie na iný deň.
import { addDays, dayKey } from './dates.js';
import { CATALOG, formatGym, isTimed, parseGym } from './gym.js';
import { describeSet, parseWorkout } from './parser.js';
import { back, h, load, run, save, show, tabs } from './ui.js';

const DRAFT = 'plavko.draft';
const CARDIO = { Ride: 'Bicykel', Run: 'Beh', Rowing: 'Veslovanie', Elliptical: 'Eliptický trenažér', Walk: 'Chôdza', Other: 'Iné' };

export const getDraft = () => load(DRAFT, null);
export const clearDraft = () => localStorage.removeItem(DRAFT);

export const newDraft = (kind = 'swim') => {
  const now = new Date();
  return {
    kind, id: null, day: dayKey(now), time: `${String(now.getHours()).padStart(2, '0')}:00`,
    minutes: '', meters: '', cardio: 'Ride', text: '', gym: { exercises: [], notes: [] }, planned: false,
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

  // Hodinky pošlú plávanie samy; ručná kópia by sa v štatistikách počítala dvakrát.
  async function checkDay() {
    hint.textContent = '';
    if (training || plannedBox.checked) return;
    const day = draft.day;
    const same = (await sameDay(day).catch(() => [])).filter((t) => t.kind === draft.kind && !t.planned);
    if (same.length && day === draft.day) {
      hint.textContent = `V tento deň už máš: ${same.map((t) => t.name).join(', ')}. Ak ide o ten istý tréning, uprav radšej ten, aby sa nerátal dvakrát.`;
    }
  }

  const day = field('Deň', 'day', { type: 'date', required: true });
  day.querySelector('input').addEventListener('input', () => { syncPlanned(); checkDay(); });

  const when = !training && [
    tabs('Druh tréningu', { swim: 'Plávanie', gym: 'Gym', cardio: 'Kardio' }, draft.kind,
      (kind) => { draft.kind = kind; redraw(); }),
    h('div', { class: 'pair' }, day, field('Začiatok', 'time', { type: 'time', required: true })),
    h('label', { class: 'check', for: 'f-planned' }, plannedBox, 'Len naplánovať'),
    hint,
  ];
  const minutes = !training && field('Trvanie (min)', 'minutes', { type: 'number', inputmode: 'numeric', min: 1, max: 1440 });

  let body;
  if (draft.kind === 'gym') body = [minutes, gymForm(draft, redraw, remember)];
  else if (draft.kind === 'swim') body = [swimForm(draft, remember), !training && h('div', { class: 'pair' }, minutes,
    field('Metre (ak nie sú série)', 'meters', { type: 'number', inputmode: 'numeric', min: 0, max: 50000 }))];
  else {
    const type = h('select', { id: 'f-cardio' }, Object.entries(CARDIO).map(([value, text]) =>
      h('option', { value, selected: value === draft.cardio }, text)));
    type.addEventListener('change', () => { draft.cardio = type.value; remember(); });
    body = [!training && h('label', { for: 'f-cardio' }, 'Druh', type), minutes, textArea(draft, remember, 'Poznámka')];
  }

  const submit = h('button', { class: 'primary' }, 'Uložiť do Intervals.icu');
  const form = h('form', { class: 'form' }, when, body, status, submit);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    run(submit, status, async () => {
      const text = draft.kind === 'gym' ? formatGym(draft.gym) : draft.text.trim();
      if (training) await client.updateText(training, text);
      else await client.create(newTraining(draft, text, plannedBox.checked));
      clearDraft();
      onsaved(draft.day);
    });
  });

  show(
    back('Zrušiť', () => { clearDraft(); onclose(); }),
    h('h1', {}, training ? training.name : 'Nový tréning'),
    form,
  );
  checkDay();
}

function newTraining(draft, text, planned) {
  const meters = draft.kind === 'swim' ? parseWorkout(text).meters || Number(draft.meters) || 0 : 0;
  const seconds = Math.round(Number(draft.minutes) * 60) || 0;
  if (!text && !meters && !seconds) throw new Error('Doplň aspoň trvanie, metre alebo obsah tréningu.');
  const [type, name] = {
    swim: ['Swim', 'Plávanie'], gym: ['WeightTraining', 'Gym'], cardio: [draft.cardio, CARDIO[draft.cardio]],
  }[draft.kind];
  return { planned, type, name, start: `${draft.day}T${draft.time}:00`, seconds, meters, text };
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
  const refresh = () => {
    const workout = parseWorkout(draft.text);
    preview.replaceChildren(
      h('h2', {}, 'Plavko tomu rozumie takto', h('span', { class: 'muted' }, `${workout.meters} m`)),
      workout.lines.length ? h('ul', {}, workout.lines.map(({ set, note }) => h('li', {},
        set ? describeSet(set) : note,
        !set && h('small', { class: 'warn' }, 'Nerozpoznané, neráta sa'),
        set?.needsReview && h('small', { class: 'warn' }, 'Rozdelenie štýlov je odhad'))))
        : h('p', { class: 'muted' }, 'Napíš série, napríklad 12x75K packy /i 15'),
      ...(workout.matchesDeclared ? [] : [
        h('p', { class: 'warn' }, `V zápise je ${workout.declaredMeters} m, súčet sérií je ${workout.meters} m.`)]),
    );
  };
  refresh();
  return h('div', { class: 'form' }, textArea(draft, remember, 'Série', refresh), preview);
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
    h('h2', {}, exercise.name, h('button', {
      type: 'button', 'aria-label': `Odstrániť ${exercise.name}`, onclick: () => { gym.exercises.splice(index, 1); redraw(); },
    }, '✕')),
    exercise.sets.map((set, i) => h('div', { class: 'set' },
      h('span', { class: 'muted' }, `${i + 1}.`),
      set.seconds ? cell(set, 'seconds', 'sekundy', set.seconds) : cell(set, 'reps', 'opakovania', set.reps),
      set.seconds ? h('span', {}, 's') : cell(set, 'kg', 'kg (nepovinné)', set.kg ? String(set.kg).replace('.', ',') : ''),
      h('button', {
        type: 'button', 'aria-label': `Odstrániť ${i + 1}. sériu`, onclick: () => {
          exercise.sets.splice(i, 1);
          if (!exercise.sets.length) gym.exercises.splice(index, 1);
          redraw();
        },
      }, '✕'))),
    h('button', { type: 'button', onclick: () => { exercise.sets.push({ ...exercise.sets.at(-1) }); redraw(); } }, '+ séria')));

  const custom = h('input', { id: 'f-custom', placeholder: 'Vlastný cvik', maxlength: 60 });
  const addCustom = () => {
    const name = custom.value.replace(/[:\n]/g, ' ').trim();
    if (name) addExercise(name);
  };
  return h('div', { class: 'form' }, exercises,
    h('section', { class: 'card' }, h('h2', {}, 'Pridať cvik'),
      Object.entries(CATALOG).map(([group, names]) => h('details', {}, h('summary', {}, group),
        h('div', { class: 'chips' }, names.map((name) =>
          h('button', { type: 'button', onclick: () => addExercise(name) }, name))))),
      h('div', { class: 'pair' }, custom, h('button', { type: 'button', onclick: addCustom }, 'Pridať'))));
}

/** Skopíruje gym na iný deň: dnes a neskôr ako plán, do minulosti ako hotový tréning. */
export function copyForm(client, training, onsaved) {
  const day = h('input', { type: 'date', id: 'copy-day', required: true });
  day.value = dayKey(addDays(new Date(), 1));
  const button = h('button', { class: 'primary' }, 'Skopírovať');
  const status = h('p', { class: 'warn', role: 'alert' });
  const form = h('form', { class: 'form' }, h('label', { for: 'copy-day' }, 'Na ktorý deň', day), button, status);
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
  return h('details', { class: 'card' }, h('summary', {}, 'Kopírovať na iný deň'), form);
}
