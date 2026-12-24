import { EDGES, VERTICES, HEX_CENTERS, BOARD_MIN_X, BOARD_MIN_Y, BOARD_WIDTH, BOARD_HEIGHT } from './gameRules.js';

// The part of the board round some marks, [x, y, width, height]. `shape`: how many times as wide as it is high; `least`: its least width.
function partOf(marks, { shape = 2, least = 290 } = {}) {
  const at = marks.flatMap(({ vertex, edge, hex }) => (vertex !== undefined ? [VERTICES[vertex]] : edge !== undefined ? EDGES[edge].map(v => VERTICES[v]) : [{ x: HEX_CENTERS[hex].cx, y: HEX_CENTERS[hex].cy }]));
  const xs = at.map(p => p.x), ys = at.map(p => p.y), [l, r, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const w = Math.max(least, r - l + 130, shape * (b - t + 90));
  return [(l + r - w) / 2, (t + b - w / shape) / 2, w, w / shape];
}
// As a viewBox.
export const viewOf = (marks, frame) => partOf(marks, frame).join(' ');

// The way there from the whole island, which stands in the middle of a frame of this shape and as high as it:
// { x, y, scale }, x and y in per cent of the island, from its top left corner. Null with nothing to look at.
export function flight(marks, frame) {
  if (!marks.length) return null;
  const [x, y, w, h] = partOf(marks, frame), scale = BOARD_HEIGHT / h, side = ((w / h) * BOARD_HEIGHT / BOARD_WIDTH - 1) / 2;
  return { x: -100 * (side + (scale * (x - BOARD_MIN_X)) / BOARD_WIDTH), y: (-100 * scale * (y - BOARD_MIN_Y)) / BOARD_HEIGHT, scale };
}
