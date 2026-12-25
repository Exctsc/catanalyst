// Reading terrain off a screenshot of a board. The image is placed under the
// board in board coordinates ({ x, y, width } of its top-left corner and size;
// its pixels are `naturalWidth` wide), each hex is sampled on a ring between
// the number token and the corners, and the median colour is matched to the
// nearest reference colour. Numbers and ports are left to the user.
import { HEX_CENTERS, SIZE, VERTICES, EDGES, COASTAL_EDGES, COAST_RING, STANDARD_PORT_COUNTS, STANDARD_NUMBERS, coastalNormal, portSlot } from './gameRules.js';

// Reference colours per terrain: this app's palette plus typical online-board
// shades. ponytail: nearest-colour matching, extend these lists if a theme misreads.
export const REFERENCE = {
  hills: ['#C1440E', '#C8642C', '#B5532F', '#D2691E'],
  forest: ['#228B22', '#1F6B33', '#2E7D32', '#3B6E2A'],
  pasture: ['#90EE90', '#8CC63F', '#9CCC65', '#A5D46A'],
  fields: ['#F4D03F', '#F1C232', '#E5B53A', '#E8C547'],
  mountains: ['#8C8C8C', '#9AA3AD', '#7D868F', '#A0A0A8'],
  desert: ['#DEB887', '#E3CF9A', '#D8C08A', '#E6D3A3'],
};

const hexToRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

// sRGB (0–255) → OKLab, where Euclidean distance tracks perceived difference.
export function toLab([r, g, b]) {
  const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

const REFERENCE_LAB = Object.entries(REFERENCE).flatMap(([terrain, hexes]) =>
  hexes.map(h => ({ terrain, lab: toLab(hexToRgb(h)) })));

export function classifyColor(rgb) {
  const lab = toLab(rgb);
  let best = null, bestD = Infinity;
  for (const ref of REFERENCE_LAB) {
    const d = (lab[0] - ref.lab[0]) ** 2 + (lab[1] - ref.lab[1]) ** 2 + (lab[2] - ref.lab[2]) ** 2;
    if (d < bestD) { bestD = d; best = ref.terrain; }
  }
  return best;
}

// Board-coordinate sample points for a hex: a ring at 55% of the hex radius,
// clear of the centre token and of pieces sitting on corners and edges.
export function samplePoints(hexIndex, count = 12) {
  const { cx, cy } = HEX_CENTERS[hexIndex];
  return Array.from({ length: count }, (_, k) => {
    const a = (2 * Math.PI * k) / count;
    return { x: cx + 0.55 * SIZE * Math.cos(a), y: cy + 0.55 * SIZE * Math.sin(a) };
  });
}

const median = xs => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

// getPixel(px, py) → [r, g, b] or null outside the image. Returns 19 terrains;
// a hex whose ring falls outside the image keeps `fallback[h]`.
export function detectTerrains(getPixel, placement, naturalWidth, fallback = []) {
  const k = naturalWidth / placement.width;
  return HEX_CENTERS.map((_, h) => {
    const all = samplePoints(h, 24)
      .map(p => getPixel(Math.round((p.x - placement.x) * k), Math.round((p.y - placement.y) * k)))
      .filter(Boolean);
    if (all.length < 8) return fallback[h] ?? 'desert';
    // Tile icons, number tokens and text are near-white or near-black; the
    // terrain is whatever colour remains.
    const terrain = all.filter(c => !(c[0] > 215 && c[1] > 215 && c[2] > 215) && luma(c) > 50);
    const colours = terrain.length >= 6 ? terrain : all;
    return classifyColor([0, 1, 2].map(c => median(colours.map(col => col[c]))));
  });
}

// How many hexes fall outside the picture (their centre or most of their ring).
export function hexesOutside(getPixel, placement, naturalWidth) {
  const inPicture = p => { const q = toImagePixel(p, placement, naturalWidth); return getPixel(Math.round(q.x), Math.round(q.y)) !== null; };
  return HEX_CENTERS.filter(({ cx, cy }, h) => !inPicture({ x: cx, y: cy }) || samplePoints(h).filter(inPicture).length < 9).length;
}

// How many edges do: a road there can't be read.
export const edgesOutside = (getPixel, placement, naturalWidth) => EDGES.filter(([a, b]) => {
  const q = toImagePixel({ x: (VERTICES[a].x + VERTICES[b].x) / 2, y: (VERTICES[a].y + VERTICES[b].y) / 2 }, placement, naturalWidth);
  return getPixel(Math.round(q.x), Math.round(q.y)) === null;
}).length;

// How often a normal board has each kind of land.
const LAND = { forest: ['wood', 4], pasture: ['sheep', 4], fields: ['wheat', 4], hills: ['brick', 3], mountains: ['ore', 3], desert: ['desert', 1] };

// What does not add up about the land that was read, in words; null if it is a normal board.
export function landOdds(tiles) {
  const off = Object.entries(LAND).map(([t, [name, n]]) => ({ name, n, read: tiles.filter(x => x === t).length })).filter(x => x.read !== x.n)
    .sort((a, b) => (b.read - b.n) - (a.read - a.n));
  if (!off.length) return null;
  const list = words => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0]);
  const desert = off.filter(x => x.name === 'desert'), land = off.filter(x => x.name !== 'desert');
  const read = [land.length && `${list(land.map(x => `${x.read} ${x.name}`))} hex${land.length === 1 && land[0].read === 1 ? '' : 'es'}`, ...desert.map(x => (x.read ? `${x.read} deserts` : 'no desert'))].filter(Boolean);
  return `${list(read)}. A normal board has ${list([...land, ...desert].map(x => `${x.n} ${x.name}`))}`;
}

