import { EDGES, VERTICES, HEX_CENTERS } from './gameRules.js';

// The part of the board round some marks, as a viewBox twice as wide as it is high.
export function viewOf(marks) {
  const at = marks.flatMap(({ vertex, edge, hex }) => (vertex !== undefined ? [VERTICES[vertex]] : edge !== undefined ? EDGES[edge].map(v => VERTICES[v]) : [{ x: HEX_CENTERS[hex].cx, y: HEX_CENTERS[hex].cy }]));
  const xs = at.map(p => p.x), ys = at.map(p => p.y), [l, r, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const w = Math.max(290, r - l + 130, 2 * (b - t + 90));
  return `${(l + r - w) / 2} ${(t + b - w / 2) / 2} ${w} ${w / 2}`;
}
