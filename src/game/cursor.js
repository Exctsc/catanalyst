// The board by keyboard: where an arrow key goes from here, and what to say about a place.
// A place is { vertex }, { edge } or { hex }.
import { VERTICES, EDGES, HEX_CENTERS, HEX_TO_VERTICES, TILE_TO_RESOURCE } from './gameRules.js';

const at = p => (p.vertex !== undefined ? VERTICES[p.vertex]
  : p.hex !== undefined ? { x: HEX_CENTERS[p.hex].cx, y: HEX_CENTERS[p.hex].cy }
    : (([a, b]) => ({ x: (VERTICES[a].x + VERTICES[b].x) / 2, y: (VERTICES[a].y + VERTICES[b].y) / 2 }))(EDGES[p.edge]));

// The nearest of `places` in the direction [dx, dy], one straight ahead before one off to the side.
export function nearest(places, now, [dx, dy]) {
  if (!places.length) return null;
  if (!now) return places[0];
  const from = at(now);
  let best = null;
  for (const place of places) {
    const to = at(place), ahead = (to.x - from.x) * dx + (to.y - from.y) * dy, aside = Math.abs((to.x - from.x) * dy) + Math.abs((to.y - from.y) * dx);
    if (ahead < 1) continue;
    const rank = ahead + aside * 1.6;
    if (!best || rank < best.rank) best = { rank, place };
  }
  return best?.place ?? now;
}

// Where the cursor stands when the places change under it: the one nearest to where it was.
export function closest(places, was) {
  if (!was) return null;
  const from = at(was), far = p => Math.hypot(at(p).x - from.x, at(p).y - from.y);
  return places.reduce((best, p) => (best && far(best) <= far(p) ? best : p), null);
}

const land = (board, hex) => [TILE_TO_RESOURCE[board.tiles[hex]] ?? board.tiles[hex], board.numbers[hex]].filter(Boolean).join(' ');
export function sayPlace({ vertex, edge, hex }, board) {
  if (hex !== undefined) return land(board, hex);
  const corners = vertex !== undefined ? [vertex] : EDGES[edge];
  const tiles = HEX_TO_VERTICES.flatMap((around, i) => (corners.every(v => around.includes(v)) ? [land(board, i)] : []));
  if (edge !== undefined) return `Edge: ${tiles[0]} and ${tiles[1] ?? 'the sea'}`;
  const port = board.ports.find(p => p.vertices.includes(vertex));
  return `Corner: ${tiles.join(', ')}${port ? `, ${port.type === 'generic' ? '3 to 1' : port.type} harbour` : ''}`;
}
