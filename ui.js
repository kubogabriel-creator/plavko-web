import { tr } from './i18n.js';

export const root = globalThis.document?.getElementById('app');

/** Prvok s textom; cudzie dáta sa nikdy nevkladajú ako HTML. */
export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
    else if (value !== false && value != null) node.setAttribute(name, value === true ? '' : value);
  }
  node.append(...children.flat().filter((child) => child != null && child !== false));
  return node;
}

export function svg(tag, props, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(props)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

/** Nová obrazovka: vymení obsah, názov stránky a nestratí miesto pri ovládaní klávesnicou. */
export function show(...children) {
  keepFocus(root, () => root.replaceChildren(...children.flat().filter((child) => child instanceof Node)));
  const title = root.querySelector('h1')?.textContent;
  document.title = title && title !== 'Plavko' ? `${title} – Plavko` : 'Plavko';
}

const nameOf = (node) => node.getAttribute('aria-label') ?? node.textContent;

/**
 * Prekreslí obsah a vráti sa na rovnaké tlačidlo. Ak už neexistuje, prejde na nadpis, aby
 * klávesnica a čítačka obrazovky nezačínali od začiatku stránky.
 */
export function keepFocus(box, redraw) {
  const active = document.activeElement;
  if (!active || active === box || !box.contains(active)) return redraw();
  const alike = () => [...box.querySelectorAll(active.tagName)].filter((node) => nameOf(node) === nameOf(active));
  const index = alike().indexOf(active);
  redraw();
  const same = active.matches('input, textarea') ? null : alike()[index]; // pole by otvorilo klávesnicu telefónu
  same?.focus({ preventScroll: true });
  if (same && document.activeElement === same) return undefined;
  const heading = box.querySelector('h1, h2');
  heading?.setAttribute('tabindex', '-1');
  heading?.focus({ preventScroll: true });
  return undefined;
}

export const back = (label, onclick) => h('header', {}, h('button', { onclick }, `‹ ${label}`));

/** Spodná lišta s hlavnými obrazovkami. */
export const tabBar = (screens, current) => h('nav', { class: 'bar', 'aria-label': tr('Hlavné menu') },
  Object.entries(screens).map(([name, open]) => h('button', {
    'aria-current': name === current && 'page', onclick: () => { scrollTo(0, 0); open(); },
  }, tr(name))));

/** Ponúkne súbor na uloženie alebo poslanie; bez zdieľania ho stiahne. */
export async function shareFile(file) {
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch(() => {}); // zatvorenie ponuky nie je chyba
    return;
  }
  const url = URL.createObjectURL(file);
  h('a', { href: url, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** Prepínač s jednou aktívnou voľbou. */
export function tabs(label, options, current, onselect) {
  return h('div', { class: 'tabs', role: 'group', 'aria-label': label }, Object.entries(options).map(([value, text]) =>
    h('button', { type: 'button', 'aria-pressed': String(value === current), onclick: () => onselect(value) }, text)));
}

/** Tlačidlo, ktoré sa pýta na potvrdenie druhým ťuknutím. `about` doplní pre čítačku, čoho sa týka. */
export function confirmButton(text, question, action, about = '') {
  const button = h('button', { type: 'button', class: 'danger' }, text);
  const name = () => about && button.setAttribute('aria-label', `${button.textContent} ${about}`);
  name();
  let armed = false;
  button.addEventListener('click', () => {
    if (armed) return action(button);
    armed = true;
    button.textContent = question;
    name();
    setTimeout(() => { armed = false; if (!isBusy(button)) button.textContent = text; name(); }, 6000);
  });
  return button;
}

const isBusy = (button) => button.getAttribute('aria-disabled') === 'true';

/**
 * Spustí akciu, zatiaľ zablokuje tlačidlo a chybu vypíše do `status`.
 * Atribút `disabled` by pri ovládaní klávesnicou zahodil miesto na stránke.
 */
export async function run(button, status, action) {
  if (isBusy(button)) return;
  button.setAttribute('aria-disabled', 'true');
  status.textContent = '';
  try {
    await action();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.removeAttribute('aria-disabled');
  }
}
