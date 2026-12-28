// Číta voľný zápis tréningu z popisu v Intervals.icu.
import { tr } from './i18n.js';
import { getSettings } from './settings.js';

export const STROKES = { free: tr('kraul'), back: tr('znak'), breast: tr('prsia'), fly: tr('motýlik'), medley: tr('polohové') };
const EQUIPMENT = {
  fins: tr('plutvy'), paddles: tr('packy'), smallPaddles: tr('malé packy'), pullBuoy: tr('osmička'),
  snorkel: tr('šnorchel'), board: tr('doska'), raceSuit: tr('pretekárske plavky'),
};
const TAGS = {
  warmUp: tr('rozplávanie'), coolDown: tr('vyplávanie'), easy: tr('voľne'), drill: tr('technika'),
  racePace: tr('pretekové tempo'), fast: tr('rýchlo'),
};

const swim = (stroke) => ({ stroke, kick: false });
const kick = (stroke) => ({ stroke, kick: true });
const gear = (equipment) => ({ equipment });
const tag = (name) => ({ tag: name });

const SHORT = new Map(Object.entries({
  k: swim('free'), z: swim('back'), p: swim('breast'), m: swim('fly'), pp: swim('medley'), im: swim('medley'),
  kn: kick('free'), zn: kick('back'), pn: kick('breast'), mn: kick('fly'),
  r: tag('warmUp'), w: tag('coolDown'), free: swim('free'), back: swim('back'), fly: swim('fly'),
  fins: gear('fins'), kick: { word: 'kick' }, nohy: { word: 'kick' }, swim: { word: 'swim' },
  easy: tag('easy'), pace: tag('racePace'), rych: tag('fast'), fast: tag('fast'),
  male: { word: 'small' }, bez: {},
}));

const LONG = new Map(Object.entries({
  kraul: swim('free'), znak: swim('back'), prsia: swim('breast'), breast: swim('breast'),
  motyl: swim('fly'), motylik: swim('fly'), polohove: swim('medley'), polohovka: swim('medley'),
  vlnenie: kick('fly'),
  plutvy: gear('fins'), plutvami: gear('fins'), packy: gear('paddles'), packami: gear('paddles'),
  lopatky: gear('paddles'), paddles: gear('paddles'), osmicka: gear('pullBuoy'), osmicky: gear('pullBuoy'),
  osmickou: gear('pullBuoy'), pullbuoy: gear('pullBuoy'), snorchel: gear('snorkel'), snorkel: gear('snorkel'),
  doska: gear('board'), doskou: gear('board'), suited: gear('raceSuit'),
  drill: tag('drill'), technika: tag('drill'), volne: tag('easy'), lahko: tag('easy'), rychlo: tag('fast'),
  rozplavanie: tag('warmUp'), vyplavanie: tag('coolDown'),
}));

const HEADER_WORDS = [
  'pondelok', 'utorok', 'streda', 'stvrtok', 'piatok', 'sobota', 'nedela',
  'rano', 'doobeda', 'poobede', 'vecer', 'manana', 'tarde', 'morning', 'afternoon', 'evening',
];

