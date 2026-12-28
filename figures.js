// Pohyblivé nákresy cvikov. Každý cvik je funkcia, ktorá pre čas 0 až 1 nakreslí figúrku do SVG 240 × 200.
// Kresbu tvoria len čísla z tohto súboru, preto sa smie vkladať ako text SVG.

const angle = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]);
/** Pomalý rozbeh a dobeh pohybu. */
export const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => mix(v, b[i], t)) : a + (b - a) * t);
const from = (p, a, d) => [p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d];
const plus = (p, x, y) => [p[0] + x, p[1] + y];
const n = (v) => +v.toFixed(1);
const at = (p) => `${n(p[0])} ${n(p[1])}`;

// Dĺžky častí tela
const [ARM, FOREARM, THIGH, SHIN, TORSO] = [24, 22, 36, 34, 46];

/** Lakeť alebo koleno medzi bodmi p a q; `side` určuje, na ktorú stranu sa kĺb ohne. */
function joint(p, q, first, second, side) {
  const d = Math.min(Math.hypot(q[0] - p[0], q[1] - p[1]), first + second - 0.05);
  const cos = (first ** 2 + d ** 2 - second ** 2) / (2 * first * d);
  return from(p, angle(p, q) + side * Math.acos(Math.max(-1, Math.min(1, cos))), first);
}

// MARK: Časti kresby

const [BODY, FAR, SHORTS, GEAR, STEEL] = ['body', 'far', 'shorts', 'gear', 'steel'].map((name) => `var(--fig-${name})`);
const EDGE = 'stroke="var(--fig-stage)" stroke-width="1.2"';

