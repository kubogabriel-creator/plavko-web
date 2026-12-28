// Číta a zapisuje tréningy v Intervals.icu osobným API kľúčom.
import { parseGym } from './gym.js';
import { tr } from './i18n.js';
import { isRace, raceFrom } from './races.js';
import { isOnlyPool, parseWorkout } from './parser.js';

export class IntervalsError extends Error {
  constructor(message, { invalidKey = false } = {}) {
    super(message);
    this.invalidKey = invalidKey;
  }
}

const [SYNC_ID, SYNC_DAY] = ['plavko-sync', '2020-01-01']; // starý deň, aby poznámka nezavadzala v kalendári
const OWN = 'plavko-'; // external_id tréningov vytvorených v Plavku

export class IntervalsClient {
  #authorization;

  constructor(apiKey) {
    // Používateľské meno je doslova „API_KEY“, heslo je kľúč.
    this.#authorization = `Basic ${btoa(`API_KEY:${apiKey}`)}`;
  }

  /** `0` v ceste znamená majiteľa kľúča. */
  athlete() { return this.#request('athlete/0'); }

  /** Dátumy vo formáte `yyyy-MM-dd`, vrátane oboch krajných dní. */
  async trainings(oldest, newest) {
    const [activities, events] = await Promise.all([
      this.#request('athlete/0/activities', { query: { oldest, newest: `${newest}T23:59:59`, fields: FIELDS } }),
      this.#request('athlete/0/events', { query: { oldest, newest } }),
    ]);
    return mergeTrainings(activities, events.filter((e) => !e.category || e.category === 'WORKOUT'));
  }

  /** Preteky z kalendára Intervals.icu; Plavko ich odtiaľ už len raz prevezme. */
  async races(oldest, newest) {
    const events = await this.#request('athlete/0/events', { query: { oldest, newest, category: 'RACE_A,RACE_B,RACE_C' } });
    return events.filter(isRace).map(raceFrom).sort((a, b) => a.day.localeCompare(b.day));
  }

  /** Váha po dňoch: { '2026-12-24': 72.4 }. */
  async weights(oldest, newest) {
    const days = await this.#request('athlete/0/wellness', { query: { oldest, newest, fields: 'id,weight' } });
    return Object.fromEntries(days.filter((day) => day.weight > 0).map((day) => [day.id, day.weight]));
  }

  /** Poznámka, cez ktorú si Plavko prenáša údaje medzi zariadeniami. */
  async syncNote() {
    const events = await this.#request('athlete/0/events', { query: { oldest: SYNC_DAY, newest: SYNC_DAY, category: 'NOTE' } });
    return events.filter((event) => event.external_id === SYNC_ID || event.description?.includes('\nplavko:')).sort((a, b) => a.id - b.id)[0] ?? null;
  }

  saveSyncNote(id, description) {
    if (id) return this.#request(eventPath(id), { method: 'PUT', body: { description } });
    return this.#request('athlete/0/events', {
      method: 'POST',
      body: { category: 'NOTE', name: 'Plavko', start_date_local: `${SYNC_DAY}T00:00:00`, external_id: SYNC_ID, description },
    });
  }

  setWeight(day, weight) {
    return this.#request(`athlete/0/wellness/${encodeURIComponent(day)}`, { method: 'PUT', body: { weight } });
  }

  /** Úseky z hodiniek. */
  async intervals(id) {
    const activity = await this.#request(activityPath(id), { query: { intervals: 'true' } });
    return activity.icu_intervals ?? [];
  }

  async heartRate(id) {
    const streams = await this.#request(`${activityPath(id)}/streams.json`, { query: { types: 'time,heartrate' } });
    const time = streams.find((s) => s.type === 'time')?.data;
    const bpm = streams.find((s) => s.type === 'heartrate')?.data ?? [];
    return bpm.map((value, i) => ({ seconds: time?.[i] ?? i, bpm: value })).filter((point) => point.bpm > 0);
  }

  /**
   * Prepíše popis tréningu. Zmení sa len popis, a len ak ho medzitým neupravil niekto iný
   * (napríklad tréner priamo v Intervals.icu).
   */
  async updateText(training, text) {
    const path = training.planned ? eventPath(training.event.id) : activityPath(training.activity.id);
    const current = await this.#request(path);
    const known = (training.planned ? training.event : training.activity).description ?? '';
    if ((current.description ?? '').trim() !== known.trim()) {
      throw new IntervalsError(tr('Popis sa medzitým zmenil v Intervals.icu. Skopíruj si svoj text a otvor tréning znova.'));
    }
    await this.#request(path, { method: 'PUT', body: { description: text } });
  }

  /** Opraví druh hotového tréningu, napríklad na `Swim`. */
  setType(training, type) {
    return this.#request(activityPath(training.activity.id), { method: 'PUT', body: { type } });
  }

  /** Zapíše pocit (`feel` 1–5) alebo náročnosť (`icu_rpe` 1–10). */
  rate(id, values) { return this.#request(activityPath(id), { method: 'PUT', body: values }); }

  /** Vytvorí hotovú aktivitu, alebo tréning naplánovaný v kalendári. */
  async create({ planned, type, name, start, seconds, meters, text }) {
    const body = {
      type, name, start_date_local: start, description: text, external_id: OWN + crypto.randomUUID(),
      ...(seconds && { moving_time: seconds }),
      ...(meters && { distance: meters }),
    };
    if (planned) await this.#request('athlete/0/events', { method: 'POST', body: { ...body, category: 'WORKOUT' } });
    else {
      await this.#request('athlete/0/activities/manual', {
        method: 'POST', body: { ...body, ...(seconds && { elapsed_time: seconds }) },
      });
    }
  }

  /** Z naplánovaného tréningu spraví hotovú aktivitu. */
  markDone(training) { return this.#request(`${eventPath(training.event.id)}/mark-done`, { method: 'POST' }); }

  /** Zmazať sa dá len to, čo vzniklo v Plavku. */
  async remove(training) {
    if (!training.own) throw new IntervalsError(tr('Tento tréning nevznikol v Plavku, zmaž ho v Intervals.icu.'));
    const path = training.planned ? eventPath(training.event.id) : activityPath(training.activity.id);
    await this.#request(path, { method: 'DELETE' });
  }

  async #request(path, { query = {}, method = 'GET', body } = {}) {
    let response;
    try {
      const search = new URLSearchParams(query).toString();
      response = await fetch(`https://intervals.icu/api/v1/${path}${search && `?${search}`}`, {
        method,
        headers: {
          Authorization: this.#authorization, Accept: 'application/json',
          ...(body && { 'Content-Type': 'application/json' }),
        },
        body: body && JSON.stringify(body),
        cache: 'no-store',
        credentials: 'omit',
      });
    } catch {
      throw new IntervalsError(tr('Intervals.icu je nedostupný. Skontroluj internet a skús to znova.'));
    }
    if (response.status === 401 || response.status === 403) {
      throw new IntervalsError(
        method === 'GET'
          ? tr('Intervals.icu kľúč neprijal. Skontroluj, či je skopírovaný celý, alebo si vytvor nový.')
          : tr('Intervals.icu túto zmenu nepovolil.'), { invalidKey: method === 'GET' });
    }
    if (response.status === 429) throw new IntervalsError(tr('Priveľa požiadaviek na Intervals.icu. Skús to o chvíľu.'));
    if (!response.ok) throw new IntervalsError(tr('Intervals.icu odpovedal chybou {0}. Skús to neskôr.', response.status));
    if (method !== 'GET') return null;
    try {
      return await response.json();
    } catch {
      throw new IntervalsError(tr('Odpovedi z Intervals.icu Plavko nerozumie.'));
    }
  }
}

