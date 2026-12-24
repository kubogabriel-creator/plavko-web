import { tr } from './i18n.js';
import { STROKES } from './parser.js';

const pool = (stroke, distances) => distances.map((distance) => [`${distance}-${stroke}`, `${distance} m ${STROKES[stroke]}`]);
const relay = (size, stroke) => [`4x${size}-${stroke}`, tr('Štafeta {0}', `4×${size} m ${STROKES[stroke]}`)];

/** Skupiny disciplín: { názov: { kľúč: text } }. Kľúče sú uložené v pretekoch, preto ich nemeniť. */
export const DISCIPLINES = Object.fromEntries(Object.entries({
  [tr('Dlhé trate')]: [['10km', '10 km'], ['5km', '5 km'], ['3km-knockout', '3 km knockout'], ['4x1500', tr('Štafeta {0}', '4×1500 m')]],
  [STROKES.free]: pool('free', [50, 100, 200, 400, 800, 1500]),
  [STROKES.back]: pool('back', [50, 100, 200]),
  [STROKES.breast]: pool('breast', [50, 100, 200]),
  [STROKES.fly]: pool('fly', [50, 100, 200]),
  [STROKES.medley]: pool('medley', [100, 200, 400]),
  [tr('Štafety')]: [relay(50, 'free'), relay(100, 'free'), relay(200, 'free'), relay(50, 'medley'), relay(100, 'medley')],
}).map(([group, items]) => [group, Object.fromEntries(items)]));

const NAMES = Object.assign({}, ...Object.values(DISCIPLINES));
export const disciplineName = (key) => NAMES[key] ?? key;