function limb(p, q, r, s, color) {
  const a = angle(p, q) + Math.PI / 2;
  const edge = (point, d) => at(from(point, a, d));
  return `<path d="M${edge(p, r)}A${r} ${r} 0 0 1 ${edge(p, -r)}L${edge(q, -s)}A${s} ${s} 0 0 1 ${edge(q, s)}Z" fill="${color}" ${EDGE}/>`;
}
const dot = (p, r, color) => `<circle cx="${n(p[0])}" cy="${n(p[1])}" r="${r}" fill="${color}"/>`;
const line = (a, b, width = 5, color = GEAR) => `<path d="M${at(a)}L${at(b)}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
const box = (x, y, w, h, r = 3) => `<rect x="${n(x)}" y="${n(y)}" width="${w}" height="${h}" rx="${r}" fill="${GEAR}"/>`;
const floor = (y = 180) => line([4, y], [236, y], 2, 'var(--fig-floor)');
const cable = (a, b) => line(a, b, 1.6, STEEL);
const cord = (a, b) => line(a, b, 2.4, 'var(--orange)');
/** Kotúč alebo jednoručka pri pohľade na koniec osky. */
const plate = (p, r) => `<circle cx="${n(p[0])}" cy="${n(p[1])}" r="${r}" fill="var(--fig-plate)" stroke="${STEEL}" stroke-width="2"/>${dot(p, Math.min(3.5, r / 3), STEEL)}`;
const ball = (p, r = 11) => `<circle cx="${n(p[0])}" cy="${n(p[1])}" r="${r}" fill="var(--fig-plate)" stroke="${STEEL}" stroke-width="2"/>`;
/** Jednoručka zboku, natočená v uhle `a`. */
const dumbbell = (p, a = 0) => line(from(p, a, -9), from(p, a, 9), 3, STEEL)
  + [-1, 1].map((k) => line(plus(from(p, a, k * 9), ...from([0, 0], a + Math.PI / 2, -4)), plus(from(p, a, k * 9), ...from([0, 0], a + Math.PI / 2, 4)), 6)).join('');
/** Zvýraznený sval na časti p → q: poloha `t`, posun do strany, dĺžka a šírka. */
function muscle(p, q, t, shift, length, width) {
  const a = angle(p, q);
  return `<ellipse rx="${n(length)}" ry="${n(width)}" fill="var(--blue)" transform="translate(${at(from(mix(p, q, t), a + Math.PI / 2, shift))}) rotate(${n(a * 180 / Math.PI)})"/>`;
}
const head = (p, turn = 0) => `<ellipse cx="${n(p[0])}" cy="${n(p[1])}" rx="8.5" ry="10.5" fill="${BODY}" ${EDGE} transform="rotate(${n(turn)} ${at(p)})"/>`;
const arm = ({ sh, el, ha }, color = BODY) => limb(sh, el, 6.8, 5, color) + limb(el, ha, 5, 3.4, color) + dot(ha, 4.4, color);
const leg = ({ hip, kn, an, toe }, color = BODY) => limb(kn, an, 6.4, 3.8, color) + limb(an, toe, 4, 2.6, color)
  + limb(hip, kn, 10, 6.6, color) + limb(hip, mix(hip, kn, 0.5), 10.6, 9, SHORTS);

/**
 * Figúrka zboku. Zadáva sa bok, plece, ruka a členok; lakeť a koleno sa dopočítajú.
 * `muscles` a `front` dostanú hotové kĺby: prvé sa kreslí pod blízku ruku, druhé navrch. `gear` je medzi trupom a rukou.
 */
function side({ hip, sh, ha, an, toe = plus(an, 14, 5), elbow = -1, knee = -1, el, kn, nod = 0, far = {}, muscles, gear = '', front }) {
  const near = { hip, sh, ha, an, toe, el: el ?? joint(sh, ha, ARM, FOREARM, elbow), kn: kn ?? joint(hip, an, THIGH, SHIN, knee) };
  const other = { ...near, ...far };
  if (far.ha && !far.el) other.el = joint(sh, far.ha, ARM, FOREARM, far.elbow ?? elbow);
  if (far.an && !far.kn) other.kn = joint(hip, far.an, THIGH, SHIN, knee);
  const up = angle(hip, sh);
  return arm(other, FAR) + leg(other, FAR)
    + limb(sh, from(sh, up, 12), 5, 4.5, BODY) + limb(sh, mix(sh, hip, 0.62), 12, 10, BODY) + limb(mix(sh, hip, 0.6), hip, 10, 10.5, BODY)
    + leg(near) + (muscles?.(near) ?? '') + head(from(sh, up + nod, 23), (up + nod) * 180 / Math.PI + 90)
    + gear + arm(near) + (front?.(near) ?? '');
}

const X = 120;
const both = (draw) => [-1, 1].map(draw).join('');
const standing = (y) => (k) => {
  const [h, m, a] = [[X + k * 8, y + 50], [X + k * 12, y + 84], [X + k * 14, y + 111]];
  return limb(a, [X + k * 17, y + 115], 4.4, 3.6, BODY) + limb(m, a, 6.4, 4, BODY) + limb(h, m, 9.5, 6.6, BODY) + limb(h, mix(h, m, 0.45), 10, 8.8, SHORTS);
};
/** Nohy ohnuté dozadu, od kolien ďalej od pohľadu. */
const tucked = (y, length = 24) => (k) => {
  const [h, m, a] = [[X + k * 8, y + 50], [X + k * 9, y + 84], [X + k * 7, y + 84 + length]];
  return limb(m, a, 6.4, 4, FAR) + limb(h, m, 9.5, 6.6, BODY) + limb(h, mix(h, m, 0.45), 10, 8.8, SHORTS);
};

/** Figúrka spredu alebo zozadu s plecami vo výške `y`. `hand(k)` a `elbow(k)` sú pre ľavú (−1) a pravú (1) stranu. */
function front({ y, hand, elbow, bend = 1, reach = 1, legs = standing(y), legsOver = false, muscles = '', armMuscles }) {
  const lower = both(legs);
  const torso = `<path d="M${X - 20} ${n(y - 5)}Q${X} ${n(y - 10)} ${X + 20} ${n(y - 5)}Q${X + 21} ${n(y + 18)} ${X + 12} ${n(y + 34)}L${X + 14} ${n(y + 50)}H${X - 14}L${X - 12} ${n(y + 34)}Q${X - 21} ${n(y + 18)} ${X - 20} ${n(y - 5)}Z" fill="${BODY}" ${EDGE}/>`
    + `<path d="M${X - 13} ${n(y + 39)}H${X + 13}L${X + 15} ${n(y + 54)}H${X - 15}Z" fill="${SHORTS}"/>`;
  const arms = both((k) => {
    const [sh, ha] = [[X + k * 18, y], hand(k)];
    const el = elbow?.(k) ?? joint(sh, ha, ARM * reach, FOREARM * reach, k * bend);
    return arm({ sh, el, ha }) + (armMuscles?.({ sh, el, ha, k }) ?? '');
  });
  return limb([X, y - 2], [X, y - 14], 5.5, 4.5, BODY) + (legsOver ? '' : lower) + torso + muscles
    + head([X, y - 23]) + (legsOver ? lower : '') + arms;
}
/** Veľká činka spredu. */
const barbell = (y) => line([42, y], [198, y], 3.5, STEEL) + both((k) => `<rect x="${X + k * 68 - 5}" y="${n(y - 19)}" width="10" height="38" rx="3" fill="var(--fig-plate)" stroke="${STEEL}" stroke-width="2"/>`);

// MARK: Zostavy, ktoré má viac cvikov

const chest = ({ sh, hip }) => muscle(sh, hip, 0.2, -6, 12, 5);
const belly = ({ sh, hip }) => muscle(sh, hip, 0.62, -5, 14, 4);
const quads = ({ hip, kn }) => muscle(hip, kn, 0.62, -3, 12, 4.2);
const glutes = ({ hip, sh }) => muscle(hip, sh, -0.02, -6, 7, 4.5);
const hamstrings = ({ hip, kn }) => muscle(hip, kn, 0.65, 3, 11, 3.6);
const biceps = (t) => ({ sh, el }) => muscle(sh, el, 0.55, -1.8, mix(9, 7.5, t), mix(3, 4.2, t));
const triceps = ({ sh, el }) => muscle(sh, el, 0.5, 2.4, 8.5, 2.9);

const flatBench = (x = 0) => box(42 + x, 129, 98, 8, 4) + line([62 + x, 137], [62 + x, 180]) + line([126 + x, 137], [126 + x, 180]);
const lying = (x = 0) => ({ sh: [82 + x, 117], hip: [128 + x, 119], an: [160 + x, 173], toe: [173 + x, 177] });
const press = (t, r) => side({
  ...lying(), ha: mix([84, 72.5], [91, 100], t), elbow: 1, gear: plate(mix([84, 72.5], [91, 100], t), r), muscles: chest, front: triceps,
});
/** Drep: `t` 0 stoj, 1 dole. */
function squat(t, lean) {
  const hip = mix([110, 105], [82, 141], t);
  return { hip, sh: from(hip, mix(-1.5, lean, t), TORSO), an: [108, 173], nod: 0.12 };
}
const upright = { hip: [116, 106], sh: [117, 60], kn: [117.5, 140], an: [114, 173] };
const curl = (t, weight) => {
  const el = [113, 84];
  const ha = from(el, mix(1.35, -0.85, t), FOREARM);
  return floor() + side({ ...upright, el, ha, front: (b) => biceps(t)(b) + weight(ha, angle(el, ha)) });
};
const belowPlank = (sag) => ({ sh: [72, 140 - sag], hip: [117, 150 - sag], kn: [150, 158.5 - sag / 2], an: [182, 167], toe: [185, 177] });

/** Fred combo: hĺbka drepu, uhol ramena a predlaktia. Ruky idú od bokov k ramenám a nad hlavu, potom späť. */
const [SIDES, SHOULDERS, OVERHEAD] = [[1.55, 1.5], [1.2, -1.6], [-1.42, -1.55]];
const FRED = [
  [0, ...SIDES], [1, ...SIDES], [0, ...SIDES], [0, ...SHOULDERS], [1, ...SHOULDERS],
  [0.3, 0.8, -1.6], [0, ...OVERHEAD], [0, ...OVERHEAD], [0, ...SHOULDERS], [0, ...SIDES],
];

// MARK: Cviky; prvé číslo je fáza na malom obrázku. Tretie, ak je, znamená viac krokov za sebou:
// pohyb trvá toľko milisekúnd a ide len dopredu, nie tam a späť.

const FIGURES = {
  'Bench press': [0, (t) => floor() + line([44, 180], [44, 66]) + line([44, 72], [52, 72], 4) + flatBench() + press(t, 20)],
  'Šikmý bench press': [0, (t) => {
    const hip = [128, 134];
    const ha = mix([97, 60], [106, 90], t);
    return floor() + line([82, 111], [119, 145], 8) + line([119, 146], [144, 149], 8) + line([106, 134], [106, 180]) + line([136, 150], [136, 180])
      + side({ hip, sh: [92.5, 104.5], ha, an: [168, 173], elbow: 1, gear: plate(ha, 18), muscles: chest, front: triceps });
  }],
  'Tlaky s jednoručkami': [0, (t) => floor() + flatBench() + press(t, 9.5)],
  Rozpažovanie: [0, (t) => box(X - 15, 34, 30, 106, 6) + front({
    y: 74, legs: tucked(74, 18), reach: mix(1, 0.62, t), hand: (k) => [X + k * mix(62, 9, t), mix(68, 84, t)], bend: -1,
    muscles: both((k) => muscle([X + k * 3, 80], [X + k * 17, 78], 0.5, 0, 8, 6)),
  }) + both((k) => dumbbell([X + k * mix(62, 9, t), mix(68, 84, t)], Math.PI / 2))],
  Kliky: [0.1, (t) => {
    const an = [190, 168];
    const y = mix(133, 159, t);
    const sh = [190 - Math.sqrt(116 ** 2 - (168 - y) ** 2), y];
    return floor() + side({ sh, hip: mix(sh, an, TORSO / 116), an, toe: [193, 177], ha: [76, 176], muscles: (b) => muscle(b.sh, b.hip, 0.2, 6, 12, 4.5), front: triceps });
  }],
  Dipy: [0, (t) => {
    const y = mix(56, 82, t);
    return floor() + both((k) => line([X + k * 28, 106], [X + k * 28, 180], 4)) + front({
      y, legs: tucked(y, 8), hand: (k) => [X + k * 28, 101], bend: -1,
      muscles: both((k) => muscle([X + k * 3, y + 7], [X + k * 16, y + 4], 0.5, 0, 7.5, 5.5)), armMuscles: ({ sh, el }) => muscle(sh, el, 0.55, 0, 7.5, 2.8),
    }) + both((k) => dot([X + k * 28, 106], 5, STEEL));
  }],

  Zhyby: [0.85, (t) => {
    const y = mix(68, 39, t);
    return line([52, 22], [188, 22]) + line([58, 22], [58, -12], 4) + line([182, 22], [182, -12], 4) + front({
      y, legs: tucked(y), hand: (k) => [X + k * 33, 22],
      muscles: lats(y), armMuscles: ({ sh, el }) => muscle(sh, el, 0.55, 0, 7.5, 2.8),
    });
  }],
  'Sťahovanie kladky': [0.8, (t) => {
    const hy = mix(32, 62, t);
    return floor() + cable([X, -4], [X, hy - 6]) + line([X, hy - 6], [X - 40, hy], 4, STEEL) + line([X, hy - 6], [X + 40, hy], 4, STEEL) + front({
      y: 76, legs: seatedAway, hand: (k) => [X + k * 36, hy], muscles: lats(76), armMuscles: ({ sh, el }) => muscle(sh, el, 0.55, 0, 7.5, 2.8),
    }) + box(X - 24, 132, 48, 9, 4) + line([X, 141], [X, 180], 6);
  }],
  'Príťahy v predklone': [0.9, (t) => {
    const ha = mix([141, 133], [122, 110], t);
    return floor() + side({ hip: [98, 109], sh: from([98, 109], -0.45, TORSO), an: [112, 173], ha, elbow: 1, gear: plate(ha, 17), muscles: backMuscle, front: biceps(t) });
  }],
  'Príťahy na kladke': [0.9, (t) => {
    const ha = mix([139, 118], [109, 128], t);
    return floor() + box(66, 162, 62, 8, 4) + line([80, 170], [80, 180]) + line([116, 170], [116, 180]) + box(204, 96, 18, 84) + line([181, 142], [181, 178], 5) + line([181, 176], [206, 176], 4)
      + cable(ha, [206, 122]) + side({ hip: [98, 151], sh: from([98, 151], mix(-1.45, -1.65, t), TORSO), an: [164, 160], toe: [172, 148], ha, elbow: 1, muscles: backMuscle, front: biceps(t) });
  }],
  Pullover: [0.75, (t) => {
    const body = lying(24);
    const ha = from(body.sh, mix(-1.5, -2.8, t), 45);
    return floor() + flatBench(24) + side({ ...body, ha, elbow: 1, muscles: (b) => muscle(b.sh, b.hip, 0.4, 3, 13, 5) + chest(b), front: () => plate(ha, 9.5) });
  }],
  Hyperextenzie: [0.9, (t) => {
    const hip = [113, 119];
    const a = mix(0.55, -0.78, t);
    const sh = from(hip, a, TORSO);
    return floor() + line([124, 132], [124, 180], 6) + line([56, 180], [150, 180]) + line([58, 178], [70, 158], 4) + side({
      hip, sh, an: [65, 166], toe: [74, 175], el: from(from(sh, a + Math.PI, 17), a + Math.PI / 2, 15), ha: from(from(sh, a + Math.PI, 5), a + Math.PI / 2, 9),
      muscles: (b) => muscle(b.sh, b.hip, 0.75, 6, 13, 4) + muscle(b.hip, b.sh, -0.12, -5, 7, 4.5),
    }) + line([113, 137], [131, 121], 8);
  }],

  Drep: [0.9, (t) => {
    const body = squat(t, -0.95);
    const a = angle(body.hip, body.sh);
    const bar = from(body.sh, a - 1.9, 9);
    return floor() + side({ ...body, ha: from(bar, a + 1.2, 5), gear: plate(bar, 19), muscles: (b) => quads(b) + glutes(b) });
  }],
  'Predný drep': [0.9, (t) => {
    const body = squat(t, -1.2);
    const bar = plus(body.sh, 12, -5);
    return floor() + side({ ...body, el: from(body.sh, 0.3, 23), ha: plus(bar, -2, -1), gear: plate(bar, 19), muscles: (b) => quads(b) + glutes(b) });
  }],
  'Mŕtvy ťah': [0.75, (t) => lift(t, [80, 138], -0.55, [122, 158], 21, (b) => glutes(b) + hamstrings(b) + muscle(b.sh, b.hip, 0.7, 6, 12, 3.6))],
  'Rumunský mŕtvy ťah': [0.9, (t) => lift(t, [88, 110], -0.22, [124, 145], 17, (b) => glutes(b) + hamstrings(b))],
  Výpady: [0.9, (t) => {
    const hip = mix([106, 116], [104, 137], t);
    const sh = plus(hip, 2, -TORSO);
    const ha = plus(sh, 1, 45);
    return floor() + side({ hip, sh, ha, an: [146, 173], far: { an: [62, 168], toe: [68, 178] }, muscles: (b) => quads(b) + glutes(b), front: () => dumbbell(ha) });
  }],
  'Leg press': [0.8, (t) => {
    const hip = [84, 150];
    const [along, across] = [-0.765, -2.336];
    const an = from(hip, along, mix(68, 42, t));
    const foot = from(an, along, 6);
    return floor() + line([40, 122], [70, 158], 8) + line([70, 160], [98, 163], 8) + line([62, 158], [62, 180]) + line([92, 164], [92, 180]) + line([104, 172], [214, 66], 4)
      + side({ hip, sh: from(hip, -2.3, TORSO), an, toe: from(an, across, 12), ha: [90, 158], elbow: 1, muscles: (b) => quads(b) + glutes(b) })
      + line(from(foot, across, 22), from(foot, across, -14), 6) + plate(from(foot, along, 22), 14);
  }],
  'Výskoky na debnu': [1, (t) => {
    const lift = Math.sin(t * Math.PI);
    const hip = plus(mix([68, 134], [166, 84], t), 0, -34 * lift);
    const an = plus(mix([84, 173], [168, 145], t), 0, -30 * lift);
    const sh = from(hip, mix(-0.85, -1.45, t), TORSO);
    return floor() + box(140, 152, 62, 28) + side({ hip, sh, an, ha: plus(sh, ...mix([-30, 30], [30, 28], t)), elbow: 1, muscles: (b) => quads(b) + glutes(b) + calves(b) });
  }],
  'Hip thrust': [0, (t) => {
    const hip = mix([111, 129], [101, 160], t);
    return floor() + box(34, 142, 34, 38, 5) + side({ hip, sh: mix([66, 131], [66, 130], t), an: [152, 173], ha: plus(hip, -4, -12), nod: mix(0.35, 0.6, t), muscles: hamstrings, front: (b) => plate(plus(hip, 0, -10), 17) + muscle(b.hip, b.sh, -0.05, -8, 7, 4) });
  }],
  'Výpony na lýtka': [1, (t) => {
    const an = mix([113, 169], [116, 156], t);
    const sh = plus(an, 2, -115);
    return floor() + box(117, 171, 40, 9, 2) + side({ hip: plus(an, 1, -69), kn: plus(an, 2, -34), sh, an, toe: [127, 167], ha: plus(sh, 1, 45), muscles: calves, front: () => dumbbell(plus(sh, 1, 45)) });
  }],

  'Tlak nad hlavu': [0.9, (t) => {
    const hy = mix(62, 20, t);
    return floor(183) + front({
      y: 64, hand: (k) => [X + k * 28, hy], armMuscles: ({ sh, el, k }) => muscle(sh, el, 0.12, 0, 7, 5) + muscle(sh, el, 0.66, k * 2, 6, 2.4),
    }) + barbell(hy) + both((k) => dot([X + k * 28, hy], 4.6, BODY));
  }],
  Upažovanie: [1, (t) => {
    const a = mix(1.4, 0.02, t);
    const hand = (k) => [X + k * (18 + 45 * Math.cos(a)), 64 + 45 * Math.sin(a)];
    return floor(183) + front({ y: 64, hand, bend: 1, armMuscles: ({ sh, el }) => muscle(sh, el, 0.15, 0, 8, 5) }) + both((k) => plate(hand(k), 8));
  }],
  'Face pull': [1, (t) => {
    const hand = (k) => [X + k * mix(5, 33, t), mix(50, 40, t)];
    return floor(183) + box(X - 8, -6, 16, 188) + both((k) => cable([X, 34], hand(k))) + front({
      y: 64, hand, elbow: (k) => [X + k * mix(28, 41, t), mix(62, 60, t)],
      muscles: both((k) => muscle([X + k * 4, 68], [X + k * 14, 74], 0.5, 0, 7, 4)), armMuscles: ({ sh, el }) => muscle(sh, el, 0.15, 0, 7.5, 5),
    });
  }],
  'Vonkajšia rotácia ramena': [1, (t) => {
    const ha = [X + mix(0, 45, t), 88 + 4 * Math.sin(t * Math.PI)];
    return floor(183) + box(44, 20, 14, 162) + front({
      y: 64, hand: (k) => (k > 0 ? ha : [X - 24, 109]), elbow: (k) => (k > 0 ? [X + 23, 87] : null),
      armMuscles: ({ sh, el, k }) => (k > 0 ? muscle(sh, el, 0.1, 0, 7.5, 5) : ''),
    }) + cable([58, 88], ha) + dot(ha, 4.6, BODY);
  }],

  'Bicepsový zdvih': [0.75, (t) => curl(t, (ha) => plate(ha, 8.5))],
  'Kladivový zdvih': [0.75, (t) => curl(t, (ha, a) => dumbbell(ha, a + Math.PI / 2) + dot(ha, 4, BODY))],
  'Tricepsové stláčanie kladky': [0.9, (t) => {
    const el = [111, 84];
    const ha = from(el, mix(-0.6, 1.3, t), FOREARM);
    return floor() + box(160, 6, 14, 174) + line([140, 10], [166, 10]) + cable([140, 12], ha) + side({ ...upright, el, ha, front: (b) => triceps(b) + dumbbellGrip(ha) });
  }],
  'Francúzsky tlak': [0.6, (t) => {
    const body = lying(14);
    const el = from(body.sh, -1.75, ARM);
    const ha = from(el, mix(-1.7, -3.3, t), FOREARM);
    return floor() + flatBench(14) + side({ ...body, el, ha, gear: plate(ha, 12), front: triceps });
  }],

  Plank: [0, (t) => floor() + side({ ...belowPlank(Math.sin(t * Math.PI) * 0.8), el: [73, 173], ha: [52, 174], muscles: (b) => muscle(b.sh, b.hip, 0.62, 4.5, 14, 4) })],
  'Bočný plank': [0, (t) => {
    const sag = Math.sin(t * Math.PI);
    const [sh, an] = [[76, 146], [188, 172]];
    const hip = plus(mix(sh, an, 0.4), 0, -sag);
    const upper = { sh, el: [99, 130], ha: [115, 144] };
    return floor() + side({ sh, hip, an, toe: [196, 162], kn: mix(hip, an, 0.52), el: [75, 171], ha: [59, 175], nod: -0.1, muscles: (b) => muscle(b.sh, b.hip, 0.68, 4.5, 13, 4) }) + arm(upper);
  }],
  'Hollow hold': [0, (t) => {
    const a = 0.05 * Math.sin(t * Math.PI);
    const hip = [116, 165];
    const sh = from(hip, Math.PI + 0.24 + a, TORSO);
    const an = from(hip, -0.2 - a, 69.9);
    return floor(177) + side({ hip, sh, an, toe: plus(an, 13, -5), ha: from(sh, Math.PI + 0.42 + a, 45.5), nod: 0.25, muscles: belly });
  }],
  'Prednožovanie vo vise': [0.95, (t) => {
    const hip = [108, 106];
    const a = mix(1.5, -0.12, t);
    const an = from(hip, a, 69);
    return line([66, 186], [66, 14]) + line([66, 14], [110, 14]) + side({ hip, sh: [109, 60], ha: [110, 16], an, toe: from(an, a - 0.7, 13), muscles: (b) => muscle(b.sh, b.hip, 0.62, -5, 13, 4) + muscle(b.hip, b.kn, 0.55, -3, 9, 3.2) }) + dot([110, 14], 5, STEEL);
  }],
  'Russian twist': [0.9, (t) => {
    const x = X + mix(-23, 23, t);
    const legs = (k) => {
      const [h, m, a] = [[X + k * 9, 146], [X + k * 16, 136], [X + k * 11, 166]];
      return limb(m, a, 6.8, 4.4, BODY) + limb(a, [X + k * 13, 173], 4.6, 4, BODY) + limb(h, m, 10, 8, SHORTS);
    };
    return floor() + front({
      y: 96, legs, legsOver: true, hand: (k) => [x + k * 7, 118], bend: -1,
      muscles: both((k) => muscle([X + k * 13, 108], [X + k * 9, 132], 0.6, 0, 9, 3.6)),
    }) + ball([x, 118], 10);
  }],
  'Dead bug': [0.9, (t) => {
    const [sh, hip] = [[84, 165], [130, 165]];
    const kn = from(hip, -1.45, THIGH);
    const farKnee = from(hip, mix(-1.45, -0.35, t), THIGH);
    const farAnkle = from(farKnee, mix(0, -0.08, t), SHIN);
    return floor() + side({
      hip, sh, kn, an: plus(kn, SHIN, 2), toe: plus(kn, SHIN + 4, -10), ha: from(sh, mix(-1.5, -2.85, t), 45.5), elbow: 1,
      far: { kn: farKnee, an: farAnkle, toe: plus(farAnkle, 4, -12), ha: from(sh, -1.45, 45.5) }, muscles: belly,
    });
  }],
  'Hody medicinbalom': [0, (t) => {
    const hip = mix([112, 106], [88, 124], t);
    const sh = from(hip, mix(-1.55, -0.6, t), TORSO);
    const ha = plus(sh, ...mix([4, -45], [22, 36], t));
    const drop = Math.max(0, t - 0.75) * 4;
    return floor() + side({ hip, sh, an: [110, 173], ha, muscles: (b) => belly(b) + muscle(b.sh, b.hip, 0.3, 3, 10, 4.5) })
      + ball(mix(plus(ha, 6, mix(-6, 8, t)), [ha[0] + 12, 168], drop));
  }],

  'Stláčanie vystretými rukami': [0.15, (t) => {
    const hip = [98, 107];
    const sh = from(hip, -1.2, TORSO);
    const ha = from(sh, mix(-0.4, 1.75, t), 45);
    return floor() + box(192, 6, 14, 174) + line([176, 10], [198, 10]) + cable([176, 12], ha)
      + side({ hip, sh, an: [104, 173], ha, muscles: backMuscle, front: (b) => triceps(b) + dumbbellGrip(ha) });
  }],
  'Príťahy v ľahu na lavičke': [0.9, (t) => {
    const ha = mix([152, 132], [146, 115], t);
    return floor() + box(50, 97, 112, 7) + line([66, 104], [66, 180]) + line([124, 104], [124, 180]) + side({
      hip: [104, 86], sh: [150, 85], kn: [69, 88], an: [36, 91], toe: [28, 101], ha, elbow: 1, gear: plate(ha, 15), muscles: (b) => muscle(b.sh, b.hip, 0.35, 4, 14, 5), front: biceps(t),
    });
  }],
  'Príťah jednoručky': [0.9, (t) => {
    const hip = [90, 109];
    const ha = mix([133, 134], [104, 113], t);
    return floor() + box(146, 132, 66, 8, 4) + line([158, 140], [158, 180]) + line([200, 140], [200, 180]) + side({
      hip, sh: from(hip, -0.42, TORSO), an: [106, 173], ha, elbow: 1, far: { an: [58, 166], toe: [64, 178], ha: [164, 129], elbow: -1 }, muscles: backMuscle, front: (b) => biceps(t)(b) + dumbbell(ha),
    });
  }],
  'Kozácky drep': [1, (t) => {
    const [dx, y] = [mix(0, -31, t), mix(59, 88, t)];
    const legs = (k) => {
      const [hip, an] = [[X + k * 8, y + 50], [X + k * 38 - dx, 172]];
      const kn = joint(hip, an, THIGH, SHIN, -k);
      return limb(an, plus(an, k * 6, 5), 4.4, 3.6, BODY) + limb(kn, an, 6.4, 4, BODY) + limb(hip, kn, 9.5, 6.6, BODY) + limb(hip, mix(hip, kn, 0.45), 10, 8.8, SHORTS) + muscle(hip, kn, 0.66, 0, 8.5, 3.4);
    };
    return floor() + `<g transform="translate(${n(dx)} 0)">${front({ y, legs, hand: (k) => [X + k * 4, y + 14], bend: -1 })}</g>`;
  }],
  Predkopy: [0.9, (t) => {
    const [hip, kn] = [[92, 124], [128, 125]];
    const shin = mix(1.65, 0.05, t);
    const an = from(kn, shin, SHIN);
    const pad = from(from(kn, shin, SHIN - 5), shin - Math.PI / 2, 9);
    return floor() + line([64, 82], [78, 134], 8) + line([78, 139], [122, 139], 8) + line([98, 143], [98, 180], 6) + line([74, 180], [140, 180]) + side({
      hip, sh: from(hip, -1.8, TORSO), kn, an, toe: from(an, shin - Math.PI / 2, 13), ha: [98, 129], elbow: 1, muscles: quads,
    }) + line(kn, pad, 3.5) + dot(pad, 6.5, STEEL);
  }],
  Zákopy: [0.85, (t) => {
    const [sh, hip, kn] = [[66, 114], [112, 115], [148, 116]];
    const shin = mix(0.05, -1.85, t);
    const an = from(kn, shin, SHIN);
    const pad = from(from(kn, shin, SHIN - 4), shin - Math.PI / 2, 9);
    return floor() + box(44, 126, 98, 8, 4) + line([62, 134], [62, 180]) + line([126, 134], [126, 180]) + line([142, 130], kn, 4) + line(kn, pad, 3.5) + side({
      hip, sh, kn, an, toe: from(an, shin + Math.PI / 2, 13), el: [58, 136], ha: [68, 150], muscles: (b) => muscle(b.hip, b.kn, 0.62, -3, 12, 4.2),
    }) + dot(pad, 6.5, STEEL);
  }],
  'Fred combo': [4 / 9, (t) => {
    const place = t * (FRED.length - 1);
    const i = Math.min(Math.floor(place), FRED.length - 2);
    const [depth, upper, fore] = mix(FRED[i], FRED[i + 1], smooth(place - i));
    const body = squat(depth, -1.15);
    const arms = armAt(body.sh, [[upper, fore], [upper, fore]], 0);
    const shift = (p) => plus(p, 7, -3);
    const far = { sh: shift(body.sh), el: shift(arms.el), ha: shift(arms.ha) };
    return floor() + plate(far.ha, 8.5) + side({
      ...body, ...arms, far, muscles: (b) => quads(b) + glutes(b), front: (b) => muscle(b.sh, b.el, 0.12, 0, 7, 4.8) + plate(b.ha, 8.5),
    });
  }, 10000],
  'Vnútorná rotácia ramena': [0.9, (t) => {
    const ha = [X + mix(45, -2, t), 88 + 4 * Math.sin(t * Math.PI)];
    return floor(183) + box(190, 20, 14, 162) + cable([190, 88], ha) + front({
      y: 64, hand: (k) => (k > 0 ? ha : [X - 24, 109]), elbow: (k) => (k > 0 ? [X + 23, 87] : null),
      armMuscles: ({ sh, el, k }) => (k > 0 ? muscle(sh, el, 0.1, 0, 7.5, 5) : ''),
    }) + dot(ha, 4.6, BODY);
  }],
  'Zdvihy do Y': [1, (t) => box(X - 34, 22, 68, 164, 8) + front({
    y: 68, hand: (k) => [X + k * mix(62, 42, t), mix(66, 30, t)],
    muscles: both((k) => muscle([X + k * 5, 72], [X + k * 12, 92], 0.4, 0, 10, 4)), armMuscles: ({ sh, el }) => muscle(sh, el, 0.12, 0, 7, 4.6),
  })],
  'Klik plus': [1, (t) => {
    const an = [190, 168];
    const y = t < 0.65 ? mix(157, 137, t / 0.65) : mix(137, 130, (t - 0.65) / 0.35);
    const sh = [190 - Math.sqrt(116 ** 2 - (168 - y) ** 2), y];
    return floor() + side({ sh, hip: mix(sh, an, TORSO / 116), an, toe: [193, 177], ha: [76, 176], muscles: (b) => muscle(b.sh, b.hip, 0.38, 3, 10, 5), front: triceps });
  }],
  'Kraulové nohy v ľahu': [0, (t) => {
    const kick = 0.5 - 0.5 * Math.cos(3 * Math.PI * t);
    const hip = [116, 168];
    const [near, far] = [from(hip, mix(-0.42, -0.1, kick), 69.9), from(hip, mix(-0.1, -0.42, kick), 69.9)];
    return floor() + side({ hip, sh: [70, 166], an: near, toe: plus(near, 13, -5), ha: [115, 174], elbow: 1, far: { an: far, toe: plus(far, 13, -5) }, muscles: belly });
  }],
  'Plank s kraulovým záberom': [0.42, (t) => {
    const [sh, an] = [[78, 134], [190, 168]];
    const circle = mix(1.6, 6.4, t);
    return floor() + side({ sh, hip: mix(sh, an, TORSO / 116), an, toe: [193, 177], ha: from(sh, circle, 45), far: { ha: [77, 176] }, muscles: (b) => muscle(b.sh, b.hip, 0.62, 4.5, 14, 4), front: (b) => muscle(b.sh, b.el, 0.12, 0, 7, 4.6) });
  }],

  'Výskok z drepu': [1, (t) => {
    const air = Math.max(0, t - 0.5) * 2;
    const hip = mix([82, 140], [110, 90], t);
    const an = [108, 173 - 15 * air];
    const sh = from(hip, mix(-0.95, -1.52, t), TORSO);
    return floor() + side({ hip, sh, an, toe: mix([122, 178], [115, 170], air), ha: from(sh, mix(2.3, -1.4, t), 45), elbow: 1, nod: 0.08, muscles: (b) => quads(b) + glutes(b) + calves(b) });
  }],
  'Skok do diaľky': [0.45, (t) => {
    const air = Math.sin(t * Math.PI);
    const hip = plus(mix([44, 138], [154, 137], t), 0, -48 * air);
    const an = plus(mix([54, 173], [168, 173], t), -14 * air, -36 * air);
    const sh = from(hip, mix(-0.8, -1, t), TORSO);
    return floor() + side({ hip, sh, an, ha: from(sh, mix(2.5, 0.35, t) - 0.9 * air, 45), elbow: 1, muscles: (b) => quads(b) + glutes(b) + calves(b) });
  }],
  'Vysoký ťah': [1, (t) => {
    const hip = mix([94, 114], [111, 101], t);
    const sh = from(hip, mix(-0.75, -1.52, t), TORSO);
    const an = mix([110, 173], [112, 169], t);
    const ha = mix([128, 127], [129, 68], t);
    return floor() + side({ hip, sh, an, toe: [124, 178], ha, gear: plate(ha, 15), muscles: (b) => glutes(b) + hamstrings(b) + muscle(b.sh, b.hip, 0.15, 6, 9, 4) });
  }],

  'Expander kraul': [0.3, (t) => cordPull(t, 1 - t)],
  'Expander motýľ': [0.65, (t) => cordPull(t)],
  'Expander znak': [0.35, (t) => {
    const body = lying(30);
    const reach = (u) => armAt(body.sh, [[3.3, 3.2], [2.2, 2.95], [1, 1.3], [0.15, 0.1]], u);
    const [near, far] = [reach(t), reach(1 - t)];
    return floor() + box(6, 30, 8, 150) + flatBench(30) + cord([12, 112], far.ha) + side({ ...body, ...near, far, muscles: (b) => muscle(b.sh, b.hip, 0.4, 3, 13, 5) }) + cord([12, 112], near.ha) + dot(near.ha, 4.4, BODY);
  }],
  'Expander prsia': [0.6, (t) => {
    const keys = [[4, 24], [36, 38], [28, 62], [6, 58]];
    const elbows = [[17, 48], [38, 60], [42, 70], [30, 78]];
    const hand = (k) => { const [x, y] = along(keys, t); return [X + k * x, y]; };
    return box(X - 30, -10, 60, 7) + both((k) => cord([X, -4], hand(k))) + front({
      y: 72, hand, elbow: (k) => { const [x, y] = along(elbows, t); return [X + k * x, y]; }, muscles: lats(72),
    });
  }],
  'Expander záchyt': [0.95, (t) => cordPull(t * 0.33)],
  'Expander dotiahnutie': [0.9, (t) => {
    const { sh } = cordStance;
    const el = from(sh, 2.75, ARM);
    const arms = { el, ha: from(el, mix(1.1, 2.75, t), FOREARM) };
    return cordFigure(arms, beside(arms), true);
  }],
  'Expander rozpažovanie': [1, (t) => {
    const hand = (k) => [X + k * mix(16, 62, t), 66];
    return floor(183) + front({
      y: 64, hand, elbow: (k) => [X + k * mix(21, 41, t), mix(76, 67, t)], armMuscles: ({ sh, el }) => muscle(sh, el, 0.15, 0, 7.5, 4.8),
    }) + cord(hand(-1), hand(1)) + both((k) => dot(hand(k), 4.6, BODY));
  }],
};

// Pomocné kresby cvikov vyššie
/** Bod na lomenej čiare cez zadané polohy, `t` 0 až 1. */
function along(keys, t) {
  const place = Math.max(0, Math.min(1, t)) * (keys.length - 1);
  const i = Math.min(Math.floor(place), keys.length - 2);
  return mix(keys[i], keys[i + 1], place - i);
}
/** Ruka zadaná uhlami ramena a predlaktia v jednotlivých fázach. */
function armAt(sh, keys, t) {
  const [upper, fore] = along(keys, t);
  const el = from(sh, upper, ARM);
  return { el, ha: from(el, fore, FOREARM) };
}
const cordStance = { hip: [84, 109], sh: from([84, 109], -0.42, TORSO), an: [94, 173] };

/** Druhá ruka, ktorá ide súbežne; mierne posunutá, aby ju bolo vidieť. */
function beside({ el, ha }) {
  const shift = (p) => plus(p, 7, -4);
  return { sh: shift(cordStance.sh), el: shift(el), ha: shift(ha) };
}

/** Predklon s expanderom upevneným vpredu; `near` a `far` sú ruky. */
function cordFigure(near, far, onlyArms = false) {
  const anchor = [222, 84];
  return floor() + box(221, 20, 8, 160) + cord(anchor, far.ha) + side({
    ...cordStance, ...near, far, nod: 0.15, muscles: (b) => (onlyArms ? '' : backMuscle(b)), front: triceps,
  }) + cord(anchor, near.ha) + dot(near.ha, 4.4, BODY);
}
/** Záber s vysokým lakťom: natiahnutie, záchyt, pritiahnutie, dotiahnutie za bok. */
function cordPull(near, far = null) {
  const pull = (t) => armAt(cordStance.sh, [[-0.15, 0], [0.3, 1.4], [1.5, 1.75], [2.8, 2.7]], t);
  return cordFigure(pull(near), far === null ? beside(pull(near)) : pull(far));
}
function lats(y) { return both((k) => muscle([X + k * 15, y + 4], [X + k * 7, y + 34], 0.45, 0, 14, 5.5)); }
function backMuscle({ sh, hip }) { return muscle(sh, hip, 0.35, 4, 14, 5); }
function calves({ kn, an }) { return muscle(kn, an, 0.3, 2.2, 8.5, 3.2); }
function dumbbellGrip(p) { return line(plus(p, -6, 0), plus(p, 6, 0), 4, STEEL); }
function seatedAway(k) {
  const [m, a] = [[X + k * 17, 138], [X + k * 17, 170]];
  return limb(m, a, 6.4, 4, FAR) + limb([X + k * 9, 128], m, 9.5, 7, SHORTS);
}
/** Činka zo zeme alebo od kolien do stoja. */
function lift(t, low, lean, bar, r, muscles) {
  const hip = mix([110, 105], low, t);
  const sh = from(hip, mix(-1.5, lean, t), TORSO);
  const ha = mix([118, 104], bar, t);
  return floor() + side({ hip, sh, an: [110, 173], ha, gear: plate(ha, r), muscles });
}

// Výrezy kresieb (viewBox), aby figúrka vyplnila obrázok
const VIEWS = {
  'Bench press': '22 43 175 146',
  'Šikmý bench press': '31 32 188 156',
  'Tlaky s jednoručkami': '28 53 162 135',
  Rozpažovanie: '22 24 197 164',
  Kliky: '33 44 173 144',
  Dipy: '15 13 211 176',
  Zhyby: '4 -6 233 194',
  'Sťahovanie kladky': '-1 -14 242 202',
  'Príťahy v predklone': '50 59 156 130',
  'Príťahy na kladke': '56 41 176 147',
  Pullover: '44 50 166 138',
  Hyperextenzie: '40 50 166 138',
  Drep: '-1 16 207 172',
  'Predný drep': '4 16 207 172',
  'Mŕtvy ťah': '5 16 207 173',
  'Rumunský mŕtvy ťah': '17 16 207 173',
  Výpady: '13 27 194 162',
  'Leg press': '20 18 205 170',
  'Výskoky na debnu': '10 -14 244 203',
  'Hip thrust': '24 60 154 128',
  'Výpony na lýtka': '16 -2 229 191',
  'Tlak nad hlavu': '0 -9 240 200',
  Upažovanie: '18 21 204 170',
  'Face pull': '-4 -16 248 207',
  'Vonkajšia rotácia ramena': '-2 10 217 181',
  'Bicepsový zdvih': '21 17 206 172',
  'Kladivový zdvih': '20 17 206 172',
  'Tricepsové stláčanie kladky': '24 -4 231 192',
  'Francúzsky tlak': '40 50 166 138',
  Plank: '31 49 167 139',
  'Bočný plank': '35 43 174 145',
  'Hollow hold': '15 22 194 162',
  'Prednožovanie vo vise': '10 -1 235 196',
  'Russian twist': '41 53 158 132',
  'Dead bug': '26 28 188 157',
  'Hody medicinbalom': '4 -12 241 200',
  Predkopy: '24 36 182 152',
  Zákopy: '25 44 172 144',
  'Fred combo': '-6 -8 236 197',
  'Stláčanie vystretými rukami': '31 -4 231 192',
  'Príťahy v ľahu na lavičke': '16 41 176 147',
  'Príťah jednoručky': '44 40 178 148',
  'Kozácky drep': '2 16 208 173',
  'Vnútorná rotácia ramena': '39 10 217 181',
  'Zdvihy do Y': '18 14 204 170',
  'Klik plus': '33 45 173 144',
  'Kraulové nohy v ľahu': '29 35 182 152',
  'Plank s kraulovým záberom': '21 38 184 154',
  'Výskok z drepu': '-8 -15 244 203',
  'Skok do diaľky': '23 12 212 177',
  'Vysoký ťah': '12 12 212 177',
  'Expander kraul': '50 33 184 153',
  'Expander motýľ': '50 33 184 153',
  'Expander znak': '0 9 214 178',
  'Expander prsia': '20 -14 200 167',
  'Expander záchyt': '50 33 184 153',
  'Expander dotiahnutie': '50 33 184 153',
  'Expander rozpažovanie': '18 21 204 170',
};

export const figureView = (name) => VIEWS[name];
/** Trvanie cviku z viacerých krokov, inak undefined. */
export const sequenceTime = (name) => FIGURES[name][2];
/** Obsah SVG pre cvik v čase `t` 0 až 1; bez času pokojná poloha pre malý obrázok. */
export const drawFigure = (name, t = FIGURES[name][0]) => FIGURES[name][1](t);