// Why a reading is probably wrong, in words for the player, or null if it looks fine.
export function readingProblem({ outside, tiles, numbers }) {
  if (outside > 0) return `${outside} of the 19 hexes ${outside === 1 ? 'is' : 'are'} outside your picture. The whole board has to be in it, or the two clicks were not on the right hexes.`;
  const wanted = tiles.filter(t => t !== 'desert').length;
  const read = numbers.filter((n, h) => n !== null && tiles[h] !== 'desert').length;
  if (read < wanted / 2) return `Only ${read} of ${wanted} numbers could be read, so the board is probably not lined up.`;
  const over = Object.entries(LAND).map(([t, [name, n]]) => ({ name, n, read: tiles.filter(x => x === t).length })).map(x => ({ ...x, by: x.read - x.n })).filter(x => x.by > 0).sort((a, b) => b.by - a.by);
  if (over.reduce((sum, x) => sum + x.by, 0) > 2) return `The picture gives ${over[0].read} ${over[0].name} hexes, and a normal board has ${over[0].n}, so it is probably not lined up.`;
  return null;
}

// Two-click alignment: q0 / q18 are the image-pixel positions the user clicked
// for the centres of the top-left hex (0) and bottom-right hex (18). Returns
// the placement { x, y, width } that puts them on those hexes. No rotation.
export function alignFromHexes(q0, q18, naturalWidth) {
  const h0 = HEX_CENTERS[0], h18 = HEX_CENTERS[18];
  const k = Math.hypot(h18.cx - h0.cx, h18.cy - h0.cy) / Math.hypot(q18.x - q0.x, q18.y - q0.y);
  const mid = { x: (h0.cx + h18.cx) / 2, y: (h0.cy + h18.cy) / 2 };
  return { x: mid.x - ((q0.x + q18.x) / 2) * k, y: mid.y - ((q0.y + q18.y) / 2) * k, width: naturalWidth * k };
}

// Board point → image pixel for a placement.
export function toImagePixel(point, placement, naturalWidth) {
  const k = naturalWidth / placement.width;
  return { x: (point.x - placement.x) * k, y: (point.y - placement.y) * k };
}

// ---------------------------------------------------------------------------
// Number tokens. A token is a pale patch (white square, cream disc) holding
// dark or red "ink": the number above a row of pips. Reading it needs no OCR:
//   pips 1 → 2/12, 2 → 3/11, 3 → 4/10, 4 → 5/9, 5 → 6/8
//   two digits → 10/11/12; 8 and 9 are closed at the upper right, 5 and 6 open there.
// ---------------------------------------------------------------------------

const luma = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;
const chroma = c => Math.max(...c) - Math.min(...c);
const isPaper = (c, least = PALEST[0]) => luma(c) >= least && chroma(c) <= 70;
const PALEST = [185, 215, 238]; // where paper begins; the later ones for a token with something nearly white beside it

// 4-connected components of the cells where mask[i] is true. w × h grid.
function components(mask, w, h) {
  const label = new Int32Array(w * h).fill(-1);
  const comps = [];
  for (let start = 0; start < w * h; start++) {
    if (!mask[start] || label[start] >= 0) continue;
    const id = comps.length, cells = [start];
    label[start] = id;
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let k = 0; k < cells.length; k++) {
      const i = cells[k], x = i % w, y = (i / w) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) {
        if (j >= 0 && mask[j] && label[j] < 0) { label[j] = id; cells.push(j); }
      }
    }
    comps.push({ id, cells, x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 });
  }
  return { label, comps };
}