const FIELDS = [
  'id', 'start_date_local', 'type', 'name', 'description', 'distance', 'moving_time', 'elapsed_time', 'average_heartrate',
  'max_heartrate', 'athlete_max_hr', 'icu_rpe', 'feel', 'paired_event_id', 'external_id',
].join(',');

const activityPath = (id) => `activity/${encodeURIComponent(id)}`;
const eventPath = (id) => `athlete/0/events/${encodeURIComponent(id)}`;

const GYM = ['WeightTraining', 'Crossfit', 'Yoga', 'Pilates', 'HighIntensityIntervalTraining'];

const CARDIO_WORDS = /\b(kardio|cardio|bicyk|bike|cyklo|rotoped|spinning|beh|beha|bezeck|trenazer|veslovan|elipt|chodz|turistik|run\b|running|ride\b|cycling|walk|hike|rowing)/;
const GYM_WORDS = /\b(gym|posilnov|posilk|silov|strength|weights)/;

/** Druh podľa slov v popise; null, keď tam nie sú alebo je popis zápisom plávania. */
function kindFromText(text = '') {
  const plain = (line) => line.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const kindOfLine = (line) => (CARDIO_WORDS.test(plain(line)) ? 'cardio' : GYM_WORDS.test(plain(line)) ? 'gym' : null);
  const lines = text.split(/\r\n|\r|\n/);
  const kind = lines.map(kindOfLine).find(Boolean) ?? (parseGym(text).exercises.length ? 'gym' : null);
  // „bicykel 20 min“ pri sériách je len poznámka, tréning zostáva plávaním.
  const swims = kind && parseWorkout(lines.filter((line) => !kindOfLine(line)).join('\n')).meters >= 200;
  return swims ? null : kind;
}

/**
 * Predvolený druh je plávanie: hodinky často pošlú len všeobecný `Workout`.
 * Iný druh určí popis, alebo presný typ v Intervals.icu.
 */
function kindOf({ type, description }) {
  if (['Swim', 'OpenWaterSwim', 'Workout'].includes(type)) return kindFromText(description) ?? 'swim';
  return GYM.includes(type) ? 'gym' : 'cardio';
}

/** Záznam zo snímača (Polar); ručne zapísaný tréning nemá tep. */
export const isRecorded = (activity) => Boolean(activity && !activity.external_id?.startsWith(OWN)
  && activity.average_heartrate && activity.moving_time);

