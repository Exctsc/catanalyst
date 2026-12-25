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
  const K = '#15161A', P = '#FFFFFF', R1 = '#F2452D', Y1 = '#FFC414', G1 = '#12A05C';
  const cutArt = {
    forest: [G1, k => poly([[0, -43], [13, -25], [7.5, -25], [21, -9], [13, -9], [27, 9], [-27, 9], [-13, -9], [-21, -9], [-7.5, -25], [-13, -25]], k)
      + poly([[42, -20], [52, -4], [47, -4], [56, 9], [28.5, 9], [37, -4], [32, -4]], k) + poly([[-42, -20], [-32, -4], [-37, -4], [-28.5, 9], [-56, 9], [-47, -4], [-52, -4]], k), K],
    hills: [P, k => [[-60, -4], [-26, -4], [8, -4], [42, -4], [-43, -18], [-9, -18], [25, -18], [-60, -32], [-26, -32], [8, -32], [42, -32], [-43, -46], [-9, -46], [25, -46]].map(([x, y]) => rect(x + 1.7, y + 1.5, 30.6, 11, k)).join(''), R1],
    pasture: [G1, k => path('M-22,-27H12A14.5,14.5 0 0 1 12,2H-14A15,15 0 0 1 -22,-27Z', k) + rect(-13, 0, 6, 10, K) + rect(8, 0, 6, 10, K) + poly([[-36, -26], [-20, -30], [-17, -14], [-25, -7], [-33, -10]], K), P],
    fields: [Y1, k => rect(-1.8, -22, 3.6, 32, k) + path('M0,-45C7,-38 7,-31 0,-25C-7,-31 -7,-38 0,-45Z', k)
      + [-19, -5].map(y => path(`M1.5,${y}C3,${y - 11} 11,${y - 16} 21,${y - 16}C21,${y - 6} 13,${y + 1} 1.5,${y}Z`, k) + path(`M-1.5,${y}C-3,${y - 11} -11,${y - 16} -21,${y - 16}C-21,${y - 6} -13,${y + 1} -1.5,${y}Z`, k)).join(''), K],
    mountains: [K, k => poly([[-48, 9], [-21, -28], [-11, -15], [4, -39], [48, 9]], k) + poly([[4, -39], [13, -8], [5, 9], [24, 9], [24, -17]], K) + poly([[-21, -28], [-15, -8], [-19, 9], [-8, 9], [-6, -8.4]], K), P],
    desert: ['#E9EDF1', k => path('M-25,9A25,25 0 0 1 25,9Z', k), Y1],
  };
  const cut = {
    name: 'Cut', idea: 'One big shape in each hex, cut off by one straight line. Five inks for all the land. The number needs no token.', sea: '#BFD3E6', plate: P, coast: 8,
    hex(t, n, robbed) {
      const [ground, art, ink] = cutArt[t], shape = poly(corners(46.2), '#000');
      const g = robbed ? '#C6CCD3' : ground, k = robbed ? '#9AA3AD' : ink, body = robbed ? art(k).replaceAll(K, '#7C858F') : art(k), c = robbed ? '#9AA3AD' : hot(n) ? R1 : K;
      return clipped(shape, `${rect(-50, -50, 100, 60, g)}${body}${rect(-50, 9, 100, 45, P)}${t === 'desert' ? rect(-50, 9, 100, 3.4, K) : ''}`)
        + (n ? num('cut', n, 0, 19.6, 17.6, c) + Array.from({ length: pips(n) }, (_, i) => rect((i - (pips(n) - 1) / 2) * 6.4 - 2.4, 31, 4.8, 3.2, c)).join('') : '');
    },
    road(a, b, c) { const s = span(a, b, 0.6); return turned(s.x, s.y, s.deg, rect(-s.half - 2, -6.4, 2 * s.half + 4, 12.8, P) + rect(-s.half, -4.4, 2 * s.half, 8.8, c)); },
    house: c => poly([[-10, 10], [-10, -3], [0, -13], [10, -3], [10, 10]], c, `stroke="${P}" stroke-width="5" paint-order="stroke" stroke-linejoin="miter"`),
    city: c => poly([[-15, 11], [-15, -11], [-7.5, -19], [0, -11], [0, -3], [15, -3], [15, 11]], c, `stroke="${P}" stroke-width="5" paint-order="stroke" stroke-linejoin="miter"`) + rect(-10, -9, 5, 5, P),
    robber: () => path('M-13,15L-7.6,-4A9.8,9.8 0 1 1 7.6,-4L13,15Z', K, `stroke="${P}" stroke-width="5" paint-order="stroke"`) + rect(-6, -13, 12, 4, P),
    robberAt: [21, -8],
    port({ type, a, b, x, y }) {
      const t = OF[type], [g, , ink] = t ? cutArt[t] : [K, null, P];
      return line(`M${a}L${x},${y}L${b}`, P, 5, 'stroke-linejoin="round"') + at(x, y, disc(0, 0, 21, P) + clipped('<circle r="17.6"/>', rect(-20, -20, 40, 22, g) + (t ? at(0, -4, cutArt[t][1](ink), 0.36) : at(0, -8.5, line('M0,-6V6M-6,1A6,6 0 0 0 6,1M-3.4,-3H3.4', P, 2.4))) + rect(-20, 1, 40, 20, K)) + num('cut', t ? '2:1' : '3:1', 0, 8.4, 8.6, P));
    },
    inks: [['Black', K], ['White', P], ['Red', R1], ['Yellow', Y1], ['Green', G1], ['Sea', '#BFD3E6']],
    rules: ['No shading at all. A shape is there or it is not.', 'Two inks to a hex, picked from the same five.', 'Every hex is cut at the same height, so numbers line up across the board.'],
  };

  // ---------------------------------------------------------------- 2. SUITS
  const D2 = '#16181D', felt = '#0F7A5A';
  const suit = {
    forest: ['#3FCB85', 'M0,-11L5.4,-3.4H3L8.4,4.4H1.7L3,10.6H-3L-1.7,4.4H-8.4L-3,-3.4H-5.4Z'],
    hills: ['#FF6B4A', 'M-5,-9.2H5V-3.2H-5ZM-10.4,-1.6H-0.8V4.4H-10.4ZM0.8,-1.6H10.4V4.4H0.8Z'],
    pasture: ['#FFFFFF', `${wool(3, -2, 7.8, 5.6, 8)}${wool(3, -2, 5, 3.2, 8)}M-2,5.4H1V10.4H-2ZM5,5.4H8V10.4H5ZM-12.4,-7.4L-6.6,-9.2L-5,-5L-6,0.4L-8.6,3L-11,1.4Z`],
    fields: ['#FFC93C', 'M0,-12C3.2,-9.2 3.2,-6 0,-3.6C-3.2,-6 -3.2,-9.2 0,-12ZM0.9,1.4C1.4,-3.4 4.6,-5.4 8,-5.4C8,-1.4 5,1.6 0.9,1.4ZM-0.9,1.4C-1.4,-3.4 -4.6,-5.4 -8,-5.4C-8,-1.4 -5,1.6 -0.9,1.4ZM0.9,8C1.4,3.2 4.6,1.2 8,1.2C8,5.2 5,8.2 0.9,8ZM-0.9,8C-1.4,3.2 -4.6,1.2 -8,1.2C-8,5.2 -5,8.2 -0.9,8ZM-0.9,8H0.9V11.6H-0.9Z'],
    mountains: ['#8FB1F0', 'M-4.6,-9.6H4.6L10,-2.4H3.6L0,-8L-3.6,-2.4H-10ZM-10,-0.8H-3.4L-1,9.4ZM10,-0.8H3.4L1,9.4ZM-1.8,-0.8H1.8L0,7Z'],
  };
  const orbit = { 1: [-90], 2: [180, 0], 3: [-90, 30, 150], 4: [-135, -45, 45, 135], 5: [-90, -18, 54, 126, 198] };
  const suits = {
    name: 'Suits', idea: 'Five new suits on a black deck. The number of symbols is the number of pips, so a rich hex looks rich.', sea: felt, plate: null, coast: 0,
    hex(t, n, robbed) {
      const card = poly(corners(43.6), D2, `stroke="${D2}" stroke-width="6" stroke-linejoin="round"`);
      if (t === 'desert') return card + poly(corners(40.4), 'none', 'stroke="#E8DCC0" stroke-width="1.3" stroke-linejoin="round"') + disc(0, 0, 8.5, 'none', 'stroke="#E8DCC0" stroke-width="2.6"') + Array.from({ length: 8 }, (_, i) => turned(0, 0, i * 45, rect(13, -1.3, 7, 2.6, '#E8DCC0'))).join('');
      const [c, d] = suit[t], ink = robbed ? '#59606C' : c, spots = orbit[n ? pips(n) : 1];
      return card + poly(corners(40.4), 'none', `stroke="${ink}" stroke-width="1.3" stroke-linejoin="round"`)
        + spots.map(a => { const r = (a * Math.PI) / 180, k = spots.length === 5 ? 0.86 : 1; return at(25.6 * Math.cos(r), 25.6 * Math.sin(r), path(d, robbed ? 'none' : ink, robbed ? `fill-rule="evenodd" stroke="${ink}" stroke-width="1.5"` : 'fill-rule="evenodd"'), k); }).join('')
        + (n ? (hot(n) && !robbed ? disc(0, 0, 14.2, P) : '') + num('suits', n, 0, 0, hot(n) ? 17 : n > 9 ? 14.6 : 16.5, robbed ? '#59606C' : hot(n) ? D2 : P) : '');
    },
    road(a, b, c) { const s = span(a, b, 0.64); return turned(s.x, s.y, s.deg, rect(-s.half - 1.8, -6.6, 2 * s.half + 3.6, 13.2, D2, 'rx="4"') + rect(-s.half, -4.8, 2 * s.half, 9.6, c, 'rx="2.6"') + [-0.52, 0, 0.52].map(k => rect(s.half * k - 1.7, -4.8, 3.4, 9.6, P)).join('')); },
    house: c => disc(0, 0, 13.6, D2) + disc(0, 0, 11.8, c) + Array.from({ length: 6 }, (_, i) => turned(0, 0, i * 60 + 30, rect(8.8, -2.1, 3.1, 4.2, P))).join('') + path('M-5.6,5.4V-0.6L0,-6.2L5.6,-0.6V5.4Z', P),
    city: c => disc(0, 0, 18.4, D2) + disc(0, 0, 16.6, c) + Array.from({ length: 8 }, (_, i) => turned(0, 0, i * 45 + 22.5, rect(12.6, -2.6, 4.1, 5.2, P))).join('') + path('M-8.6,7.6V-8.2H-5.2V-5H-1.7V-8.2H1.7V-5H5.2V-8.2H8.6V7.6H2.4V2.6A2.4,2.4 0 0 0 -2.4,2.6V7.6Z', P),
    robber: () => at(0, 0, disc(0, 0, 17.4, D2) + disc(0, 0, 15.6, P) + at(0, 1.4, path('M-6.6,8V5C-6.6,0.4 -8.6,-2 -12.2,-0.8C-11.6,-7.6 -6.6,-9.4 -3.4,-4.4L0,-11L3.4,-4.4C6.6,-9.4 11.6,-7.6 12.2,-0.8C8.6,-2 6.6,0.4 6.6,5V8Z', D2) + disc(-12, 1.4, 2.1, D2) + disc(12, 1.4, 2.1, D2) + disc(0, -11.4, 2.1, D2) + rect(-6.6, 9.2, 13.2, 2.2, D2)), 0.94),
    robberAt: [0, -28.5],
    port({ type, a, b, x, y }) {
      const t = OF[type], [c, d] = t ? suit[t] : ['#FFFFFF', null];
      return line(`M${a}L${x},${y}L${b}`, D2, 3.4, 'stroke-linejoin="round"') + at(x, y, rect(-17, -21, 34, 42, D2, 'rx="5"') + rect(-14.4, -18.4, 28.8, 36.8, 'none', `rx="3" stroke="${c}" stroke-width="1.2"`) + (d ? at(0, -6.4, path(d, c, 'fill-rule="evenodd"'), 0.84) : num('suits', '?', 0, -6.6, 13, c)) + num('suits', t ? '2:1' : '3:1', 0, 11, 8.6, P));
    },
    inks: [['Card', D2], ['Felt', felt], ['Wood', '#3FCB85'], ['Brick', '#FF6B4A'], ['Sheep', '#FFFFFF'], ['Wheat', '#FFC93C'], ['Ore', '#8FB1F0']],
    rules: ['No shading. Bright symbols on one black.', 'Count the symbols: one for a 2 or 12, five for a 6 or 8.', 'Pieces are chips. The robber is the joker, and he turns the symbols hollow.'],
  };

  // ---------------------------------------------------------------- 3. METRO
  const B3 = '#111315';
  const tone = { mountains: ['#23262A', P], forest: ['#5A6169', P], hills: ['#A3AAB1', B3], fields: ['#DADEE2', B3], pasture: [P, B3], desert: [P, '#8C949C'] };
  const sign = {
    forest: c => path('M0,-17L10.4,-3.4H5.6L13.4,8.6H2.6V15H-2.6V8.6H-13.4L-5.6,-3.4H-10.4Z', c),
    hills: c => [[-17, -12, 15], [0, -12, 17], [-17, -3, 8], [-7, -3, 15], [10, -3, 7], [-17, 6, 15], [0, 6, 17]].map(([x, y, w]) => rect(x, y, w, 7, c)).join(''),
    pasture: c => line(wool(3.4, -3.6, 12, 8, 9), c, 3) + path('M-3.4,6.6H1V15H-3.4ZM7,6.6H11.4V15H7ZM-19.4,-11.6L-9.6,-14.4L-6.4,-8.4L-8.4,0.4L-12.4,4.4L-16.4,2.2Z', c),
    fields: c => path('M0,-18L5,-12L0,-6L-5,-12ZM1.4,3V-3.4L6,-8H11.6V-2.4L6.6,3ZM-1.4,3V-3.4L-6,-8H-11.6V-2.4L-6.6,3ZM1.4,14V7.6L6,3H11.6V8.6L6.6,14ZM-1.4,14V7.6L-6,3H-11.6V8.6L-6.6,14Z', c) + rect(-1.4, -4, 2.8, 22, c),
    mountains: c => path('M-21,13L-7.6,-7L-1.6,1.6L6,-15L21,13Z', c),
    desert: c => path('M-4,20V8H-9A7,7 0 0 1 -16,1V-7H-9.6V1.6H-4V-16A4,4 0 0 1 4,-16V-3H9.6V-10H16V-4A7,7 0 0 1 9,3.4H4V20Z', c),
  };
  const size = { 1: 11, 2: 13.5, 3: 16.5, 4: 19.5, 5: 23 }, weight = { 1: 'thin', 2: 'thin', 3: 'bold', 4: 'bold', 5: 'bold' };
  const metro = {
    name: 'Metro', idea: 'The board as a transit map. Roads are lines, settlements are stops. The land is grey, so the only colour is the players.', sea: '#FFFFFF', plate: null, coast: 0,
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
    inks: [['Ore', '#23262A'], ['Wood', '#5A6169'], ['Brick', '#A3AAB1'], ['Wheat', '#DADEE2'], ['Sheep', '#FFFFFF']],
    rules: ['Grey does the shading: ore darkest, sheep lightest.', 'The likelier the number, the bigger it is printed.', 'Roads run on through the stops, so you can follow the longest one with a finger. The robber is a closed line.'],
  };

  // ---------------------------------------------------------------- 4. PRINT
  const N4 = '#14161F', sea4 = '#F6B6C6';
  const grid = (dx, dy, off, draw) => { const out = []; for (let j = -4; j <= 4; j++) for (let i = -5; i <= 5; i++) { const x = i * dx + (Math.abs(j) % 2 ? off : 0), y = j * dy; if (Math.abs(x) < 42 + dx && Math.abs(y) < 48 + dy && Math.abs(x) / 1.732 + Math.abs(y) < 48 + dy + dx / 2) out.push(draw(f(x), f(y))); } return out.join(''); };
  const print = {
    forest: ['#0B5A44', '#36C186', c => grid(21, 25, 10.5, (x, y) => poly([[x, y - 13], [x + 5.6, y - 4.6], [x - 5.6, y - 4.6]], c) + poly([[x, y - 7.4], [x + 7.8, y + 3], [x - 7.8, y + 3]], c) + poly([[x, y - 1], [x + 9.6, y + 11], [x - 9.6, y + 11]], c))],
    hills: ['#8C1D10', '#FF5A36', c => grid(26, 12.4, 13, (x, y) => rect(x - 11.8, y - 5, 23.6, 10, c))],
    pasture: ['#5DBB63', '#FFFFFF', (c, dark) => grid(20, 12.5, 10, (x, y) => disc(x, y + 3, 11.4, '#5DBB63') + disc(x, y + 3, 9.4, c)) + [[0, -28], [-31, -5], [31, -5]].map(([x, y]) => at(x, y, path('M-7,-6.4H7V0C7,6 4,10 0,10C-4,10 -7,6 -7,0ZM-7,-5C-10,-7 -13.4,-6 -14.6,-2.4C-12,0 -9,0 -7,-1.6ZM7,-5C10,-7 13.4,-6 14.6,-2.4C12,0 9,0 7,-1.6Z', dark) + disc(-3, -0.6, 1.5, c) + disc(3, -0.6, 1.5, c))).join('')],
    fields: ['#FFC526', '#B85C00', c => grid(20, 40, 20, (x, y) => [0, 1, 2, 3].map(k => path(`M${x + 0.7},${y + k * 10}C${x + 1},${y - 7 + k * 10} ${x + 4.6},${y - 9.4 + k * 10} ${x + 8.6},${y - 9.4 + k * 10}C${x + 8.6},${y - 3.6 + k * 10} ${x + 5.4},${y + k * 10} ${x + 0.7},${y + k * 10}ZM${x - 0.7},${y + k * 10}C${x - 1},${y - 7 + k * 10} ${x - 4.6},${y - 9.4 + k * 10} ${x - 8.6},${y - 9.4 + k * 10}C${x - 8.6},${y - 3.6 + k * 10} ${x - 5.4},${y + k * 10} ${x - 0.7},${y + k * 10}Z`, c)).join(''))],
    mountains: ['#2F3B57', '#AFC0E4', c => grid(30, 23, 15, (x, y) => poly([[x, y - 12], [x + 3, y + 9.5], [x - 13.5, y + 9.5]], c) + poly([[x + 2.2, y - 10], [x + 13.5, y + 9.5], [x + 5.2, y + 9.5]], c))],
    desert: ['#FFE2A8', '#F0A04B', c => [-44, -30, -16, -2, 12, 26, 40].map(y => line(`M-56,${y}q9.5,-9 19,0t19,0t19,0t19,0t19,0t19,0`, c, 5)).join('')],
  };
  const printed = {
    name: 'Cloth', idea: 'Every hex is a patch of printed cloth, one bold pattern from edge to edge. Pieces are ribbon and buttons sewn on top.', sea: sea4, plate: P, coast: 7,
    hex(t, n, robbed) {
      const [g, c, art] = print[t];
      return clipped(poly(corners(46.6), '#000'), rect(-50, -50, 100, 100, robbed ? '#23262F' : g) + (robbed ? art('#4B505E', '#23262F').replaceAll('#5DBB63', '#23262F') : art(c, N4)))
        + (n ? disc(0, 9, 18.4, hot(n) ? N4 : P) + num('print', n, 0, 6.4, 14.4, hot(n) ? P : N4) + Array.from({ length: pips(n) }, (_, i) => disc((i - (pips(n) - 1) / 2) * 4.6, 19.4, 1.6, hot(n) ? P : N4)).join('') : '');
    },
    road(a, b, c) { const s = span(a, b, 0.62); return turned(s.x, s.y, s.deg, rect(-s.half - 2.2, -7, 2 * s.half + 4.4, 14, P) + rect(-s.half, -4.8, 2 * s.half, 9.6, c) + line(`M${f(-s.half + 2.4)},0H${f(s.half - 2)}`, P, 1.9, 'stroke-dasharray="4.4 3"')); },
    house: c => disc(0, 0, 13.6, P) + disc(0, 0, 11.4, c) + disc(0, 0, 7.6, 'none', `stroke="${P}" stroke-width="1.3"`) + disc(-2.7, 0, 1.8, P) + disc(2.7, 0, 1.8, P),
    city: c => disc(0, 0, 18.4, P) + disc(0, 0, 16.2, c) + disc(0, 0, 11.6, 'none', `stroke="${P}" stroke-width="1.7"`) + [[-3.8, -3.8], [3.8, -3.8], [-3.8, 3.8], [3.8, 3.8]].map(([x, y]) => disc(x, y, 2.3, P)).join(''),
    robber: () => { const wing = m => at(0, 0, path('M2,-3C6,-14 17,-17 25,-13C25,-4 20,2 13,3C17,6 16,12 11,14C6,14 3,9 2,3Z', N4, `transform="scale(${m},1)" stroke="${P}" stroke-width="4.4" stroke-linejoin="round" paint-order="stroke"`)); return wing(1) + wing(-1) + [1, -1].map(m => disc(m * 16.4, -7.4, 3.1, P) + disc(m * 16.4, -7.4, 1.2, N4) + disc(m * 9.4, 8.6, 1.5, P)).join('') + path('M0,-11C3,-11 3.4,-6 3,0C2.6,7 1.4,12 0,15C-1.4,12 -2.6,7 -3,0C-3.4,-6 -3,-11 0,-11Z', N4) + line('M-1.4,-10C-3,-15 -6,-18 -9,-18.6M1.4,-10C3,-15 6,-18 9,-18.6', N4, 1.8, 'stroke-linecap="round"'); },
    robberAt: [0, -25],
    port({ type, a, b, x, y }) {
      const t = OF[type], [g, c, art] = t ? print[t] : [N4, P, null];
      return line(`M${a}L${x},${y}L${b}`, P, 4, 'stroke-dasharray="0.1 7" stroke-linecap="round"') + at(x, y, path('M-19,-20H19V20L0,13L-19,20Z', P, `stroke="${P}" stroke-width="4" stroke-linejoin="round"`) + clipped(path('M-19,-20H19V20L0,13L-19,20Z', '#000'), rect(-20, -21, 40, 42, g) + (art ? at(0, -8, art(c, N4), 0.62) : '') + rect(-20, -4.4, 40, 12.8, t ? P : N4)) + num('print', t ? '2:1' : '3:1', 0, 2, 9, t ? N4 : P));
    },
    inks: [['Wood', '#0B5A44'], ['', '#36C186'], ['Brick', '#8C1D10'], ['', '#FF5A36'], ['Sheep', '#5DBB63'], ['', '#FFFFFF'], ['Wheat', '#FFC526'], ['', '#B85C00'], ['Ore', '#2F3B57'], ['', '#AFC0E4'], ['Sea', sea4]],
    rules: ['A dark and a light tone of one colour, nothing between.', 'Only the land has a pattern. A settlement is a button with two holes, a city a big one with four.', 'The robber is a moth, and the cloth under it goes black.'],
  };

  // ---------------------------------------------------------------- 5. SIXTY
  const sea5 = '#0D2B36', N5 = '#0A1A21', ux = 10.825, uy = 6.25, uz = 12.5;
  const iso = (x, y, z) => [(x - y) * ux, (x + y) * uy - z * uz];
  // A box standing at (x, y, z), its three faces in three tones: top, left, right.
  const box = ([x, y, z], [w, d, h], [t, l, r]) => poly([iso(x, y, z + h), iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x, y + d, z + h)], t) + poly([iso(x, y + d, z + h), iso(x + w, y + d, z + h), iso(x + w, y + d, z), iso(x, y + d, z)], l) + poly([iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x + w, y + d, z), iso(x + w, y, z)], r);
  // The three faces of the block, each drawn as a square of 100.
  const Q = 47.4, square = rect(0, 0, 100, 100, '#000'), face = {
    top: s => `<g transform="matrix(${f(Q * 0.866) / 100},${Q / 200},${-f(Q * 0.866) / 100},${Q / 200},0,${-Q})">${clipped(square, s)}</g>`,
    left: s => `<g transform="matrix(${f(Q * 0.866) / 100},${Q / 200},0,${Q / 100},${-f(Q * 0.866)},${-Q / 2})">${clipped(square, s)}</g>`,
    right: s => `<g transform="matrix(${f(Q * 0.866) / 100},${-Q / 200},0,${Q / 100},0,0)">${clipped(square, s)}</g>`,
  };
  // Top, left, right, and the ink of the drawing on them.
  const stuff = { forest: ['#E8BE86', '#9A5F35', '#6E3F1F', '#A8693A'], hills: ['#FFA184', '#E8502C', '#B5351A', '#FFD9CC'], pasture: ['#FFFFFF', '#E3EAEE', '#C3CED5', '#9FB0BA'], fields: ['#FFE27A', '#FFC21F', '#E09A00', '#8F5B00'], mountains: ['#AEBBD0', '#5F6E8C', '#434F69', '#BFE0FF'], desert: ['#FFE9BD', '#F2CB85', '#D9A95C', '#C08C40'] };
  const side = {
    forest: ([, , , ], r) => [[14, 0, 62], [30, 30, 70], [47, 0, 40], [47, 58, 42], [64, 18, 60], [82, 0, 52], [82, 70, 30]].map(([x, y, h]) => rect(x - 2.6, y, 5.2, h, r ? '#4A2810' : '#6E3F1F')).join(''),
    hills: (c, r) => [0, 1, 2, 3].map(j => rect(0, j * 25 - 2, 100, 4.4, c[3]) + [0, 1, 2].map(i => rect(i * 50 + (j % 2 ? 25 : 0) - 2, j * 25, 4.4, 25, c[3])).join('')).join('') + (r ? rect(0, 0, 100, 100, '#7A1D08', 'fill-opacity="0.18"') : ''),
    pasture: (c, r) => r ? path('M26,22H74V54C74,76 64,88 50,88C36,88 26,76 26,54ZM26,28C14,20 4,26 2,38C10,46 20,44 26,38ZM74,28C86,20 96,26 98,38C90,46 80,44 74,38Z', N5) + disc(40, 48, 5, P) + disc(60, 48, 5, P)
      : [[20, 26], [60, 26], [0, 50], [40, 50], [80, 50], [20, 74], [60, 74]].map(([x, y]) => line(`M${x},${y}a10,10 0 0 0 20,0`, c[3], 5)).join(''),
    fields: c => rect(47.4, 34, 5.2, 66, c[3]) + path('M50,8C58,18 58,28 50,36C42,28 42,18 50,8Z', c[3]) + [54, 76].map(y => path(`M53,${y}C54,${y - 16} 64,${y - 24} 80,${y - 24}C80,${y - 8} 70,${y} 53,${y}ZM47,${y}C46,${y - 16} 36,${y - 24} 20,${y - 24}C20,${y - 8} 30,${y} 47,${y}Z`, c[3])).join(''),
    mountains: (c, r) => [[26, 30, 1], [70, 58, 1.3], [24, 78, 0.7], [76, 18, 0.6]].map(([x, y, k]) => at(x, y, poly([[0, -17], [15, -5], [9, 14], [-9, 14], [-15, -5]], r ? '#8FB8E0' : c[3]) + poly([[0, -17], [0, 14], [-9, 14], [-15, -5]], r ? '#6D97C4' : '#8FC0EE'), k)).join(''),
    desert: c => [24, 50, 76].map((y, i) => line(`M${-10 + i * 12},${y}q12,-9 24,0t24,0t24,0t24,0t24,0`, c[3], 5)).join(''),
  };
  const cactus = grey => { const a = grey ? '#8A969D' : '#2FA36B', b = grey ? '#5D6970' : '#17683F', post = (x, y, w, h) => rect(x, y, w, h, a) + rect(x + w, y, w, h, b); return poly([[0, 6], [16, -1], [10, -4], [0, 1]], '#0A1A21', 'fill-opacity="0.18"') + post(-3.4, -18, 3.4, 23) + rect(-10.6, -6, 7.4, 4, a) + post(-12, -13, 2, 11) + rect(3.4, -2, 7.4, 4, b) + post(8.6, -9, 2, 11); };
  const robberTones = ['#4C5A63', '#1E2A31', '#05090B'];
  const sixty = {
    name: 'Blocks', idea: 'A hexagon is also a cube seen from its corner. So every hex is a solid block of what it gives you, with the number on top.', sea: sea5, plate: null, coast: 0,
    hex(t, n, robbed) {
      const c = robbed ? ['#C9D0D4', '#8A969D', '#5D6970', '#434D53'] : stuff[t], big = hot(n);
      return face.top(rect(0, 0, 100, 100, c[0]) + (t === 'forest' ? [7, 17].map(k => rect(k, k, 100 - 2 * k, 100 - 2 * k, 'none', `rx="${22 - k}" stroke="${c[3]}" stroke-width="3.4"`)).join('') : ''))
        + face.left(rect(0, 0, 100, 100, c[1]) + side[t](c, 0)) + face.right(rect(0, 0, 100, 100, c[2]) + side[t](c, 1))
        + (t === 'desert' ? at(0, -21, cactus(robbed)) : '')
        + (n ? (big ? face.top(rect(9, 9, 82, 82, N5)) : '') + num('sixty', n, 0, -28.4, 16.4, big ? P : N5) + Array.from({ length: pips(n) }, (_, i) => { const x = (i - (pips(n) - 1) / 2) * 5; return poly([[x, -17.6], [x + 2.1, -15.3], [x, -13], [x - 2.1, -15.3]], big ? P : N5); }).join('') : '');
    },
    road(a, b, c) {
      const s = span(a, b, 0.66), [t, l, r] = shades(c), r0 = (s.deg * Math.PI) / 180, dx = Math.cos(r0) * s.half, dy = Math.sin(r0) * s.half, [p, q] = dx < 0 ? [[s.x + dx, s.y + dy], [s.x - dx, s.y - dy]] : [[s.x - dx, s.y - dy], [s.x + dx, s.y + dy]], upright = Math.abs(dx) < 1;
      if (upright) { const y1 = s.y - s.half, y2 = s.y + s.half, w = 5; return poly([[s.x, y1 - 3], [s.x + w, y1], [s.x + w, y2], [s.x, y2 + 3], [s.x - w, y2], [s.x - w, y1]], N5, `stroke="${N5}" stroke-width="3.4"`) + poly([[s.x, y1 - 3], [s.x + w, y1], [s.x + w, y2 - 4], [s.x, y2 - 1], [s.x - w, y2 - 4], [s.x - w, y1]], t) + poly([[s.x - w, y2 - 4], [s.x, y2 - 1], [s.x, y2 + 3], [s.x - w, y2]], l) + poly([[s.x + w, y2 - 4], [s.x, y2 - 1], [s.x, y2 + 3], [s.x + w, y2]], r); }
      const w = 5.2, h = 4.4, down = q[1] > p[1], quad = (o1, o2) => [[p[0], p[1] + o1], [q[0], q[1] + o1], [q[0], q[1] + o2], [p[0], p[1] + o2]];
      return poly(quad(-w - 1, w + h - 2), N5, `stroke="${N5}" stroke-width="3.4"`) + poly(quad(-w - 1, w - 2), t) + poly(quad(w - 2, w + h - 2), down ? l : r);
    },
    house: c => { const [t, l, r] = shades(c), o = `stroke="${N5}" stroke-width="3.4" stroke-linejoin="round" paint-order="stroke"`; return poly([[0, -15], [11.5, -5], [11.5, 6], [0, 12.6], [-11.5, 6], [-11.5, -5]], N5, o) + poly([[-11.5, -3], [0, 3.6], [0, 12.6], [-11.5, 6]], l) + poly([[11.5, -3], [0, 3.6], [0, 12.6], [11.5, 6]], r) + poly([[0, -15], [-11.5, -3], [0, 3.6]], t) + poly([[0, -15], [11.5, -3], [0, 3.6]], l); },
    city: c => { const [t, l, r] = shades(c), o = `stroke="${N5}" stroke-width="3.6" stroke-linejoin="round" paint-order="stroke"`; return poly([[-7, -25], [2.5, -16], [2.5, -6], [8, -9.4], [17, -4.2], [17, 7], [3, 15], [-16.5, 4], [-16.5, -16]], N5, o)
      + poly([[8, -9.4], [17, -4.2], [3, 3.9], [-6, -1.3]], t) + poly([[17, -4.2], [3, 3.9], [3, 15], [17, 7]], r) + poly([[-6, -1.3], [3, 3.9], [3, 15], [-6, 9.9]], l)
      + poly([[-16.5, -14.4], [-7, -9], [-7, 9.4], [-16.5, 4]], l) + poly([[2.5, -14.4], [-7, -9], [-7, 9.4], [2.5, 4]], r) + poly([[-7, -25], [-16.5, -14.4], [-7, -9]], t) + poly([[-7, -25], [2.5, -14.4], [-7, -9]], l); },
    robber: () => { const [t, l, r] = robberTones, o = `stroke="${P}" stroke-width="4" stroke-linejoin="round"`; return poly([[0, -27], [10, -13], [13, 6], [0, 13.5], [-13, 6], [-10, -13]], P, o) + poly([[-10, -13], [0, -7.2], [0, 13.5], [-13, 6]], l) + poly([[10, -13], [0, -7.2], [0, 13.5], [13, 6]], r) + poly([[0, -27], [-10, -13], [0, -7.2]], t) + poly([[0, -27], [10, -13], [0, -7.2]], l) + poly([[-8.6, -7.6], [-1.6, -3.6], [-1.6, -0.2], [-8.8, -4.3]], '#FF7A59') + poly([[8.6, -7.6], [1.6, -3.6], [1.6, -0.2], [8.8, -4.3]], '#FFB199'); },
    robberAt: [0, 19],
    port({ type, a, b, x, y }) {
      const bar = p => line(`M${x},${y}L${p}`, '#5E7C88', 4) + line(`M${x},${y - 1.6}L${p[0]},${p[1] - 1.6}`, '#A9C2CC', 2.4), t = OF[type];
      const crate = face.top(rect(0, 0, 100, 100, P)) + face.left(rect(0, 0, 100, 100, '#C8D3D9') + [0, 1].map(i => rect(12 + i * 44, 14, 32, 72, '#8A9AA3')).join('')) + face.right(rect(0, 0, 100, 100, '#8A9AA3') + [0, 1].map(i => rect(12 + i * 44, 14, 32, 72, '#5E7078')).join(''));
      return bar(a) + bar(b) + at(x, y - 5, t ? sixty.hex(t, null, false) : crate, 0.4) + at(x, y, rect(-14, 12, 28, 14, N5, `stroke="${P}" stroke-width="1.2"`) + num('sixty', t ? '2:1' : '3:1', 0, 19, 8.4, P));
    },
    inks: [['Wood', '#9A5F35'], ['Brick', '#E8502C'], ['Sheep', '#E3EAEE'], ['Wheat', '#FFC21F'], ['Ore', '#5F6E8C'], ['Desert', '#F2CB85'], ['Sea', sea5]],
    rules: ['Three flat tones: light on top, middle on the left, dark on the right. Never a gradient.', 'Every edge runs straight up or at thirty degrees, like the edges of the hex itself.', 'A 6 or an 8 has a black top. The robber is a black block, and what he stands on turns grey.'],
  };
  // A player's colour in three tones.
  function shades(hex) {
    const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), mix = (k, to) => `#${v.map(n => Math.round(n + (to - n) * k).toString(16).padStart(2, '0')).join('')}`;
    return [mix(0.38, 255), hex, mix(0.36, 0)];
  }
  return [cut, suits, metro, printed, sixty];
}
// The players in each direction: the same four, in the inks of that direction.
export const PLAYERS = [
  { red: '#E3192B', blue: '#1D5BFF', green: '#00A878', orange: '#FF8A00' },
];
