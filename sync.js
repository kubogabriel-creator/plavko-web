// Prenos údajov, ktoré Intervals.icu nepozná (preteky, rekordy, zóny, časť nastavení), medzi zariadeniami.
// Uložené sú v jednej poznámke v kalendári Intervals.icu. Zmeny sa spájajú po položkách: každé zariadenie
// si pamätá stav po poslednom prenose, takže vie, čo sa odvtedy zmenilo tu a čo inde.
import { tr } from './i18n.js';
import { isRaceRecord, setRaces, getRaces, IMPORTED } from './races-store.js';
import { mergeRecords, recordKey } from './records.js';
import { PDF_PARTS, areZones, changeSettings, getSettings, isRecord } from './settings.js';
import { forget, load, onChange, save } from './storage.js';

const [STATE, RECORDS, ZONES, PROFILE, LOADED_ON] = [
  'plavko.sync', 'plavko.records', 'plavko.zones', 'plavko.swimrankings', 'plavko.recordsLoadedOn'];
const WATCHED = [RECORDS, ZONES, PROFILE, LOADED_ON, 'plavko.races', 'plavko.settings', IMPORTED];
const DELAY = 800; // rýchle zmeny za sebou sa pošlú naraz

// MARK: Údaje v zariadení ako položky { kľúč: hodnota }; predvolená hodnota položku nemá

export function collect() {
  const { pool, pdfName, pdf } = getSettings();
  const items = {
    zones: load(ZONES, null), swimrankings: load(PROFILE, ''), recordsLoadedOn: load(LOADED_ON, ''),
    racesImported: load(IMPORTED, false), pool: pool === 50 ? null : pool, pdfName,
  };
  for (const record of load(RECORDS, [])) items[`record:${recordKey(record)}`] = record;
  for (const race of getRaces()) items[`race:${race.id}`] = race;
  for (const part of Object.keys(PDF_PARTS)) if (!pdf[part]) items[`pdf:${part}`] = 'off';
  return Object.fromEntries(Object.entries(items).filter(([, value]) => value));
}

const isValid = (key, value) => {
  if (key.startsWith('record:')) return isRecord(value) && key === `record:${recordKey(value)}`;
  if (key.startsWith('race:')) return isRaceRecord(value) && key === `race:${value.id}`;
  if (key.startsWith('pdf:')) return value === 'off' && Object.hasOwn(PDF_PARTS, key.slice(4));
  if (key === 'zones') return areZones(value);
  if (key === 'swimrankings') return /^\d{1,12}$/.test(value);
  if (key === 'recordsLoadedOn') return /^\d{4}-\d{2}-\d{2}$/.test(value);
  if (key === 'pool') return value === 25;
  return key === 'racesImported' ? value === true : key === 'pdfName' && typeof value === 'string';
};

function apply(items) {
  const withPrefix = (prefix) => Object.entries(items).filter(([key]) => key.startsWith(prefix)).map(([, value]) => value);
  const put = (key, value) => (value ? save(key, value) : forget(key));
  save(RECORDS, mergeRecords([], withPrefix('record:')));
  setRaces(withPrefix('race:'));
  put(ZONES, items.zones);
  put(PROFILE, items.swimrankings);
  put(LOADED_ON, items.recordsLoadedOn);
  put(IMPORTED, items.racesImported);
  changeSettings({
    pool: items.pool ?? 50, pdfName: items.pdfName ?? '',
    pdf: Object.fromEntries(Object.keys(PDF_PARTS).map((part) => [part, !items[`pdf:${part}`]])),
  });
}

// MARK: Spájanie

/** Text na porovnanie, nezávislý od poradia polí. */
const text = (value) => JSON.stringify(value, value && typeof value === 'object' && !Array.isArray(value) ? Object.keys(value).sort() : null);
const same = (a, b) => text(a) === text(b);
const sameAll = (a, b) => Object.keys({ ...a, ...b }).every((key) => same(a[key], b[key]));

/** `base` je spoločný stav z minula; null, keď nie je známy, a vtedy sa nič nemaže. */
export function merge(base, local, remote) {
  const merged = {};
  for (const key of Object.keys({ ...local, ...remote })) {
    const [mine, theirs, old] = [local[key], remote[key], base?.[key]];
    let value;
    if (same(mine, theirs) || same(theirs, old)) value = mine;
    else if (same(mine, old)) value = theirs;
    else value = pick(key, mine, theirs, base);
    if (value !== undefined) merged[key] = value;
  }
  return merged;
}

