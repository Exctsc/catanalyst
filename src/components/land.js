// The land, drawn as a relief map: every tile is a small landscape of flat facets under one
// light from the top left. Plain shapes only (no blur, no pictures), few and merged by colour,
// so a whole board stays quick to paint and sharp at every zoom.
//
// A shape is [path, fill, more attributes]. Coordinates are board units round a tile's middle:
// its corners are 50 away, its number stands at (0, 9).
export const LAND = {
  forest: { base: '#33683d', light: '#457f47', dark: '#234c2f' },
  pasture: { base: '#93c25c', light: '#b0d877', dark: '#74a546' },
  fields: { base: '#e6b63f', light: '#f6d063', dark: '#c78f27' },
  hills: { base: '#bd5a30', light: '#d87a48', dark: '#93401f' },
  mountains: { base: '#8792a0', light: '#a9b4c0', dark: '#626d7c' },
  desert: { base: '#dfbf85', light: '#eed7a5', dark: '#c29d5f' },
  hidden: { base: '#3d5569', light: '#4c677d', dark: '#2c4052' },
};

const TOKEN = { x: 0, y: 9, r: 19.5 };
const f = n => Math.round(n * 10) / 10;
const poly = points => `M${points.map(([x, y]) => `${f(x)},${f(y)}`).join(' ')}Z`;
const circle = (x, y, r) => `M${f(x - r)},${f(y)}a${f(r)},${f(r)} 0 1 0 ${f(2 * r)},0a${f(r)},${f(r)} 0 1 0 ${f(-2 * r)},0Z`;
const inTile = (x, y, scale) => Math.abs(x) <= 43.3 * scale && Math.abs(y) <= 50 * scale - Math.abs(x) * 0.577;
const offCorner = (x, y, far) => [[0, -50], [43.3, -25], [43.3, 25], [0, 50], [-43.3, 25], [-43.3, -25]].every(([cx, cy]) => Math.hypot(x - cx, y - cy) > far);
const offToken = (x, y, gap = 0) => Math.hypot(x - TOKEN.x, y - TOKEN.y) > TOKEN.r + gap;

// The same tile always looks the same, and no two of a kind on a board do.
function dice(seed) {
  let a = (seed + 1) * 0x9e3779b1;
  return (from = 0, to = 1) => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return from + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (to - from);
  };
}

// A conifer standing at (x, y): its lit side, its dark side and its shadow on the ground.
function pine(x, y, h) {
  const w = h * 0.36, tier = (top, bottom, half) => [
    [[x, top], [x - half, bottom], [x, bottom + half * 0.3]],
    [[x, top], [x + half, bottom], [x, bottom + half * 0.3]],
  ];
  const [l1, d1] = tier(y - h * 0.72, y, w), [l2, d2] = tier(y - h, y - h * 0.42, w * 0.72);
  return { light: [poly(l1), poly(l2)], dark: [poly(d1), poly(d2)], shadow: poly([[x, y + 1], [x + w, y - 0.5], [x + w * 2.5, y + h * 0.2], [x + w * 0.8, y + h * 0.16]]) };
}
function pines(list, tone = {}) {
  const { light = '#5f9a55', dark = '#1f4630', shadow = '#173523' } = tone, rows = [...list].sort((a, b) => a[1] - b[1]), out = [];
  for (let i = 0; i < rows.length; i += 5) {
    const row = rows.slice(i, i + 5).map(t => pine(...t));
    out.push([row.map(t => t.shadow).join(''), shadow, { opacity: 0.55 }], [row.flatMap(t => t.dark).join(''), dark], [row.flatMap(t => t.light).join(''), light]);
  }
  return out;
}

