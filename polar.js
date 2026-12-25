// Druhá možnosť popri Intervals.icu: tréningy z Polaru. Polar pošle čas a tep, všetko ostatné
// (série, plán, pocit, váha) je uložené v zariadení. Metódy sú rovnaké ako v IntervalsClient.
import { tr } from './i18n.js';
import { mergeTrainings } from './intervals.js';
import { POLAR_SERVER } from './polar-config.js';
import { load } from './storage.js';

export const POLAR = 'plavko.polar'; // { token, user, name }
const STATE = 'plavko.polarState';
const OWN = 'plavko-';
const FRESH = 15000; // ms, počas ktorých sa Polar nepýta znova

// MARK: Prihlásenie

export const savedPolar = () => {
  const account = load(POLAR, null);
  return account?.token && account.user ? account : null;
};

/** Odíde na prihlásenie do Polaru; späť sa vráti s kódom v adrese. */
export function startLogin() {
  const state = crypto.randomUUID();
  localStorage.setItem(STATE, state);
  location.href = `${POLAR_SERVER}/start?state=${state}`;
}

/**
 * Prečíta návrat z Polaru a vyčistí adresu. `mine` je false, keď sa prihlásenie začalo inde,
 * napríklad v appke na ploche, a návrat sa otvoril v Safari.
 */
export function takeReturn() {
  const query = new URLSearchParams(location.search);
  if (!query.has('code') && !query.has('error')) return null;
  history.replaceState(null, '', location.pathname);
  const state = localStorage.getItem(STATE);
  localStorage.removeItem(STATE);
  return { code: query.get('code'), mine: Boolean(state) && query.get('state') === state };
}

/** Vymení kód za prístup k účtu: { token, user, name }. */
export async function connectPolar(code) {
  const response = await ask('/connect', { method: 'POST', body: JSON.stringify({ code }), headers: { 'Content-Type': 'application/json' } });
  if (response.status === 400) throw new Error(tr('Kód z Polaru už neplatí. Ťukni znova na Prihlásiť sa cez Polar.'));
  if (response.status === 403) throw new Error(tr('V Polare treba povoliť všetky súhlasy. Skús sa prihlásiť znova.'));
  return read(response);
}

async function ask(path, options) {
  try {
    return await fetch(POLAR_SERVER + path, { ...options, cache: 'no-store', credentials: 'omit' });
  } catch {
    throw new Error(tr('Polar je nedostupný. Skontroluj internet a skús to znova.'));
  }
}

async function read(response) {
  if (response.status === 429) throw new Error(tr('Priveľa požiadaviek na Polar. Skús to o chvíľu.'));
  if (!response.ok) throw new Error(tr('Polar odpovedal chybou {0}. Skús to neskôr.', response.status));
  try {
    return await response.json();
  } catch {
    throw new Error(tr('Odpovedi z Polaru Plavko nerozumie.'));
  }
}

// MARK: Tréningy

export class PolarClient {
  polar = true;
  /** Prečo sa nepodarilo načítať nové tréningy; uložené sa ukážu aj tak. */
  notice = '';
  #account;
  #store;
  #loading = null;
  #loadedAt = 0;

  constructor(account, store) {
    this.#account = account;
    this.#store = store;
  }

