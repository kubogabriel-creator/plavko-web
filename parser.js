// Číta voľný zápis tréningu z popisu v Intervals.icu.
import { tr } from './i18n.js';
import { getSettings } from './settings.js';

export const STROKES = { free: tr('kraul'), back: tr('znak'), breast: tr('prsia'), fly: tr('motýlik'), medley: tr('polohové') };
const swim = (stroke) => ({ stroke, kick: false });
const kick = (stroke) => ({ stroke, kick: true });
const gear = (equipment) => ({ equipment });
const tag = (name) => ({ tag: name });

const SHORT = new Map(Object.entries({
  k: swim('free'), z: swim('back'), p: swim('breast'), m: swim('fly'), pp: swim('medley'), im: swim('medley'),
  kn: kick('free'), zn: kick('back'), pn: kick('breast'), mn: kick('fly'),
  r: tag('warmUp'), w: tag('coolDown'), free: swim('free'), back: swim('back'), fly: swim('fly'),
  fins: gear('fins'), kick: { word: 'kick' }, nohy: { word: 'kick' },
  sculling: {}, polo: {}, suchacky: tag('drill'), paze: {}, pazami: {}, ruky: {}, rukami: {}, swim: { word: 'swim' },
  easy: tag('easy'), pace: tag('racePace'), rych: tag('fast'), fast: tag('fast'),
  male: { word: 'small' }, bez: {},
  tc: tag('drill'), dps: {}, // dps = čo najdlhší záber
}));

const LONG = new Map(Object.entries({
  kraul: swim('free'), znak: swim('back'), prsia: swim('breast'), breast: swim('breast'),
  motyl: swim('fly'), motylik: swim('fly'), polohove: swim('medley'), polohovka: swim('medley'),
  vlnenie: kick('fly'),
  plutvy: gear('fins'), plutvami: gear('fins'), packy: gear('paddles'), packami: gear('paddles'),
  lopatky: gear('paddles'), paddles: gear('paddles'), osmicka: gear('pullBuoy'), osmicky: gear('pullBuoy'),
  osmickou: gear('pullBuoy'), pullbuoy: gear('pullBuoy'), snorchel: gear('snorkel'), snorkel: gear('snorkel'),
  guma: gear('band'), gumou: gear('band'), gumy: gear('band'), gumicka: gear('band'), gumickou: gear('band'),
  doska: gear('board'), doskou: gear('board'), suited: gear('raceSuit'), suit: gear('raceSuit'),
  drill: tag('drill'), technika: tag('drill'), volne: tag('easy'), lahko: tag('easy'), rychlo: tag('fast'),
  rozplavanie: tag('warmUp'), vyplavanie: tag('coolDown'),
}));

/** Skratky, ktoré sa pri zobrazení vypíšu celé; všetko ostatné ostáva, ako to človek napísal. */
const NAMES = {
  k: STROKES.free, z: STROKES.back, p: STROKES.breast, m: STROKES.fly, pp: STROKES.medley, im: STROKES.medley,
  kn: `${STROKES.free} ${tr('nohy')}`, zn: `${STROKES.back} ${tr('nohy')}`, pn: `${STROKES.breast} ${tr('nohy')}`,
  mn: `${STROKES.fly} ${tr('nohy')}`, r: tr('rozplávanie'), w: tr('vyplávanie'), tc: tr('technika'),
};
const UNITS = ['s', 'sek', 'min', 'x', 'kg'];

const HEADER_WORDS = [
  'pondelok', 'utorok', 'streda', 'stvrtok', 'piatok', 'sobota', 'nedela',
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  'rano', 'doobeda', 'poobede', 'vecer', 'manana', 'tarde', 'morning', 'afternoon', 'evening',
];