function peak(x, y, w, h, lean = 0) {
  const top = [x + lean, y - h], l = [x - w, y], r = [x + w, y], foot = [x + lean * 0.4 + w * 0.12, y + w * 0.12];
  const on = ([ax, ay], [bx, by], t) => [ax + (bx - ax) * t, ay + (by - ay) * t];
  const sl = on(top, l, 0.36), sm = on(top, foot, 0.3), sr = on(top, r, 0.32);
  return {
    light: poly([top, l, foot]), dark: poly([top, r, foot]),
    ridge: poly([on(top, l, 0.62), on(top, foot, 0.5), on(l, foot, 0.55), on(l, foot, 0.2)]),
    snow: poly([top, sl, on(sl, sm, 0.35).map((n, i) => n - i * h * 0.05), on(sl, sm, 0.65).map((n, i) => n + i * h * 0.06), sm]),
    shade: poly([top, sm, on(sm, sr, 0.4).map((n, i) => n + i * h * 0.07), on(sm, sr, 0.7).map((n, i) => n - i * h * 0.04), sr]),
  };
}
function peaks(list) {
  return list.flatMap(p => {
    const m = peak(...p);
    return [[m.dark, '#4c5667'], [m.light, '#a3aebb'], [m.ridge, '#8793a2'], [m.shade, '#b7c5d6'], [m.snow, '#fbfdff']];
  });
}

function sheep(list) {
  const at = ([x, y, s, flip]) => (dx, dy, r) => circle(x + dx * s * (flip ? -1 : 1), y + dy * s, r * s);
  const every = make => list.map(one => make(at(one), one)).join('');
  return [
    [list.map(([x, y, s]) => `M${f(x - 7 * s)},${f(y + 7.4 * s)}h${f(18 * s)}l${f(4 * s)},${f(1.8 * s)}h${f(-18 * s)}Z`).join(''), '#5f8d3a', { opacity: 0.8 }],
    [list.map(([x, y, s]) => [-4.4, 3].map(dx => `M${f(x + dx * s)},${f(y + 3 * s)}h${f(1.9 * s)}v${f(5 * s)}h${f(-1.9 * s)}Z`).join('')).join(''), '#3a332f'],
    [every(c => c(-5.4, 1, 4.2) + c(-1.6, 2.6, 4.4) + c(2.8, 2.4, 4.4) + c(5.6, 0.6, 4.2)), '#c9c3b2'],
    [every(c => c(-5.4, -0.6, 4.2) + c(-2, -2.8, 4.6) + c(2.6, -2.8, 4.6) + c(5.4, -0.6, 4) + c(0, 0.6, 4.6)), '#fffdf4'],
    [every(c => c(9.4, -1.6, 3) + c(10.6, 0, 2.4)), '#3a332f'],
  ];
}

// A tied sheaf of wheat standing at (x, y): a fan of ears over its band.
function sheaves(list) {
  const stalks = [], dark = [], light = [], band = [];
  for (const [x, y, s] of list) {
    for (const a of [-0.62, -0.31, 0, 0.31, 0.62]) {
      const n = Math.sin(a), c = Math.cos(a), tx = x + n * 22 * s, ty = y - 1 * s - c * 21 * s, along = (d, side) => [tx - n * d * s + c * side * s, ty + c * d * s + n * side * s];
      stalks.push(`M${f(x - n * 8 * s)},${f(y)}L${f(tx)},${f(ty)}`);
      light.push(poly([along(-2, 0), along(2.5, -2.7), along(9.5, -1.7), along(11, 0)]));
      dark.push(poly([along(-2, 0), along(2.5, 2.7), along(9.5, 1.7), along(11, 0)]));
    }
    band.push(poly([[x - 4 * s, y - 7.4 * s], [x + 4 * s, y - 7.4 * s], [x + 3.4 * s, y - 4.4 * s], [x - 3.4 * s, y - 4.4 * s]]));
  }
  return [
    [list.map(([x, y, s]) => `M${f(x - 5 * s)},${f(y)}h${f(10 * s)}l${f(8 * s)},${f(3 * s)}h${f(-11 * s)}Z`).join(''), '#a8741c', { opacity: 0.6 }],
    [stalks.join(''), 'none', { stroke: '#a26f17', strokeWidth: 2, strokeLinecap: 'round' }],
    [dark.join(''), '#b97c17'], [light.join(''), '#ffe9a0'], [band.join(''), '#a5432a'],
  ];
}

