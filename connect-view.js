// Výber, odkiaľ Plavko berie tréningy, a postup pripojenia ku každej možnosti.
import { tr } from './i18n.js';
import { legalLink } from './legal-view.js';
import { POLAR_SERVER } from './polar-config.js';
import { connectPolar, startLogin } from './polar.js';
import { h, run, show } from './ui.js';

const link = (href, text) => h('a', { href, target: '_blank', rel: 'noopener' }, text);
const steps = (...items) => h('ol', {}, items.map((item) => h('li', {}, item)));

const intervalsSteps = () => [
  h('p', { class: 'muted' }, tr('Pre toho, kto používa Intervals.icu. Tréningy, plán aj série sú tam a vidí ich aj tréner.')),
  steps(
    [tr('Otvor '), link('https://intervals.icu', 'intervals.icu'), tr(' a prihlás sa alebo si vytvor účet zadarmo.')],
    [tr('V '), link('https://intervals.icu/settings', tr('nastaveniach Intervals.icu')), tr(' pripoj svoje hodinky alebo čip, napríklad Polar, aby sa tam tréningy posielali samé.')],
    tr('Úplne dole v Developer Settings vytvor API Key a skopíruj ho.'),
    tr('Vlož ho do Plavka a ťukni na Pripojiť účet.'),
  ),
];

const polarSteps = () => [
  h('p', { class: 'muted' }, tr('Pre toho, kto nepoužíva Intervals.icu. Z Polaru príde čas a tep, série si dopíšeš v Plavku.')),
  steps(
    tr('Maj účet Polar a hodinky alebo čip spárované s appkou Polar Flow.'),
    tr('V Plavku ťukni na Prihlásiť sa cez Polar, prihlás sa a povoľ všetky súhlasy.'),
    tr('Polar ťa vráti do Plavka. Ak sa namiesto toho otvorí Safari s kódom, skopíruj ho a vlož ho v Plavku.'),
    tr('Po tréningu ho najprv zosynchronizuj v appke Polar Flow a potom otvor Plavko.'),
    tr('Ťukni na tréning, potom na Upraviť série a dopíš, čo si plával.'),
  ),
  h('p', { class: 'muted' }, tr('Prídu len tréningy nahraté po pripojení. Otvor Plavko aspoň raz za 30 dní, staršie už Polar nevydá. Tréningy sú uložené len v tomto zariadení, preto si občas sprav zálohu v Nastaveniach.')),
  POLAR_SERVER ? null : h('p', { class: 'warn' }, tr('Prihlásenie cez Polar ešte nie je zapnuté.')),
];

/** Postupy bez prihlásenia, do Nastavení. */
export const connectHelp = () => h('section', { class: 'card' }, h('h2', {}, tr('Ako sa pripojiť')),
  h('details', {}, h('summary', {}, 'Intervals.icu'), h('div', { class: 'form' }, intervalsSteps())),
  h('details', {}, h('summary', {}, 'Polar'), h('div', { class: 'form' }, polarSteps())),
  h('p', { class: 'muted' }, tr('Naraz sa používa jedna možnosť. Ak chceš druhú, najprv odpoj účet.')));

/** Prihlásenie. `open` je možnosť, ktorá má byť rozkliknutá; `onintervals(kľúč)` a `onpolar(účet)` dokončia pripojenie. */
export function showConnectView({ message = '', open = '', onintervals, onpolar }) {
  const status = h('p', { class: 'warn', role: 'alert' }, message);
  show(
    h('h1', {}, 'Plavko'),
    !navigator.standalone && /iPhone|iPad/.test(navigator.userAgent) && h('section', { class: 'card' },
      h('h2', {}, tr('Najprv na plochu')),
      h('p', {}, tr('V Safari ťukni na Zdieľať a Pridať na plochu. Pripoj sa až v appke otvorenej z plochy.'))),
    h('p', {}, tr('Odkiaľ má Plavko brať tréningy? Ťukni na možnosť a uvidíš postup.')),
    status,
    h('details', { class: 'card', open: open === 'intervals' }, h('summary', {}, h('b', {}, 'Intervals.icu')),
      h('div', { class: 'form' }, intervalsSteps(), keyForm(onintervals))),
    h('details', { class: 'card', open: open === 'polar' }, h('summary', {}, h('b', {}, 'Polar')),
      h('div', { class: 'form' }, polarSteps(), POLAR_SERVER ? polarLogin(onpolar) : null)),
    legalLink(),
  );
}