// Cells inside a bounding box that are not `inside` and cannot reach the box
// edge through other non-`inside` cells: the holes of a shape.
function holes(inside, w, box) {
  const bw = box.w, bh = box.h;
  const free = new Uint8Array(bw * bh);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) free[y * bw + x] = inside((box.y0 + y) * w + box.x0 + x) ? 0 : 1;
  const outside = new Uint8Array(bw * bh), queue = [];
  for (let x = 0; x < bw; x++) for (const y of [0, bh - 1]) if (free[y * bw + x]) { outside[y * bw + x] = 1; queue.push(y * bw + x); }
  for (let y = 0; y < bh; y++) for (const x of [0, bw - 1]) if (free[y * bw + x] && !outside[y * bw + x]) { outside[y * bw + x] = 1; queue.push(y * bw + x); }
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k], x = i % bw, y = (i / bw) | 0;
    for (const j of [x > 0 ? i - 1 : -1, x < bw - 1 ? i + 1 : -1, y > 0 ? i - bw : -1, y < bh - 1 ? i + bw : -1]) {
      if (j >= 0 && free[j] && !outside[j]) { outside[j] = 1; queue.push(j); }
    }
  }
  const hole = new Uint8Array(bw * bh);
  for (let i = 0; i < bw * bh; i++) hole[i] = free[i] && !outside[i] ? 1 : 0;
  return { hole, bw, bh };
}

// Small screenshots blur a row of pips into one bar. It is still darkest at each
// pip, so count those; if it is one even bar, go by its length (a pip is about as
// wide as it is tall, with a little gap).
function pipsIn(mark, at) {
  if (mark.w <= 1.6 * mark.h) return 1;
  const column = Array.from({ length: mark.w }, (_, i) => {
    let sum = 0;
    for (let y = mark.y0; y <= mark.y1; y++) sum += luma(at(mark.x0 + i, y));
    return sum / mark.h;
  });
  const least = 0.04 * (Math.max(...column) - Math.min(...column) + 40);
  let pips = 0, low = column[0], high = column[0], falling = true;
  for (const v of column) {
    if (falling) { if (v < low) low = v; else if (v > low + least) { pips++; falling = false; high = v; } }
    else if (v > high) high = v;
    else if (v < high - least) { falling = true; low = v; }
  }
  if (falling) pips++;
  return pips > 1 ? pips : Math.round((mark.w - mark.h) / (1.25 * mark.h)) + 1;
}

// How much a digit closes at its upper right, against its upper left: about 1 for the ring
// of an 8 or 9, about 0 for the opening of a 6 or 5. It holds where blur has filled the loops.
const HALF = 0.7;
function closedAbove(mark, at) {
  const light = [], side = [[], []];
  for (let y = mark.y0; y <= mark.y1; y++) for (let x = mark.x0; x <= mark.x1; x++) light.push(luma(at(x, y)));
  const paper = 245, ink = Math.min(...light);
  for (let t = 0.24; t <= 0.42; t += 0.03) {
    const y = Math.round(mark.y0 + t * (mark.h - 1)), dark = Array.from({ length: mark.w }, (_, i) => (paper - luma(at(mark.x0 + i, y))) / (paper - ink)), half = mark.w / 2;
    side[0].push(Math.max(...dark.slice(0, Math.floor(half)))); side[1].push(Math.max(...dark.slice(Math.ceil(half))));
  }
  return Math.min(...side[1]) / Math.max(...side[0]);
}

// The picture `f` times as large, blending neighbouring pixels.
function enlarged(getPixel, f) {
  return (X, Y) => {
    const x = (X + 0.5) / f - 0.5, y = (Y + 0.5) / f - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), u = x - x0, v = y - y0;
    const near = getPixel(Math.round(x), Math.round(y));
    if (!near) return null;
    const [a, b, c, d] = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([dx, dy]) => getPixel(x0 + dx, y0 + dy) ?? near);
    return [0, 1, 2].map(i => (a[i] * (1 - u) + b[i] * u) * (1 - v) + (c[i] * (1 - u) + d[i] * u) * v);
  };
}

// Tokens smaller than this are read enlarged, or their pips run together.
const SMALL_REACH = 45;

// Read the token in a square window around (cx, cy) of half-size `reach`
// image pixels. Returns { number, pips, digits, loops, red } or null.
export function readToken(getPixel, cx, cy, reach) {
  if (reach < SMALL_REACH) {
    const f = Math.ceil(2 * SMALL_REACH / reach);
    return readToken(enlarged(getPixel, f), cx * f, cy * f, reach * f);
  }
  // A shine or a pale table beside the token can run into it. Then the patch is no disc and no square: look for whiter paper.
  const tries = [];
  for (const least of PALEST) {
    const found = tokenOn(getPixel, cx, cy, reach, least);
    if (found?.whole) return found.token;
    tries.push(found);
  }
  return tries.find(Boolean)?.token ?? null;
}