// A pile of bricks seen from above its corner: [x, y] is the middle of a brick's front.
function bricks(list) {
  const top = [], front = [], side = [];
  for (const [x, y, s] of list) {
    const w = 7 * s, h = 5.4 * s, d = 4.6 * s;
    front.push(poly([[x - w, y - h / 2], [x + w, y - h / 2], [x + w, y + h / 2], [x - w, y + h / 2]]));
    top.push(poly([[x - w, y - h / 2], [x - w + d, y - h / 2 - d * 0.7], [x + w + d, y - h / 2 - d * 0.7], [x + w, y - h / 2]]));
    side.push(poly([[x + w, y - h / 2], [x + w + d, y - h / 2 - d * 0.7], [x + w + d, y + h / 2 - d * 0.7], [x + w, y + h / 2]]));
  }
  const line = { stroke: '#5e2310', strokeWidth: 0.9, strokeLinejoin: 'round' };
  return [[side.join(''), '#7a2f16', line], [front.join(''), '#cf6a3e', line], [top.join(''), '#f3a77c', line]];
}
const pile = (x, y, s) => [[x - 14.6 * s, y, s], [x, y, s], [x - 7.3 * s, y - 5.6 * s, s]]; // two and one on top

function cactus(x, y, s) {
  const arm = (dx, dy, w, h) => { const l = x + dx * s, t = y + dy * s, r = (w * s) / 2; return `M${f(l)},${f(t + h * s)}v${f(-h * s + r)}a${f(r)},${f(r)} 0 0 1 ${f(2 * r)},0v${f(h * s - r)}Z`; };
  const bar = (dx, dy, w, h) => `M${f(x + dx * s)},${f(y + dy * s)}h${f(w * s)}v${f(h * s)}h${f(-w * s)}Z`;
  return [
    [`M${f(x - 3 * s)},${f(y)}h${f(6 * s)}l${f(13 * s)},${f(5 * s)}h${f(-8 * s)}Z`, '#b48d4e', { opacity: 0.8 }],
    [arm(-3.2, -24, 6.4, 24) + arm(-10.5, -17, 4.6, 9) + bar(-10.5, -9.4, 8, 4) + arm(6, -20, 4.6, 10) + bar(3, -12, 7.6, 4), '#3f7f46'],
    [arm(-3.2, -24, 2.7, 24) + arm(-10.5, -17, 2, 9) + arm(6, -20, 2, 9), '#6fae62'],
  ];
}

// A picture for a card, a button or a harbour: about 40 wide and 30 high round (0, 0).
export const ICON = {
  forest: pines([[-11, 9, 17], [11, 9, 17], [0, 12, 25]], { light: '#7fbf6b', dark: '#1d4a30' }),
  pasture: sheep([[-1, 0, 1.45, false]]),
  fields: sheaves([[-8, 11, 0.95], [8, 11, 0.95], [0, 13, 1.2]]),
  hills: bricks(pile(5.5, 7.5, 1.25)),
  mountains: peaks([[-8, 11, 11, 18, 0], [6, 12, 13, 25, 1]]),
  desert: cactus(0, 13, 1.1),
};

