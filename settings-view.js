import { zoneSettings } from './heart.js';
import { LANGUAGES, language, setLanguage, tr } from './i18n.js';
import { confirmButton, h, show, tabs } from './ui.js';

export function showSettings({ nav, athlete, disconnect }) {
  show(
    h('h1', {}, tr('Nastavenia')),
    // Nadpis v oboch jazykoch, aby sa dalo prepnúť aj z jazyka, ktorému človek nerozumie.
    h('section', { class: 'card' }, h('h2', {}, 'Jazyk / Language'),
      tabs('Jazyk / Language', LANGUAGES, language, (value) => { if (value !== language) setLanguage(value); })),
    zoneSettings(),
    h('section', { class: 'card' }, h('h2', {}, tr('Účet')),
      h('p', {}, tr('Pripojený: {0}', athlete)),
      confirmButton(tr('Odpojiť účet a zmazať kľúč'), tr('Naozaj odpojiť?'), disconnect)),
    nav,
  );
}
