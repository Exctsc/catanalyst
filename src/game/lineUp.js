// Two clicks by hand are seldom on the middle of their hexes. The picture itself shows
// where the board is: where each hex, almost out to its border, has one colour.
import { HEX_CENTERS, SIZE } from './gameRules.js';
import { toLab } from './boardImage.js';
import { settle } from './pieceImage.js';

const FAR = 0.45; // of a hex size: how far a click may be out
const FLAT = 0.8;
const SAME = 0.07; // colours this close (OKLab) are the same land
const MID = HEX_CENTERS[9];
const POINTS = [0.62, 0.72, 0.8].flatMap(r => Array.from({ length: 12 }, (_, i) => ({ x: r * SIZE * Math.cos((i * Math.PI) / 6), y: r * SIZE * Math.sin((i * Math.PI) / 6) })));
const median = list => list.sort((a, b) => a - b)[list.length >> 1];

// The placement of a picture after two clicks, put right. The borders between the hexes
// are exact but only found when they are near, so the land comes in between.
export function lineUp(getPixel, placement, naturalWidth) {
  const share = at => looker(getPixel, at, naturalWidth)([0, 0, 1]);
  // The borders have the last word, unless they lead away from where the hexes have one colour.
  const settled = at => { const to = settle(getPixel, at, naturalWidth); return share(to) < share(at) - 0.03 ? at : to; };
  const near = settled(placement), found = straighten(getPixel, near, naturalWidth);
  return found === near ? near : settled(found);
}

// How well the hexes of a placement lie on the hexes of the picture, moved [x, y] and stretched
// g times: the share of points that have the colour of their hex. getPixel(px, py) → [r, g, b] or null.
function looker(getPixel, placement, naturalWidth) {
  const k = naturalWidth / placement.width, grid = 0.04 * SIZE, seen = new Map();
  const at = (x, y) => {
    const i = Math.round(x / grid), j = Math.round(y / grid), key = i * 4096 + j;
    if (!seen.has(key)) {
      const c = getPixel(Math.round((i * grid - placement.x) * k), Math.round((j * grid - placement.y) * k));
      seen.set(key, c && toLab(c));
    }
    return seen.get(key);
  };
  return ([x, y, g]) => {
    let good = 0;
    for (const { cx, cy } of HEX_CENTERS) {
      const labs = POINTS.map(p => at(MID.cx + (cx + p.x - MID.cx) * g + x * SIZE, MID.cy + (cy + p.y - MID.cy) * g + y * SIZE)).filter(Boolean);
      if (labs.length < POINTS.length / 2) continue;
      const land = [0, 1, 2].map(i => median(labs.map(l => l[i])));
      for (const l of labs) if (Math.hypot(l[0] - land[0], l[1] - land[1], l[2] - land[2]) < SAME) good++;
    }
    return good / (19 * POINTS.length);
  };
}

// The placement moved and stretched so that the hexes lie on the hexes of the picture;
// the same one if nothing near it is clearly better.
function straighten(getPixel, placement, naturalWidth) {
  const fit = looker(getPixel, placement, naturalWidth), start = [0, 0, 1], before = fit(start);
  let best = start, most = before;
  const attempt = spot => {
    if (Math.hypot(spot[0], spot[1]) > FAR * 1.1 || Math.abs(spot[2] - 1) > 0.15) return false;
    const f = fit(spot);
    if (f <= most) return false;
    [best, most] = [spot, f];
    return true;
  };
  for (let g = 0.88; g < 1.13; g += 0.04) for (let x = -0.45; x < 0.46; x += 0.15) for (let y = -0.45; y < 0.46; y += 0.15) attempt([x, y, g]);
  for (const [move, stretch] of [[0.08, 0.02], [0.04, 0.01], [0.02, 0.005]]) {
    for (let on = true, n = 0; on && n < 12; n++) {
      const [x, y, g] = best;
      on = [[x + move, y, g], [x - move, y, g], [x, y + move, g], [x, y - move, g], [x, y, g + stretch], [x, y, g - stretch]].map(attempt).some(Boolean);
    }
  }
  // Tiles of one colour fit almost whole. With art in them the fit says little, so it has to gain a lot.
  if (most < before + (most > FLAT ? 0.03 : 0.2)) return placement;
  const [x, y, g] = best;
  return { ...placement, x: MID.cx + (placement.x - MID.cx - x * SIZE) / g, y: MID.cy + (placement.y - MID.cy - y * SIZE) / g, width: placement.width / g };
}