const ground = {
  forest(r) {
    const spots = [];
    for (let y = -36; y <= 44; y += 8.5) for (let x = -40; x <= 40; x += 9.5) {
      const px = x + r(-3, 3) + (Math.round((y + 36) / 8.5) % 2) * 4.7, py = y + r(-2.4, 2.4), h = r(12.5, 18);
      if (inTile(px, py, 0.86) && inTile(px, py - h, 0.98) && offCorner(px, py, 14) && offCorner(px, py - h * 0.7, 12) && [0, 0.4, 0.8, 1].every(t => offToken(px, py - h * t, t ? 0 : 2))) spots.push([px, py, h]);
    }
    for (const x of [-22, -13, -4.5, 4.5, 13, 22]) spots.push([x + r(-2, 2), 43 - Math.abs(x) * 0.42 + r(-1, 1), r(10, 12)]);
    return [[poly([[-50, -4], [-18, -16], [6, 6], [50, -10], [50, 60], [-50, 60]]), LAND.forest.dark, { opacity: 0.45 }], ...pines(spots)];
  },
  pasture(r) {
    const a = r(-4, 4), tufts = [];
    for (let i = 0; i < 26; i++) { const x = r(-38, 38), y = r(-40, 42); if (inTile(x, y, 0.8) && offToken(x, y, 3) && offCorner(x, y, 13)) tufts.push(`M${f(x - 1.6)},${f(y)}l0.6,-3l1,2.2l1,-3l0.6,3.8Z`); }
    const flock = [[-2 + a, -25, 1.12, a > 0], [-24, 28 + a / 3, 0.72, true], [24, 30 - a / 3, 0.72, false]];
    const fence = (x, y, n, slope) => Array.from({ length: n }, (_, i) => `M${f(x + i * 5.5)},${f(y + i * slope)}v-5`).join('') + `M${f(x - 1)},${f(y - 3.4)}l${f((n - 1) * 5.5 + 2)},${f((n - 1) * slope)}`;
    return [
      [`M-50,${f(-20 + a)}Q-22,${f(-40 + a)} 4,${f(-22 + a)}T50,${f(-24 - a)}V60H-50Z`, LAND.pasture.light],
      [`M-50,${f(6 - a)}Q-20,-10 8,6T50,${f(2 + a)}V60H-50Z`, LAND.pasture.base],
      [`M-50,34Q-24,18 0,33T50,${f(28 + a)}V60H-50Z`, LAND.pasture.dark, { opacity: 0.6 }],
      [tufts.join(''), '#5f9440'],
      [fence(-34, -6, 3, 0.7) + fence(24, -7, 3, 0.8), 'none', { stroke: '#7c5a35', strokeWidth: 1.5, strokeLinecap: 'round' }],
      ...sheep(flock),
    ];
  },
  fields(r) {
    const furrows = (x, y, dx, dy, sx, sy, n) => Array.from({ length: n }, (_, i) => `M${f(x + i * sx)},${f(y + i * sy)}l${dx},${dy}`).join('');
    const b = r(-3, 3);
    return [
      [poly([[-50, -60], [50, -60], [50, -14 + b], [-50, 4 + b]]), LAND.fields.light],
      [furrows(-60, -8 + b, 120, -21, 0, -6.4, 9), 'none', { stroke: '#d9a333', strokeWidth: 2.2 }],
      [poly([[-50, 5 + b], [2, -4 + b], [-6, 60], [-50, 60]]), LAND.fields.dark, { opacity: 0.55 }],
      [furrows(-50, 60, 14, -62, 6.6, 0, 9), 'none', { stroke: '#f1c859', strokeWidth: 2 }],
      [poly([[2, -4 + b], [50, -13 + b], [50, 60], [-6, 60]]), '#efc552'],
      [furrows(-6, 16, 60, 26, 0, 7, 7) + furrows(-2, 9, 60, 26, 0, -7, 4), 'none', { stroke: '#cf9a2c', strokeWidth: 2.2 }],
      [`M-50,${f(4.6 + b)}L50,${f(-13.4 + b)}M2,${f(-4 + b)}L-6,60`, 'none', { stroke: '#8f9a3c', strokeWidth: 2.6 }],
      ...sheaves([[-17, -15, 0.86], [17, -17, 0.86], [0, -13.5, 1.12], [-26, 35, 0.6], [27, 34, 0.6]]),
    ];
  },
  hills(r) {
    const a = r(-3, 3);
    return [
      [`M-50,${f(-12 + a)}L-26,-22L-4,-13L20,-24L50,${f(-12 - a)}V60H-50Z`, LAND.hills.light],
      [`M-50,${f(-6 + a)}L-24,-15L0,-5L24,-15L50,-6V60H-50Z`, LAND.hills.base],
      [`M-50,13L-26,${f(5 + a)}L-6,16L18,7L50,15V60H-50Z`, '#a94a25'],
      [`M-50,19L-26,${f(11 + a)}L-6,22L18,13L50,21V60H-50Z`, LAND.hills.base],
      [`M-50,34L-22,27L2,38L26,29L50,36V60H-50Z`, LAND.hills.dark],
      [`M-50,39L-22,32L2,43L26,34L50,41V60H-50Z`, '#a94a25'],
      ...bricks([...pile(6 + a, -23, 1.05), [-27, 31, 0.62], [25, 33, 0.62], [28, 29.4, 0.62]]),
    ];
  },
  mountains(r) {
    const a = r(-3, 3), stones = [];
    for (let i = 0; i < 12; i++) { const x = r(-34, 34), y = r(18, 42), s = r(1.4, 2.8); if (inTile(x, y, 0.8) && offToken(x, y, 4) && offCorner(x, y, 12)) stones.push([x, y, s]); }
    return [
      [poly([[-50, 0], [-20, 14], [14, 4], [50, 16], [50, 60], [-50, 60]]), LAND.mountains.dark, { opacity: 0.55 }],
      ...peaks([[-25, -4, 13, 21, 1], [25, -3, 13, 22 + a, -1], [a, -8, 19, 34, a / 2], [-27, 34, 9, 13, 0], [27, 35, 10, 15 - a / 2, 1]]),
      [stones.map(([x, y, s]) => poly([[x - s, y], [x - s * 0.3, y - s * 1.3], [x + s, y - s * 0.3], [x + s * 0.7, y + s * 0.4]])).join(''), '#c4ccd6'],
      [stones.map(([x, y, s]) => poly([[x + s, y - s * 0.3], [x + s * 0.7, y + s * 0.4], [x - s * 0.1, y + s * 0.3]])).join(''), '#434d5c'],
    ];
  },
  desert(r) {
    const a = r(-4, 4);
    return [
      [`M-50,${f(-10 + a)}Q-26,-34 0,-16T50,-20V60H-50Z`, LAND.desert.light],
      [`M-50,${f(2 + a)}Q-14,-22 14,-2T50,-6V60H-50Z`, LAND.desert.base],
      [`M-50,24Q-24,4 4,20T50,14V60H-50Z`, LAND.desert.dark, { opacity: 0.6 }],
      [`M-50,30Q-24,10 4,26T50,20V60H-50Z`, LAND.desert.light],
      [`M-36,33q6,-4 12,0t12,0M6,38q6,-4 12,0t12,0M-14,-30q5,-3 10,0M18,2q5,-3 10,0`, 'none', { stroke: '#c9a466', strokeWidth: 1.6, strokeLinecap: 'round' }],
    ];
  },
  hidden() {
    return [
      [poly([[-50, -60], [50, -60], [-50, 40]]), LAND.hidden.light, { opacity: 0.35 }],
      [`M-30,-18L0,-35L30,-18V17L0,34L-30,17Z`, 'none', { stroke: '#6d8ba3', strokeWidth: 1.4, strokeDasharray: '1.5 5', strokeLinecap: 'round' }],
    ];
  },
};

const made = new Map();
// Everything on one tile, bottom first. `bare`: no number stands on it.
export function landscape(terrain, seed, bare = false) {
  const key = `${terrain} ${seed} ${bare}`;
  if (!made.has(key)) {
    const extra = terrain !== 'desert' ? [] : bare ? [...cactus(-9, 22, 1.5), ...cactus(17, 31, 0.8)] : [...cactus(0, -11, 0.95), ...cactus(-26, 33, 0.6)];
    made.set(key, [...(ground[terrain]?.(dice(seed)) ?? []), ...extra]);
  }
  return made.get(key);
}

// A colour with some white or black mixed in: amount from -1 (black) to 1 (white).
export function tone(hex, amount) {
  const n = parseInt(hex.slice(1), 16), to = amount > 0 ? 255 : 0, by = Math.abs(amount);
  const mix = c => Math.round(c + (to - c) * by);
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map(c => mix(c).toString(16).padStart(2, '0')).join('')}`;
}
