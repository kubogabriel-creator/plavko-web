// Stránka Súkromie a podmienky; otvorí sa odkazom #sukromie aj bez pripojeného účtu.
import { fromKey, longDate } from './dates.js';
import { language, tr } from './i18n.js';
import { AUTHOR, LEGAL, UPDATED } from './legal.js';
import { back, confirmButton, h, run, show } from './ui.js';

export const LEGAL_LINK = '#sukromie';
export const legalLink = () => h('a', { class: 'link', href: LEGAL_LINK }, tr('Súkromie a podmienky'));
export const contactLink = () => h('a', { class: 'link', href: `mailto:${AUTHOR.email}` }, AUTHOR.email);

/** `erase()` zmaže všetky údaje Plavka v zariadení. */
export function showLegal({ onback, erase }) {
  const status = h('p', { class: 'warn', role: 'alert' });
  show(
    back(tr('Späť'), onback),
    h('h1', { class: 'legal' }, tr('Súkromie a podmienky')),
    h('p', { class: 'muted' }, tr('Platí od {0}', longDate(fromKey(UPDATED)))),
    LEGAL[language].map(({ title, blocks }) => h('section', { class: 'card' }, h('h2', {}, title),
      blocks.map((block) => (Array.isArray(block) ? h('ul', {}, block.map((item) => h('li', {}, item))) : h('p', {}, block))))),
    h('section', { class: 'card' }, h('h2', {}, tr('Autor a kontakt')),
      h('p', {}, tr('Za appku a stránku zodpovedá {0}. S otázkou alebo žiadosťou o svojich údajoch napíš na túto adresu:', AUTHOR.name)), contactLink()),
    h('section', { class: 'card' }, h('h2', {}, tr('Zmazať údaje')),
      h('p', {}, tr('Odpojí účet a zmaže z tohto zariadenia všetko, čo Plavko uložilo, aj tréningy z Polaru. Nedá sa to vrátiť, preto si najprv sprav zálohu.')),
      h('p', { class: 'muted' }, tr('Údaje v Intervals.icu ostanú. Ak ich tam nechceš, zmaž v kalendári aj poznámku „Plavko“ (1. 1. 2020).')),
      confirmButton(tr('Zmazať všetko z tohto zariadenia'), tr('Naozaj zmazať všetko?'), (button) => run(button, status, erase)), status),
  );
  scrollTo(0, 0);
}
