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

export function show(...children) {
  root.replaceChildren(...children.flat().filter((child) => child instanceof Node));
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

/** Tlačidlo, ktoré sa pýta na potvrdenie druhým ťuknutím. */
export function confirmButton(text, question, action) {
  const button = h('button', { type: 'button', class: 'danger' }, text);
  let armed = false;
  button.addEventListener('click', () => {
    if (armed) return action(button);
    armed = true;
    button.textContent = question;
    setTimeout(() => { armed = false; if (!button.disabled) button.textContent = text; }, 4000);
  });
  return button;
}

/** Spustí akciu, zatiaľ zablokuje tlačidlo a chybu vypíše do `status`. */
export async function run(button, status, action) {
  button.disabled = true;
  status.textContent = '';
  try {
    await action();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}
