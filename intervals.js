// Číta a zapisuje tréningy v Intervals.icu osobným API kľúčom.
import { parseWorkout } from './parser.js';

export class IntervalsError extends Error {
  constructor(message, { invalidKey = false } = {}) {
    super(message);
    this.invalidKey = invalidKey;
  }
}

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
      throw new IntervalsError('Popis sa medzitým zmenil v Intervals.icu. Skopíruj si svoj text a otvor tréning znova.');
    }
    await this.#request(path, { method: 'PUT', body: { description: text } });
  }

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
    if (!training.own) throw new IntervalsError('Tento tréning nevznikol v Plavku, zmaž ho v Intervals.icu.');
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
      throw new IntervalsError('Intervals.icu je nedostupný. Skontroluj internet a skús to znova.');
    }
    if (response.status === 401 || response.status === 403) {
      throw new IntervalsError(
        method === 'GET'
          ? 'Intervals.icu kľúč neprijal. Skontroluj, či je skopírovaný celý, alebo si vytvor nový.'
          : 'Intervals.icu túto zmenu nepovolil.', { invalidKey: method === 'GET' });
    }
    if (response.status === 429) throw new IntervalsError('Priveľa požiadaviek na Intervals.icu. Skús to o chvíľu.');
    if (!response.ok) throw new IntervalsError(`Intervals.icu odpovedal chybou ${response.status}. Skús to neskôr.`);
    if (method !== 'GET') return null;
    try {
      return await response.json();
    } catch {
      throw new IntervalsError('Odpovedi z Intervals.icu Plavko nerozumie.');
    }
  }
}

const FIELDS = [
  'id', 'start_date_local', 'type', 'name', 'description', 'distance', 'moving_time', 'average_heartrate',
  'max_heartrate', 'icu_hr_zone_times', 'icu_rpe', 'feel', 'paired_event_id', 'external_id',
].join(',');

const activityPath = (id) => `activity/${encodeURIComponent(id)}`;
const eventPath = (id) => `athlete/0/events/${encodeURIComponent(id)}`;

const GYM = ['WeightTraining', 'Workout', 'Crossfit', 'Yoga', 'Pilates', 'HighIntensityIntervalTraining'];

function kindOf(type) {
  if (type === 'Swim' || type === 'OpenWaterSwim') return 'swim';
  return GYM.includes(type) ? 'gym' : 'cardio';
}

/** Spojí aktivity s plánom. Zápis sérií berie z aktivity, a ak je prázdny, z plánu. */
export function mergeTrainings(activities, events) {
  const unused = [...events];
  const slot = (item) => item.start_date_local.slice(0, 10) + kindOf(item.type);

  const build = (activity, event) => {
    const main = activity ?? event;
    const kind = kindOf(main.type);
    const text = activity?.description?.trim() || event?.description?.trim() || '';
    const workout = kind === 'swim' && text ? parseWorkout(text) : null;
    const distance = activity?.distance > 0 ? Math.round(activity.distance) : workout?.meters ?? 0;
    return {
      id: activity ? String(activity.id) : `event-${event.id}`,
      day: main.start_date_local.slice(0, 10),
      time: main.start_date_local.slice(11, 16),
      name: activity?.name || event?.name || 'Tréning',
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
      const plans = unused.filter((event) => slot(event) === slot(activity));
      const sameDay = activities.filter((other) => slot(other) === slot(activity));
      if (plans.length === 1 && sameDay.length === 1) index = unused.indexOf(plans[0]);
    }
    return build(activity, index < 0 ? null : unused.splice(index, 1)[0]);
  });
  trainings.push(...unused.map((event) => build(null, event)));
  return trainings.sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
}