  async trainings(oldest, newest) {
    await this.#download();
    const items = (await this.#store.all('trainings'))
      .filter(({ start_date_local: start }) => start.slice(0, 10) >= oldest && start.slice(0, 10) <= newest);
    return mergeTrainings(items.filter((item) => !item.planned), items.filter((item) => item.planned));
  }

  /** Pridá nové tréningy z Polaru. Uložené nemení, aby sa nestratili úpravy. */
  #download() {
    if (this.#loading || Date.now() - this.#loadedAt < FRESH) return this.#loading;
    this.#loading = (async () => {
      try {
        const response = await ask('/exercises', { headers: this.#authorization() });
        if ([401, 403].includes(response.status)) {
          throw new Error(tr('Polar odhlásil Plavko. V Nastaveniach odpoj účet a prihlás sa znova, tréningy v zariadení ostanú.'));
        }
        const exercises = (await read(response)).map(fromPolar).filter(Boolean);
        const known = new Set((await this.#store.all('trainings')).map((item) => item.id));
        const added = exercises.filter(({ training }) => !known.has(training.id));
        await this.#store.write(added.flatMap(({ training, heart }) => [
          { table: 'trainings', put: training }, ...(heart ? [{ table: 'heart', put: heart }] : [])]));
        this.notice = '';
        this.#loadedAt = Date.now();
      } catch (error) {
        this.notice = error.message;
      } finally {
        this.#loading = null;
      }
    })();
    return this.#loading;
  }

  #authorization() { return { Authorization: `Bearer ${this.#account.token}` }; }

  async weights(oldest, newest) {
    const days = await this.#store.all('weights');
    return Object.fromEntries(days.filter(({ id }) => id >= oldest && id <= newest).map(({ id, weight }) => [id, weight]));
  }