export function parseWorkout(text) {
  const result = { poolLength: getSettings().pool, poolNamed: false, declaredMeters: null, lines: [] };
  const groups = [];            // otvorené zátvorky `3x (`: násobok a série v nich
  let blockRounds = 1;          // násobok po riadku `X2`
  let blockHasSets = false;
  let blockEquipment = [];

  let previous = [];            // série predošlého riadku

  for (const rawLine of joinBroken(text.split(/\r\n|\r|\n/))) {
    const source = rawLine.trim();
    // Každý riadok sa ukáže, aj keď sa z neho nič neráta.
    const info = (text) => result.lines.push({ text, source, sets: [], unread: false });
    let line = normalize(source);

    // Blok `X2` platí po koniec zápisu alebo po prázdny riadok za sériami.
    if (!line) {
      if (blockHasSets) { blockRounds = 1; blockHasSets = false; blockEquipment = []; }
      continue;
    }

    const total = parseTotal(line);
    if (total) {
      result.declaredMeters = total;
      info(source);
      continue;
    }

    // „600(100K+100Z)   6,5 km“: súčet tréningu na konci riadku.
    const atEnd = line.match(/\s(\d{1,2}[.,]\d{1,3})\s*km$/i);
    if (atEnd) {
      result.declaredMeters = Math.round(Number(atEnd[1].replace(',', '.')) * 1000);
      line = line.slice(0, atEnd.index).trim();
    }

    // „18.6. 15:30 - 25m“, „8:45 - swim“: dátum alebo čas, nie séria.
    if (/^(?:\d{1,2}\.\s?\d{1,2}\.(?!\d)|\d{1,2}:\d{2}(?!\d))/.test(line)) {
      const pool = line.match(/\b(25|50)\s*m\b/i);
      if (pool) Object.assign(result, { poolLength: Number(pool[1]), poolNamed: true });
      info(source);
      continue;
    }

    const header = parseHeader(line);
    if (header) {
      if (header.pool) Object.assign(result, { poolLength: header.pool, poolNamed: true });
      if (header.meters) result.declaredMeters = header.meters;
      if (!header.rest) { info(source); continue; }
      line = header.rest;
    }

    const repeat = line.match(/^(?:x\s*(\d+)|(\d+)\s*x)(?:\s+(.*))?$/i);
    if (repeat && !/^[\d(]/.test(repeat[3] ?? '')) {
      blockRounds = Math.max(Number(repeat[1] ?? repeat[2]), 1);
      blockHasSets = false;
      blockEquipment = readDetails(repeat[3] ?? '').equipment;
      info(source);
      continue;
    }

    const sets = [];
    let unread = false;
    let target = line.startsWith('+') ? previous : null; // komu patria pomôcky bez série
    for (const piece of splitLine(line, groups.length > 0)) {
      if (piece.open) groups.push({ rounds: piece.open, sets: [] });
      if (piece.close) target = groups.pop()?.sets ?? null;
      if (!piece.text) continue;
      const set = parseSet(piece.text, groups.reduce((product, group) => product * group.rounds, blockRounds));
      if (!set) {
        // „3x(…) + plutvy“ alebo riadok „+ packy osmička“ platí pre série pred ním.
        const { equipment, tags } = readDetails(piece.text);
        if (target) for (const done of target) addTo(done.equipment, equipment);
        else if (/\d{2}/.test(piece.text) || !(equipment.length || tags.length)) unread = true;
        continue;
      }
      addTo(set.equipment, blockEquipment);
      sets.push(set);
      for (const group of groups) group.sets.push(set);
      target = null;
      blockHasSets = true;
      if (set.leftOut) unread = true;
    }
    if (sets.length) previous = sets;
    result.lines.push({ text: sets.length ? spellOut(source) : source, source, sets, unread });
  }

  result.sets = result.lines.flatMap((line) => line.sets);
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

const POOL_NAME = /\bp(?:25|50)\b|\b(?:25|50)\s*m?\s*(?:pool|baz(?:e\u0301?|é)n)/i;
const DATED_POOL = /^(\s*(?:\d{1,2}\.\s?\d{1,2}\.(?!\d)|\d{1,2}:\d{2}(?!\d)).*?\b)(?:25|50)(?=\s*m\b)/i;

/** Zapíše bazén do popisu: prepíše ten, čo v ňom už je, inak pridá prvý riadok „25 m bazén“. */
export function withPool(text, pool) {
  if (!parseWorkout(text).poolNamed) return [tr('{0} m bazén', pool), text].filter(Boolean).join('\n');
  const rename = (name) => name.replace(/25|50/, pool);
  return text.split('\n').map((line) => (POOL_NAME.test(line) ? line.replace(POOL_NAME, rename) : line.replace(DATED_POOL, `$1${pool}`))).join('\n');
}

/** Popis, v ktorom je len bazén a žiadny obsah tréningu. */
export const isOnlyPool = (text) => POOL_NAME.test(text) && !text.replace(POOL_NAME, '').trim();

/** Rozpis bez zátvorky dostane zátvorku: „600 100Kn 100K plutvy“ → „600 (100Kn + 100K) plutvy“. */
function bracketSplit(text) {
  const part = String.raw`\d{2,4}\p{L}+\d{0,2}(?![\p{L}\d/])`;
  const line = new RegExp(String.raw`((?:^|[+;(])\s*(?:(\d{1,3})\s*[x×*]\s*)?(\d{2,5})(\p{L}*)(?=\s)[^()+;]*?\s)(${part}(?:(?:\s+${part})+|(?:\s*\+\s*${part})+))`, 'giu');
  return text.replace(line, (all, before, times, distance, word, run) => {
    if (word && meaningOf(normalize(word))?.stroke) return all; // 200K 50Z sú dve série
    const parts = run.split(/\s*\+\s*|\s+/);
    if (parts.some((item) => UNITS.includes(item.replace(/^\d+/, '').toLowerCase()))) return all;
    const total = Number(times ?? 1) * Number(distance);
    const metres = (list) => list.reduce((sum, item) => sum + parseInt(item, 10), 0);
    return total % metres(parts) === 0 ? `${before}(${parts.join(' + ')})` : all;
  });
}

/**
 * Riadok presne tak, ako je napísaný, len s vypísanými skratkami a metrami:
 * „1000(100vlnenie 4polohy +100Kn)“ → „1000 m (100 m vlnenie 4 polohy + 100 m kraul nohy)“.
 */
export function spellOut(source) {
  const time = (a, b) => formatDuration(Number(a) * 60 + Number(b));
  const plain = (a, unit, limit) => formatDuration(duration(a, unit, limit));
  const start = (value) => `, ${tr('štart každých {0}', value)}, `;
  const rules = [
    [/^\d{1,2}(?:-\d{1,2}){2,}(?:\s*\/\s*\d+(?:\s?m(?!\p{L}))?)?/u, (all) => all.replace(/(\d)m$/, '$1 m')],
    [/^prog\p{L}*\s*\/\s*\d+(?:\s?m(?!\p{L}))?/iu, (all) => all.replace(/(\d)m$/, '$1 m')],
    [/^\/\s*i\s*(\d+)(?:[:'](\d{2}))?(['"])?/i, (_, a, b, unit) => `, ${tr('prestávka {0}', b ? time(a, b) : plain(a, unit, 5))}, `],
    [/^(?:\/|@|na\s)\s*(\d+)[:'](\d{2})/i, (_, a, b) => start(time(a, b))],
    [/^(?:\/|@)\s*'?(\d+)(['"])?/, (all, a, unit) => {
      const seconds = sendOffSeconds(a, unit, Number(out.match(/(\d+) m\b[^\d]*$/)?.[1] ?? 0));
      return seconds ? start(formatDuration(seconds)) : ` ${all} `; // nejasné ostane, ako je napísané
    }],
    [/^\d{1,2}'(?:\d{1,2}')+/, (all) => all],
    [/^(\d{1,2})'(\d{2})(?!\d)/, (_, a, b) => start(time(a, b))],
    [/^'(\d{2,3})(?!\d)/, (_, a) => start(formatDuration(a))],
    [/^\d+(?:[:.,]\d+)+/, (all) => all],
    [/^(\d{1,3})\s*[x×*]\s*(?=\d{2})/i, (_, n) => `${n} × `],
    [/^(\d{1,3})\s*[x×*]\s*(?=[(\p{L}])/iu, (_, n) => `${n}× `],
    [/^(\d+)(\p{L}+)(?![\p{L}\d])/u, (all, number, word) => {
      if (word === 'm') return `${number} m`;
      if (UNITS.includes(word.toLowerCase())) return all;
      const short = NAMES[word.toLowerCase()];
      return `${number}${Number(number) >= 15 ? ' m' : short ? '×' : ''} ${short ?? word}`;
    }],
    [/^(\d{2,5})(\p{L}\d{1,2})(?![\p{L}\d])/u, (_, number, word) => `${number} m ${word}`], // 50K3
    [/^(\d{2,5})(?=\()/, (_, number) => `${number} m`],
    [/^\d+/, (number, before) => (Number(number) >= 10 && /(?:^|[(;]|\d × |[^\d\s]\s*\+|\+\s)\s*$/.test(before) ? `${number} m` : number)],
    [/^\p{L}+\d*/u, (word) => NAMES[word.toLowerCase()] ?? word],
    [/^\s*\+\s*/, (all, before) => (/(?:^|[^\p{L}\d])\d+$/u.test(before) && !/\s/.test(all) ? '+' : ' + ')],
    [/^\(/, () => ' ('],
    [/^\)/, () => ') '],
    [/^\s+/, () => ' '],
    [/^[^]/u, (char) => char],
  ];
  let rest = splitJoined(bracketSplit(timeWords(source.normalize('NFC')))).replace(/[’‘′`´]/g, "'").replace(/''|[“”„″]/g, '"').replace(/∞/g, 'sculling');
  let out = '';
  while (rest) {
    for (const [regex, write] of rules) {
      const match = rest.match(regex);
      if (!match) continue;
      // Pravidlá bez skupín dostanú aj text pred sebou.
      out += match.length === 1 ? write(match[0], out) : write(...match);
      rest = rest.slice(match[0].length);
      break;
    }
  }
  return out.replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/ (?=[),])/g, '').replace(/,(?:\s*,)+/g, ',')
    .replace(/,\s*(?=[)+]|$)/g, (all, i, text) => (text[i + all.length] === '+' ? ' ' : '')).trim();
}

/** Čas slovom za lomkou: „/10min“, „/10m“, „/45sek“, „/1min30sek“ → „/10'“, „/45"“, „/1:30“. „/25m“ sú metre. */
const timeWords = (text) => text
  .replace(/([/@]\s*(?:i\s*)?\d{1,2})\s*(?:min[a-z]*|m)\s*(\d{2})(?!\d)(?:\s*se[kc][a-z]*|s\b)?/gi, '$1:$2')
  .replace(/([/@]\s*(?:i\s*)?\d{1,2}[:']\d{2})(?:\s*(?:min|se[kc])[a-z]*|[ms])(?!\p{L})/giu, '$1')
  .replace(/([/@]\s*(?:i\s*)?\d+)(?:\s*se[kc][a-z]*|s)(?!\p{L})/giu, '$1"')
  .replace(/([/@]\s*(?:i\s*)?\d+)\s*min[a-z]*(?!\p{L})/giu, "$1'")
  .replace(/([/@]\s*(?:i\s*)?(?:1?\d|20))m(?!\p{L})/giu, "$1'");

/** Štart v sekundách. „800K/10"“ sú minúty (preklep), inak kratší ako 20 s nie je štart. */
function sendOffSeconds(number, unit, distance) {
  const seconds = duration(number, unit, 9);
  if (seconds >= 20) return seconds;
  return distance >= 400 ? Number(number) * 60 : null;
}

/** Interval bez dvojbodky; do `limit` sú to minúty, ak pri ňom nie je napísané ". */
const duration = (number, unit, limit) => Number(number) * (unit === "'" || (!unit && Number(number) <= limit) ? 60 : 1);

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

/** Zátvorka rozpisu, ktorá pokračuje na ďalšom riadku, patrí k tej istej sérii: „1800(25M+75K“ a „+100Kn)“. */
function joinBroken(lines) {
  const joined = [];
  const missing = (line) => splitLine(normalize(line), false).unclosed;
  for (const line of lines) {
    if (joined.length && line.includes(')') && missing(joined.at(-1))) joined[joined.length - 1] += ` ${line.trim()}`;
    else joined.push(line);
  }
  return joined;
}

const addTo = (list, items) => { for (const item of items) if (!list.includes(item)) list.push(item); };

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
      if (next && text.trim() && (startsNewSet(text, next, depth > 0, rest)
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
  pieces.unclosed = inner > 0;
  return pieces;
}

/** Je `next` ďalšia séria, alebo len rozpis série v `before`? */
function startsNewSet(before, next, insideGroup, rest) {
  const head = before.trim().match(SET_START);
  if (!head) return /[+,;]\s*$/.test(before);
  const separator = before.match(/[+,;]?\s*$/)[0].trim();
  if (separator === ';') return true;
  // „200Kn - 200(25Z+25K)“, „300/3:45 200K/2:30“: vlastná zátvorka alebo interval má len nová séria.
  if (/^\d{2,5}\(/.test(rest) || (/\//.test(before) && /^(?:\d{1,3}\s*[x*]\s*)?\d{2,5}[a-z]*\d?\s*\/\s*i?\s*\d/i.test(rest))) return true;
  if (/\)\s*[+,;]\s*$/.test(before)) return true;            // 1000(100K+100Z) + 200
  const amount = Number(next[1] ?? 1) * Number(next[2]);
  const distance = Number(head[2]);
  const total = Number(head[1] ?? 1) * distance;
  const body = before.trim().slice(head[0].length - head[3].length);
  const numbers = amounts(separator === '+' ? body.split(',').at(-1) : body);
  const sum = numbers.reduce((a, b) => a + b, 0);

  if (separator === '+') {
    if (!sum) return true;                                   // 300K + 200Z
    if (sum + amount === distance || sum + amount === total) return false; // 100 25K+75Z
    const chained = body.trimEnd().slice(0, -1).includes('+');
    if (!chained && numbers.length > 1 && distance % sum === 0) return true; // 100 50K 50Z + 200
    // Rozpis môže pokračovať: 1000 100K+50Z+50P+50M.
    let running = sum;
    return !rest.split(/[,;)]/)[0].split('+').some((part) => {
      running += amounts(part).reduce((a, b) => a + b, 0);
      return running <= total && total % running === 0;
    });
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

const exactMeaning = (word) => {
  const key = normalize(word).toLowerCase();
  return SHORT.get(key) ?? LONG.get(key);
};

/** „100Kpaze“, „50Znohy“ → „100K paze“, „50Z nohy“. */
function splitJoined(text) {
  return text.replace(/(?<!\p{L})(pp|[kzpm])(tc|dps|\p{L}{4,})(?!\p{L})/giu, (all, stroke, word) =>
    (!exactMeaning(stroke + word) && exactMeaning(word) ? `${stroke} ${word}` : all));
}

/** Zostala v rozpise vzdialenosť, ktorá do série nepatrí a neráta sa? */
function leavesOutMeters(body, total) {
  if (/\d\s*x\s*\(/i.test(body)) return true;
  return [...body.matchAll(/\b(\d{1,3})\s*[x*]\s*(\d{2,5})|\b(\d{2,5})(?=[a-z])/gi)]
    .some(([, n, m, plain]) => (plain ? Number(plain) > total : total % (Number(n) * Number(m)) !== 0));
}

function parseSet(line, rounds) {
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
  const { marks, loose, kicksWholeLine, swims, ambiguousMeter, ...details } = readDetails(body, distance);
  const meters = repetitions * distance * rounds;
  const { shares, estimated } = strokeShares(
    { marks, loose, kicksWholeLine, swims, ambiguousMeter, tags: details.tags }, repetitions, distance);
  return {
    repetitions, distance, rounds, meters, ...details, needsReview: estimated,
    leftOut: leavesOutMeters(body, repetitions * distance),
    shares: shares.map(({ stroke, kick, fraction }) => ({ stroke, kick, meters: fraction * meters })),
  };
}

const COUNTED = ['po', 'na', 'do', 'i', 'kazdych', 'nadych', 'dych', 'rpe', 'zona', 'tempo']; // „nádych 8“ nie je osmička

/** Samotná 8 pri pomôckach, pažiach alebo na konci zápisu je osmička: „packy 8 guma“ → „packy osmicka guma“. */
function eightAsPullBuoy(text) {
  const isGear = (word) => Boolean(word) && (['male', 'paze', 'pazami', 'ruky', 'rukami'].includes(word.toLowerCase()) || Boolean(meaningOf(word)?.equipment));
  // „8 packy 8 swim“ alebo „4 K 8 Z“ sú počty opakovaní.
  if ((text.match(/(?<![\d.,:'/\-])\b\d{1,2}\s+(?=[a-z])/gi) ?? []).length > 1) return text;
  return text.replace(/(?<![\w.,:'"\/\-*])8(?![\w.,:'"\/\-*])(?!\s*[x*])/g, (all, index) => {
    const before = text.slice(0, index);
    if (/\d\s+$/.test(before)) return all;
    const previous = before.match(/([a-z]+)\s*\+?\s*$/i)?.[1];
    const after = text.slice(index + 1);
    const next = after.match(/^\s*\+?\s*([a-z]+)/i)?.[1];
    if (COUNTED.includes(previous?.toLowerCase())) return all;
    const alone = /^\s*(?:$|[+,;()/@])/.test(after);
    return alone || isGear(next) || (isGear(previous) && (!next || meaningOf(next))) ? 'osmicka' : all;
  });
}

/** Zvyšok riadku za vzdialenosťou: štýly, pomôcky, intervaly, časy. */
function readDetails(input, distance = 0) {
  const out = {
    marks: [], equipment: [], tags: [], sendOff: null, rest: null, times: [], breathing: [],
    loose: [], // loose = metre pri slove, ktoré nie je štýl
    kicksWholeLine: false, swims: false, ambiguousMeter: false,
  };
  let text = splitJoined(input);
  const take = (regex, use) => {
    text = text.replace(regex, (...args) => { use(...args); return ' '; });
  };
  // „/5'“ a „/2“ sú minúty, „/45“ a „/10"“ sekundy.
  const clock = (minutes, seconds) => Number(minutes) * 60 + Number(seconds);

  // Poradie je dôležité: 3'5'7'9' je dýchanie, 1'30 je štart, 4:41 je dosiahnutý čas.
  take(/\b\d{1,2}'(?:\d{1,2}')+/g, (all) => out.breathing.push(...all.split("'").filter(Boolean).map(Number)));
  take(/\b\d{1,2}(?:-\d{1,2}){2,}(?:\s*\/\s*\d+)?/g, (all) => {
    if (!all.startsWith('3-2-1')) out.breathing.push(...all.split('/')[0].split('-').map(Number)); // 3-5-7-9/25
  });
  take(/\bprog[a-z]*\s*\/\s*\d+/gi, () => {});            // progres po 50 m, nie štart
  take(/\(\s*\d{1,2}:\d{2}(?:[.,]\d{1,2})?\s*\)/g, () => {}); // medzičas 8:36(4:16)
  take(/\/\s*i\s*(\d+)(?:[:'](\d{2}))?(['"])?/gi, (_, a, b, unit) => {
    out.rest = b ? clock(a, b) : duration(a, unit, 5);
  });
  take(/(?:\/|@|\bna\s)\s*(\d+)[:'](\d{2})/gi, (_, a, b) => { out.sendOff ??= clock(a, b); });
  take(/(?:\/|@)\s*'?(\d+)(['"])?/g, (_, a, unit) => {
    out.sendOff ??= sendOffSeconds(a, unit, distance);
  });
  take(/\b(\d{1,2})'(\d{2})\b/g, (_, a, b) => { out.sendOff = clock(a, b); });
  take(/'(\d{2,3})\b/g, (_, a) => { out.sendOff = Number(a); });
  take(/\b(\d{1,2}):(\d{2})(?:[.,](\d{1,2}))?/g, (_, a, b, c) => {
    out.times.push(clock(a, b) + (c ? Number(`0.${c}`) : 0));
  });

  take(/(?<![\d.,:+])([2-9]\d)[.,](\d{1,2})(?![\d+])/g, (_, a, b) => out.times.push(Number(`${a}.${b}`))); // 58.4

  text = eightAsPullBuoy(text);

  let small = false;
  let last = null; // posledný štýl a kde sa skončil
  const inPlus = text.includes('+');
  // „100K nohy + 100Z“: slovo patrí k štýlu pred ním, kým ho neoddelí + alebo zátvorka.
  const owner = (index) => (inPlus && last && last.mark.amount !== null && !/[+,;)]/.test(text.slice(last.end, index)) ? last.mark : null);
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
    if (amount >= 15 && !meaning?.stroke && !UNITS.includes(word)) {
      out.loose.push({ amount, stroke: 'free', kick: meaning?.word === 'kick', at: out.marks.length });
      if (meaning?.word) continue;
    }
    if (!meaning) continue;
    if (meaning.stroke) {
      const mark = { amount, stroke: meaning.stroke, kick: meaning.kick };
      out.marks.push(mark);
      last = { mark, end: token.index + all.length };
    }
    if (meaning.word === 'kick') {
      const mark = owner(token.index);
      if (mark) mark.kick = true;
      else out.kicksWholeLine = true;
    }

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
function strokeShares({ marks: named, loose, kicksWholeLine, swims, ambiguousMeter, tags }, repetitions, distance) {
  // „100K + 100tempo“: aj metre pri neznámom slove patria do rozpisu.
  let marks = named;
  if (named.some((mark) => mark.amount >= 15)) {
    const all = [...named];
    loose.forEach((mark, i) => all.splice(mark.at + i, 0, mark));
    const metres = all.reduce((sum, mark) => sum + (mark.amount ?? 0), 0);
    if ((repetitions * distance) % metres === 0) marks = all;
  }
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
  return timeWords(text.normalize('NFD').replace(/\p{M}/gu, ''))
    .replace(/[’‘′`´]/g, "'").replace(/''|[“”„″]/g, '"').replace(/∞/g, 'sculling').replace(/…|\.{2,}/g, ' ').replace(/×/g, 'x')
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
