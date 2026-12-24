// Drawing on the big board: where a press lands, what it draws, and the arrow's shape.
import { snap, draw, arrowPoints } from '../src/game/arrows.js';
import { VERTICES, EDGES, HEX_CENTERS } from '../src/game/gameRules.js';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}
const near = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) < 0.01;
const hex = i => ({ x: HEX_CENTERS[i].cx, y: HEX_CENTERS[i].cy });
const middle = i => ({ x: (VERTICES[EDGES[i][0]].x + VERTICES[EDGES[i][1]].x) / 2, y: (VERTICES[EDGES[i][0]].y + VERTICES[EDGES[i][1]].y) / 2 });
const off = (p, dx, dy) => ({ x: p.x + dx, y: p.y + dy });

check('a press near a corner means the corner', VERTICES.every(v => near(snap(off(v, 5, -4)), v)));
check('near the middle of a side, the side', EDGES.every((_, i) => near(snap(off(middle(i), 3, 3)), middle(i))));
check('inside a hex, the hex', HEX_CENTERS.every((_, i) => near(snap(off(hex(i), -12, 9)), hex(i))));
check('out at sea, exactly there', near(snap({ x: 900, y: 900 }), { x: 900, y: 900 }));

const a = VERTICES[0], b = hex(9);
const one = draw([], off(a, 4, 2), off(b, 3, -3));
check('a drag draws an arrow between the two spots', one.length === 1 && near(one[0].from, a) && near(one[0].to, b));
const two = draw(one, off(a, 1, 1), off(a, 2, -1));
check('a press rings the spot', two.length === 2 && near(two[1].at, a));
check('the same arrow again takes it away', draw(two, a, b).length === 1 && draw(two, a, b)[0].at !== undefined);
check('the same ring again takes it away', draw(two, a, a).length === 1 && draw(two, a, a)[0].from !== undefined);
check('a finger that trembles on open sea makes a ring', draw([], { x: -300, y: -200 }, { x: -296, y: -203 })[0].at !== undefined);
check('and takes the same ring away', draw(draw([], { x: -300, y: -200 }, { x: -296, y: -203 }), { x: -303, y: -198 }, { x: -301, y: -199 }).length === 0);
check('a short arrow between two corners is still an arrow', draw([], VERTICES[EDGES[0][0]], VERTICES[EDGES[0][1]])[0].from !== undefined);
check('the other way round is another arrow', draw(one, b, a).length === 2);
check('what was drawn before is left alone', one.length === 1);

const shape = arrowPoints({ from: { x: 0, y: 0 }, to: { x: 100, y: 0 } });
check('an arrow stops just short of its spot', Math.max(...shape.map(p => p.x)) < 100 && Math.max(...shape.map(p => p.x)) > 85);
check('it is the same on both sides', shape.every(p => shape.some(q => near(q, { x: p.x, y: -p.y }))));
check('its head is wider than its shaft', Math.max(...shape.map(p => p.y)) > 1.5 * shape[0].y && shape[0].y > 0);
const tiny = arrowPoints({ from: { x: 0, y: 0 }, to: { x: 0, y: 20 } });
check('a short one still points the right way', tiny.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)) && Math.max(...tiny.map(p => p.y)) > 10);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