const TOLERANCE = 30 * 60; // o koľko sa môže ručne zadaný čas líšiť od záznamu

/** Začiatok a koniec v sekundách. Miestny čas sa berie ako UTC, aby ho neposunul letný čas. */
function span({ start_date_local: start, elapsed_time: elapsed, moving_time: moving }) {
  const from = Date.parse(`${start.slice(0, 19)}Z`) / 1000;
  return [from, from + (elapsed || moving || 0)];
}

/** Koniec tréningu `HH:mm`, alebo prázdny text, keď trvanie nepoznáme. */
export function endTime(activity) {
  const [from, to] = span(activity);
  return to > from ? new Date(to * 1000).toISOString().slice(11, 16) : '';
}

/**
 * K záznamom zo snímača nájde tréningy zapísané ručne v Plavku v rovnakom čase.
 * Je to ten istý tréning, preto sa ukáže raz a čas má zo záznamu.
 */
function pairManual(activities, kinds) {
  const pairs = new Map();
  const taken = new Set();
  const isSame = (recorded, manual) => {
    const [a, b] = [span(recorded), span(manual)];
    const general = recorded.type === 'Workout' && !recorded.description?.trim();
    return (general || kinds.get(recorded) === kinds.get(manual))
      && a[0] <= b[1] + TOLERANCE && b[0] <= a[1] + TOLERANCE;
  };
  const distance = (a, b) => Math.abs(span(a)[0] - span(b)[0]);
  for (const manual of activities.filter((item) => item.external_id?.startsWith(OWN))) {
    const [recorded] = activities.filter((item) => isRecorded(item) && !pairs.has(item) && isSame(item, manual))
      .sort((a, b) => distance(a, manual) - distance(b, manual));
    if (!recorded) continue;
    pairs.set(recorded, manual);
    taken.add(manual);
  }
  return { pairs, taken };
}

/** Spojí aktivity s plánom. Zápis sérií berie z aktivity, a ak je prázdny, z plánu. */
export function mergeTrainings(all, events) {
  const unused = [...events];
  // Rozbor popisu je pomalý, preto sa druh a deň každej položky určí len raz.
  const kinds = new Map([...all, ...events].map((item) => [item, kindOf(item)]));
  const { pairs, taken } = pairManual(all, kinds);
  const activities = all.filter((item) => !taken.has(item)).map((item) => {
    const manual = pairs.get(item);
    if (!manual) return item;
    const written = Boolean(item.description?.trim());
    const joined = {
      ...item, feel: item.feel ?? manual.feel, icu_rpe: item.icu_rpe ?? manual.icu_rpe,
      paired_event_id: item.paired_event_id ?? manual.paired_event_id,
    };
    kinds.set(joined, kinds.get(written ? item : manual));
    pairs.set(joined, manual);
    return joined;
  });
  const slots = new Map([...kinds].map(([item, kind]) => [item, item.start_date_local.slice(0, 10) + kind]));
  const perSlot = new Map();
  for (const activity of activities) perSlot.set(slots.get(activity), (perSlot.get(slots.get(activity)) ?? 0) + 1);

  const build = (activity, event) => {
    const main = activity ?? event;
    const manual = pairs.get(activity);
    const fromPlan = !manual && activity?.type === 'Workout' && !activity.description?.trim() && event;
    const kind = kinds.get(fromPlan ? event : main);
    const texts = [activity, manual, event].map((item) => item?.description?.trim()).filter(Boolean);
    const text = texts.find((item) => !isOnlyPool(item)) ?? texts[0] ?? ''; // samotný bazén nesmie skryť série z plánu
    const workout = kind === 'swim' && text ? parseWorkout(text) : null;
    // Popis má prednosť pred hodinkami, tie vzdialenosť často nepošlú.
    const distance = workout?.total || Math.round(manual?.distance || activity?.distance || 0);
    return {
      id: activity ? String(activity.id) : `event-${event.id}`,
      day: main.start_date_local.slice(0, 10),
      time: main.start_date_local.slice(11, 16),
      end: activity ? endTime(activity) : '',
      name: activity?.name || event?.name || tr('Tréning'),
      meters: kind === 'swim' ? distance : 0,
      planned: !activity,
      own: Boolean(main.external_id?.startsWith(OWN)),
      start: main.start_date_local, kind, text, workout, activity, event,
    };
  };

  const trainings = activities.map((activity) => {
    let index = unused.findIndex((event) => event.id === activity.paired_event_id);
    if (index < 0) {
      // Bez spárovania priradíme plán len vtedy, keď je v daný deň jednoznačný.
      const slot = slots.get(activity);
      const plans = unused.filter((event) => slots.get(event) === slot);
      if (plans.length === 1 && perSlot.get(slot) === 1) index = unused.indexOf(plans[0]);
    }
    return build(activity, index < 0 ? null : unused.splice(index, 1)[0]);
  });
  trainings.push(...unused.map((event) => build(null, event)));
  return trainings.sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
}