function tokenOn(getPixel, cx, cy, reach, least) {
  const left = Math.round(cx - reach), top = Math.round(cy - reach);
  const w = Math.round(2 * reach), h = w;
  const px = new Array(w * h);
  const paper = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = getPixel(left + x, top + y);
    px[y * w + x] = c;
    paper[y * w + x] = c && isPaper(c, least) ? 1 : 0;
  }

  const isRed = c => c && c[0] - Math.max(c[1], c[2]) > 60;
  // A red mark with a loop in it is a 6 or 8, even if its dots ran into the rim. Blur can
  // fill the loops, but a digit is still tall and never as solid as a house.
  const isRedDigit = (m, bw, comp) => {
    if (!m || m.h < 0.25 * comp.h) return false;
    const own = new Set(m.cells), red = m.cells.filter(i => isRed(px[(comp.y0 + ((i / bw) | 0)) * w + comp.x0 + (i % bw)])).length;
    return red / m.cells.length > 0.3 && ((m.h > 1.15 * m.w && m.cells.length < 0.88 * m.w * m.h) || holes(i => own.has(i), bw, m).hole.some(Boolean));
  };

  // The token is the pale patch with the most separate ink marks inside it.
  const { label, comps } = components(paper, w, h);
  let best = null;
  for (const comp of comps) {
    if (comp.w < reach * 0.25 || comp.h < reach * 0.25 || comp.w > reach * 1.9) continue;
    const { hole, bw, bh } = holes(i => label[i] === comp.id, w, comp);
    // Ink only: pale counters inside a digit (the middle of a 9) stay out.
    for (let i = 0; i < bw * bh; i++) if (hole[i] && paper[(comp.y0 + ((i / bw) | 0)) * w + comp.x0 + (i % bw)]) hole[i] = 0;
    const marks = components(hole, bw, bh).comps.filter(m => m.cells.length >= 3);
    if ((marks.length >= 2 || isRedDigit(marks[0], bw, comp)) && (!best || marks.length > best.marks.length || (marks.length === best.marks.length && comp.cells.length > best.comp.cells.length))) {
      best = { comp, marks, bw };
    }
  }
  if (!best) return null;

  const { comp, marks, bw } = best;
  const H = comp.h;
  const digitMarks = marks.filter(m => m.h >= 0.25 * H);
  const pipMarks = marks.filter(m => m.h < 0.2 * H && m.y0 > 0.45 * H);
  if (!digitMarks.length) return null;
  const pips = pipMarks.reduce((n, m) => n + pipsIn(m, (x, y) => px[(comp.y0 + y) * w + comp.x0 + x]), 0);

  // How long the row of pips is from the first middle to the last, against the look around.
  const row = pipMarks.length ? (Math.max(...pipMarks.map(m => m.x1)) - Math.min(...pipMarks.map(m => m.x0)) + 1 - median(pipMarks.map(m => m.h))) / reach : null;

  // Red ink (6 and 8): a good share of the digit's pixels clearly red. Edge
  // pixels blend with the paper, so this is a share, not an average.
  const redIn = m => m.cells.filter(i => isRed(px[(comp.y0 + ((i / bw) | 0)) * w + comp.x0 + (i % bw)])).length;
  const red = digitMarks.reduce((sum, m) => sum + redIn(m), 0) / digitMarks.reduce((sum, m) => sum + m.cells.length, 0) > 0.3;
  // Red numbers have one digit: whatever else is there leans on the token.
  const own = red ? [digitMarks.reduce((a, m) => (redIn(m) > redIn(a) ? m : a))] : digitMarks;

  // Digits: separate marks, or one wide mark when they touch.
  const dx0 = Math.min(...own.map(m => m.x0)), dx1 = Math.max(...own.map(m => m.x1));
  const dy0 = Math.min(...own.map(m => m.y0)), dy1 = Math.max(...own.map(m => m.y1));
  const digits = !red && (own.length >= 2 || (dx1 - dx0 + 1) / (dy1 - dy0 + 1) > 0.95) ? 2 : 1;

  // Loops inside a single digit: pale counters enclosed by its ink.
  let loops = 0;
  if (digits === 1) {
    const inDigit = new Set(own[0].cells);
    const { hole: counters, bw: cw, bh: ch } = holes(i => inDigit.has(i), bw, own[0]);
    loops = components(counters, cw, ch).comps.filter(c => c.cells.length >= 2).length;
  }
  const closed = digits === 1 ? closedAbove(own[0], (x, y) => px[(comp.y0 + y) * w + comp.x0 + x]) : 0;

  const token = { pips, digits, loops, red, closed, row };
  // A disc or a square: about as wide as high, and full.
  const full = holes(i => label[i] === comp.id, w, comp).hole.reduce((n, x) => n + x, comp.cells.length);
  return { whole: Math.abs(comp.w - comp.h) < 0.2 * comp.h && full > 0.72 * comp.w * comp.h, token: { number: numberOf(token), ...token } };
}

