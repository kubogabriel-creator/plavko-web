// Jazyk appky. Texty sú v kóde po slovensky, anglické znenie je v en.js.
import { EN } from './en.js';
import { load, save } from './storage.js';

const KEY = 'plavko.language';
export const LANGUAGES = { sk: 'Slovenčina', en: 'English' };
export const language = load(KEY, 'sk') === 'en' ? 'en' : 'sk';
export const LOCALE = { sk: 'sk-SK', en: 'en-GB' }[language];

/** Text v jazyku appky; `{0}`, `{1}` sa nahradia hodnotami. */
export function tr(text, ...values) {
  const translated = language === 'en' ? EN[text] ?? text : text;
  return translated.replace(/\{(\d)\}/g, (_, i) => values[i]);
}

/** Texty sa skladajú pri štarte, preto sa appka po zmene načíta znova. */
export function setLanguage(value) {
  save(KEY, value);
  location.reload();
}

/** Číslo s desatinným oddeľovačom jazyka. */
export const decimal = (value) => (language === 'en' ? String(value) : String(value).replace('.', ','));
