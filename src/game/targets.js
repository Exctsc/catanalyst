// What a tap on the board means. Corners and edges lie close together, on a phone
// closer than a fingertip, so it goes by what is being placed and what is nearest.
import { VERTICES, EDGES, SIZE } from './gameRules.js';

const MIDDLES = EDGES.map(([a, b]) => ({ x: (VERTICES[a].x + VERTICES[b].x) / 2, y: (VERTICES[a].y + VERTICES[b].y) / 2 }));
const NEAR = 0.44 * SIZE; // a tap further than this from everything means nothing,
const FITS = 0.6 * SIZE; // unless the spot is one that fits
const HELP = 0.25 * SIZE; // how much nearer a spot that fits counts

// `point` in board units; whether corners and edges can be meant; `legal`: the
// indices where the piece being placed fits. Returns { edge }, { vertex } or null.
export function boardTarget({ x, y }, { corners = false, edges = false, legal = [] }) {
  const fits = new Set(legal);
  let best = null;
  const look = (spots, name) => spots.forEach((s, i) => {
    const d = Math.hypot(s.x - x, s.y - y), rank = d - (fits.has(i) ? HELP : 0);
    if (d <= (fits.has(i) ? FITS : NEAR) && (!best || rank < best.rank)) best = { rank, target: { [name]: i } };
  });
  if (corners) look(VERTICES, 'vertex');
  if (edges) look(MIDDLES, 'edge');
  return best && best.target;
}