function numberOf({ pips, digits, red, closed }) {
  const p = red ? 5 : pips;
  if (p === 1) return digits === 2 ? 12 : 2;
  if (p === 2) return digits === 2 ? 11 : 3;
  if (p === 3) return digits === 2 ? 10 : 4;
  if (p === 4) return closed > HALF ? 9 : 5;
  if (p === 5) return closed > HALF ? 8 : 6;
  return null;
}

// Blurred pips run together, but a row of five is still twice as long as a row of three. The
// distance between two pips that fits the rows of the whole board best, or null.
function pitchOf(rows) {
  if (rows.length < 6) return null;
  let best = null;
  for (let p = 0.04; p < 0.3; p += 0.001) {
    const off = rows.reduce((sum, x) => sum + (x > 4.4 * p ? 0.25 : Math.min(0.25, (x / p - Math.round(x / p)) ** 2)), 0) / rows.length;
    if (!best || off < best.off) best = { p, off };
  }
  return best.off < 0.04 ? best.p : null;
}

// The tokens with their pips counted by that distance.
function countedTogether(tokens) {
  const pitch = pitchOf(tokens.flatMap(t => (t && t.row != null ? [t.row] : [])));
  if (!pitch) return tokens;
  return tokens.map(t => {
    if (!t || t.row == null || t.row > 4.4 * pitch) return t;
    const pips = Math.max(0, Math.round(t.row / pitch)) + 1, token = { ...t, pips, uneven: !t.red && Math.abs(t.row / pitch + 1 - pips) > 0.3 };
    return pips === t.pips ? token : { ...token, number: numberOf(token) };
  });
}

const NUMBERS = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12];
const copiesOf = n => (n === 2 || n === 12 ? 1 : 2);

// How badly a token's features fit a number: 0 is a perfect reading.
function misfit(token, n, redUsed) {
  const digits = n > 9 ? 2 : 1, red = n === 6 || n === 8;
  let cost = 2.5 * (token.digits !== digits) + 3 * (redUsed && token.red !== red);
  if (!token.red) cost += Math.abs(token.pips - (6 - Math.abs(7 - n)));
  if (token.closed !== undefined && [5, 6, 8, 9].includes(n)) cost += 2 * Math.max(0, n > 7 ? HALF + 0.1 - token.closed : token.closed - HALF + 0.1);
  else if (digits === 1 && n !== 4) cost += Math.abs(token.loops - ({ 6: 1, 8: 2, 9: 1 }[n] ?? 0)); // a 4 is drawn open or closed
  return cost;
}

// The numbers of a whole board from its token readings (null for none), using
// what a real one has: 6 and 8 in red, one 2, one 12 and two of each other.
// Returns { numbers, unsure }: `unsure` lists the hexes a player should check.
export function settleNumbers(read) {
  const tokens = countedTogether(read);
  const redUsed = tokens.some(t => t?.red);
  const count = (list, n) => list.filter(x => x === n).length;
  const cost = tokens.map(t => t && Object.fromEntries(NUMBERS.map(n => [n, misfit(t, n, redUsed)])));
  // Each on its own first; what it was read as wins a tie.
  const alone = tokens.map((t, i) => t && NUMBERS.reduce((a, b) => (cost[i][b] < cost[i][a] ? b : a), redUsed || t.number === null ? t.number ?? 2 : t.number));
  const own = redUsed ? alone : tokens.map(t => t?.number ?? null);
  const tooMany = NUMBERS.filter(n => count(own, n) > copiesOf(n));
  const extra = tooMany.reduce((sum, n) => sum + count(own, n) - copiesOf(n), 0);
  const between = t => t.digits === 1 && t.closed > 0.5 && t.closed < 0.8; // open or closed: hard to say
  const doubtful = own.flatMap((n, h) => (tooMany.includes(n) || tokens[h]?.uneven || ([5, 6, 8, 9].includes(n) && between(tokens[h])) ? [h] : []));
  if (!extra || extra > 4) return { numbers: own, unsure: doubtful }; // fine, or a board with numbers of its own

  // Share the 18 tokens out so that all of them together fit best.
  const memo = new Map();
  const best = (h, left) => {
    if (h === tokens.length) return { cost: 0, picks: [] };
    const key = `${h} ${left.join('')}`;
    if (memo.has(key)) return memo.get(key);
    const next = (n, price, rest) => { const r = best(h + 1, rest); return { cost: price + r.cost, picks: [n, ...r.picks] }; };
    const result = own[h] === null ? next(null, 0, left)
      : NUMBERS.reduce((b, n, i) => {
        if (!left[i]) return b;
        const r = next(n, cost[h][n] + (n === own[h] ? 0 : 0.1), left.map((x, j) => (j === i ? x - 1 : x)));
        return r.cost < b.cost ? r : b;
      }, next(own[h], 5, left)); // keeping one too many has its price
    memo.set(key, result);
    return result;
  };
  const numbers = best(0, NUMBERS.map(copiesOf)).picks;
  return { numbers, unsure: own.flatMap((n, h) => (doubtful.includes(h) || numbers[h] !== n ? [h] : [])) };
}

