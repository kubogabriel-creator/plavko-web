// Číta dáta z Intervals.icu osobným API kľúčom. Nič nezapisuje.
import { parseWorkout } from './parser.js';

export class IntervalsError extends Error {
  constructor(message, { invalidKey = false } = {}) {
    super(message);
    this.invalidKey = invalidKey;
  }
}

export class IntervalsClient {
  #authorization;

  constructor(apiKey) {
    // Používateľské meno je doslova „API_KEY“, heslo je kľúč.
    this.#authorization = `Basic ${btoa(`API_KEY:${apiKey}`)}`;
  }

  /** `0` v ceste znamená majiteľa kľúča. */
  athlete() { return this.#get('athlete/0'); }

  /** Dátumy vo formáte `yyyy-MM-dd`, vrátane oboch krajných dní. */
  async trainings(oldest, newest) {
    const [activities, events] = await Promise.all([
      this.#get('athlete/0/activities', { oldest, newest: `${newest}T23:59:59` }),
      this.#get('athlete/0/events', { oldest, newest }),
    ]);
    return mergeTrainings(activities, events.filter((e) => !e.category || e.category === 'WORKOUT'));
  }

  /** Úseky z hodiniek. */
  async intervals(id) {
    const activity = await this.#get(`activity/${encodeURIComponent(id)}`, { intervals: 'true' });
    return activity.icu_intervals ?? [];
  }

  async heartRate(id) {
    const streams = await this.#get(`activity/${encodeURIComponent(id)}/streams.json`, { types: 'time,heartrate' });
    const time = streams.find((s) => s.type === 'time')?.data;
    const bpm = streams.find((s) => s.type === 'heartrate')?.data ?? [];
    return bpm.map((value, i) => ({ seconds: time?.[i] ?? i, bpm: value })).filter((point) => point.bpm > 0);
  }

  async #get(path, query = {}) {
    let response;
    try {
      response = await fetch(`https://intervals.icu/api/v1/${path}?${new URLSearchParams(query)}`, {
        headers: { Authorization: this.#authorization, Accept: 'application/json' },
        cache: 'no-store',
        credentials: 'omit',
      });
    } catch {
      throw new IntervalsError('Intervals.icu je nedostupný. Skontroluj internet a skús to znova.');
    }
    if (response.status === 401 || response.status === 403) {
      throw new IntervalsError(
        'Intervals.icu kľúč neprijal. Skontroluj, či je skopírovaný celý, alebo si vytvor nový.', { invalidKey: true });
    }
    if (response.status === 429) throw new IntervalsError('Priveľa požiadaviek na Intervals.icu. Skús to o chvíľu.');
    if (!response.ok) throw new IntervalsError(`Intervals.icu odpovedal chybou ${response.status}. Skús to neskôr.`);
    try {
      return await response.json();
    } catch {
      throw new IntervalsError('Odpovedi z Intervals.icu Plavko nerozumie.');
    }
  }
}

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
      start: main.start_date_local, kind, text, workout, activity,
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
