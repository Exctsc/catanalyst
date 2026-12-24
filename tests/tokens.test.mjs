import { readToken, detectNumbers, settleNumbers } from '../src/game/boardImage.js';
import { HEX_CENTERS, SIZE, DEFAULT_BOARD } from '../src/game/gameRules.js';
import { W, X, Y, SCALE, PHOTO } from './token-photo.mjs';
import { inflateRawSync } from 'node:zlib';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}

// A 5x7 seven-segment style font with solid corners (real digits are drawn
// joined). 0, 6 and 9 have one closed loop, 8 has two, 2/3/4/5 none.
const GLYPH = {
  0: ['#####', '#   #', '#   #', '#   #', '#   #', '#   #', '#####'],
  1: ['  #  ', ' ##  ', '  #  ', '  #  ', '  #  ', '  #  ', ' ### '],
  2: ['#####', '    #', '    #', '#####', '#    ', '#    ', '#####'],
  3: ['#####', '    #', '    #', ' ####', '    #', '    #', '#####'],
  4: ['#   #', '#   #', '#   #', '#####', '    #', '    #', '    #'],
  5: ['#####', '#    ', '#    ', '#####', '    #', '    #', '#####'],
  6: ['#####', '#    ', '#    ', '#####', '#   #', '#   #', '#####'],
  8: ['#####', '#   #', '#   #', '#####', '#   #', '#   #', '#####'],
  9: ['#####', '#   #', '#   #', '#####', '    #', '    #', '#####'],
};
const PIPS = n => 6 - Math.abs(7 - n);
const GREEN = [70, 140, 60], PAPER = [245, 242, 232], DARK = [20, 50, 25], RED = [200, 30, 30];

// Draw one token (and optional decoys) into a pixel function. The token is a
// pale rounded square centred at (cx, cy+offset) like an online board's.
function scene(n, { cell = 4, pitch = 9, pipR = 3, offset = 18, decoy = true, round = false } = {}) {
  const ink = n === 6 || n === 8 ? RED : DARK;
  const cx = 100, cy = 100, half = 34;
  const tx = cx, ty = cy + offset;
  const digits = String(n).split('');
  const gw = 5 * cell, gap = cell, totalW = digits.length * gw + (digits.length - 1) * gap;
  const gx0 = tx - totalW / 2, gy0 = ty - half + 8;
  const pipY = gy0 + 7 * cell + 10, pipCount = PIPS(n);
  const px0 = tx - ((pipCount - 1) * pitch) / 2;
  return (x, y) => {
    if (x < 0 || y < 0 || x >= 200 || y >= 200) return null;
    // white "sheep" decoy above the token: pale, but with no marks inside
    if (decoy && Math.hypot(x - cx, y - (cy - 40)) < 16) return Math.hypot(x - (cx + 14), y - (cy - 40)) < 6 ? DARK : PAPER;
    const inToken = round ? Math.hypot(x - tx, y - ty) <= half : Math.abs(x - tx) <= half && Math.abs(y - ty) <= half;
    if (!inToken) return GREEN;
    for (let k = 0; k < pipCount; k++) if (Math.hypot(x - (px0 + k * pitch), y - pipY) <= pipR) return ink;
    const gy = Math.floor((y - gy0) / cell);
    for (let d = 0; d < digits.length; d++) {
      const gx = Math.floor((x - (gx0 + d * (gw + gap))) / cell);
      if (gy >= 0 && gy < 7 && gx >= 0 && gx < 5 && x >= gx0 + d * (gw + gap) && GLYPH[digits[d]][gy][gx] === '#') return ink;
    }
    return PAPER;
  };
}

for (const n of [2, 3, 4, 5, 6, 8, 9, 10, 11, 12]) {
  const t = readToken(scene(n), 100, 100, 90);
  check(`reads ${n} (pips ${t?.pips}, digits ${t?.digits}, loops ${t?.loops}${t?.red ? ', red' : ''})`, t?.number === n);
}
for (const n of [5, 6, 8, 9, 11]) {
  check(`reads ${n} on a round cream token`, readToken(scene(n, { round: true, offset: 0, decoy: false }), 100, 100, 90)?.number === n);
}
// Pips touching each other: a blurred bar is counted by its length.
for (const n of [3, 4, 5, 9, 10]) {
  const t = readToken(scene(n, { pitch: 7, pipR: 3.6 }), 100, 100, 90);
  check(`counts ${PIPS(n)} blurred pips for ${n}`, t?.pips === PIPS(n) && t?.number === n);
}
check('no token (plain terrain) reads nothing', readToken((x, y) => (x >= 0 && y >= 0 && x < 200 && y < 200 ? GREEN : null), 100, 100, 90) === null);
check('a pale decoy alone is not a token', readToken((x, y) => (Math.hypot(x - 100, y - 100) < 20 ? PAPER : GREEN), 100, 100, 90) === null);

