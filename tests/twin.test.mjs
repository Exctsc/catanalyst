// The two islands: what every shared roll pays in each game, and how far apart that leaves them.
import { isDeepStrictEqual } from 'node:util';
import { replay, applyAction } from '../src/game/engine.js';
import { whatIf, compareLines } from '../src/game/whatif.js';
import { playGame, chooseAction } from './bot.mjs';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}
const RES = ['brick', 'wood', 'ore', 'wheat', 'sheep'];
const sum = list => list.reduce((a, b) => a + b, 0);

let games = 0, parted = 0;
const wrong = { trail: 0, pays: 0, only: 0, gap: 0, first: 0 };
for (let seed = 1; seed <= 12; seed++) {
  const real = playGame({ seed }), { states } = replay(real.options, real.actions);
  // Somebody leaves out a build in the middle of the game, and the bots play on.
  const at = real.actions.findIndex((a, i) => i > real.actions.length * 0.4 && /^(placeSettlement|upgradeToCity|placeRoad)$/.test(a.type) && states[i].phase !== 'setup' && !states[i].roadBuilding);
  if (at < 0) continue;
  let line = applyAction(whatIf(real, at), { type: 'endTurn' });
  if (typeof line === 'string') continue;
  const memo = {};
  for (let i = 0; i < 90 && line.state.winner === null; i++) { const a = chooseAction(line.state, memo); if (!a) break; const next = applyAction(line, a); if (typeof next === 'string') break; line = next; }
  const cmp = compareLines(real, at, line);
  if (!cmp || cmp.rolled < 3) continue;
  games++;
  if (cmp.trail.length !== cmp.past.length || cmp.trail.at(-1) !== undefined && !isDeepStrictEqual(cmp.trail.at(-1).players, states[at].players)) wrong.trail++;
  if (cmp.steps[0].pays !== null || cmp.steps[0].gap.some(g => g.n !== 0)) wrong.first++;
  const total = side => cmp.steps[0].rows.map((_, i) => sum(cmp.steps.slice(1).flatMap(s => s.pays[side].filter(p => p.to === i).map(p => p.n))));
  // What the rolls brought in the line, counted from its own log.
  const mine = replay(line.options, line.actions).states, brought = i => sum(line.actions.map((a, k) => (k >= at && a.type === 'roll' ? sum(RES.map(r => mine[k + 1].players[i].resources[r] - mine[k].players[i].resources[r])) : 0)));
  if (!total('line').every((n, i) => n === brought(i))) wrong.pays++;
  const key = p => `${p.to} ${p.hex} ${p.vertex} ${p.n}`;
  if (!cmp.steps.slice(1).every(s => ['real', 'line'].every(side => { const other = new Set(s.pays[side === 'real' ? 'line' : 'real'].map(key)); return s.pays[side].every(p => p.only === !other.has(key(p))); }))) wrong.only++;
  if (!cmp.steps.at(-1).gap.every((g, i) => g.n === total('line')[i] - total('real')[i] && sum(Object.values(g.cards)) === g.n)) wrong.gap++;
  if (cmp.steps.at(-1).gap.some(g => g.n !== 0)) parted++;
}
check(`enough games to go by (${games}, in ${parted} the rolls paid differently)`, games >= 6 && parted >= 3);
check('the trail holds one position for every point of the past', wrong.trail === 0);
check('before the first roll nothing has been paid', wrong.first === 0);
check('the pays add up to what the rolls brought', wrong.pays === 0);
check('what only one game was paid is marked', wrong.only === 0);
check('the gap adds up, card by card', wrong.gap === 0);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
