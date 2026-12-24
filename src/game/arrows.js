// Arrows and rings drawn on a board to explain a position. All in board units.
// A drawing is a list of { from, to } (an arrow) and { at } (a ring).
import { VERTICES, EDGES, HEX_CENTERS, SIZE } from './gameRules.js';

const SPOTS = [
  ...VERTICES.map(({ x, y }) => ({ x, y, reach: 0.28 * SIZE })),
  ...EDGES.map(([a, b]) => ({ x: (VERTICES[a].x + VERTICES[b].x) / 2, y: (VERTICES[a].y + VERTICES[b].y) / 2, reach: 0.24 * SIZE })),
  ...HEX_CENTERS.map(({ cx, cy }) => ({ x: cx, y: cy, reach: 0.6 * SIZE })),
];

// The corner, side or hex a press means; far from all of them, the point itself.
export function snap({ x, y }) {
  const spot = SPOTS.map(s => ({ s, d: Math.hypot(s.x - x, s.y - y) })).filter(({ s, d }) => d <= s.reach)
    .sort((a, b) => a.d / a.s.reach - b.d / b.s.reach)[0]?.s;
  return spot ? { x: spot.x, y: spot.y } : { x, y };
}

const same = (p, q) => Boolean(p && q) && Math.hypot(p.x - q.x, p.y - q.y) < 1;

const HAND = 0.2 * SIZE; // a press that moves less than this is a finger trembling
const near = (p, q, far) => Math.hypot(p.x - q.x, p.y - q.y) < far;

// The drawing after a press at `down` let go at `up`: an arrow, or a ring if it never
// left the spot. Drawing the same thing again takes it away.
export function draw(drawing, down, up) {
  const from = snap(down), to = snap(up), mark = near(down, up, HAND) || same(from, to) ? { at: from } : { from, to };
  const rest = drawing.filter(m => !(mark.at ? m.at && near(m.at, mark.at, HAND) : same(m.from, mark.from) && same(m.to, mark.to)));
  return rest.length < drawing.length ? rest : [...drawing, mark];
}

// The outline of an arrow, from one side of its tail round the point to the other.
export function arrowPoints({ from, to }) {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1, ux = (to.x - from.x) / length, uy = (to.y - from.y) / length;
  const tip = length - Math.min(8, 0.2 * length), neck = tip - Math.min(22, 0.6 * tip);
  return [[0, 4], [neck, 4], [neck, 13], [tip, 0], [neck, -13], [neck, -4], [0, -4]]
    .map(([along, side]) => ({ x: from.x + ux * along - uy * side, y: from.y + uy * along + ux * side }));
}