// In a small or blurry picture a token runs into the border of its hex, and what is read
// hangs on how far out one looks. So look twice, and a third time if those disagree.
const readTokens = (getPixel, placement, naturalWidth) => {
  const k = naturalWidth / placement.width;
  return HEX_CENTERS.map(({ cx, cy }) => {
    const look = reach => readToken(getPixel, (cx - placement.x) * k, (cy - placement.y) * k, reach * SIZE * k);
    const a = look(0.8), b = look(0.7);
    if (a?.number === b?.number) return a;
    const c = look(0.6);
    return (c?.number === b?.number ? b : a) ?? b ?? c;
  });
};

// Numbers for all 19 hexes from an aligned screenshot (null where no token
// reads), and which of them to check.
export const readNumbers = (getPixel, placement, naturalWidth) => settleNumbers(readTokens(getPixel, placement, naturalWidth));
export const detectNumbers = (...args) => readNumbers(...args).numbers;

// ---------------------------------------------------------------------------
// Ports. Online boards draw each harbour as a white-sailed ship off a coastal
// edge, joined to the edge's two corners by orange plank docks, with a small
// icon on the sail (wheat, bricks, tree, sheep, rocks, or "?" for 3:1).
// ---------------------------------------------------------------------------

const isSail = c => luma(c) > 200 && chroma(c) < 40;
// Plank orange (≈220,150,50), told from beach sand (≈225,180,105) by its proportions.
const isPlank = c => c[0] > 140 && c[1] / c[0] > 0.55 && c[1] / c[0] < 0.76 && c[2] / c[0] < 0.35;

// Share of `test` pixels in a square window, and their centroid.
function windowStats(getPixel, cx, cy, r, test) {
  let hit = 0, total = 0, sx = 0, sy = 0;
  for (let y = Math.round(cy - r); y <= cy + r; y++) for (let x = Math.round(cx - r); x <= cx + r; x++) {
    const c = getPixel(x, y);
    if (!c) continue;
    total++;
    if (test(c)) { hit++; sx += x; sy += y; }
  }
  return { share: total ? hit / total : 0, x: hit ? sx / hit : cx, y: hit ? sy / hit : cy };
}

// Share of plank pixels along the line from the ship to a corner, past the
// ship's own (orange) hull and short of the beach at the corner.
function plankShare(getPixel, from, to) {
  let hit = 0, n = 0;
  for (let t = 0.4; t <= 0.92; t += 0.02) {
    const c = getPixel(Math.round(from.x + (to.x - from.x) * t), Math.round(from.y + (to.y - from.y) * t));
    if (!c) continue;
    n++;
    if (isPlank(c)) hit++;
  }
  return n ? hit / n : 0;
}

// Shape features of the icon on a sail centred near (cx, cy).
export function sailFeatures(getPixel, cx, cy, reach) {
  const left = Math.round(cx - reach), top = Math.round(cy - reach), w = Math.round(2 * reach), h = w;
  const sail = new Uint8Array(w * h), dark = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = getPixel(left + x, top + y);
    sail[y * w + x] = c && isSail(c) ? 1 : 0;
    dark[y * w + x] = c && luma(c) < 150 ? 1 : 0;
  }
  const { label, comps } = components(sail, w, h);
  const main = comps.reduce((a, b) => (!a || b.cells.length > a.cells.length ? b : a), null);
  if (!main || main.cells.length < reach * reach * 0.2) return null;
  const { hole, bw, bh } = holes(i => label[i] === main.id, w, main);
  for (let i = 0; i < bw * bh; i++) if (!dark[(main.y0 + ((i / bw) | 0)) * w + main.x0 + (i % bw)]) hole[i] = 0;
  const area = main.cells.length;
  const marks = components(hole, bw, bh).comps
    .filter(m => m.cells.length >= Math.max(3, area * 0.001) && (m.y0 + m.y1) / 2 < 0.6 * bh);
  if (!marks.length) return { ink: 0, dom: 1, aspect: 1 };
  const biggest = marks.reduce((a, b) => (b.cells.length > a.cells.length ? b : a));
  const ink = marks.reduce((t, m) => t + m.cells.length, 0) / area;
  // ink: how much of the sail is icon; dom: share of that ink in the biggest
  // piece; aspect: width / height of the biggest piece.
  return { ink, dom: biggest.cells.length / (ink * area), aspect: biggest.w / biggest.h };
}

