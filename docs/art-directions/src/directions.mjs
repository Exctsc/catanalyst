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
    forest: [G1, k => { const pine = (x, top, w, n) => { const h = (10 - top) / n, side = m => Array.from({ length: n }, (_, i) => [[x + m * w * ((i + 1.15) / n), top + h * (i + 1)], [x + m * w * ((i + 0.62) / n), top + h * (i + 1)]]).flat(); return poly([[x, top], ...side(1), ...side(-1).reverse()], k); }; return pine(-2, -45, 24, 6) + pine(33, -24, 17, 4) + pine(-36, -12, 13, 3); }, K],
    hills: [P, k => [[-60, -4], [-26, -4], [8, -4], [42, -4], [-43, -18], [-9, -18], [25, -18], [-60, -32], [-26, -32], [8, -32], [42, -32], [-43, -46], [-9, -46], [25, -46]].map(([x, y]) => rect(x + 1.7, y + 1.5, 30.6, 11, k)).join(''), R1],
    pasture: [G1, k => path('M-22,-27H12A14.5,14.5 0 0 1 12,2H-14A15,15 0 0 1 -22,-27Z', k) + rect(-13, 0, 6, 10, K) + rect(8, 0, 6, 10, K) + poly([[-36, -26], [-20, -30], [-17, -14], [-25, -7], [-33, -10]], K), P],
    fields: [Y1, k => rect(-1.9, -22, 3.8, 32, k) + poly([[0, -38], [6, -31], [0, -22], [-6, -31]], k)
      + [1, -1].map(m => [-20, -8, 4].map(y => poly([[2.6 * m, y], [2.6 * m, y - 8], [11 * m, y - 15], [15 * m, y - 15], [15 * m, y - 9], [7 * m, y]], k) + line(`M${15 * m},${y - 15}L${27 * m},${y - 27}`, k, 2)).join('')).join('') + line('M0,-36V-50', k, 2), K],
    mountains: [O1, k => poly([[-33, 10], [-39, -7], [-28, -20], [-13, -17], [-6, 10]], k) + poly([[-28, -20], [-13, -17], [-18, -8]], P) + poly([[-28, -20], [-18, -8], [-39, -7]], K, 'fill-opacity="0.35"') + poly([[-10, 10], [-15, -16], [3, -36], [23, -28], [30, 10]], k) + poly([[3, -36], [23, -28], [11, -14]], P) + poly([[3, -36], [11, -14], [-15, -16]], K, 'fill-opacity="0.35"') + poly([[26, 10], [27, -5], [36, -11], [45, -3], [44, 10]], k) + poly([[27, -5], [36, -11], [37, -2]], P), K],
    desert: ['#EFE0B9', k => path('M-5,10V-1H-12A8,8 0 0 1 -20,-9V-19H-12.6V-8.4H-5V-33A5,5 0 0 1 5,-33V-14H12.6V-26H20V-14.6A8,8 0 0 1 12,-6.6H5V10Z', k), K],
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
    road(a, b, c) { const s = span(a, b, 0.6); return turned(s.x, s.y, s.deg, rect(-s.half - 2, -6.6, 2 * s.half + 4, 13.2, K) + rect(-s.half, -4.6, 2 * s.half, 9.2, c)); },
    house: c => poly([[-10, 10], [-10, -3], [0, -13], [10, -3], [10, 10]], c, `stroke="${K}" stroke-width="4.4" paint-order="stroke" stroke-linejoin="miter"`),
    city: c => poly([[-15, 11], [-15, -11], [-7.5, -19], [0, -11], [0, -3], [15, -3], [15, 11]], c, `stroke="${K}" stroke-width="4.4" paint-order="stroke" stroke-linejoin="miter"`) + rect(-10, -9, 5, 5, P),
    robber: () => { const o = `stroke="${P}" stroke-width="5" stroke-linejoin="round"`, cloak = [[-5, -4], [5, -4], [14, 16], [-14, 16]], brim = [[-14, -10], [14, -10], [14, -6.4], [-14, -6.4]], crown = [[-7, -20], [7, -20], [8, -9], [-8, -9]]; return [cloak, brim, crown].map(q => poly(q, K, o)).join('') + [cloak, brim, crown].map(q => poly(q, K)).join(''); },
    robberAt: [22, -12],
    port({ type, a, b, x, y }) {
      const t = OF[type], [g, , ink] = t ? cutArt[t] : [K, null, P];
      return line(`M${a}L${x},${y}L${b}`, P, 5, 'stroke-linejoin="round"') + at(x, y, disc(0, 0, 21, P) + clipped('<circle r="17.6"/>', rect(-20, -20, 40, 22, g) + (t ? at(0, -4, cutArt[t][1](ink), 0.36) : at(0, -8.5, line('M0,-6V6M-6,1A6,6 0 0 0 6,1M-3.4,-3H3.4', P, 2.4))) + rect(-20, 1, 40, 20, K)) + num('cut', t ? '2:1' : '3:1', 0, 8.4, 8.6, P));
    },
    inks: [['Black', K], ['White', P], ['Red', R1], ['Yellow', Y1], ['Green', G1], ['Slate', O1], ['Sea', '#BFD3E6']],
    rules: ['No shading at all. A shape is there or it is not.', 'Two or three inks to a hex, all from the same small set.', 'Every hex is cut at the same height, so numbers line up across the board.'],
  };

  // ---------------------------------------------------------------- 2. COUNT
  const D2 = '#14161B', none = '#A9B0BA';
  // The colour of the hex, and one mark about 24 across: what is drawn in the first ink, what is cut out of it.
  const mark = {
    forest: ['#35BF7C', (k, g) => poly([[0, -13], [9.4, 7], [-9.4, 7]], k) + rect(-2.2, 7, 4.4, 5, k) + line('M0,-4V7M0,3L4,-1M0,1L-4,-3', g, 1.6)],
    hills: ['#FF6B4A', k => [[-5.8, -10, 11.6], [-12.4, -2.8, 11.6], [0.8, -2.8, 11.6], [-5.8, 4.4, 11.6]].map(([x, y, w]) => rect(x, y, w, 5.8, k)).join('')],
    pasture: ['#FFFFFF', k => at(1.6, 0.6, sign.pasture(k), 0.7)],
    fields: ['#FFCB2E', k => rect(-1.2, -7, 2.4, 20, k) + poly([[0, -14], [3.2, -9.6], [0, -5], [-3.2, -9.6]], k) + [1, -1].map(m => [-1.6, 4.4, 10.4].map(y => poly([[2.2 * m, y], [2.2 * m, y - 4.4], [7 * m, y - 8.6], [9.8 * m, y - 8.6], [9.8 * m, y - 5], [4.8 * m, y]], k)).join('')).join('')],
    mountains: ['#9DB4E8', (k, g) => poly([[-14, 10], [-5.4, -4], [-2, 0.6], [4.6, -11], [14, 10]], k) + poly([[4.6, -11], [8.2, -3], [5.6, -4.6], [3.4, -2], [1, -4.8]], g)],
  };
  // Where one to five marks stand: clear of the corners, where the pieces go.
  const stand = { 1: [[0, -25]], 2: [[-26, 0], [26, 0]], 3: [[0, -28], [-25, 14], [25, 14]], 4: [[-22, -17], [22, -17], [-22, 17], [22, 17]], 5: [[0, -30], [-28, -8], [28, -8], [-16, 23], [16, 23]] };
  const count = {
    name: 'Count', idea: 'The board does the counting. A hex has a mark for every pip, a piece has a dot for every card it brings, and the robber is a nought.', sea: D2, plate: null, coast: 0,
    hex(t, n, robbed) {
      const land = poly(corners(47.6), robbed ? '#5A616C' : t === 'desert' ? '#D9CBA6' : mark[t][0]);
      if (t === 'desert') return land;
      const [g, art] = mark[t], ink = robbed ? '#8B94A1' : D2, five = pips(n || 7) === 5;
      return land + (n ? stand[pips(n)] : [[0, 0]]).map(([x, y]) => at(x, y, art(ink, robbed ? '#5A616C' : g), five ? 0.86 : 1)).join('')
        + (n ? (hot(n) ? rect(-12.6, -13, 25.2, 26, robbed ? none : D2) : '') + num('bold', n, 0, 0, hot(n) ? 19 : n > 9 ? 16.6 : 19, robbed ? (hot(n) ? '#5A616C' : none) : hot(n) ? P : D2) : '');
    },
    road(a, b, c) { const s = span(a, b, 0.62); return turned(s.x, s.y, s.deg, rect(-s.half - 2.4, -7, 2 * s.half + 4.8, 14, D2) + rect(-s.half, -4.6, 2 * s.half, 9.2, c)); },
    house: c => rect(-12.6, -12.6, 25.2, 25.2, D2) + rect(-10, -10, 20, 20, c) + disc(0, 0, 4.2, P),
    city: c => rect(-12.6, -21.6, 25.2, 43.2, D2) + rect(-10, -19, 20, 38, c) + rect(-10, -1, 20, 2, D2) + disc(0, -10, 4.2, P) + disc(0, 10, 4.2, P),
    robber: () => disc(0, 0, 15, D2) + disc(0, 0, 12.6, P) + disc(0, 0, 6.4, D2),
    robberAt: [0, -29],
    port({ type, a, b, x, y }) {
      const t = OF[type], g = t ? mark[t][0] : P;
      return line(`M${a}L${x},${y}L${b}`, '#5B636F', 3) + at(x, y, rect(-18, -21, 36, 42, g, `stroke="${D2}" stroke-width="3"`) + (t ? at(0, -7, mark[t][1](D2, g), 0.92) : line('M-9,-7H9M0,-16V2', D2, 4)) + num('bold', t ? '2:1' : '3:1', 0, 12, 10, D2));
    },
    inks: [['Table', D2], ['Wood', '#35BF7C'], ['Brick', '#FF6B4A'], ['Sheep', '#FFFFFF'], ['Wheat', '#FFCB2E'], ['Ore', '#9DB4E8'], ['Desert', '#D9CBA6']],
    rules: ['One bright colour to a hex, everything on it black. No shading.', 'Five marks for a 6 or 8, one for a 2 or 12. One dot is a settlement, two dots a city.', 'The robber is a nought, because the hex brings nothing. Its colour goes out.'],
  };

  // ---------------------------------------------------------------- 3. METRO
  const B3 = '#111315';
  const tone = { mountains: ['#2A3352', P], forest: ['#2F7A5A', P], hills: ['#DE917B', B3], fields: ['#F3DC92', B3], pasture: [P, B3], desert: ['#F1ECDF', '#CFC5AB'] };
  const sign = {
    forest: c => path('M0,-18L14,9H2.6V15H-2.6V9H-14Z', c),
    hills: c => [[-17, -12, 15], [0, -12, 17], [-17, -3, 8], [-7, -3, 15], [10, -3, 7], [-17, 6, 15], [0, 6, 17]].map(([x, y, w]) => rect(x, y, w, 7, c)).join(''),
    pasture: c => line(wool(4, -3.6, 12.4, 8.2, 9), c, 3) + path('M-3,6.6H1.4V15H-3ZM7.4,6.6H11.8V15H7.4ZM-18.6,-11C-18,-15 -10,-15.4 -7,-12.6C-5,-8 -6.6,1 -11.6,4.4C-16,3.4 -19,-4 -18.6,-11ZM-10,-14.6L-3.6,-12.6L-7.6,-8Z', c),
    fields: c => rect(-1.5, -8, 3, 25, c) + poly([[0, -19], [4, -13], [0, -7], [-4, -13]], c) + [1, -1].map(m => [-4, 4, 12].map(y => poly([[2.8 * m, y], [2.8 * m, y - 5.6], [9 * m, y - 11], [12.4 * m, y - 11], [12.4 * m, y - 6.4], [6 * m, y]], c)).join('')).join(''),
    mountains: c => path('M-21,13L-7.6,-7L-1.6,1.6L6,-15L21,13Z', c),
    desert: c => line('M-24,-7q12,-10 24,0t24,0M-24,9q12,-10 24,0t24,0', c, 3),
  };
  const size = { 1: 17.4, 2: 17.4, 3: 18.4, 4: 19.6, 5: 21.4 };
  const metro = {
    name: 'Metro', idea: 'The board as a transit map. Roads are lines, settlements are stops. The land has only a hint of colour, so the players stand out.', sea: '#FFFFFF', plate: null, coast: 0,
    hex(t, n, robbed) {
      const [g, c] = robbed ? [P, '#8C949C'] : tone[t], body = poly(corners(48.6), g, `stroke="${B3}" stroke-width="1.5"`);
      return body + (robbed ? clipped(poly(corners(47.8), '#000'), line(Array.from({ length: 17 }, (_, i) => `M${-100 + i * 11},50L${i * 11},-50`).join(''), '#D9DDE1', 3)) : '')
        + at(robbed ? -13 : 0, t === 'desert' ? 0 : -20.4, sign[t](c)) + (n ? (robbed ? rect(-14, 2, 28, 30, P) : '') + num('bold', n, 0, 13.8, size[pips(n)], c) + Array.from({ length: pips(n) }, (_, i) => disc((i - (pips(n) - 1) / 2) * 4.8, 28.4, 1.7, c)).join('') : '');
    },
    // The lines run on through the stops, so all the white edges go under all the colour.
    roadUnder(a, b) { return line(`M${a}L${b}`, P, 14, 'stroke-linecap="round"'); },
    road(a, b, c) { return line(`M${a}L${b}`, c, 8.6, 'stroke-linecap="round"'); },
    house: c => disc(0, 0, 13.4, P) + disc(0, 0, 11, c) + disc(0, 0, 4.4, P),
    city: c => rect(-17.4, -17.4, 34.8, 34.8, P, 'rx="10"') + rect(-15, -15, 30, 30, c, 'rx="8"') + rect(-9.4, -9.4, 18.8, 18.8, P, 'rx="4"') + rect(-5, -5, 10, 10, c, 'rx="1.6"'),
    robber: () => disc(0, 0, 16.4, P) + disc(0, 0, 14, B3) + path('M-14,-5.4H14L13.4,4C9,6.6 4,5.4 0,1.8C-4,5.4 -9,6.6 -13.4,4Z', P) + disc(-6.4, -0.6, 2.5, B3) + disc(6.4, -0.6, 2.5, B3),
    robberAt: [18, -18],
    port({ type, a, b, x, y }) {
      const t = OF[type];
      return line(`M${a}L${x},${y}L${b}`, B3, 1.8) + disc(...a, 3, B3) + disc(...b, 3, B3) + at(x, y, rect(-18, -20, 36, 40, P, `stroke="${B3}" stroke-width="1.8"`) + (t ? at(0, -7, sign[t](B3), 0.62) : at(0, -8, path('M-1.8,-9H1.8V-5H6V-1.6H1.8V5.4C5,4.8 7,2.8 7.4,0L10.4,1C9.6,6 5.6,9 0,9C-5.6,9 -9.6,6 -10.4,1L-7.4,0C-7,2.8 -5,4.8 -1.8,5.4V-1.6H-6V-5H-1.8Z', B3), 0.94)) + rect(-18, 4, 36, 16, B3) + num('bold', t ? '2:1' : '3:1', 0, 12, 9.2, P));
    },
    inks: ['mountains', 'forest', 'hills', 'fields', 'pasture'].map(t => [NAMES[t], tone[t][0]]),
    rules: ['Muted land from dark to light: ore darkest, sheep white.', 'The likelier the number, the bigger it is printed.', 'Roads run on through the stops, so you can follow the longest one with a finger. The robber closes the hex.'],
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
    road(a, b, c) { const s = span(a, b, 0.62); return turned(s.x, s.y, s.deg, rect(-s.half - 3.6, -8.4, 2 * s.half + 7.2, 16.8, N4) + rect(-s.half - 2.2, -7, 2 * s.half + 4.4, 14, P) + rect(-s.half, -4.8, 2 * s.half, 9.6, c) + line(`M${f(-s.half + 2.4)},0H${f(s.half - 2)}`, P, 1.9, 'stroke-dasharray="4.4 3"')); },
    house: c => disc(0, 0, 15, N4) + disc(0, 0, 13.6, P) + disc(0, 0, 11.4, c) + disc(0, 0, 7.6, 'none', `stroke="${P}" stroke-width="1.3"`) + disc(-2.7, 0, 1.8, P) + disc(2.7, 0, 1.8, P),
    city: c => rect(-18, -18, 36, 36, N4, 'rx="6.4"') + rect(-16.6, -16.6, 33.2, 33.2, P, 'rx="5"') + rect(-14.4, -14.4, 28.8, 28.8, c, 'rx="3"') + rect(-10.2, -10.2, 20.4, 20.4, 'none', `rx="1.5" stroke="${P}" stroke-width="1.7"`) + [[-3.8, -3.8], [3.8, -3.8], [-3.8, 3.8], [3.8, 3.8]].map(([x, y]) => disc(x, y, 2.3, P)).join(''),
    robber: () => { const blade = m => [[-13, 5.4 * m], [-10, 8.4 * m], [4, 1.6 * m], [27, -8.4 * m], [26, -11.6 * m], [0, -3 * m]], ring = (m, w, c, r = 5.6) => `<circle cx="-17" cy="${9 * m}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"/>`; return [1, -1].map(m => poly(blade(m), P, `stroke="${P}" stroke-width="5.4" stroke-linejoin="round"`) + ring(m, 9.6, P)).join('') + [1, -1].map(m => poly(blade(m), N4) + ring(m, 4.2, N4)).join('') + disc(0.6, 0, 1.7, P); },
    robberAt: [0, -24],
    port({ type, a, b, x, y }) {
      const t = OF[type], [g, c, art] = t ? print[t] : [N4, P, null];
      return line(`M${a}L${x},${y}L${b}`, P, 4, 'stroke-dasharray="0.1 7" stroke-linecap="round"') + at(x, y, path('M-19,-20H19V20L0,13L-19,20Z', P, `stroke="${P}" stroke-width="4" stroke-linejoin="round"`) + clipped(path('M-19,-20H19V20L0,13L-19,20Z', '#000'), rect(-20, -21, 40, 42, g) + (art ? at(0, -8, art(c, N4), 0.62) : '') + rect(-20, -4.4, 40, 12.8, t ? P : N4)) + num('print', t ? '2:1' : '3:1', 0, 2, 9, t ? N4 : P));
    },
    inks: [['Wood', '#0B5A44'], ['', '#36C186'], ['Brick', '#8C1D10'], ['', '#FF5A36'], ['Sheep', '#5DBB63'], ['', '#FFFFFF'], ['Wheat', '#FFC526'], ['', '#B85C00'], ['Ore', '#2F3B57'], ['', '#AFC0E4'], ['Sea', sea4]],
    rules: ['A dark and a light tone of one colour, nothing between.', 'Only the land has a pattern. A settlement is a button with two holes, a city a square one with four.', 'The robber is a pair of scissors, and the cloth under it goes black.'],
  };

  // ---------------------------------------------------------------- 5. ECHO
  const N5 = '#111320', sea5 = '#CFC0F7';
  // The outline of a shape again and again, each line as far from the last, from the outside in.
  const echo = (d, ground, ink, times, step, wide, join = 'miter') => Array.from({ length: times }, (_, i) => times - i).map(i => ['ink', 'ground'].map(k => line(d, k === 'ink' ? ink : ground, 2 * i * step - (k === 'ink' ? 0 : 2 * wide), `stroke-linejoin="${join}" stroke-miterlimit="6"`)).join('')).join('');
  const wave = {
    forest: ['#0B6B4F', '#4DBD92', '#DDF7EA', (g, l, c) => { const d = 'M0,-27L24,15H4V22H-4V15H-24Z'; return echo(d, g, l, 6, 8, 3.4) + path(d, c); }, 3],
    hills: ['#C42D19', '#FF8B70', '#FFE3DA', (g, l, c) => [[-73, -45], [-24.4, -45], [24.2, -45], [-49, -16], [24.6, -16], [-73, 13], [-24.4, 13], [24.2, 13], [-49, 42], [0, 42]].map(([x, y]) => [[0, l], [3.2, g], [8, l], [11.2, g]].map(([k, q]) => rect(x + k - 0.6, y + k, 45.6 - 2 * k + (y === -16 ? -1.2 : 0), 26 - 2 * k, q)).join('')).join('') + rect(-24.6, -45, 0, 0, g) + rect(-49, -16, 24.4, 26, g) + [[0, l], [3.2, g], [8, l], [11.2, g]].map(([k, q]) => rect(-70 + k, -16 + k, 45.4 - 2 * k, 26 - 2 * k, q)).join('') + rect(-22.4, -17, 44.8, 28, c), -5.6],
    pasture: ['#FFFFFF', '#B9BDCB', '#FFFFFF', (g, l) => { const d = wool(4, 1, 21, 17, 9); return echo(d, g, l, 6, 8, 3, 'round') + path(d, '#FFFFFF', `stroke="${N5}" stroke-width="3.2"`) + poly([[-32, -18], [-21, -25], [-9, -20], [-11, -5], [-20, 4], [-29, -3]], N5, 'stroke="#FFFFFF" stroke-width="2.4" paint-order="stroke"') + poly([[-11, -22], [2, -26], [-6, -12]], N5); }, 0, 5],
    fields: ['#FFC21A', '#D97F00', '#FFF3C4', (g, l, c) => [-52, -39, -26, -13, 0, 13, 26, 39, 52, 65, 78].map(y => line(`M-50,${y - 34}L0,${y}L50,${y - 34}`, l, 4)).join('') + [[14, g], [10, l], [5, g]].map(([w, q]) => line('M0,-44C22,-24 22,8 0,30C-22,8 -22,-24 0,-44Z', q, w)).join('') + path('M0,-42C20,-23 20,8 0,28C-20,8 -20,-23 0,-42Z', c), -5],
    mountains: ['#27325C', '#7F92D6', '#E4EAFF', (g, l, c) => { const d = 'M-14,-25L10,-28L27,-8L20,18L-12,21L-27,0Z'; return echo(d, g, l, 5, 8, 3.2) + path(d, c) + line('M-14,-25L-6,-13L-27,0M-6,-13L27,-8', l, 2.6); }, 4.6],
    desert: ['#F6E4C6', '#DDBB86', '#F6E4C6', (g, l) => [50, 42, 34, 26, 18, 10].map(r => disc(0, 24, r, g, `stroke="${l}" stroke-width="3.2"`)).join('') + rect(-50, 24, 100, 30, g) + line('M-50,24H50', l, 3.2), 0],
  };
  const echoes = {
    name: 'Echo', idea: 'One plain shape in the middle, and its outline runs on in lines until it meets the edge. The number stands in the shape.', sea: sea5, plate: null, coast: 0,
    hex(t, n, robbed) {
      const [g, l, c, art, y, x0 = 0] = wave[t], x = robbed ? x0 - 8 : x0, look = robbed ? ['#8D90A0', '#A5A8B6', '#D3D5DE'] : [g, l, c];
      return poly(corners(49), N5) + clipped(poly(corners(46.8), '#000'), rect(-50, -50, 100, 100, look[0]) + art(...look))
        + (n ? num('sixty', n, x, y - 2, hot(n) ? 18 : 16.6, hot(n) && !robbed ? '#D1001F' : N5) + Array.from({ length: pips(n) }, (_, i) => disc(x + (i - (pips(n) - 1) / 2) * 4.5, y + 10.6, 1.6, hot(n) && !robbed ? '#D1001F' : N5)).join('') : '');
    },
    road(a, b, c) { const s = span(a, b, 0.62); return turned(s.x, s.y, s.deg, rect(-s.half - 2.4, -7.4, 2 * s.half + 4.8, 14.8, N5) + rect(-s.half, -5, 2 * s.half, 10, c) + rect(-s.half, -1.1, 2 * s.half, 2.2, P)); },
    house: c => { const d = 'M-10,10V-4L0,-13L10,-4V10Z'; return line(d, N5, 5.4) + path(d, c) + line('M-5.4,10V-1.8L0,-6.6L5.4,-1.8V10', P, 2.2); },
    city: c => { const d = 'M-15,13V-9L-5,-19L5,-9V-3H15V13Z'; return line(d, N5, 5.4) + path(d, c) + line('M-10.2,13V-6.8L-5,-12L0.2,-6.8V13M5,13V2H10.2V13', P, 2.2); },
    robber: () => { const arch = (w, h, y) => `M${-w},${y}V${y - h}A${w},${w} 0 0 1 ${w},${y - h}V${y}Z`; return path(arch(16.4, 18, 17.4), P) + path(arch(14, 17, 15), N5) + path(arch(10, 16, 15), P) + path(arch(7.6, 15.4, 15), N5) + disc(-2.9, -1, 1.5, P) + disc(2.9, -1, 1.5, P); },
    robberAt: [24.6, -17],
    port({ type, a, b, x, y }) {
      const t = OF[type], [g, l, c] = t ? wave[t] : [N5, P, P];
      return line(`M${a}L${x},${y}L${b}`, N5, 7) + line(`M${a}L${x},${y}L${b}`, P, 2.6) + at(x, y, disc(0, 0, 21.4, N5) + disc(0, 0, 19, g) + (t ? clipped('<circle r="19"/>', at(0, -4, wave[t][3](g, l, c), 0.52)) : disc(0, 0, 15.4, 'none', `stroke="${P}" stroke-width="2.2"`)) + (t ? rect(-15, 4, 30, 13.4, P, `stroke="${N5}" stroke-width="2"`) + num('sixty', '2:1', 0, 10.7, 9.4, N5) : num('sixty', '3:1', 0, 0, 11, P)));
    },
    inks: [['Wood', '#0B6B4F'], ['', '#4DBD92'], ['Brick', '#C42D19'], ['', '#FF8B70'], ['Wheat', '#FFC21A'], ['', '#D97F00'], ['Ore', '#27325C'], ['', '#7F92D6'], ['Sheep', '#FFFFFF'], ['', '#B9BDCB'], ['Sea', sea5]],
    rules: ['Two tones to a hex, and every line as thick as the next. No shading.', 'Houses carry the same line inside. A city has two.', 'The robber is a hood inside a hood, and the hex under him goes grey.'],
  };
  return [cut, count, metro, printed, echoes];
}
// The players in each direction: the same four, in the inks of that direction.
export const PLAYERS = [
  { red: '#E3192B', blue: '#1D5BFF', green: '#00A878', orange: '#FF8A00' },
];
