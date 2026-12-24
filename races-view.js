import { dayKey } from './dates.js';
import { tr } from './i18n.js';
import { PRIORITIES, countdown, mainRace, raceDates, upcoming } from './races.js';
import { confirmButton, h, run, tabs } from './ui.js';

/** Kalendár pretekov nad rekordmi. `load()` vráti preteky, `client` ich zapisuje, `changed()` zahodí staré. */
export function raceCalendar({ client, load, changed }) {
  const box = h('div', { class: 'stack' }, h('p', { class: 'muted', role: 'status' }, tr('Načítavam…')));
  const draw = async () => {
    try {
      const races = await load();
      box.replaceChildren(...overview(races, (race) => box.replaceChildren(raceForm({
        client, race, onclose: draw, onsaved: () => { changed(); draw(); },
      }))));
    } catch (error) {
      box.replaceChildren(h('div', { class: 'card' }, h('p', { class: 'warn', role: 'alert' }, error.message),
        h('button', { onclick: draw }, tr('Skúsiť znova'))));
    }
  };
  draw();
  return box;
}

function overview(races, edit) {
  const next = upcoming(races);
  const past = races.filter((race) => !next.includes(race)).reverse();
  const main = mainRace(races);
  const row = (race) => h('li', {}, h('button', { class: 'race', onclick: () => edit(race) },
    h('span', { class: 'what' }, h('b', {}, race.name), h('small', {}, `${raceDates(race)} · ${PRIORITIES[race.priority]}`)),
    h('span', { class: 'amount' }, countdown(race))));
  return [
    main && h('section', { class: 'card countdown' },
      h('p', {}, main.priority === 'A' ? tr('Vrcholová súťaž') : tr('Najbližšie preteky')),
      h('strong', {}, countdown(main)), h('b', {}, main.name), h('p', {}, raceDates(main))),
    h('section', { class: 'card' }, h('h2', {}, tr('Kalendár pretekov')),
      next.length ? h('ul', {}, next.map(row)) : h('p', { class: 'muted' }, tr('Zatiaľ nemáš naplánované žiadne preteky.')),
      h('button', { onclick: () => edit(null) }, tr('+ Pridať preteky')),
      past.length > 0 && h('details', {}, h('summary', {}, tr('Minulé preteky ({0})', past.length)), h('ul', {}, past.map(row)))),
  ].filter(Boolean);
}

function raceForm({ client, race, onclose, onsaved }) {
  const draft = race ? { ...race } : { name: '', day: dayKey(new Date()), endDay: '', priority: 'B', text: '' };
  const field = (label, name, props) => {
    const input = h('input', { id: `race-${name}`, ...props });
    input.value = draft[name];
    input.addEventListener('input', () => { draft[name] = input.value; });
    return h('label', { for: input.id }, label, input);
  };
  const status = h('p', { class: 'warn', role: 'alert' });
  const priority = h('div');
  const drawPriority = () => priority.replaceChildren(tabs(tr('Dôležitosť'), PRIORITIES, draft.priority, (value) => {
    draft.priority = value;
    drawPriority();
  }));
  drawPriority();
  const submit = h('button', { class: 'primary' }, tr('Uložiť do Intervals.icu'));
  const form = h('form', { class: 'form' },
    field(tr('Názov'), 'name', { required: true, maxlength: 100 }),
    h('div', { class: 'pair' }, field(tr('Od'), 'day', { type: 'date', required: true }), field(tr('Do (nepovinné)'), 'endDay', { type: 'date' })),
    priority, field(tr('Miesto alebo poznámka'), 'text', { maxlength: 300 }), status, submit,
    race?.own && confirmButton(tr('Zmazať preteky'), tr('Naozaj zmazať?'), (button) =>
      run(button, status, async () => { await client.removeRace(race); onsaved(); })),
    h('button', { type: 'button', onclick: onclose }, tr('Zrušiť')));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    run(submit, status, async () => {
      if (draft.endDay && draft.endDay < draft.day) throw new Error(tr('Koniec pretekov je skôr ako začiatok.'));
      await client.saveRace(draft);
      onsaved();
    });
  });
  return h('section', { class: 'card' }, h('h2', {}, race ? tr('Upraviť preteky') : tr('Nové preteky')), form);
}