// Typical features of each sail icon (measured on Colonist's ships at full,
// 60% and 45% size): one big wide blob (sheep), one big upright blob (tree),
// flat bars (bricks), several round blobs (rocks), thin strokes (wheat), "?".
// ponytail: nearest-profile; new artwork means re-measuring these six rows.
const ICON_PROFILES = {
  sheep: { ink: 0.15, dom: 1, aspect: 1.36 },
  wood: { ink: 0.114, dom: 0.99, aspect: 0.88 },
  brick: { ink: 0.155, dom: 0.62, aspect: 2.3 },
  ore: { ink: 0.117, dom: 0.36, aspect: 0.88 },
  wheat: { ink: 0.063, dom: 0.76, aspect: 1.23 },
  generic: { ink: 0.042, dom: 0.82, aspect: 0.88 },
};

export function iconDistance(f, type) {
  const p = ICON_PROFILES[type];
  return ((f.ink - p.ink) / 0.02) ** 2 + ((f.dom - p.dom) / 0.25) ** 2 + (Math.log(f.aspect / p.aspect) / 0.25) ** 2;
}

const SINGLES = ['brick', 'wood', 'ore', 'wheat', 'sheep'];

// Types for a set of sail features, from the standard harbour set (4 generic + one of
// each resource): the assignment with the smallest total distance. Where some of the 9
// ships are not in the picture, as many resources may be missing. An unreadable sail
// among them, or more than 9: each ship takes its nearest type.
export function assignPortTypes(features) {
  const missing = 9 - features.length;
  if (missing < 0 || features.some(f => !f)) {
    return features.map(f => (f ? Object.keys(ICON_PROFILES).reduce((a, b) => (iconDistance(f, b) < iconDistance(f, a) ? b : a)) : 'generic'));
  }
  const cost = features.map(f => Object.fromEntries(Object.keys(ICON_PROFILES).map(t => [t, iconDistance(f, t)])));
  let best = null, bestCost = Infinity;
  const pick = (k, chosen, total) => {
    if (total >= bestCost) return;
    if (k === SINGLES.length) {
      if (features.length - chosen.filter(i => i !== null).length > STANDARD_PORT_COUNTS.generic) return;
      const all = total + cost.reduce((t, c, i) => t + (chosen.includes(i) ? 0 : c.generic), 0);
      if (all < bestCost) { bestCost = all; best = [...chosen]; }
      return;
    }
    for (let i = 0; i < features.length; i++) if (!chosen.includes(i)) pick(k + 1, [...chosen, i], total + cost[i][SINGLES[k]]);
    if (chosen.filter(i => i === null).length < missing) pick(k + 1, [...chosen, null], total);
  };
  pick(0, [], 0);
  return features.map((_, i) => (best.includes(i) ? SINGLES[best.indexOf(i)] : 'generic'));
}

// The ports whose icon is not much like the one it was taken for: check them.
// The icons measured on small Colonist screenshots stay under this.
const DOUBTFUL_ICON = 5;
export function unsurePorts(features, types) {
  const strange = features.flatMap((f, i) => (!f || iconDistance(f, types[i]) > DOUBTFUL_ICON ? [i] : []));
  return strange.length > 2 ? features.map((_, i) => i) : strange; // other artwork: none can be trusted
}

// Which of the ports to check: `cut` are the ones partly in the picture, `guessed` the ones not in it.
// The kinds are told apart by the board having one of each. With one missing that doesn't hold, so check all.
export function portsToCheck(features, types, cut, guessed) {
  if (guessed.length) return [...features.map((_, i) => i), ...guessed];
  return [...new Set([...unsurePorts(features, types), ...cut])].sort((a, b) => a - b);
}