function keyForm(onintervals) {
  const input = h('input', {
    id: 'key', type: 'password', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', required: true,
  });
  const button = h('button', { class: 'primary' }, tr('Pripojiť účet'));
  const status = h('p', { class: 'warn', role: 'alert' });
  const connect = async (event) => {
    event.preventDefault();
    const key = input.value.trim();
    if (!key) return;
    button.textContent = tr('Overujem…');
    await run(button, status, async () => {
      if (!/^[\x21-\x7e]+$/.test(key)) throw new Error(tr('Kľúč obsahuje nepovolené znaky. Skopíruj ho znova.'));
      await onintervals(key);
    });
    button.textContent = tr('Pripojiť účet');
  };
  return h('form', { class: 'form', onsubmit: connect },
    h('label', { for: 'key' }, tr('API kľúč'), input), button, status,
    h('p', { class: 'muted' }, tr('Kľúč zostane uložený len v tomto telefóne a posiela sa iba na intervals.icu. Plavko z účtu číta tréningy a zapisuje len to, čo v ňom sám uložíš.')), h('p', { class: 'muted' }, tr('Číta aj tep a váhu. K autorovi appky sa nedostanú.')));
}

function polarLogin(onpolar) {
  const code = h('input', { id: 'polar-code', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', required: true });
  const button = h('button', {}, tr('Pripojiť kódom'));
  const status = h('p', { class: 'warn', role: 'alert' });
  // Tep z Polaru ide cez server Plavka, preto treba výslovný súhlas (GDPR, údaje o zdraví).
  const consent = h('input', { id: 'polar-consent', type: 'checkbox', 'aria-describedby': 'polar-consent-error' });
  const missing = h('p', { class: 'warn', role: 'alert', id: 'polar-consent-error' });
  consent.addEventListener('change', () => { missing.textContent = ''; });
  const agreed = () => {
    if (consent.checked) return true;
    missing.textContent = tr('Bez súhlasu sa cez Polar nedá prihlásiť. Zaškrtni ho, ak súhlasíš.');
    consent.focus();
    return false;
  };
  const connect = (event) => {
    event.preventDefault();
    if (agreed()) run(button, status, async () => onpolar(await connectPolar(code.value.trim())));
  };
  return [
    h('label', { class: 'check', for: 'polar-consent' }, consent,
      h('span', {}, tr('Súhlasím, aby Plavko cez svoj server načítalo z Polaru moje tréningy a tep. Súhlas zruším odpojením účtu. Ak mám menej ako 16 rokov, súhlasí aj môj rodič.'))),
    missing,
    h('button', { class: 'primary', onclick: () => agreed() && startLogin() }, tr('Prihlásiť sa cez Polar')),
    h('details', {}, h('summary', {}, tr('Mám kód zo Safari')),
      h('form', { class: 'form', onsubmit: connect }, h('label', { for: 'polar-code' }, tr('Kód z Polaru'), code), button, status)),
    h('p', { class: 'muted' }, tr('Prihlásenie ide cez malý server Plavka, ktorý nič neukladá. Prístup k účtu ostáva len v tomto zariadení.')),
  ];
}

/** Návrat z Polaru sa otvoril mimo appky na ploche: kód treba preniesť ručne. */
export function showCode(code, oncontinue) {
  const copied = h('p', { role: 'status' });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      copied.textContent = tr('Skopírované.');
    } catch {
      copied.textContent = tr('Podrž prst na kóde a skopíruj ho.');
    }
  };
  show(h('h1', {}, 'Plavko'), h('section', { class: 'card' }, h('h2', {}, tr('Ešte jeden krok')),
    steps(tr('Skopíruj tento kód.'), tr('Otvor Plavko z plochy a pri možnosti Polar ťukni na Mám kód zo Safari.'), tr('Vlož ho do 10 minút, potom prestane platiť.')),
    h('pre', {}, code), h('button', { class: 'primary', onclick: copy }, tr('Skopírovať kód')), copied,
    h('button', { onclick: oncontinue }, tr('Pokračovať bez kódu'))));
}
