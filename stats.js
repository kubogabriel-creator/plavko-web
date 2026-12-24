import { dayKey } from './dates.js';
import { tr } from './i18n.js';

export const GEAR = {
  pullBuoy: tr('Ruky s osmičkou'), paddles: tr('Packy'), smallPaddles: tr('Malé packy'),
  kickFins: tr('Nohy s plutvami'), kick: tr('Nohy bez plutiev'), snorkel: tr('Šnorchel'),
};

export function between(trainings, start, end) {
  const [first, last] = [dayKey(start), dayKey(end)];
  return trainings.filter((training) => !training.planned && training.day >= first && training.day <= last);
}

export function summarize(trainings) {
  const sum = { meters: 0, seconds: 0, count: trainings.length, swims: 0, parsedMeters: 0, strokes: {}, gear: {} };
  const add = (group, key, meters) => { if (meters) group[key] = (group[key] ?? 0) + meters; };
  for (const training of trainings) {
    sum.meters += training.meters;
    sum.seconds += training.activity?.moving_time ?? 0;
    if (training.kind === 'swim') sum.swims++;
    for (const set of training.workout?.sets ?? []) {
      sum.parsedMeters += set.meters;
      let kicked = 0;
      for (const share of set.shares) {
        add(sum.strokes, share.stroke, share.meters);
        if (share.kick) kicked += share.meters;
      }
      add(sum.gear, set.equipment.includes('fins') ? 'kickFins' : 'kick', kicked);
      for (const item of ['pullBuoy', 'paddles', 'smallPaddles', 'snorkel']) {
        if (set.equipment.includes(item)) add(sum.gear, item, set.meters);
      }
    }
  }
  return sum;
}

/** Súhrn obdobia, rovnaké obdobie vlani (prebiehajúce len po dnešok) a stĺpce grafu. */
export function analyze(trainings, period, today = new Date()) {
  const end = period.end > today && period.start <= today ? today : period.end;
  const volume = (start, stop) => between(trainings, start, stop).reduce((sum, t) => sum + t.meters, 0);
  const items = between(trainings, period.start, period.end);
  return {
    items,
    summary: summarize(items),
    lastYear: summarize(between(trainings, period.lastYear(period.start), period.lastYear(end))),
    running: end !== period.end,
    bars: period.bars.map((bar) => ({
      label: bar.label,
      meters: volume(bar.start, bar.end),
      lastYear: volume(period.lastYear(bar.start), period.lastYear(bar.end)),
    })),
  };
}

/** Roky, ktoré treba načítať pre obdobie aj s porovnaním. */
export function yearsOf(period) {
  const days = [period.start, period.end, period.lastYear(period.start), period.lastYear(period.end)];
  return [...new Set(days.map((day) => day.getFullYear()))].sort();
}

/** Tréningové časy zo zápisu: { '800 free': [{ day, best, count }] }; série s viacerými štýlmi vynechá. */
export function trainingTimes(trainings) {
  const result = {};
  for (const training of trainings.filter((t) => !t.planned)) {
    for (const set of training.workout?.sets ?? []) {
      if (!set.times.length || set.shares.length !== 1 || set.shares[0].kick) continue;
      const list = result[`${set.distance} ${set.shares[0].stroke}`] ??= [];
      list.push({ day: training.day, best: Math.min(...set.times), count: set.times.length });
    }
  }
  return result;
}

export const percent = (now, before) => (before ? Math.round((now / before - 1) * 100) : null);
