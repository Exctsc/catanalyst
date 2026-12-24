// Playing the board by keyboard: the arrows go from place to place, and each place can be said aloud.
import { nearest, closest, sayPlace } from '../src/game/cursor.js';
import { VERTICES, EDGES, DEFAULT_BOARD, HEX_TO_VERTICES, HEX_CENTERS } from '../src/game/gameRules.js';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}
const WAYS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const corners = VERTICES.map((_, vertex) => ({ vertex })), edges = EDGES.map((_, edge) => ({ edge })), hexes = HEX_CENTERS.map((_, hex) => ({ hex }));

check('with nothing chosen yet, any arrow starts at the first place', nearest(corners, null, WAYS.left) === corners[0]);
check('with no places there is none', nearest([], null, WAYS.left) === null);
check('an arrow goes that way', corners.every(c => Object.values(WAYS).every(([dx, dy]) => {
  const to = nearest(corners, c, [dx, dy]);
  return to === c || (VERTICES[to.vertex].x - VERTICES[c.vertex].x) * dx + (VERTICES[to.vertex].y - VERTICES[c.vertex].y) * dy > 0;
})));
const reach = places => {
  const seen = new Set([places[0]]), todo = [places[0]];
  while (todo.length) for (const way of Object.values(WAYS)) { const to = nearest(places, todo[0], way); if (!seen.has(to)) { seen.add(to); todo.push(to); } if (way === WAYS.down) todo.shift(); }
  return seen.size;
};
check('every corner can be reached', reach(corners) === corners.length);
check('every edge can be reached', reach(edges) === edges.length);
check('every tile can be reached', reach(hexes) === hexes.length);
check('corners and edges together too (the position editor)', reach([...corners, ...edges]) === corners.length + edges.length);
for (const some of [[0, 7, 20, 41, 53], [3, 50], [12, 13, 14, 40]]) check(`every one of a few far apart (${some})`, reach(some.map(v => corners[v])) === some.length);

check('a place that is still there stays', closest(corners, { vertex: 20 }) === corners[20]);
check('after a house the cursor goes to a road beside it', EDGES[closest(edges, { vertex: 20 }).edge].includes(20));
check('after a road to a corner at its end', EDGES[40].includes(closest(corners, { edge: 40 }).vertex));
check('with no places there is nowhere to go', closest([], { vertex: 20 }) === null && closest(corners, null) === null);

const inner = VERTICES.findIndex((_, v) => HEX_TO_VERTICES.filter(h => h.includes(v)).length === 3);
const words = HEX_TO_VERTICES.flatMap((h, i) => (h.includes(inner) ? [DEFAULT_BOARD.numbers[i]] : [])).filter(Boolean);
check('a corner says its tiles', words.every(n => sayPlace({ vertex: inner }, DEFAULT_BOARD).includes(String(n))));
const port = DEFAULT_BOARD.ports[0];
check('and its harbour', sayPlace({ vertex: port.vertices[0] }, DEFAULT_BOARD).includes('harbour'));
check('an edge says what lies on both sides', /^Edge: .+ and .+$/.test(sayPlace({ edge: 40 }, DEFAULT_BOARD)));
check('a tile says its land and number', sayPlace({ hex: DEFAULT_BOARD.tiles.indexOf('desert') }, DEFAULT_BOARD) === 'desert');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