// detectNumbers: every hex of a synthetic board, desert hex left empty.
const placement = { x: -300, y: -120, width: 600 };
const k = 1000 / placement.width; // 1000 px image
const scenes = HEX_CENTERS.map(({ cx, cy }, h) => {
  const n = DEFAULT_BOARD.numbers[h];
  return { x: (cx - placement.x) * k, y: (cy - placement.y) * k, draw: n ? scene(n, { cell: 3, pitch: 7, pipR: 2.2, offset: 10, decoy: false }) : null };
});
const getPixel = (x, y) => {
  let best = null, d = Infinity;
  for (const s of scenes) { const dd = Math.hypot(x - s.x, y - s.y); if (dd < d) { d = dd; best = s; } }
  if (d > SIZE * k) return [30, 80, 160];
  return best.draw ? best.draw(x - best.x + 100, y - best.y + 100) : [220, 200, 150];
};
const numbers = detectNumbers(getPixel, placement, 1000);
check('detects all 18 numbers on a synthetic board, desert empty', numbers.every((n, h) => n === DEFAULT_BOARD.numbers[h]));

// In a small blurry picture a token runs into the border of its hex: one real 8, on hex 9.
{
  const photo = inflateRawSync(Buffer.from(PHOTO, 'base64')), c = HEX_CENTERS[9], left = 300, top = 300;
  const at = { x: c.cx - (left + X) / SCALE, y: c.cy - (top + Y) / SCALE, width: 600 };
  const pixel = (x, y) => (x < left || y < top || x >= left + W || y >= top + W ? GREEN : [0, 1, 2].map(i => photo[((y - top) * W + x - left) * 3 + i]));
  const got = detectNumbers(pixel, at, 600 * SCALE);
  check(`a token that runs into the border of its hex (${got[9]})`, got[9] === 8);
}

// --- the 18 tokens of a real board: 6 and 8 are red, one 2, one 12, two of the rest
const LOOPS = { 4: 0, 6: 1, 8: 2, 9: 1 };
const token = (n, extra = {}) => ({ number: n, pips: PIPS(n), digits: n > 9 ? 2 : 1, loops: LOOPS[n] ?? 0, red: n === 6 || n === 8, ...extra });
const full = [5, 2, 6, 3, 8, 10, 9, 12, 11, 4, 8, 10, 9, 4, 5, 6, 3, 11];
const board = (changes = {}) => [...full.map((n, i) => (i in changes ? changes[i] : token(n))), null];
const settled = changes => settleNumbers(board(changes));
check('a clean reading is left exactly as it is', settled().numbers.join() === [...full, null].join() && settled().unsure.length === 0);
check('a black 5 whose pips ran together is not a 6', settled({ 0: token(6, { red: false, loops: 0 }) }).numbers[0] === 5);
check('nor a black 9', settled({ 6: token(6, { red: false }) }).numbers[6] === 9);
check('but a site that draws them black still has 6s and 8s', (() => {
  const plain = settleNumbers(full.map(n => token(n, { red: false })));
  return plain.numbers.join() === full.join() && plain.unsure.length === 0;
})());
let odd = settled({ 5: { number: 5, pips: 4, digits: 1, loops: 0, red: false } });
check('a third 5 with a 10 missing: the two that fit best stay 5', odd.numbers.filter(n => n === 5).length === 2 && odd.numbers.filter(n => n === 10).length === 2);
check('and every 5 it could have been is pointed out', [0, 5, 14].every(h => odd.unsure.includes(h)) && odd.unsure.length === 3);
odd = settled({ 4: token(6) });
check('a third red 6 is the missing 8', odd.numbers.filter(n => n === 8).length === 2 && odd.unsure.length === 3);
odd = settled({ 3: null });
check('an unread token stays empty', odd.numbers[3] === null);
check('a board with its own numbers keeps them, with a mark', (() => {
  const own = settleNumbers([...Array(5).fill(12), ...Array(5).fill(2)].map(n => token(n)));
  return own.numbers.join() === '12,12,12,12,12,2,2,2,2,2' && own.unsure.length === 10;
})());
// In a squeezed picture the five dots of a 6 or 8 run into the rim.
for (const n of [6, 8]) check(`reads a red ${n} without its dots`, readToken(scene(n, { pitch: 14, pipR: 8, decoy: false }), 100, 100, 90)?.number === n);
check('a red house with a white edge is not a number', readToken((x, y) => (Math.abs(x - 100) < 26 && Math.abs(y - 100) < 26 ? RED : Math.abs(x - 100) < 30 && Math.abs(y - 100) < 30 ? PAPER : GREEN), 100, 100, 90) === null);
// Small pictures are read enlarged.
{
  const big = n => scene(n, { cell: 4, pitch: 9, pipR: 3 });
  const shrunk = (n, f) => { const s = big(n); return (x, y) => { // average f × f blocks
    if (x < 0 || y < 0 || x >= 200 / f || y >= 200 / f) return null;
    const sum = [0, 0, 0]; for (let a = 0; a < f; a++) for (let b = 0; b < f; b++) s(x * f + a, y * f + b).forEach((c, i) => { sum[i] += c; });
    return sum.map(c => Math.round(c / (f * f)));
  }; };
  const got = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12].map(n => readToken(shrunk(n, 4), 25, 25, 22)?.number ?? null);
  check(`reads tokens 17 pixels wide (${got.join()})`, got.join() === '2,3,4,5,6,8,9,10,11,12');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