  setWeight(day, weight) { return this.#store.write([{ table: 'weights', put: { id: day, weight } }]); }

  /** Úseky Polar neposiela. */
  async intervals() { return []; }

  async heartRate(id) {
    const heart = await this.#store.get('heart', id);
    return (heart?.bpm ?? []).map((bpm, i) => ({ seconds: i * heart.rate, bpm })).filter((point) => point.bpm > 0);
  }

  updateText(training, text) { return this.#change((training.activity ?? training.event).id, { description: text }); }
  setType(training, type) { return this.#change(training.activity.id, { type }); }
  rate(id, values) { return this.#change(id, values); }

  async #change(id, values) {
    const item = await this.#store.get('trainings', id);
    if (!item) throw new Error(tr('Rozpísaný tréning už neexistuje.'));
    await this.#store.write([{ table: 'trainings', put: { ...item, ...values } }]);
  }

  create({ planned, type, name, start, seconds, meters, text }) {
    const id = OWN + crypto.randomUUID();
    return this.#store.write([{ table: 'trainings', put: {
      id, external_id: id, planned: Boolean(planned), type, name, start_date_local: start, description: text,
      ...(seconds && { moving_time: seconds }), ...(meters && { distance: meters }),
    } }]);
  }

  markDone(training) { return this.#change(training.event.id, { planned: false }); }

  async remove(training) {
    if (training.own) await this.#store.write([{ table: 'trainings', remove: (training.activity ?? training.event).id }]);
  }

  /** Zruší prístup k účtu Polar. Tréningy v zariadení ostanú pre ďalšie prihlásenie. */
  revoke() { return ask(`/connect?user=${this.#account.user}`, { method: 'DELETE', headers: this.#authorization() }); }

  // MARK: Záloha

  async backup() {
    const [trainings, heart, weights] = await Promise.all(['trainings', 'heart', 'weights'].map((table) => this.#store.all(table)));
    return { trainings, heart, weights };
  }

  /** Doplní tréningy zo zálohy. Čo je už v zariadení zapísané, má prednosť. */
  async restore({ trainings, heart, weights }) {
    const list = (value, isValid) => (Array.isArray(value) ? value.filter((item) => typeof item?.id === 'string' && isValid(item)) : []);
    const mine = new Map((await this.#store.all('trainings')).map((item) => [item.id, item]));
    const weighed = new Set((await this.#store.all('weights')).map(({ id }) => id));
    const written = (item) => Object.fromEntries(['description', 'feel', 'icu_rpe'].filter((key) => item?.[key]).map((key) => [key, item[key]]));
    await this.#store.write([
      ...list(trainings, isTraining).map((item) => ({ table: 'trainings', put: { ...item, ...written(mine.get(item.id)) } })),
      ...list(heart, ({ rate, bpm }) => rate > 0 && Array.isArray(bpm) && bpm.every(Number.isFinite)).map((put) => ({ table: 'heart', put })),
      ...list(weights, ({ id, weight }) => /^\d{4}-\d{2}-\d{2}$/.test(id) && weight > 0 && !weighed.has(id)).map((put) => ({ table: 'weights', put })),
    ]);
  }
}

const isTraining = (item) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(item.start_date_local) && typeof item.type === 'string'
  && ['string', 'undefined'].includes(typeof item.description) && ['string', 'undefined'].includes(typeof item.name);

// MARK: Prevod z Polaru

/** Polar píše názvy polí raz s podčiarkovníkom, inde s pomlčkou. */
const field = (item, name) => item?.[name] ?? item?.[name.replaceAll('_', '-')];

/** `PT1H2M3.5S` na sekundy. */
export function secondsOf(duration) {
  const [, hours = 0, minutes = 0, seconds = 0] = /^PT(?:([\d.]+)H)?(?:([\d.]+)M)?(?:([\d.]+)S)?$/.exec(duration ?? '') ?? [];
  return Math.round(hours * 3600 + minutes * 60 + Number(seconds));
}

/** Druh podľa Polaru. Všeobecný tréning ostáva `Workout`, z ktorého je predvolene plávanie. */
function typeOf(exercise) {
  const sport = field(exercise, 'detailed_sport_info') || exercise.sport || '';
  if (/OPEN_?WATER/.test(sport)) return 'OpenWaterSwim';
  if (/SWIM/.test(sport)) return 'Swim';
  if (/STRENGTH|CORE|CIRCUIT|CROSS_?FIT|FUNCTIONAL/.test(sport)) return 'WeightTraining';
  if (/YOGA/.test(sport)) return 'Yoga';
  if (/PILATES/.test(sport)) return 'Pilates';
  if (/CYCLING|BIKING/.test(sport)) return 'Ride';
  if (/RUNNING|JOGGING/.test(sport)) return 'Run';
  if (/WALKING|HIKING/.test(sport)) return 'Walk';
  if (/ROWING/.test(sport)) return 'Rowing';
  return /^(OTHER(_INDOOR|_OUTDOOR)?)?$/.test(sport) ? 'Workout' : 'Other';
}

const NAMES = {
  Swim: 'Plávanie', OpenWaterSwim: 'Plávanie', WeightTraining: 'Gym', Yoga: 'Joga', Pilates: 'Pilates', Ride: 'Bicykel', Run: 'Beh',
  Walk: 'Chôdza', Rowing: 'Veslovanie', Workout: 'Tréning', Other: 'Kardio',
};

/** Tréning z Polaru v tvare, aký používa zvyšok appky; null, keď mu chýba deň alebo číslo. */
export function fromPolar(exercise) {
  const start = field(exercise, 'start_time');
  if (!exercise?.id || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(start ?? '')) return null;
  const id = `polar-${exercise.id}`;
  const type = typeOf(exercise);
  const beats = field(exercise, 'heart_rate');
  const limits = (field(exercise, 'heart_rate_zones') ?? []).map((zone) => field(zone, 'upper_limit')).filter(Number.isFinite);
  const samples = (exercise.samples ?? []).find((item) => String(field(item, 'sample_type')) === '0'); // 0 je tep
  const rate = Number(field(samples, 'recording_rate'));
  const training = {
    id, planned: false, type, name: tr(NAMES[type]), start_date_local: start.slice(0, 19), description: '',
    moving_time: secondsOf(exercise.duration), distance: Number(exercise.distance) || 0,
    average_heartrate: beats?.average, max_heartrate: beats?.maximum,
    ...(limits.length && { athlete_max_hr: Math.max(...limits) }), // vrch najvyššej zóny je maximálny tep
  };
  const bpm = String(samples?.data ?? '').split(',').map((value) => Number(value) || 0);
  return { training, heart: rate > 0 && bpm.length > 1 ? { id, rate, bpm } : null };
}
