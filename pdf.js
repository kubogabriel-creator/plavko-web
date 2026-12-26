// Súhrn za týždeň, mesiac alebo rok na bielom papieri A4.
import { dayKey, fromKey, hours, km, longDate, shortDate, weekday } from './dates.js';
import { disciplineName } from './disciplines.js';
import { LOCALE, tr } from './i18n.js';
import { STROKES, describeSet } from './parser.js';
import { PRIORITIES, programOf, raceDates } from './races.js';
import { formatTime } from './records.js';
import { GEAR, percent } from './stats.js';

const [LEFT, RIGHT, TOP, BOTTOM] = [16, 194, 18, 280]; // mm
const [INK, GRAY, BLUE, PURPLE, LIGHT, ORANGE] = ['#16191d', '#626a75', '#0a66c2', '#7a5bbd', '#c3c9d1', '#b45309'];
const TITLES = { week: tr('Týždenný súhrn'), month: tr('Mesačný súhrn'), year: tr('Ročný súhrn') };

async function font(name) {
  const response = await fetch(`vendor/Inter-${name}.ttf`);
  if (!response.ok) throw new Error(tr('PDF sa nepodarilo pripraviť. Skontroluj internet a skús to znova.'));
  let binary = '';
  for (const byte of new Uint8Array(await response.arrayBuffer())) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** `parts` hovorí, čo má súhrn obsahovať; kľúče sú v PDF_PARTS. */
export async function buildPdf({ range, result, races, records, name, parts }) {
  const [regular, bold] = await Promise.all([font('Regular'), font('Bold'), import('./vendor/jspdf.umd.min.js')]);
  const doc = new globalThis.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
  for (const [style, data] of [['normal', regular], ['bold', bold]]) {
    doc.addFileToVFS(`Inter-${style}.ttf`, data);
    doc.addFont(`Inter-${style}.ttf`, 'Inter', style);
  }
  const { summary, lastYear, running, bars, items } = result;
  let y = TOP;

  // Písmo má len latinku, emoji a iné znaky by v PDF boli prázdne štvorčeky.
  const clean = (text) => text.normalize('NFC').replace(/[^\x20-\x7e\u00a0-\u017f\u2010-\u2026\u2032\u2033\u20ac\u2192\u2212]/gu, '');
  const style = (size, color = INK, weight = 'normal') => doc.setFont('Inter', weight).setFontSize(size).setTextColor(color);
  const room = (height) => { if (y + height > BOTTOM) { doc.addPage(); y = TOP; } };
  const lineHeight = () => doc.getFontSize() * 0.3528 * 1.4;
  const text = (value, x = LEFT, width = RIGHT - x) => {
    for (const line of doc.splitTextToSize(clean(value), width)) {
      room(lineHeight());
      doc.text(line, x, y, { baseline: 'top' });
      y += lineHeight();
    }
  };
  const heading = (value, below = 20) => {
    room(below);
    y += 5;
    style(13, INK, 'bold');
    text(value);
    y += 1.5;
  };

  doc.setProperties({ title: `Plavko – ${range.title}` });
  doc.setLanguage(LOCALE);
  style(10, BLUE, 'bold'); text('PLAVKO');
  style(20, INK, 'bold'); text(TITLES[range.type]);
  style(12, GRAY); text([name, range.title].filter(Boolean).join(' · '));
  y += 4;

  const change = percent(summary.meters, lastYear.meters);
  const facts = [
    [tr('Objem'), `${km(summary.meters)} km`], [tr('Čas'), hours(summary.seconds)], [tr('Tréningy'), String(summary.count)],
    [running ? tr('Vlani k rovnakému dňu') : tr('Vlani'), lastYear.meters ? `${km(lastYear.meters)} km (${change > 0 ? '+' : ''}${change} %)` : '–'],
  ];
  [0, 38, 80, 110].forEach((offset, i) => {
    style(9, GRAY); doc.text(facts[i][0], LEFT + offset, y, { baseline: 'top' });
    style(14, INK, 'bold'); doc.text(facts[i][1], LEFT + offset, y + 5, { baseline: 'top' });
  });
  y += 13;

  if (parts.races && races.length) {
    heading(tr('Preteky'));
    for (const race of races) {
      const program = programOf(race).filter(({ disciplines }) => disciplines.length);
      room(14 + program.length * 5);
      const top = y;
      const page = doc.getCurrentPageInfo().pageNumber;
      style(12, ORANGE, 'bold'); text(race.name, LEFT + 5);
      style(9.5, GRAY); text([raceDates(race), PRIORITIES[race.priority], race.text].filter(Boolean).join(' · '), LEFT + 5);
      for (const { day, disciplines } of program) {
        const date = fromKey(day);
        style(10, INK, 'bold');
        room(lineHeight());
        doc.text(clean(`${weekday(date, 'short')} ${shortDate(date)}`), LEFT + 5, y, { baseline: 'top' });
        style(10); text(disciplines.map(disciplineName).join(', '), LEFT + 30);
      }
      // Oranžový pruh vľavo odlíši preteky od tréningov.
      if (doc.getCurrentPageInfo().pageNumber === page) doc.setFillColor(ORANGE).rect(LEFT, top, 1.4, y - top, 'F');
      y += 3;
    }
  }

  if (parts.chart) {
    heading(tr('Objem (km)'), 60);
    const top = Math.max(1, ...bars.flatMap((bar) => [bar.meters, bar.lastYear]));
    const slot = (RIGHT - LEFT) / bars.length;
    const width = Math.min(slot * 0.32, 9);
    const base = y + 40;
    bars.forEach((bar, i) => {
      const center = LEFT + slot * (i + 0.5);
      const column = (meters, x, color) => {
        const height = (meters / top) * 34;
        if (height) doc.setFillColor(color).rect(x, base - height, width, height, 'F');
      };
      column(bar.lastYear, center - width - 0.4, LIGHT);
      column(bar.meters, center + 0.4, BLUE);
      style(8);
      if (bar.meters) doc.text(km(bar.meters), center + 0.4 + width / 2, base - (bar.meters / top) * 34 - 1.2, { align: 'center' });
      style(8, GRAY); doc.text(clean(bar.label), center, base + 4, { align: 'center' });
    });
    doc.setDrawColor(LIGHT).line(LEFT, base, RIGHT, base);
    y = base + 7;
    if (lastYear.meters) { style(8, GRAY); text(tr('Modrá: toto obdobie, sivá: minulý rok.')); }
  }

  const table = (title, values, names) => {
    const rows = Object.entries(values).sort((a, b) => b[1] - a[1]);
    if (!rows.length) return;
    heading(title, 14 + rows.length * 6);
    for (const [key, meters] of rows) {
      const share = meters / summary.parsedMeters;
      style(10); doc.text(names[key], LEFT, y, { baseline: 'top' });
      doc.setFillColor('#e6e9ed').rect(LEFT + 45, y + 0.6, 85, 2.6, 'F').setFillColor(BLUE).rect(LEFT + 45, y + 0.6, 85 * share, 2.6, 'F');
      doc.text(`${km(meters)} km · ${Math.round(share * 100)} %`, RIGHT, y, { align: 'right', baseline: 'top' });
      y += 6;
    }
  };
  if (parts.strokes) table(tr('Štýly'), summary.strokes, STROKES);
  if (parts.gear) table(tr('Pomôcky a nohy'), summary.gear, GEAR);
  if ((parts.strokes || parts.gear) && summary.parsedMeters) { style(8, GRAY); text(tr('Štýly a pomôcky sú zo zapísaných sérií ({0} km).', km(summary.parsedMeters))); }

  if (parts.records && records.length) {
    heading(tr('Osobné rekordy z tohto obdobia'));
    for (const record of records) {
      style(10);
      text(`${formatTime(record.seconds)}   ${record.distance} m ${STROKES[record.stroke]}, ${tr('{0} m bazén', record.pool)}${record.lap ? `, ${tr('medzičas')}` : ''} – ${[longDate(fromKey(record.day)), record.meet].filter(Boolean).join(' · ')}`);
    }
  }

  if (parts.workouts) {
    heading(tr('Tréningy'));
    if (!items.length && !races.length) { style(10, GRAY); text(tr('V tomto období nie sú žiadne tréningy.')); }
    const [first, last] = [dayKey(range.start), dayKey(range.end)];
    const raceDays = (parts.races ? races : []).flatMap((race) => programOf(race).map((item) => ({ ...item, race })))
      .filter(({ day }) => day >= first && day <= last);
    // Deň pretekov je v zozname pred tréningami toho istého dňa.
    for (const training of [...raceDays, ...items].sort((a, b) => a.day.localeCompare(b.day))) {
      room(18);
      y += 2;
      if (training.race) {
        style(10.5, ORANGE, 'bold');
        text(`${weekday(fromKey(training.day), 'short')} ${shortDate(fromKey(training.day))}  ${tr('Preteky')}: ${training.race.name}`);
        style(9); text(training.disciplines.map(disciplineName).join(', '), LEFT + 4);
        continue;
      }
      const date = fromKey(training.day);
      const { activity, workout } = training;
      const amount = [
        training.meters && `${training.meters.toLocaleString(LOCALE)} m`,
        activity.moving_time && hours(activity.moving_time), activity.icu_rpe && `RPE ${activity.icu_rpe}`,
      ].filter(Boolean).join(' · ');
      style(10, GRAY); doc.text(clean(amount), RIGHT, y, { align: 'right', baseline: 'top' });
      const space = RIGHT - LEFT - doc.getTextWidth(clean(amount)) - 6;
      style(10.5, training.kind === 'swim' ? BLUE : PURPLE, 'bold');
      text(`${weekday(date, 'short')} ${shortDate(date)}  ${training.name}`, LEFT, space);
      if (!parts.sets) continue;
      style(9);
      const lines = workout ? workout.lines.map(({ set, note }) => (set ? describeSet(set) : note)) : training.text.split('\n');
      for (const line of lines.filter((l) => l.trim())) text(line, LEFT + 4);
    }
  }

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    style(8, GRAY); doc.text(`Plavko · ${clean(range.title)}`, LEFT, 289);
    doc.text(`${page} / ${pages}`, RIGHT, 289, { align: 'right' });
  }
  return doc.output('blob');
}
