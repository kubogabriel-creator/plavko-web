/** Úložisko v telefóne; pokazený alebo chýbajúci záznam sa berie ako prázdny. */
export function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

let notify = () => {};
/** `listener(key)` sa zavolá po každej zmene uloženého záznamu. */
export const onChange = (listener) => { notify = listener; };
export const save = (key, value) => { localStorage.setItem(key, JSON.stringify(value)); notify(key); };
export const forget = (key) => { localStorage.removeItem(key); notify(key); };