/** Tá istá položka zmenená na oboch miestach. Zmena má prednosť pred zmazaním. */
function pick(key, mine, theirs, base) {
  if (mine === undefined || theirs === undefined) return mine ?? theirs;
  if (key.startsWith('record:')) return theirs.seconds < mine.seconds ? theirs : mine;
  if (key === 'recordsLoadedOn') return theirs > mine ? theirs : mine;
  if (base) return mine;
  const disciplines = (race) => race.program.flat().length;
  return key.startsWith('race:') && disciplines(mine) > disciplines(theirs) ? mine : theirs;
}

// MARK: Text poznámky

const encode = (data) => {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  return `plavko:${btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''))}:`;
};

/** Údaje z poznámky, alebo null, keď chýba alebo je pokazená. */
export function decode(note) {
  let data;
  try {
    const packed = atob((note ?? '').match(/plavko:([A-Za-z0-9+/=]+):/)[1]);
    data = JSON.parse(new TextDecoder().decode(Uint8Array.from(packed, (char) => char.charCodeAt(0))));
  } catch {
    return null;
  }
  if (data?.version > 1) throw new Error(tr('Druhé zariadenie má novšie Plavko. Zatvor appku a otvor ju znova.'));
  if (data?.version !== 1 || !data.items || !data.seen) return null;
  return { ...data, items: Object.fromEntries(Object.entries(data.items).filter(([key, value]) => isValid(key, value))) };
}

// MARK: Prenos

/** Jeden prenos. Vráti true, keď z druhého zariadenia prišla zmena. */
export async function syncOnce(client) {
  const note = await client.syncNote();
  const remote = decode(note?.description);
  // Od tohto miesta po zápis do zariadenia sa nečaká, aby sa nestratila práve urobená zmena.
  const state = load(STATE, null) ?? { device: crypto.randomUUID(), count: 0, base: null };
  const local = collect();
  // Ak poznámka nepozná náš posledný zápis (zmazaná, prepísaná, iný účet), minulý stav neplatí.
  const known = state.base && [state.count, state.baseCount].includes(remote?.seen[state.device]);
  const merged = merge(known ? state.base : null, local, remote?.items ?? {});
  const changed = !sameAll(local, merged);
  if (changed) apply(merged);

  let { count } = state;
  if (!known || !sameAll(remote.items, merged)) {
    count += 1;
    // Číslo zápisu sa uloží vopred, aby sa po prerušení dal spoznať aj zápis, ktorý ešte stihol prejsť.
    save(STATE, { ...state, count });
    const content = encode({ version: 1, seen: { ...remote?.seen, [state.device]: count }, items: merged });
    await client.saveSyncNote(note?.id, `${tr('Údaje aplikácie Plavko. Nemaž a neupravuj.')}\n${content}`);
    const written = decode((await client.syncNote())?.description);
    if (written?.seen[state.device] !== count) throw new Error(tr('Údaje sa do Intervals.icu neuložili celé.'));
  }
  save(STATE, { device: state.device, count, baseCount: count, base: merged, at: Date.now() });
  return changed;
}

/** Spúšťa prenos po otvorení appky a po každej zmene. `getClient` vráti null, keď účet nie je pripojený. */
export function createSync({ getClient, onreceived }) {
  let running = null;
  let again = false;
  let timer = null;
  let applying = false;
  const now = () => {
    clearTimeout(timer);
    timer = null;
    if (running) { again = true; return running; }
    running = (async () => {
      try {
        do {
          again = false;
          const client = getClient();
          if (!client) return;
          applying = true;
          const received = await syncOnce(client);
          if (received) onreceived();
        } while (again);
      } finally {
        applying = false;
        running = null;
      }
    })();
    return running;
  };
  const quietly = () => now().catch(() => {}); // ďalší pokus príde pri zmene alebo otvorení appky
  onChange((key) => {
    if (!WATCHED.includes(key)) return;
    if (applying) { again = true; return; }
    clearTimeout(timer);
    timer = setTimeout(quietly, DELAY);
  });
  return {
    now, quietly,
    flush: () => { if (timer) quietly(); },
    reset: () => { clearTimeout(timer); timer = null; forget(STATE); },
    lastTime: () => load(STATE, null)?.at ?? null,
  };
}
