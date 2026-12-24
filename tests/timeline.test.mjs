// The replay's strip, the part of the board shown for a line, and the drawn land.
import { replay, replayStops, playerTurns, applyAction } from '../src/game/engine.js';
import { race, stretches, rest, milestones, forkSigns } from '../src/game/timeline.js';
import { viewOf } from '../src/game/viewOf.js';
import { landscape } from '../src/components/land.js';
import { vpCardCount } from '../src/game/gameActions.js';
import { EDGES, VERTICES, HEX_CENTERS } from '../src/game/gameRules.js';
import { whatIf, compareLines } from '../src/game/whatif.js';
import { playGame, chooseAction } from './bot.mjs';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}

// Whole games: at every stop the strip says what the state says.
let points = true, joined = true, whose = true, short = true;
for (let seed = 1; seed <= 12; seed++) {
  const g = playGame({ seed }), { states } = replay(g.options, g.actions), stops = replayStops(g.actions), total = stops.length - 1;
  const lines = race(stops.map(i => states[i])), at = (line, stop) => line.findLast(([from]) => from <= stop)[1];
  stops.forEach((i, stop) => states[i].players.forEach((p, n) => { points &&= at(lines[n], stop) === p.victoryPoints + vpCardCount(p); }));
  short &&= lines.every(l => l.length < 40 && l.at(-1)[0] === total);
  const starts = playerTurns(states, stops).map(t => ({ ...t, index: stops.indexOf(t.index) })), turns = stretches(starts, total);
  joined &&= turns[0].from === 0 && turns.at(-1).to === total && turns.every((t, i) => t.to > t.from && (i === 0 || t.from === turns[i - 1].to));
  whose &&= turns.every(t => t.player === null || Array.from({ length: t.to - t.from }, (_, k) => states[stops[t.from + k]]).every(s => s.currentPlayerIndex === t.player && s.turn === t.turn));
}
check('the race for points says what each state says', points);
check('and only where the points change', short);
check('the turns lie end to end over the whole game', joined);
check('each stretch belongs to the player whose turn it was', whose);
// What stands on the lines: every house and city built, and every time a title changes hands.
let built = true, titles = true, setup = true;
for (let seed = 1; seed <= 12; seed++) {
  const g = playGame({ seed }), { states } = replay(g.options, g.actions), stops = replayStops(g.actions), at = stops.map(i => states[i]), signs = milestones(at);
  const count = (kind, i) => signs.filter(m => m.kind === kind && m.player === i).length, last = at.at(-1);
  built &&= last.players.every((p, i) => count('city', i) === p.cities.length && count('house', i) === p.settlements.length + p.cities.length - 2);
  titles &&= ['longestRoad', 'largestArmy'].every(key => signs.filter(m => m.kind === (key === 'longestRoad' ? 'road' : 'army')).every(m => at[m.stop][key] === m.player && at[m.stop - 1][key] !== m.player) && (last[key] === null || signs.some(m => m.player === last[key] && m.kind === (key === 'longestRoad' ? 'road' : 'army'))));
  setup &&= signs.every(m => at[m.stop].phase !== 'setup' && m.vp === at[m.stop].players[m.player].victoryPoints + vpCardCount(at[m.stop].players[m.player]));
}
check('every house and city built after the setup has its sign', built);
check('and every new holder of a title', titles);
check('each sign stands at the points its player then had', setup);

// Two games on the same dice: the signs up to the fork and on each branch add up to all that stands there.
let whole = true, parts = 0;
for (let seed = 21; seed <= 26; seed++) {
  const g = playGame({ seed }), { states } = replay(g.options, g.actions), memo = { traded: false };
  const cutAt = g.actions.findIndex((a, i) => i > 200 && a.type === 'roll' && !states[i + 1].robber) + 1;
  let line = applyAction(whatIf(g, cutAt), { type: 'endTurn' });
  for (let a; line.actions.length < cutAt + 260 && (a = chooseAction(line.state, memo));) line = applyAction(line, a);
  const cmp = compareLines(g, cutAt, line);
  cmp.lineState.players.forEach((_, who) => {
    const { trunk, real, line: mine } = forkSigns(cmp, who), n = (signs, kind) => signs.filter(s => s.kind === kind).length;
    for (const [branch, end] of [[real, cmp.realState], [mine, cmp.lineState]]) {
      const p = end.players[who], cities = n(trunk, 'city') + n(branch, 'city'), houses = n(trunk, 'house') + n(branch, 'house');
      whole &&= cities === p.cities.length && houses === p.settlements.length + p.cities.length - 2 && branch.every(s => s.stop >= 0 && s.stop <= cmp.rolled);
      whole &&= n(trunk, 'laid') === 0 && branch.reduce((sum, s) => sum + (s.kind === 'laid' ? s.n : 0), 0) === p.roads.length - cmp.trail.at(-1).players[who].roads.length;
      parts += branch.length;
    }
  });
}
check(`a fork: every house and city has its sign, before it or on its branch, and every road laid on one (${parts} on the branches)`, whole && parts > 10);
check('every kind of move rests long enough to be seen, and none too long', ['roll', 'endTurn', 'placeRoad', 'something new', undefined].every(type => { const ms = rest(type && { type }); return ms >= 200 && ms <= 1500; }));

// The part of the board for a line of moves.
const shows = marks => { const [x, y, w, h] = viewOf(marks).split(' ').map(Number); return { w, h, has: p => p.x > x + 40 && p.x < x + w - 40 && p.y > y + 40 && p.y < y + h - 40 }; };
const one = shows([{ vertex: 20 }]);
check('one corner: a close look, twice as wide as high', one.w === 290 && one.h === 145 && one.has(VERTICES[20]));
const far = [{ vertex: 0 }, { edge: EDGES.length - 1 }, { hex: 9 }], all = shows(far);
check('corners far apart: all of them in sight', all.has(VERTICES[0]) && EDGES.at(-1).every(v => all.has(VERTICES[v])) && all.has({ x: HEX_CENTERS[9].cx, y: HEX_CENTERS[9].cy }));

// The same tile looks the same every time, and two tiles of a kind are not twins.
const kinds = ['forest', 'fields', 'hills', 'pasture', 'mountains', 'desert'];
check('a tile is drawn the same every time', kinds.every(k => JSON.stringify(landscape(k, 7)) === JSON.stringify(landscape(k, 7))));
check('every kind of land has its own drawing', new Set(kinds.map(k => JSON.stringify(landscape(k, 7)))).size === kinds.length);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
