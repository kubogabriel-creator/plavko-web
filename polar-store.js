// Tréningy z Polaru uložené v zariadení (IndexedDB), pre každý účet Polar zvlášť.
// Tabuľky: `trainings` (hotové aj naplánované), `heart` (tep) a `weights` (váha po dňoch), všade je kľúč `id`.
const TABLES = ['trainings', 'heart', 'weights'];

const done = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

export function openStore(user) {
  // Databáza sa otvára na každú operáciu zvlášť: iOS spojenie appke na pozadí občas zruší.
  const using = async (mode, action) => {
    const opening = indexedDB.open(`plavko-polar-${user}`, 1);
    opening.onupgradeneeded = () => TABLES.forEach((table) => opening.result.createObjectStore(table, { keyPath: 'id' }));
    const database = await done(opening);
    try {
      const transaction = database.transaction(TABLES, mode);
      const finished = new Promise((resolve, reject) => {
        transaction.oncomplete = resolve;
        transaction.onabort = () => reject(transaction.error);
      });
      const [result] = await Promise.all([action((table) => transaction.objectStore(table)), finished]);
      return result;
    } finally {
      database.close();
    }
  };
  return {
    all: (table) => using('readonly', (on) => done(on(table).getAll())),
    get: (table, id) => using('readonly', (on) => done(on(table).get(id))),
    /** Zmeny `{ table, put }` alebo `{ table, remove }` sa uložia všetky naraz, alebo žiadna. */
    write: (changes) => using('readwrite', (on) => changes.forEach(({ table, put, remove }) =>
      (put ? on(table).put(put) : on(table).delete(remove)))),
  };
}
