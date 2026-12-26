import { dayKey, daysBetween, fromKey, shortDate, weekday } from './dates.js';
import { dateRange } from './date-range.js';
import { DISCIPLINES, disciplineName } from './disciplines.js';
import { tr } from './i18n.js';
import { MAX_DAYS, removeRace, saveRace } from './races-store.js';
import { PRIORITIES, TAPERS, countdown, mainRace, programOf, raceDates, taperDays, taperStatus, upcoming } from './races.js';
import { confirmButton, h, keepFocus, tabs } from './ui.js';

/** Kalendár pretekov nad rekordmi. `load()` vráti preteky uložené v zariadení. */
export function raceCalendar({ load }) {
  const box = h('div', { class: 'stack' }, h('p', { class: 'muted', role: 'status' }, tr('Načítavam…')));
  const draw = async () => {
    const races = await load();
    keepFocus(box, () => box.replaceChildren(...overview(races, (race) => {
      keepFocus(box, () => box.replaceChildren(raceForm(race, draw)));
      box.scrollIntoView({ block: 'start' });
    })));
  };
  draw();
  return box;
}

const programList = (race) => {
  const days = programOf(race).filter(({ disciplines }) => disciplines.length);
  return days.length > 0 && h('span', { class: 'program' }, days.map(({ day, disciplines }) => h('small', {},
    `${weekday(fromKey(day), 'short')} ${shortDate(fromKey(day))}: ${disciplines.map(disciplineName).join(', ')}`)));
};

function overview(races, edit) {
  const next = upcoming(races);
  const past = races.filter((race) => !next.includes(race)).reverse();
  const main = mainRace(races);
  const row = (race) => h('li', {}, h('button', { class: 'race', onclick: () => edit(race) },
    h('span', { class: 'what' }, h('b', {}, race.name), h('small', {}, `${raceDates(race)} · ${PRIORITIES[race.priority]}`), programList(race)),
    h('span', { class: 'amount' }, countdown(race))));
  return [
    main && countdownCard(main),
    h('section', { class: 'card' }, h('h2', {}, tr('Kalendár pretekov')),
      next.length ? h('ul', {}, next.map(row)) : h('p', { class: 'muted' }, tr('Zatiaľ nemáš naplánované žiadne preteky.')),
      h('button', { onclick: () => edit(null) }, tr('+ Pridať preteky')),
      past.length > 0 && h('details', {}, h('summary', {}, tr('Minulé preteky ({0})', past.length)), h('ul', {}, past.map(row)))),
  ].filter(Boolean);
}

/** Odpočet do pretekov a do začiatku ladenia formy; začiatok sa dá zmeniť priamo tu. */
function countdownCard(race) {
  const taper = h('p', { class: 'taper', role: 'status' });
  const choice = h('div');
  const draw = () => {
    taper.textContent = taperStatus(race);
    keepFocus(choice, () => choice.replaceChildren(tabs(tr('Kedy začať ladiť formu'), TAPERS, String(taperDays(race)), (value) => {
      race.taper = Number(value);
      saveRace(race);
      draw();
    })));
  };
  draw();
  return h('section', { class: 'card countdown' },
    h('p', {}, race.priority === 'A' ? tr('Vrcholová súťaž') : tr('Najbližšie preteky')),
    h('strong', {}, countdown(race)), h('b', {}, race.name), h('p', {}, raceDates(race)), taper,
    race.day > dayKey(new Date()) && h('details', {}, h('summary', {}, tr('Kedy začať ladiť formu')), choice,
      h('p', { class: 'muted' }, tr('Koľko pred pretekmi. Je to len návrh, prednosť má to, čo povie tréner. Asi 2 týždne odporúča '),
        h('a', { href: 'https://pubmed.ncbi.nlm.nih.gov/17762369/', target: '_blank', rel: 'noopener' }, tr('súhrn výskumov so súťažnými športovcami')), '.')));
}

function raceForm(race, onclose) {
  const today = dayKey(new Date());
  const draft = race ? structuredClone(race) : { name: '', day: today, endDay: today, priority: 'B', text: '', program: [] };
  const field = (label, name, props) => {
    const input = h('input', { id: `race-${name}`, ...props });
    input.value = draft[name];
    input.addEventListener('input', () => { draft[name] = input.value; });
    return h('label', { for: input.id }, label, input);
  };

  const priority = h('div');
  const drawPriority = () => keepFocus(priority, () => priority.replaceChildren(tabs(tr('Dôležitosť'), PRIORITIES, draft.priority, (value) => {
    draft.priority = value;
    drawPriority();
  })));

  const dates = h('h2');
  const program = h('div', { class: 'form' });
  const drawDays = () => {
    dates.textContent = `${tr('Termín')}: ${raceDates(draft)}`;
    program.replaceChildren(...programOf(draft).map(({ day, disciplines }, i) => dayCard(day, disciplines, (chosen) => {
      while (draft.program.length < i) draft.program.push([]);
      draft.program[i] = chosen;
    })));
  };
  drawPriority();
  drawDays();

  const form = h('form', { class: 'form' },
    field(tr('Názov'), 'name', { required: true, maxlength: 100 }),
    dates,
    dateRange({ day: draft.day, endDay: draft.endDay, maxDays: MAX_DAYS, onchange: (day, endDay) => { Object.assign(draft, { day, endDay }); drawDays(); } }),
    priority, field(tr('Miesto alebo poznámka'), 'text', { maxlength: 300 }),
    h('h2', {}, tr('Disciplíny')), program,
    h('button', { class: 'primary' }, tr('Uložiť preteky')),
    race && confirmButton(tr('Zmazať preteky'), tr('Naozaj zmazať?'), () => { removeRace(race.id); onclose(); }),
    h('button', { type: 'button', onclick: onclose }, tr('Zrušiť')));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const days = daysBetween(fromKey(draft.day), fromKey(draft.endDay)) + 1;
    saveRace({ ...draft, name: draft.name.trim() || tr('Preteky'), program: draft.program.slice(0, days) });
    onclose();
  });
  return h('section', { class: 'card' }, h('h2', {}, race ? tr('Upraviť preteky') : tr('Nové preteky')), form);
}

/** Jeden deň pretekov: vybrané disciplíny a rozbaľovací zoznam na výber. */
function dayCard(day, disciplines, onchange) {
  let chosen = [...disciplines];
  const list = h('p', { role: 'status' });
  const buttons = [];
  const paint = () => {
    list.textContent = chosen.map(disciplineName).join(', ') || tr('Zatiaľ bez disciplíny');
    list.className = chosen.length ? '' : 'muted';
    for (const [key, button] of buttons) button.setAttribute('aria-pressed', String(chosen.includes(key)));
  };
  const toggle = (key) => {
    chosen = chosen.includes(key) ? chosen.filter((other) => other !== key) : [...chosen, key];
    onchange(chosen);
    paint();
  };
  const groups = Object.entries(DISCIPLINES).flatMap(([group, items]) => [h('h3', {}, group), h('div', { class: 'chips' },
    Object.entries(items).map(([key, name]) => {
      const button = h('button', { type: 'button', 'aria-label': name, onclick: () => toggle(key) },
        name.replace(` ${group}`, '')); // štýl je už v nadpise skupiny
      buttons.push([key, button]);
      return button;
    }))]);
  paint();
  return h('section', { class: 'race-day' },
    h('h2', {}, `${weekday(fromKey(day), 'long')} ${shortDate(fromKey(day))}`), list,
    h('details', {}, h('summary', {}, tr('Vybrať disciplíny')), groups));
}
