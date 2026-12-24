// What a tap on the board means: the nearest corner or edge that can be meant.
import { boardTarget } from '../src/game/targets.js';
import { VERTICES, EDGES, HEX_CENTERS } from '../src/game/gameRules.js';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}
const along = (edge, t, side = 0) => {
  const [a, b] = EDGES[edge].map(v => VERTICES[v]), len = Math.hypot(b.x - a.x, b.y - a.y);
  return { x: a.x + (b.x - a.x) * t - (side * (b.y - a.y)) / len, y: a.y + (b.y - a.y) * t + (side * (b.x - a.x)) / len };
};
const both = { corners: true, edges: true };
const all = EDGES.map((_, i) => i);

// A beginner on a phone tapped a glowing road a little beside its middle and was told
// "Too close to another settlement": the corners' areas covered nearly the whole road.
check('placing a road, anywhere along any edge is that edge', all.every(e => [0.2, 0.35, 0.5, 0.65, 0.8].every(t => [-6, 0, 6].every(side =>
  boardTarget(along(e, t, side), { edges: true, legal: [e] })?.edge === e))));
check('and never a corner', all.every(e => boardTarget(along(e, 0.02), { edges: true, legal: [e] })?.edge === e));
check('between a road that fits and one that does not, the one that fits', (() => {
  const [a] = EDGES[30], near = all.filter(e => EDGES[e].includes(a)), at = VERTICES[a];
  return near.every(e => boardTarget({ x: at.x + 1, y: at.y + 1 }, { edges: true, legal: [e] })?.edge === e);
})());
check('a tap right on an edge that does not fit is still that edge, to say why', boardTarget(along(30, 0.5), { edges: true, legal: all.filter(e => e !== 30) }).edge === 30);
check('the middle of a hex is no road and no corner', HEX_CENTERS.every(({ cx, cy }) => boardTarget({ x: cx, y: cy }, { edges: true, legal: all }) === null && boardTarget({ x: cx, y: cy }, both) === null));

check('placing a settlement, near a corner is that corner', VERTICES.every((v, i) => boardTarget({ x: v.x + 12, y: v.y - 12 }, { corners: true, legal: [i] })?.vertex === i));
check('and never an edge', all.every(e => boardTarget(along(e, 0.4), { corners: true, legal: [] })?.edge === undefined));

check('a corner that does not fit has to be hit more exactly', VERTICES.every(v => boardTarget({ x: v.x + 18, y: v.y - 18 }, { corners: true, legal: [] }) === null));

// The position editor: a corner or an edge, whichever is nearer.
check('editing, the middle of an edge is the edge', all.every(e => [0.35, 0.5, 0.65].every(t => boardTarget(along(e, t), both).edge === e)));
check('and a corner is the corner', VERTICES.every((v, i) => boardTarget({ x: v.x + 4, y: v.y + 4 }, both).vertex === i));
check('out at sea is nothing', boardTarget({ x: -9999, y: 0 }, both) === null && boardTarget({ x: 9999, y: 0 }, { edges: true, legal: all }) === null);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
