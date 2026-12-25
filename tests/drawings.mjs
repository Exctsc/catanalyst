// Pictures drawn for the tests of the screenshot reader.
import { HEX_CENTERS, SIZE } from '../src/game/gameRules.js';

// A 5x7 seven-segment style font with solid corners (real digits are drawn
// joined). 0, 6 and 9 have one closed loop, 8 has two, 2/3/4/5 none.
export const GLYPH = {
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
export const PIPS = n => 6 - Math.abs(7 - n);
export const GREEN = [70, 140, 60], PAPER = [245, 242, 232], DARK = [20, 50, 25], RED = [200, 30, 30];

// Draw one token (and optional decoys) into a pixel function. The token is a
// pale rounded square centred at (cx, cy+offset) like an online board's.
export function scene(n, { cell = 4, pitch = 9, pipR = 3, offset = 18, decoy = true, round = false } = {}) {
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

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const LAND = { hills: '#c8642c', forest: '#2e7d32', pasture: '#9ccc65', fields: '#f1c232', mountains: '#9aa3ad', desert: '#e3cf9a' };
const over = (c, by, to) => c.map((v, i) => v * (1 - by) + to[i] * by);

// A whole board as { getPixel, w, placement }. `night`: dark sea and dim land; `dark`: tokens with light
// ink on a dark disc; `light`: what the screen does to red, green and blue; `land`: other colours;
// `art`: glossy tiles, lit from the upper left, with a thing standing in their upper half and a white
// number plate below it, a shine beside the number and a cream table round it all.
export function boardPicture(board, { w = 1000, night = false, dark = false, light = [1, 1, 1], land = LAND, noise = 6, art = false } = {}) {
  const width = 620, placement = { x: -width / 2, y: -150, width }, k = w / width;
  let seed = 5;
  const jitter = () => { seed = (seed * 16807) % 2147483647; return ((seed % 1000) / 500 - 1) * noise; };
  const dim = c => (night ? over(c, 0.3, [18, 24, 48]) : c);
  const paper = dark ? [35, 42, 63] : art ? [255, 255, 255] : [250, 242, 222], sand = dim([225, 180, 105]), sea = night ? [20, 32, 58] : [60, 143, 209];
  const at = (x, y) => {
    let h = 0, near = Infinity;
    HEX_CENTERS.forEach((c, i) => { const d = Math.hypot(c.cx - x, c.cy - y); if (d < near) { near = d; h = i; } });
    const { cx, cy: middle } = HEX_CENTERS[h], n = board.numbers[h], R = 0.32 * SIZE;
    const side = Math.max(...[0, 1, 2].map(i => Math.abs((x - cx) * Math.cos((i * Math.PI) / 3) + (y - middle) * Math.sin((i * Math.PI) / 3)))) / SIZE, cy = middle + (art ? 0.29 * SIZE : 0);
    if (side > 0.95) return art && !night ? [241, 236, 228] : sea;
    const own = rgb(land[board.tiles[h]]);
    if (art && x > cx && y > middle + 0.15 * SIZE && Math.hypot(x - cx, y - cy) > R && Math.abs(Math.hypot(x - cx, y - middle) - 0.64 * SIZE) < 0.05 * SIZE) return dim([235, 232, 229]);
    if (art && side > 0.85) return dim([236, 230, 220]);
    if (art && side > 0.72) return dim(over(own, 0.4, x - cx + y - middle < 0 ? [255, 255, 255] : [60, 50, 40]));
    if (!art && side > 0.82) return sand;
    if (art && Math.hypot(x - cx, y - cy) > R && Math.hypot(x - cx, y - middle + 0.25 * SIZE) < 0.5 * SIZE) return dim(over(own, 0.35, (x - cx) * 2 + y - middle < -0.3 * SIZE ? [255, 255, 255] : [30, 30, 30]));
    if (n === null || Math.hypot(x - cx, y - cy) > R) return dim(own);
    const red = n === 6 || n === 8, ink = dark ? (red ? [255, 122, 107] : [233, 237, 247]) : red ? [200, 30, 30] : [40, 30, 20];
    const digits = String(n).split(''), cell = R / 9, gw = 5 * cell, gap = cell, left = cx - (digits.length * gw + (digits.length - 1) * gap) / 2, top = cy - 0.5 * R;
    const pips = PIPS(n), pitch = 0.24 * R;
    for (let i = 0; i < pips; i++) if (Math.hypot(x - cx - (i - (pips - 1) / 2) * pitch, y - cy - 0.62 * R) < 0.085 * R) return ink;
    const row = Math.floor((y - top) / cell);
    for (let d = 0; d < digits.length; d++) { const col = Math.floor((x - left - d * (gw + gap)) / cell); if (row >= 0 && row < 7 && col >= 0 && col < 5 && GLYPH[digits[d]][row][col] === '#') return ink; }
    return paper;
  };
  const px = new Map();
  const getPixel = (X, Y) => {
    if (X < 0 || Y < 0 || X >= w || Y >= w) return null;
    const key = Y * w + X;
    if (!px.has(key)) { // four points a pixel, so edges are soft
      const s = [0.25, 0.75].flatMap(a => [0.25, 0.75].map(b => at((X + a) / k + placement.x, (Y + b) / k + placement.y)));
      px.set(key, [0, 1, 2].map(i => Math.max(0, Math.min(255, Math.round((s.reduce((t, c) => t + c[i], 0) / 4) * light[i] + jitter())))));
    }
    return px.get(key);
  };
  return { getPixel, w, placement };
}