// Find up to 9 ships: strongest sail first, its docks choose the edge.
export function findShips(getPixel, placement, naturalWidth) {
  const k = naturalWidth / placement.width;
  const toPx = (x, y) => ({ x: (x - placement.x) * k, y: (y - placement.y) * k });
  // Look a little nearer and further out too, so a rough alignment still finds them.
  const sea = COASTAL_EDGES.map(e => {
    const { mx, my, nx, ny } = coastalNormal(e);
    return [0.9, 1.1, 1.3].map(d => {
      const p = toPx(mx + nx * d * SIZE, my + ny * d * SIZE);
      return { edge: e, p, score: windowStats(getPixel, p.x, p.y, 0.45 * SIZE * k, isSail).share };
    }).reduce((a, b) => (b.score > a.score ? b : a));
  });
  const ships = [], used = new Set(), taken = new Set();
  for (const cand of [...sea].sort((a, b) => b.score - a.score)) {
    if (ships.length === 9 || cand.score < 0.05) break;
    if (used.has(cand.edge)) continue;
    const c = windowStats(getPixel, cand.p.x, cand.p.y, 0.7 * SIZE * k, isSail);
    const near = sea.filter(o => Math.hypot(o.p.x - c.x, o.p.y - c.y) < 1.2 * SIZE * k);
    near.forEach(o => used.add(o.edge));
    let best = null;
    for (const o of near) {
      const [a, b] = portSlot(o.edge).vertices;
      if (taken.has(a) || taken.has(b)) continue;
      // Aim a small fan around each corner: a rough alignment puts it a little off.
      const dock = v => Math.max(...[-0.15, 0, 0.15].flatMap(dx => [-0.15, 0, 0.15].map(dy =>
        plankShare(getPixel, c, toPx(VERTICES[v].x + dx * SIZE, VERTICES[v].y + dy * SIZE)))));
      const docks = dock(a) + dock(b);
      if (!best || docks > best.docks) best = { edge: o.edge, docks };
    }
    if (!best) continue;
    portSlot(best.edge).vertices.forEach(v => taken.add(v));
    const reach = 0.45 * SIZE * k, cut = [[-reach, 0], [reach, 0], [0, -reach], [0, reach]].some(([x, y]) => getPixel(Math.round(c.x + x), Math.round(c.y + y)) === null);
    ships.push({ edge: best.edge, x: c.x, y: c.y, docks: best.docks, cut, features: sailFeatures(getPixel, c.x, c.y, 0.75 * SIZE * k) });
  }
  return ships;
}

// A board has 9 ports. The ones that were seen stay; `guessed` are the ones made up to
// go with them: as far from the others as they can be, of the kinds that are left.
export function fillPorts(seen) {
  const ports = [...seen], kinds = Object.entries(STANDARD_PORT_COUNTS).flatMap(([type, n]) => Array(Math.max(0, n - seen.filter(p => p.type === type).length)).fill(type));
  const where = p => COAST_RING.findIndex(e => p.vertices.every(v => EDGES[e].includes(v)));
  while (ports.length < 9) {
    const taken = new Set(ports.flatMap(p => p.vertices)), at = ports.map(where);
    const room = COAST_RING.map((edge, i) => ({ edge, room: Math.min(99, ...at.map(j => { const d = Math.abs(i - j); return Math.min(d, COAST_RING.length - d); })) })).filter(({ edge }) => !EDGES[edge].some(v => taken.has(v)));
    if (!room.length) break;
    const { edge } = room.reduce((a, b) => (b.room > a.room ? b : a));
    ports.push({ ...portSlot(edge), type: kinds.shift() ?? 'generic' });
  }
  return { ports, guessed: ports.map((_, i) => i).slice(seen.length) };
}

// The board's 9 ports from an aligned screenshot, which of them to check and which are
// made up because the picture does not show them; null if hardly any ship was found.
const DOCKED = 0.9; // two docks half seen: a ship, and not some other white thing
export function readPorts(getPixel, placement, naturalWidth) {
  const found = findShips(getPixel, placement, naturalWidth), ships = found.length === 9 ? found : found.filter(s => s.docks > DOCKED);
  if (ships.length < 3) return null;
  const features = ships.map(s => s.features), types = assignPortTypes(features);
  const { ports, guessed } = fillPorts(ships.map((s, i) => ({ ...portSlot(s.edge), type: types[i] })));
  const cut = ships.flatMap((s, i) => (s.cut ? [i] : []));
  return { ports, guessed, unsure: portsToCheck(features, types, cut, guessed) };
}
export const detectPorts = (...args) => readPorts(...args)?.ports ?? null;

// The hexes with a number the board has too many of: at least one of them was read wrong.
export const overCounted = numbers => numbers.flatMap((n, h) => (n !== null && numbers.filter(x => x === n).length > STANDARD_NUMBERS.filter(x => x === n).length ? [h] : []));