export function parseWorkout(text) {
  const result = { poolLength: getSettings().pool, declaredMeters: null, lines: [] };
  const groups = [];            // násobky otvorených zátvoriek `3x (`
  let blockRounds = 1;          // násobok po riadku `X2`
  let blockHasSets = false;
  let blockEquipment = [];

  for (const rawLine of text.split(/\r\n|\r|\n/)) {
    const source = rawLine.trim();
    let line = normalize(source);

    // Blok `X2` platí po koniec zápisu alebo po prázdny riadok za sériami.
    if (!line) {
      if (blockHasSets) { blockRounds = 1; blockHasSets = false; blockEquipment = []; }
      continue;
    }

    const total = parseTotal(line);
    if (total) {
      result.declaredMeters = total;
      continue;
    }

    const header = parseHeader(line);
    if (header) {
      if (header.pool) result.poolLength = header.pool;
      if (header.meters) result.declaredMeters = header.meters;
      if (!header.rest) continue;
      line = header.rest;
    }

    const repeat = line.match(/^(?:x\s*(\d+)|(\d+)\s*x)(?:\s+(.*))?$/i);
    if (repeat && !/^[\d(]/.test(repeat[3] ?? '')) {
      blockRounds = Math.max(Number(repeat[1] ?? repeat[2]), 1);
      blockHasSets = false;
      blockEquipment = readDetails(repeat[3] ?? '').equipment;
      continue;
    }

    const pieces = splitLine(line, groups.length > 0);
    const single = pieces.filter((piece) => piece.text).length === 1;
    for (const piece of pieces) {
      if (piece.open) groups.push(piece.open);
      if (piece.close) groups.pop();
      if (!piece.text) continue;
      const rounds = groups.reduce((a, b) => a * b, blockRounds);
      const set = parseSet(piece.text, source, rounds);
      if (set) {
        for (const item of blockEquipment) if (!set.equipment.includes(item)) set.equipment.push(item);
        result.lines.push({ set });
        blockHasSets = true;
      } else {
        result.lines.push({ note: single ? source : piece.text });
      }
    }
  }

  result.sets = result.lines.flatMap((line) => line.set ?? []);
  result.meters = result.sets.reduce((sum, set) => sum + set.meters, 0);
  if (!result.sets.length && !result.declaredMeters) {
    // Bez sérií stačí zmienka vo vete, napríklad „dnes 5 km v pohode“.
    const mention = normalize(text).match(/(?<![\d.,])(\d{1,2}(?:[.,]\d{1,3})?)\s*km\b/i);
    if (mention) result.declaredMeters = Math.round(Number(mention[1].replace(',', '.')) * 1000);
  }
  /** Vzdialenosť tréningu: napísaná v popise, inak súčet sérií. */
  result.total = result.declaredMeters ?? result.meters;
  result.matchesDeclared = !result.sets.length || result.total === result.meters;
  return result;
}

/** Ako Plavko riadok pochopil, napríklad „12 × 75 m kraul, packy, prestávka 0:15“. */
export function describeSet(set) {
  const dose = set.repetitions > 1 ? `${set.repetitions} × ${set.distance} m` : `${set.distance} m`;
  const strokes = set.shares.map((s) => STROKES[s.stroke] + (s.kick ? ` ${tr('nohy')}` : '')).join(' + ');
  const parts = [`${dose} ${strokes}`];
  parts.push(...set.equipment.map((item) => EQUIPMENT[item]), ...set.tags.map((item) => TAGS[item]));
  if (set.breathing.length) parts.push(tr('dýchanie {0}', set.breathing.join('-')));
  if (set.sendOff !== null) parts.push(tr('štart každých {0}', formatDuration(set.sendOff)));
  if (set.rest !== null) parts.push(tr('prestávka {0}', formatDuration(set.rest)));
  if (set.times.length) parts.push(tr('časy {0}', set.times.map(formatDuration).join(', ')));
  return set.rounds > 1 ? `${set.rounds}× (${parts.join(', ')})` : parts.join(', ');
}

export function formatDuration(value) {
  const seconds = Math.floor(value);
  const pad = (n) => String(n).padStart(2, '0');
  const h = Math.floor(seconds / 3600);
  const m = Math.floor(seconds / 60) % 60;
  return h ? `${h}:${pad(m)}:${pad(seconds % 60)}` : `${m}:${pad(seconds % 60)}`;
}

/** Riadok s celkovou vzdialenosťou: „7,4“, „5 km“, „spolu 6200 m“. */
function parseTotal(line) {
  const match = line.match(/^(spolu|celkom|celkovo|dokopy|total)?\s*[:=]?\s*(\d{1,5}(?:[.,]\d{1,3})?)\s*(km|m)?$/i);
  if (!match) return null;
  const [, word, digits, unit] = match;
  const value = Number(digits.replace(',', '.'));
  if (unit?.toLowerCase() === 'km' || (!unit && (/[.,]/.test(digits) || (word && value < 100)))) {
    return value < 100 ? Math.round(value * 1000) : null;
  }
  return word ? Math.round(value) : null; // samotné „400“ je séria
}

function parseHeader(line) {
  let pool = null;
  const rest = line.replace(/\bp(25|50)\b|\b(25|50)\s*m?\s*(?:pool|bazen)\b/i, (_, a, b) => {
    pool = Number(a ?? b);
    return ' ';
  });
  const words = rest.split(' ').filter(Boolean);
  let isHeader = pool !== null;
  if (words[0]?.length >= 4 && closest(words[0].toLowerCase(), HEADER_WORDS)) {
    words.shift();
    isHeader = true;
  }
  if (!isHeader) return null;
  if (words.length === 1 && /^\d+$/.test(words[0]) && Number(words[0]) >= 1000) {
    return { pool, meters: Number(words[0]), rest: '' };
  }
  return { pool, meters: null, rest: words.join(' ') };
}

const SET_START = /^(?:(\d{1,3})\s*[x*]\s*)?(\d{2,5})(?![\d'.,:])\s?([a-z]*)/i;
const GROUP_START = /^(?:(\d{1,3})\s*[x*]\s*|(\d)\s*)?\(/i; // „400 (100K+100Z)“ je séria, nie násobok

/**
 * Rozdelí riadok na série a zátvorky: „2x(300K + 2x150K)“ je otvorenie ×2, dve série a zatvorenie.
 * Rozpis jednej série („100 25K+75Z“, „4x100 (50K 50Z)“) nechá pohromade.
 */
function splitLine(input, insideGroup) {
  // „(300K + 200Z) x2“ je to isté ako „2x(300K + 200Z)“.
  const line = input.replace(/^\(([^()]*(?:\([^()]*\)[^()]*)*)\)\s*x\s*(\d{1,3})$/i, '$2x($1)');
  const pieces = [];
  let depth = insideGroup ? 1 : 0; // zátvorky s násobkom
  let inner = 0;                   // zátvorky vnútri jednej série
  let text = '';
  const flush = () => {
    const trimmed = text.replace(/^[\s+,;]+|[\s+,;]+$/g, '');
    if (trimmed) pieces.push({ text: trimmed });
    text = '';
  };
  for (let i = 0; i < line.length;) {
    const rest = line.slice(i);
    const boundary = !text.trim() || /[\s+,;]$/.test(text);
    if (!inner && boundary) {
      const group = rest.match(GROUP_START);
      if (group && (!text.trim() || ((group[1] ?? group[2]) && /[+,;]\s*$/.test(text)))) {
        flush();
        pieces.push({ open: Math.max(Number(group[1] ?? group[2] ?? 1), 1) });
        depth++;
        i += group[0].length;
        continue;
      }
      const next = rest.match(SET_START);
      if (next && text.trim() && (startsNewSet(text, next, depth > 0)
        || (depth && /^[\d ]+$/.test(text) && /^[\d ]+(?:[+,;)]|$)/.test(rest)))) flush();
      if (next) {
        // Celé číslo naraz, aby sa „150“ nečítalo znova ako „50“.
        const head = next[0].slice(0, next[0].length - next[3].length);
        text += head;
        i += head.length;
        continue;
      }
    }
    const char = line[i++];
    if (char === '(') inner++;
    if (char === ')') {
      if (inner) inner--;
      else {
        flush();
        if (depth) { pieces.push({ close: true }); depth--; }
        continue;
      }
    }
    text += char;
  }
  flush();
  return pieces;
}

/** Je `next` ďalšia séria, alebo len rozpis série v `before`? */
function startsNewSet(before, next, insideGroup) {
  const head = before.trim().match(SET_START);
  if (!head) return /[+,;]\s*$/.test(before);
  const separator = before.match(/[+,;]?\s*$/)[0].trim();
  const amount = Number(next[1] ?? 1) * Number(next[2]);
  const distance = Number(head[2]);
  const total = Number(head[1] ?? 1) * distance;
  const body = before.trim().slice(head[0].length - head[3].length);
  const numbers = amounts(separator === '+' ? body.split(',').at(-1) : body);
  const sum = numbers.reduce((a, b) => a + b, 0);

  if (separator === '+') {
    if (!sum) return true;                                   // 300K + 200Z
    if (sum + amount === distance || sum + amount === total) return false; // 100 25K+75Z
    const complete = numbers.length > 1 && distance % sum === 0;
    return complete || total % (sum + amount) !== 0;         // 100 50K 50Z + 200
  }
  if (separator) return Boolean((next[1] || meaningOf(next[3])?.stroke) && !sum && meaningOf(head[3])?.stroke);
  // Bez oddeľovača len v zátvorke: „2x(300K 2x150K)“, „3x(100K 100Z)“, „2x(200 100)“.
  if (!insideGroup || sum) return false;
  return Boolean(next[1] || (meaningOf(head[3])?.stroke && meaningOf(next[3])?.stroke));
}

/** Metre napísané v rozpise série, bez časov, intervalov a „po 50“. */
function amounts(text) {
  const clean = text.replace(/[/@']\s*i?\s*'?\d+(?:[:']\d+)?|\d+[:']\d+(?:[.,]\d+)?|\bpo\s*\d+/gi, ' ');
  return [...clean.matchAll(/(?:\b(\d{1,3})\s*[x*]\s*)?\b(\d{2,5})(?!\d)/gi)].map(([, n, m]) => Number(n ?? 1) * Number(m));
}

function meaningOf(word) {
  const key = word.toLowerCase();
  return SHORT.get(key) ?? LONG.get(closest(key, [...LONG.keys()].sort()));
}

/** Zostala v rozpise vzdialenosť, ktorá do série nepatrí a neráta sa? */
function leavesOutMeters(body, total) {
  if (/\d\s*x\s*\(/i.test(body)) return true;
  return [...body.matchAll(/\b(\d{1,3})\s*[x*]\s*(\d{2,5})|\b(\d{2,5})(?=[a-z])/gi)]
    .some(([, n, m, plain]) => (plain ? Number(plain) > total : total % (Number(n) * Number(m)) !== 0));
}

function parseSet(line, source, rounds) {
  let repetitions = 1;
  let match = line.match(/^(\d{1,3})\s*[x*]\s*(\d{2,5})/i);
  let distance;
  if (match) {
    [repetitions, distance] = [Number(match[1]), Number(match[2])];
  } else {
    match = line.match(/^(\d{2,5})(?![\d'.,:])/);
    if (!match) return null;
    distance = Number(match[1]);
  }
  if (!repetitions || distance < 10 || distance % 5) return null;

  const body = line.slice(match[0].length);
  const { marks, kicksWholeLine, swims, ambiguousMeter, ...details } = readDetails(body);
  const meters = repetitions * distance * rounds;
  const { shares, estimated } = strokeShares(
    { marks, kicksWholeLine, swims, ambiguousMeter, tags: details.tags }, repetitions, distance);
  return {
    source, repetitions, distance, rounds, meters, ...details, needsReview: estimated,
    leftOut: leavesOutMeters(body, repetitions * distance),
    shares: shares.map(({ stroke, kick, fraction }) => ({ stroke, kick, meters: fraction * meters })),
  };
}

/** Zvyšok riadku za vzdialenosťou: štýly, pomôcky, intervaly, časy. */
function readDetails(input) {
  const out = {
    marks: [], equipment: [], tags: [], sendOff: null, rest: null, times: [], breathing: [],
    kicksWholeLine: false, swims: false, ambiguousMeter: false,
  };
  let text = input;
  const take = (regex, use) => {
    text = text.replace(regex, (...args) => { use(...args); return ' '; });
  };
  const clock = (minutes, seconds) => Number(minutes) * 60 + Number(seconds);

  // Poradie je dôležité: 3'5'7'9' je dýchanie, 1'30 je štart, 4:41 je dosiahnutý čas.
  take(/\b\d{1,2}'(?:\d{1,2}')+/g, (all) => out.breathing.push(...all.split("'").filter(Boolean).map(Number)));
  take(/\/\s*i\s*(\d+)(?:[:'](\d{2}))?/gi, (_, a, b) => {
    // „/i 1“ je minúta, „/i 15“ sú sekundy.
    out.rest = b ? clock(a, b) : Number(a) <= 5 ? Number(a) * 60 : Number(a);
  });
  take(/(?:\/|@|\bna\s)\s*(\d+)[:'](\d{2})/gi, (_, a, b) => { out.sendOff = clock(a, b); });
  take(/(?:\/|@)\s*'?(\d+)/g, (_, a) => { out.sendOff = Number(a); });
  take(/\b(\d{1,2})'(\d{2})\b/g, (_, a, b) => { out.sendOff = clock(a, b); });
  take(/'(\d{2,3})\b/g, (_, a) => { out.sendOff = Number(a); });
  take(/\b(\d{1,2}):(\d{2})(?:[.,](\d{1,2}))?/g, (_, a, b, c) => {
    out.times.push(clock(a, b) + (c ? Number(`0.${c}`) : 0));
  });

  let small = false;
  const add = (list, item) => { if (!list.includes(item)) list.push(item); };
  for (const token of text.matchAll(/(\d+)?\s?(?:x\s?)?([A-Za-z]+)(\d+)?/g)) {
    const [all, number, raw, suffix] = token;
    const word = raw.toLowerCase();
    // Medzera medzi číslom a slovom („25 25 motyl“) nehovorí, koľko sa čím plávalo.
    const amount = number && !all.includes(' ') ? Number(number) : null;
    // 25m sú metre, 25M je motýlik.
    if (raw === 'm' && (number || token.index === 0)) { out.ambiguousMeter = true; continue; }
    if (word === 'k' && suffix) {
      out.breathing.push(Number(suffix));
      out.marks.push({ amount, stroke: 'free', kick: false, breathing: true });
      continue;
    }
    const meaning = meaningOf(word);
    if (!meaning) continue;
    if (meaning.stroke) out.marks.push({ amount, stroke: meaning.stroke, kick: meaning.kick });
    if (meaning.word === 'kick') out.kicksWholeLine = true;
    if (meaning.word === 'swim') out.swims = true;
    if (meaning.word === 'small') small = true;
    if (meaning.equipment) {
      add(out.equipment, meaning.equipment === 'paddles' && small ? 'smallPaddles' : meaning.equipment);
    }
    if (meaning.tag) add(out.tags, meaning.tag);
  }
  return out;
}

/** Podiely štýlov; `estimated` je pravda, keď ich zápis neurčuje jednoznačne. */
function strokeShares({ marks, kicksWholeLine, swims, ambiguousMeter, tags }, repetitions, distance) {
  const mixesKick = kicksWholeLine && (swims || tags.includes('drill'));
  if (!marks.length) {
    if (mixesKick) {
      return {
        shares: [{ stroke: 'free', kick: true, fraction: 0.5 }, { stroke: 'free', kick: false, fraction: 0.5 }],
        estimated: true,
      };
    }
    return { shares: [{ stroke: 'free', kick: kicksWholeLine, fraction: 1 }], estimated: ambiguousMeter };
  }

  const merge = (parts) => {
    const shares = [];
    for (const { mark, fraction } of parts) {
      const isKick = mark.kick || (kicksWholeLine && !swims);
      const same = shares.find((s) => s.stroke === mark.stroke && s.kick === isKick);
      if (same) same.fraction += fraction;
      else shares.push({ stroke: mark.stroke, kick: isKick, fraction });
    }
    return shares;
  };

  // 100M 25K … sú metre, 4k 1z … sú počty opakovaní; musia sa zmestiť do série.
  const counted = marks.filter((mark) => mark.amount !== null);
  const sum = counted.reduce((acc, mark) => acc + mark.amount, 0);
  const total = counted.every((mark) => mark.amount >= 15) ? repetitions * distance : repetitions;
  if (sum > 0 && total % sum === 0) {
    return {
      shares: merge(counted.map((mark) => ({ mark, fraction: mark.amount / sum }))),
      estimated: counted.length < marks.filter((mark) => !mark.breathing).length,
    };
  }

  // Bez použiteľných čísel: každý štýl rovnakým dielom.
  const unique = marks.filter((mark, i) =>
    marks.findIndex((other) => other.stroke === mark.stroke && other.kick === mark.kick) === i);
  return {
    shares: merge(unique.map((mark) => ({ mark, fraction: 1 / unique.length }))),
    estimated: unique.length > 1 || mixesKick,
  };
}

/** Odstráni diakritiku a zjednotí apostrofy; veľkosť písmen necháva. */
function normalize(text) {
  return text.normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[’‘′`´]/g, "'").replace(/…|\.{2,}/g, ' ').replace(/×/g, 'x')
    .replace(/[[{]/g, '(').replace(/[\]}]/g, ')')
    .replace(/\s+/g, ' ').trim();
}

/** Slovo zo zoznamu s toleranciou na preklepy: 1 chyba od 5 písmen, 2 chyby od 6. */
function closest(word, candidates) {
  if (candidates.includes(word)) return word;
  let best = null;
  let bestDistance = Infinity;
  for (const candidate of candidates) {
    const length = Math.min(word.length, candidate.length);
    const allowed = length >= 6 ? 2 : length >= 5 ? 1 : 0;
    if (!allowed || Math.abs(word.length - candidate.length) > allowed) continue;
    const distance = editDistance(word, candidate);
    if (distance <= allowed && distance < bestDistance) [best, bestDistance] = [candidate, distance];
  }
  return best;
}

function editDistance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}
