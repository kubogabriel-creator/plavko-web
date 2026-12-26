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
/** Zmaže všetko, čo Plavko uložilo v zariadení. Nehlási to ako zmeny, aby sa zmazanie neprenieslo inam. */
export async function eraseDevice() {
  const databases = (await indexedDB.databases?.() ?? []).filter(({ name }) => name.startsWith('plavko'));
  await Promise.all(databases.map(({ name }) => new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = resolve;
    request.onerror = () => reject(request.error);
  })));
  for (const storage of [localStorage, sessionStorage]) {
    Object.keys(storage).filter((key) => key.startsWith('plavko.')).forEach((key) => storage.removeItem(key));
  }
}
export const forget = (key) => { localStorage.removeItem(key); notify(key); };
