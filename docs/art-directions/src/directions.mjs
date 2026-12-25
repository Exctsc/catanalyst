// Five art directions for the board, drawn as plain vectors. Every shape is made around (0, 0) in the board's own units
// (a hex is 50 from its middle to a corner), so whatever is picked can go into the app as it is.
// A direction: { name, idea, sea, plate, hex, road, house, city, robber, port, rules, inks }.
export const TERRAINS = ['forest', 'hills', 'pasture', 'fields', 'mountains', 'desert'];
export const NAMES = { forest: 'Wood', hills: 'Brick', pasture: 'Sheep', fields: 'Wheat', mountains: 'Ore', desert: 'Desert' };
export const OF = { wood: 'forest', brick: 'hills', sheep: 'pasture', wheat: 'fields', ore: 'mountains' };
export const pips = n => 6 - Math.abs(7 - n);
const hot = n => n === 6 || n === 8;
const f = n => Math.round(n * 100) / 100;

const corners = (r, x = 0, y = 0) => [[0, -r], [r * 0.866, -r / 2], [r * 0.866, r / 2], [0, r], [-r * 0.866, r / 2], [-r * 0.866, -r / 2]].map(([a, b]) => [f(a + x), f(b + y)]);
const pts = list => list.map(p => p.map(f).join(',')).join(' ');
const poly = (list, fill, more = '') => `<polygon points="${pts(list)}" fill="${fill}" ${more}/>`;
const path = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const line = (d, stroke, w, more = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" ${more}/>`;
const disc = (x, y, r, fill, more = '') => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${fill}" ${more}/>`;
const rect = (x, y, w, h, fill, more = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill}" ${more}/>`;
const at = (x, y, s, k = 1) => `<g transform="translate(${f(x)},${f(y)})${k === 1 ? '' : ` scale(${k})`}">${s}</g>`;
const turned = (x, y, deg, s) => `<g transform="translate(${f(x)},${f(y)}) rotate(${f(deg)})">${s}</g>`;
let clips = 0;
export const startClipsAt = n => { clips = n; }; // so that two sets of drawings on one page do not share names
const clipped = (shape, s) => { const id = `c${++clips}`; return `<clipPath id="${id}">${shape}</clipPath><g clip-path="url(#${id})">${s}</g>`; };
// A road from corner to corner, kept off both by the same length: { x, y, half, deg }.
const span = ([x1, y1], [x2, y2], keep = 0.68) => ({ x: (x1 + x2) / 2, y: (y1 + y2) / 2, half: (Math.hypot(x2 - x1, y2 - y1) * keep) / 2, deg: (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI });

// A woolly outline: n bumps round an ellipse.
const wool = (x, y, rx, ry, n) => { const at = i => [f(x + rx * Math.cos((i * 2 * Math.PI) / n - 0.3)), f(y + ry * Math.sin((i * 2 * Math.PI) / n - 0.3))], bump = f((Math.PI * (rx + ry)) / n / 1.75); return `M${at(0)}${Array.from({ length: n }, (_, i) => `A${bump},${bump} 0 0 1 ${at(i + 1)}`).join('')}Z`; };

export function directions(num) { // num(font, text, x, y, capHeight, fill): a number as an outline, centred
  // ---------------------------------------------------------------- 1. CUT
  const K = '#15161A', P = '#FFFFFF', R1 = '#F2452D', Y1 = '#FFC414', G1 = '#12A05C', O1 = '#7489AB';
  const cutArt = {
    forest: [G1, k => poly([[0, -43], [13, -25], [7.5, -25], [21, -9], [13, -9], [27, 9], [-27, 9], [-13, -9], [-21, -9], [-7.5, -25], [-13, -25]], k)
      + poly([[42, -20], [52, -4], [47, -4], [56, 9], [28.5, 9], [37, -4], [32, -4]], k) + poly([[-42, -20], [-32, -4], [-37, -4], [-28.5, 9], [-56, 9], [-47, -4], [-52, -4]], k), K],
    hills: [P, k => [[-60, -4], [-26, -4], [8, -4], [42, -4], [-43, -18], [-9, -18], [25, -18], [-60, -32], [-26, -32], [8, -32], [42, -32], [-43, -46], [-9, -46], [25, -46]].map(([x, y]) => rect(x + 1.7, y + 1.5, 30.6, 11, k)).join(''), R1],
    pasture: [G1, k => path('M-22,-27H12A14.5,14.5 0 0 1 12,2H-14A15,15 0 0 1 -22,-27Z', k) + rect(-13, 0, 6, 10, K) + rect(8, 0, 6, 10, K) + poly([[-36, -26], [-20, -30], [-17, -14], [-25, -7], [-33, -10]], K), P],
    fields: [Y1, k => rect(-1.9, -22, 3.8, 32, k) + poly([[0, -38], [6, -31], [0, -22], [-6, -31]], k)
      + [1, -1].map(m => [-20, -8, 4].map(y => poly([[2.6 * m, y], [2.6 * m, y - 8], [11 * m, y - 15], [15 * m, y - 15], [15 * m, y - 9], [7 * m, y]], k) + line(`M${15 * m},${y - 15}L${27 * m},${y - 27}`, k, 2)).join('')).join('') + line('M0,-36V-50', k, 2), K],
    mountains: [O1, k => poly([[-33, 10], [-39, -7], [-28, -20], [-13, -17], [-6, 10]], k) + poly([[-28, -20], [-13, -17], [-18, -8]], P) + poly([[-28, -20], [-18, -8], [-39, -7]], K, 'fill-opacity="0.35"') + poly([[-10, 10], [-15, -16], [3, -36], [23, -28], [30, 10]], k) + poly([[3, -36], [23, -28], [11, -14]], P) + poly([[3, -36], [11, -14], [-15, -16]], K, 'fill-opacity="0.35"') + poly([[26, 10], [27, -5], [36, -11], [45, -3], [44, 10]], k) + poly([[27, -5], [36, -11], [37, -2]], P), K],
    desert: ['#F1E3C0', () => poly([[-60, 10], [-14, -16], [6, -20], [60, 4], [60, 10]], Y1) + path('M6,-20C2,-10 14,-4 4,2C-2,6 6,8 4,10H60V4Z', K), Y1],
  };
  const cut = {
    name: 'Cut', idea: 'One big shape in each hex, cut off by one straight line, with the number set straight on the white.', sea: '#BFD3E6', plate: P, coast: 8,
    hex(t, n, robbed) {
      const [ground, art, ink] = cutArt[t], shape = poly(corners(46.2), '#000');
      const g = robbed ? '#C6CCD3' : ground, k = robbed ? '#9AA3AD' : ink, body = robbed ? art(k).replaceAll(K, '#7C858F') : art(k), c = robbed ? '#9AA3AD' : hot(n) ? R1 : K;
      // A thin white line keeps the picture apart from the number.
      return clipped(shape, `${rect(-50, -50, 100, 55, g)}${at(0, -5, body)}${rect(-50, 5, 100, 50, P)}`)
        + (n ? num('cut', n, 0, 17, 18, c) + Array.from({ length: pips(n) }, (_, i) => rect((i - (pips(n) - 1) / 2) * 6.6 - 2.5, 29, 5, 3.4, c)).join('') : '');
    },
    road(a, b, c) { const s = span(a, b, 0.6); return turned(s.x, s.y, s.deg, rect(-s.half - 2, -6.4, 2 * s.half + 4, 12.8, P) + rect(-s.half, -4.4, 2 * s.half, 8.8, c)); },
    house: c => poly([[-10, 10], [-10, -3], [0, -13], [10, -3], [10, 10]], c, `stroke="${P}" stroke-width="5" paint-order="stroke" stroke-linejoin="miter"`),
    city: c => poly([[-15, 11], [-15, -11], [-7.5, -19], [0, -11], [0, -3], [15, -3], [15, 11]], c, `stroke="${P}" stroke-width="5" paint-order="stroke" stroke-linejoin="miter"`) + rect(-10, -9, 5, 5, P),
    robber: () => { const o = `stroke="${P}" stroke-width="5" stroke-linejoin="round"`, cloak = [[-5, -4], [5, -4], [14, 16], [-14, 16]], brim = [[-14, -10], [14, -10], [14, -6.4], [-14, -6.4]], crown = [[-7, -20], [7, -20], [8, -9], [-8, -9]]; return [cloak, brim, crown].map(q => poly(q, K, o)).join('') + [cloak, brim, crown].map(q => poly(q, K)).join(''); },
    robberAt: [22, -12],
    port({ type, a, b, x, y }) {
      const t = OF[type], [g, , ink] = t ? cutArt[t] : [K, null, P];
      return line(`M${a}L${x},${y}L${b}`, P, 5, 'stroke-linejoin="round"') + at(x, y, disc(0, 0, 21, P) + clipped('<circle r="17.6"/>', rect(-20, -20, 40, 22, g) + (t ? at(0, -4, cutArt[t][1](ink), 0.36) : at(0, -8.5, line('M0,-6V6M-6,1A6,6 0 0 0 6,1M-3.4,-3H3.4', P, 2.4))) + rect(-20, 1, 40, 20, K)) + num('cut', t ? '2:1' : '3:1', 0, 8.4, 8.6, P));
    },
    inks: [['Black', K], ['White', P], ['Red', R1], ['Yellow', Y1], ['Green', G1], ['Slate', O1], ['Sea', '#BFD3E6']],
    rules: ['No shading at all. A shape is there or it is not.', 'Two or three inks to a hex, all from the same small set.', 'Every hex is cut at the same height, so numbers line up across the board.'],
  };

  // ---------------------------------------------------------------- 2. SUITS
  const D2 = '#16181D', felt = '#0F7A5A';
  const suit = {
    forest: ['#3FCB85', 'M0,-11L5.4,-3.4H3L8.4,4.4H1.7L3,10.6H-3L-1.7,4.4H-8.4L-3,-3.4H-5.4Z'],
    hills: ['#FF6B4A', 'M-5,-9.2H5V-3.2H-5ZM-10.4,-1.6H-0.8V4.4H-10.4ZM0.8,-1.6H10.4V4.4H0.8Z'],
    pasture: ['#FFFFFF', `${wool(2.6, -1.6, 7.6, 5.4, 9)}M-1.4,5.8H1.4V10.6H-1.4ZM5.2,5.8H8V10.6H5.2ZM-13,-6.4L-8.4,-8.6L-6.6,-6.6L-7,-0.4L-9,2.6L-11.4,1Z`],
    fields: ['#FFC93C', 'M0,-12C3.2,-9.2 3.2,-6 0,-3.6C-3.2,-6 -3.2,-9.2 0,-12ZM0.9,1.4C1.4,-3.4 4.6,-5.4 8,-5.4C8,-1.4 5,1.6 0.9,1.4ZM-0.9,1.4C-1.4,-3.4 -4.6,-5.4 -8,-5.4C-8,-1.4 -5,1.6 -0.9,1.4ZM0.9,8C1.4,3.2 4.6,1.2 8,1.2C8,5.2 5,8.2 0.9,8ZM-0.9,8C-1.4,3.2 -4.6,1.2 -8,1.2C-8,5.2 -5,8.2 -0.9,8ZM-0.9,8H0.9V11.6H-0.9Z'],
    mountains: ['#8FB1F0', 'M-12.4,-0.6C-9.4,-7.4 -5,-9.8 0,-9.8C5,-9.8 9.4,-7.4 12.4,-0.6C9,-3.6 5.6,-4.8 2,-5V11.4H-2V-5C-5.6,-4.8 -9,-3.6 -12.4,-0.6Z'],
  };
  const orbit = { 1: [-90], 2: [180, 0], 3: [-90, 30, 150], 4: [-135, -45, 45, 135], 5: [-90, -18, 54, 126, 198] };
  const suits = {
    name: 'Suits', idea: 'Five new suits on a black deck. The number of symbols is the number of pips, so a rich hex looks rich.', sea: felt, plate: null, coast: 0,
    hex(t, n, robbed) {
      const face = robbed ? '#C9CED6' : D2, card = poly(corners(43.6), face, `stroke="${robbed ? D2 : face}" stroke-width="6" stroke-linejoin="round"`) + (robbed ? poly(corners(43.6), face, `stroke="${face}" stroke-width="2" stroke-linejoin="round"`) : '');
      if (t === 'desert') return card + disc(0, 0, 9, '#E8DCC0') + Array.from({ length: 8 }, (_, i) => turned(0, 0, i * 45, poly([[13, -3.4], [23, 0], [13, 3.4]], '#E8DCC0'))).join('');
      const [c, d] = suit[t], ink = robbed ? '#8A93A1' : c, spots = orbit[n ? pips(n) : 1];
      return card + spots.map(a => { const r = (a * Math.PI) / 180; return at(28.4 * Math.cos(r), 28.4 * Math.sin(r), path(d, ink, 'fill-rule="evenodd"'), spots.length === 5 ? 1.02 : 1.2); }).join('')
        + (n ? (hot(n) && !robbed ? disc(0, 0, 14.6, P) : '') + num('suits', n, 0, 0, hot(n) ? 17.6 : n > 9 ? 15.4 : 17.6, robbed ? '#59606C' : hot(n) ? D2 : P) : '');
    },
    road(a, b, c) { const s = span(a, b, 0.64); return turned(s.x, s.y, s.deg, rect(-s.half - 1.8, -6.6, 2 * s.half + 3.6, 13.2, D2, 'rx="4"') + rect(-s.half, -4.8, 2 * s.half, 9.6, c, 'rx="2.6"') + [-0.52, 0, 0.52].map(k => rect(s.half * k - 1.7, -4.8, 3.4, 9.6, P)).join('')); },
    house: c => disc(0, 0, 13.6, D2) + disc(0, 0, 11.8, c) + Array.from({ length: 6 }, (_, i) => turned(0, 0, i * 60 + 30, rect(8.8, -2.1, 3.1, 4.2, P))).join('') + path('M-5.6,5.4V-0.6L0,-6.2L5.6,-0.6V5.4Z', P),
    city: c => disc(0, 0, 18.4, D2) + disc(0, 0, 16.6, c) + Array.from({ length: 8 }, (_, i) => turned(0, 0, i * 45 + 22.5, rect(12.6, -2.6, 4.1, 5.2, P))).join('') + path('M-8.6,7.6V-8.2H-5.2V-5H-1.7V-8.2H1.7V-5H5.2V-8.2H8.6V7.6H2.4V2.6A2.4,2.4 0 0 0 -2.4,2.6V7.6Z', P),
    robber: () => at(0, 0, disc(0, 0, 17.4, D2) + disc(0, 0, 15.6, P) + at(0, 1.4, path('M-6.6,8V5C-6.6,0.4 -8.6,-2 -12.2,-0.8C-11.6,-7.6 -6.6,-9.4 -3.4,-4.4L0,-11L3.4,-4.4C6.6,-9.4 11.6,-7.6 12.2,-0.8C8.6,-2 6.6,0.4 6.6,5V8Z', D2) + disc(-12, 1.4, 2.1, D2) + disc(12, 1.4, 2.1, D2) + disc(0, -11.4, 2.1, D2) + rect(-6.6, 9.2, 13.2, 2.2, D2)), 0.94),
    robberAt: [0, -30],
    port({ type, a, b, x, y }) {
      const t = OF[type], [c, d] = t ? suit[t] : ['#FFFFFF', null];
      return line(`M${a}L${x},${y}L${b}`, D2, 3.4, 'stroke-linejoin="round"') + at(x, y, rect(-17, -21, 34, 42, D2, 'rx="5"') + rect(-14.4, -18.4, 28.8, 36.8, 'none', `rx="3" stroke="${c}" stroke-width="1.2"`) + (d ? at(0, -6.4, path(d, c, 'fill-rule="evenodd"'), 0.84) : num('suits', '?', 0, -6.6, 13, c)) + num('suits', t ? '2:1' : '3:1', 0, 11, 8.6, P));
    },
    inks: [['Card', D2], ['Felt', felt], ['Wood', '#3FCB85'], ['Brick', '#FF6B4A'], ['Sheep', '#FFFFFF'], ['Wheat', '#FFC93C'], ['Ore', '#8FB1F0']],
    rules: ['No shading. Bright symbols on one black.', 'Count the symbols: one for a 2 or 12, five for a 6 or 8.', 'Pieces are chips. The robber is the joker, and the card under him goes pale.'],
  };

  // ---------------------------------------------------------------- 3. METRO
  const B3 = '#111315';
  const tone = { mountains: ['#2B3140', P], forest: ['#47705C', P], hills: ['#C99A8B', B3], fields: ['#EADFB8', B3], pasture: [P, B3], desert: ['#F4F0E6', B3] };
  const sign = {
    forest: c => path('M0,-18L14,9H2.6V15H-2.6V9H-14Z', c),
    hills: c => [[-17, -12, 15], [0, -12, 17], [-17, -3, 8], [-7, -3, 15], [10, -3, 7], [-17, 6, 15], [0, 6, 17]].map(([x, y, w]) => rect(x, y, w, 7, c)).join(''),
    pasture: c => line(wool(4, -3.6, 12.4, 8.2, 9), c, 3) + path('M-3,6.6H1.4V15H-3ZM7.4,6.6H11.8V15H7.4ZM-18.6,-11C-18,-15 -10,-15.4 -7,-12.6C-5,-8 -6.6,1 -11.6,4.4C-16,3.4 -19,-4 -18.6,-11ZM-10,-14.6L-3.6,-12.6L-7.6,-8Z', c),
    fields: c => rect(-1.5, -8, 3, 25, c) + poly([[0, -19], [4, -13], [0, -7], [-4, -13]], c) + [1, -1].map(m => [-4, 4, 12].map(y => poly([[2.8 * m, y], [2.8 * m, y - 5.6], [9 * m, y - 11], [12.4 * m, y - 11], [12.4 * m, y - 6.4], [6 * m, y]], c)).join('')).join(''),
    mountains: c => path('M-21,13L-7.6,-7L-1.6,1.6L6,-15L21,13Z', c),
    desert: () => '',
  };
  const size = { 1: 15.5, 2: 15.5, 3: 17, 4: 19.5, 5: 23 }, weight = { 1: 'thin', 2: 'thin', 3: 'bold', 4: 'bold', 5: 'bold' };
  const metro = {
    name: 'Metro', idea: 'The board as a transit map. Roads are lines, settlements are stops. The land has only a hint of colour, so the players stand out.', sea: '#FFFFFF', plate: null, coast: 0,
    hex(t, n, robbed) {
      const [g, c] = robbed ? [P, '#8C949C'] : tone[t], body = poly(corners(48.6), g, `stroke="${B3}" stroke-width="1.5"`);
      return body + (robbed ? clipped(poly(corners(47.8), '#000'), line(Array.from({ length: 17 }, (_, i) => `M${-100 + i * 11},50L${i * 11},-50`).join(''), '#D9DDE1', 3)) : '')
        + at(robbed ? -13 : 0, t === 'desert' ? 0 : -18, sign[t](c)) + (n ? (robbed ? rect(-13, 9, 26, 25, P) : '') + num(weight[pips(n)], n, 0, 21, size[pips(n)], c) : '');
    },
    // The lines run on through the stops, so all the white edges go under all the colour.
    roadUnder(a, b) { return line(`M${a}L${b}`, P, 14, 'stroke-linecap="round"'); },
    road(a, b, c) { return line(`M${a}L${b}`, c, 8.6, 'stroke-linecap="round"'); },
    house: c => disc(0, 0, 13.4, P) + disc(0, 0, 11, c) + disc(0, 0, 4.4, P),
    city: c => rect(-17.4, -17.4, 34.8, 34.8, P, 'rx="10"') + rect(-15, -15, 30, 30, c, 'rx="8"') + rect(-9.4, -9.4, 18.8, 18.8, P, 'rx="4"') + rect(-5, -5, 10, 10, c, 'rx="1.6"'),
    robber: () => disc(0, 0, 15.4, P) + disc(0, 0, 13, B3) + rect(-8.4, -2.7, 16.8, 5.4, P),
    robberAt: [18, -18],
    port({ type, a, b, x, y }) {
      const t = OF[type];
      return line(`M${a}L${x},${y}L${b}`, B3, 1.8) + disc(...a, 3, B3) + disc(...b, 3, B3) + at(x, y, rect(-18, -20, 36, 40, P, `stroke="${B3}" stroke-width="1.8"`) + (t ? at(0, -7, sign[t](B3), 0.62) : at(0, -8, path('M-1.8,-9H1.8V-5H6V-1.6H1.8V5.4C5,4.8 7,2.8 7.4,0L10.4,1C9.6,6 5.6,9 0,9C-5.6,9 -9.6,6 -10.4,1L-7.4,0C-7,2.8 -5,4.8 -1.8,5.4V-1.6H-6V-5H-1.8Z', B3), 0.94)) + rect(-18, 4, 36, 16, B3) + num('bold', t ? '2:1' : '3:1', 0, 12, 9.2, P));
    },
    inks: ['mountains', 'forest', 'hills', 'fields', 'pasture'].map(t => [NAMES[t], tone[t][0]]),
    rules: ['Muted land from dark to light: ore darkest, sheep white, the desert empty.', 'The likelier the number, the bigger and heavier it is printed.', 'Roads run on through the stops, so you can follow the longest one with a finger. The robber is a closed line.'],
  };

  // ---------------------------------------------------------------- 4. PRINT
  const N4 = '#14161F', sea4 = '#F6B6C6';
  const grid = (dx, dy, off, draw) => { const out = []; for (let j = -4; j <= 4; j++) for (let i = -5; i <= 5; i++) { const x = i * dx + (Math.abs(j) % 2 ? off : 0), y = j * dy; if (Math.abs(x) < 42 + dx && Math.abs(y) < 48 + dy && Math.abs(x) / 1.732 + Math.abs(y) < 48 + dy + dx / 2) out.push(draw(f(x), f(y))); } return out.join(''); };
  const print = {
    forest: ['#0B5A44', '#36C186', c => grid(29, 34, 14.5, (x, y) => poly([[x, y - 18], [x + 8, y - 6], [x - 8, y - 6]], c) + poly([[x, y - 10], [x + 11, y + 4], [x - 11, y + 4]], c) + poly([[x, y - 1], [x + 13.6, y + 15], [x - 13.6, y + 15]], c))],
    hills: ['#8C1D10', '#FF5A36', c => grid(34, 16.4, 17, (x, y) => rect(x - 15.6, y - 6.8, 31.2, 13.6, c))],
    pasture: ['#5DBB63', '#FFFFFF', (c, dark) => grid(20, 12.5, 10, (x, y) => disc(x, y + 3, 11.4, '#5DBB63') + disc(x, y + 3, 9.4, c)) + [[0, -26], [-28, 1], [28, 1]].map(([x, y]) => at(x, y, path('M-7,-6.4H7V0C7,6 4,10 0,10C-4,10 -7,6 -7,0ZM-7,-5C-10,-7 -13.4,-6 -14.6,-2.4C-12,0 -9,0 -7,-1.6ZM7,-5C10,-7 13.4,-6 14.6,-2.4C12,0 9,0 7,-1.6Z', dark) + disc(-3, -0.6, 1.5, c) + disc(3, -0.6, 1.5, c))).join('')],
    fields: ['#FFC526', '#B85C00', c => [-30, 0, 30].map((x, i) => rect(x - 1.2, -60, 2.4, 120, c) + [-3, -2, -1, 0, 1, 2, 3].map(k => { const y = k * 17 + (i === 1 ? 8.5 : 0); return [1, -1].map(m => poly([[x + 2.6 * m, y], [x + 2.6 * m, y - 9], [x + 8.4 * m, y - 15.4], [x + 13.4 * m, y - 15.4], [x + 13.4 * m, y - 8], [x + 6.6 * m, y]], c)).join(''); }).join('')).join('')],
    mountains: ['#2F3B57', '#AFC0E4', c => [[-26, -26, 1.1], [8, -31, 1.25], [37, -14, 1], [-38, 6, 1], [30, 17, 1.15], [-24, 33, 1.1], [8, 42, 1.1]].map(([x, y, k]) => at(x, y, poly([[-4, -13], [9, -10], [14, 3], [6, 12], [-9, 11], [-14, -2]], c) + poly([[-4, -13], [1, -1], [-14, -2]], '#6F83AD') + poly([[1, -1], [14, 3], [6, 12]], '#6F83AD'), k)).join('')],
    desert: ['#FFE2A8', '#F0A04B', c => grid(15, 13, 7.5, (x, y) => disc(x, y, 2.5, c))],
  };
  const printed = {
    name: 'Cloth', idea: 'Every hex is a patch of printed cloth, one bold pattern from edge to edge. Pieces are ribbon and buttons sewn on top.', sea: sea4, plate: P, coast: 7,
    hex(t, n, robbed) {
      const [g, c, art] = print[t];
      return clipped(poly(corners(46.6), '#000'), rect(-50, -50, 100, 100, robbed ? '#23262F' : g) + (robbed ? art('#4B505E', '#23262F').replaceAll('#5DBB63', '#23262F') : art(c, N4)))
        + (n ? disc(0, 12, 18.4, hot(n) ? N4 : P, `stroke="${hot(n) ? P : N4}" stroke-width="1.6"`) + num('print', n, 0, 9.4, 14.6, hot(n) ? P : N4) + Array.from({ length: pips(n) }, (_, i) => disc((i - (pips(n) - 1) / 2) * 4.6, 22.4, 1.6, hot(n) ? P : N4)).join('') : '');
    },
    road(a, b, c) { const s = span(a, b, 0.62); return turned(s.x, s.y, s.deg, rect(-s.half - 2.2, -7, 2 * s.half + 4.4, 14, P) + rect(-s.half, -4.8, 2 * s.half, 9.6, c) + line(`M${f(-s.half + 2.4)},0H${f(s.half - 2)}`, P, 1.9, 'stroke-dasharray="4.4 3"')); },
    house: c => disc(0, 0, 13.6, P) + disc(0, 0, 11.4, c) + disc(0, 0, 7.6, 'none', `stroke="${P}" stroke-width="1.3"`) + disc(-2.7, 0, 1.8, P) + disc(2.7, 0, 1.8, P),
    city: c => rect(-16.6, -16.6, 33.2, 33.2, P, 'rx="5"') + rect(-14.4, -14.4, 28.8, 28.8, c, 'rx="3"') + rect(-10.2, -10.2, 20.4, 20.4, 'none', `rx="1.5" stroke="${P}" stroke-width="1.7"`) + [[-3.8, -3.8], [3.8, -3.8], [-3.8, 3.8], [3.8, 3.8]].map(([x, y]) => disc(x, y, 2.3, P)).join(''),
    robber: () => { const wing = m => [[2, -4], [9, -13], [26, -15], [21, 1], [13, 3], [15, 13], [6, 12], [2, 4]].map(([x, y]) => [x * m, y]), body = [[0, -12], [3.4, -7], [3, 5], [0, 16], [-3, 5], [-3.4, -7]], o = `stroke="${P}" stroke-width="4.6" stroke-linejoin="round"`; return [wing(1), wing(-1), body].map(q => poly(q, N4, o)).join('') + [wing(1), wing(-1), body].map(q => poly(q, N4)).join('') + [1, -1].map(m => poly([[16 * m, -10.6], [20.4 * m, -11.2], [18.6 * m, -5.6]], P)).join('') + line('M-1.4,-10L-8,-19M1.4,-10L8,-19', N4, 2); },
    robberAt: [0, -25],
    port({ type, a, b, x, y }) {
      const t = OF[type], [g, c, art] = t ? print[t] : [N4, P, null];
      return line(`M${a}L${x},${y}L${b}`, P, 4, 'stroke-dasharray="0.1 7" stroke-linecap="round"') + at(x, y, path('M-19,-20H19V20L0,13L-19,20Z', P, `stroke="${P}" stroke-width="4" stroke-linejoin="round"`) + clipped(path('M-19,-20H19V20L0,13L-19,20Z', '#000'), rect(-20, -21, 40, 42, g) + (art ? at(0, -8, art(c, N4), 0.62) : '') + rect(-20, -4.4, 40, 12.8, t ? P : N4)) + num('print', t ? '2:1' : '3:1', 0, 2, 9, t ? N4 : P));
    },
    inks: [['Wood', '#0B5A44'], ['', '#36C186'], ['Brick', '#8C1D10'], ['', '#FF5A36'], ['Sheep', '#5DBB63'], ['', '#FFFFFF'], ['Wheat', '#FFC526'], ['', '#B85C00'], ['Ore', '#2F3B57'], ['', '#AFC0E4'], ['Sea', sea4]],
    rules: ['A dark and a light tone of one colour, nothing between.', 'Only the land has a pattern. A settlement is a button with two holes, a city a square one with four.', 'The robber is a moth, and the cloth under it goes black.'],
  };

  // ---------------------------------------------------------------- 5. SHAPES
  const N5 = '#12141A', red5 = '#B3001B';
  // Land, the big shape, its shaded part; then the shape itself and where the number stands in it.
  const form = {
    forest: ['#0E7A50', '#8EE6B4', '#0A5A3B', (c, k) => rect(-5, 24, 10, 12, k) + poly([[0, -43], [38, 25], [-38, 25]], c), 5],
    hills: ['#FFD2C2', '#FFFFFF', '#D4371B', (c, k) => [[-60, -36, 41], [-16, -36, 32], [19, -36, 41], [-60, -14, 34], [26, -14, 34], [-60, 19, 41], [-16, 19, 32], [19, 19, 41]].map(([x, y, w]) => rect(x, y, w, y === -14 ? 30 : 19, k)).join('') + rect(-60, -58, 57, 19, k) + rect(0, -58, 57, 19, k) + rect(-60, 38, 57, 19, k) + rect(0, 38, 57, 19, k) + rect(-23, -14, 46, 30, c), -2.4],
    pasture: ['#86C43A', '#FFFFFF', N5, (c, k) => rect(-9, 24, 6, 14, k) + rect(10, 24, 6, 14, k) + disc(3, 2, 28, c) + disc(-24, -17, 11.4, k), 0.4, 3],
    fields: ['#F0A500', '#FFE88F', '#A86600', (c, k) => rect(-2.4, 26, 4.8, 26, k) + [1, -1].map(m => [-6, 14, 34].map(y => poly([[4 * m, y + 8], [4 * m, y - 3], [25 * m, y - 22], [35 * m, y - 22], [35 * m, y - 13], [13 * m, y + 8]], k)).join('')).join('') + path('M0,-47C21,-24 24,6 0,31C-24,6 -21,-24 0,-47Z', c), -5],
    mountains: ['#4D5A75', '#D3DEF3', '#8FA2C6', (c, k) => poly([[-15, -37], [15, -37], [35, -13], [21, 33], [-21, 33], [-35, -13]], c) + poly([[-15, -37], [15, -37], [35, -13], [-35, -13]], k) + poly([[-15, -37], [15, -37], [0, -13]], P), 5],
    desert: ['#EAD5A4', '#EAD5A4', '#EAD5A4', () => '', 0],
  };
  const shapes = {
    name: 'Shapes', idea: 'No pictures and no tokens. One plain shape for each resource, as large as the hex allows, and the number stands inside it.', sea: '#1A2F9E', plate: P, coast: 5,
    hex(t, n, robbed) {
      const [g, c, k, art, y, x = 0] = form[t], [land, shape, dark] = robbed ? ['#9AA1AB', '#D5D9DF', '#6A727E'] : [g, c, k], ink = hot(n) && !robbed ? red5 : N5;
      return clipped(poly(corners(48), '#000'), rect(-50, -50, 100, 100, land) + art(shape, dark))
        + (n ? num('sixty', n, x, y + (robbed ? 1.5 : 0), hot(n) ? 19.4 : 17.4, ink) + Array.from({ length: pips(n) }, (_, i) => rect(x + (i - (pips(n) - 1) / 2) * 5.4 - 2, y + 12, 4, 3, ink)).join('') : '');
    },
    road(a, b, c) { const s = span(a, b, 0.66); return turned(s.x, s.y, s.deg, rect(-s.half - 2.2, -6.8, 2 * s.half + 4.4, 13.6, P) + rect(-s.half, -4.6, 2 * s.half, 9.2, c)); },
    // Half a disc brings one card, a whole disc two.
    house: c => path('M-13,7.4A13,13 0 0 1 13,7.4Z', c, `stroke="${P}" stroke-width="5" stroke-linejoin="round" paint-order="stroke"`),
    city: c => disc(0, 0, 17, P) + path('M-14.4,-1.6A14.4,14.4 0 0 1 14.4,-1.6ZM-14.4,1.6A14.4,14.4 0 0 0 14.4,1.6Z', c),
    robber: () => { const bar = d => turned(0, 0, d, rect(-17, -5, 34, 10, N5)), edge = d => turned(0, 0, d, rect(-19.4, -7.4, 38.8, 14.8, P)); return at(0, 0, edge(45) + edge(-45) + bar(45) + bar(-45), 0.8); },
    robberAt: [0, -31],
    port({ type, a, b, x, y }) {
      const t = OF[type], [g, c, k, art] = t ? form[t] : [P, P, P, () => ''];
      return poly([a, b, [x, y]], P) + at(x, y, disc(0, 0, 21, P) + clipped('<circle r="18.6"/>', rect(-20, -20, 40, 40, t ? g : N5) + (t ? at(0, -5, art(c, k), 0.36) : '')) + (t ? rect(-16, 5, 32, 13, P) + num('sixty', '2:1', 0, 11.6, 9.6, N5) : num('sixty', '3:1', 0, 0, 12.6, P)));
    },
    inks: [['Wood', '#0E7A50'], ['', '#8EE6B4'], ['Brick', '#D4371B'], ['', '#FFD2C2'], ['Sheep', '#86C43A'], ['', '#FFFFFF'], ['Wheat', '#F0A500'], ['', '#FFE88F'], ['Ore', '#4D5A75'], ['', '#D3DEF3'], ['Sea', '#1A2F9E']],
    rules: ['Strong flat colour, one pale shape for the number, and nothing else. The desert is empty.', 'Half a disc brings one card, so it is a settlement. A whole disc brings two, so it is a city.', 'The robber is a black cross, and the hex under him loses its colour.'],
  };
  return [cut, suits, metro, printed, shapes];
}
// The players in each direction: the same four, in the inks of that direction.
export const PLAYERS = [
  { red: '#E3192B', blue: '#1D5BFF', green: '#00A878', orange: '#FF8A00' },
];
