/** Úložisko v telefóne; pokazený alebo chýbajúci záznam sa berie ako prázdny. */
export function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
export const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));
export const forget = (key) => localStorage.removeItem(key);
