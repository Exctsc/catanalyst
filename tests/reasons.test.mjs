// What held a player back: facts about a game, each checked against a second way of counting.
import { replay, newGame, applyAction } from '../src/game/engine.js';
import { reasons } from '../src/game/reasons.js';
import { playerPips } from '../src/game/analysis.js';
import { VERTEX_TO_HEXES, TILE_TO_RESOURCE } from '../src/game/gameRules.js';
import { playGame } from './bot.mjs';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}
const reasonsOf = (game, player) => reasons(replay(game.options, game.actions).states, game.actions, player);
const run = (game, actions) => actions.reduce((g, a) => { const n = applyAction(g, a); if (typeof n === 'string') throw new Error(`${a.type}: ${n}`); return n; }, game);
const edit = e => ({ type: 'sandbox', edit: e });
const kindOf = (list, kind) => list.filter(r => r.kind === kind);

// Whole games, every player.
let games = 0, missing = 0, slow = 0, robbed = 0, dice = 0, true1 = true, true2 = true, true3 = true, true4 = true;
for (let seed = 1; seed <= 12; seed++) {
  const g = playGame({ seed, diceMode: 'random' }), { states } = replay(g.options, g.actions);
  const start = states.findIndex(s => s.phase === 'play'), grown = p => p.settlements.length + 2 * p.cities.length;
  const firstGrown = states[0].players.map((_, i) => states.find(s => s.phase === 'play' && grown(s.players[i]) > 2)?.turn ?? null);
  // Cards the robber's hex kept from each player, counted roll by roll.
  const kept = [0, 0, 0, 0], stolen = [0, 0, 0, 0];
  g.actions.forEach((a, i) => {
    if (a.type === 'roll' && states[i].board.numbers[states[i].robberHex] === states[i + 1].dice.total && TILE_TO_RESOURCE[states[i].board.tiles[states[i].robberHex]]) {
      states[i].players.forEach((p, n) => { for (const [list, m] of [[p.settlements, 1], [p.cities, 2]]) for (const b of list) if (VERTEX_TO_HEXES[b.intersectionIndex].includes(states[i].robberHex)) kept[n] += m; });
    }
    if (a.type === 'steal') states[i].players.forEach((p, n) => { const sum = q => Object.values(q.resources).reduce((x, y) => x + y, 0); if (sum(states[i + 1].players[n]) < sum(p)) stolen[n]++; });
  });
  for (let player = 0; player < 4; player++) {
    games++;
    const list = reasons(states, g.actions, player);
    if (kindOf(list, 'missing').length) missing++; // players, since one can wait for two things
    for (const m of kindOf(list, 'missing')) {
      const then = states.find(s => s.phase === 'play' && s.turn === (m.until ?? states.at(-1).turn));
      true1 &&= m.resources.every(r => playerPips(states[start])[player][r] === 0) && (m.until === null
        ? m.resources.every(r => playerPips(states.at(-1))[player][r] === 0)
        : then !== undefined && m.resources.every(r => playerPips(states.findLast(s => s.turn === m.until))[player][r] > 0 && playerPips(states.findLast(s => s.turn === m.until - 1))[player][r] === 0));
      true1 &&= g.actions[m.index].type === 'placeSettlement' && states[m.index].phase === 'setup' && states[m.index].currentPlayerIndex === player && states[m.index].players[player].settlements.length === 1;
    }
    for (const s of kindOf(list, 'slow')) { slow++; true2 &&= s.turn === firstGrown[player] && s.best.turn === firstGrown[s.best.player] && firstGrown.every(t => t === null || t >= s.best.turn) && (s.turn === null || s.turn > s.best.turn); }
    for (const d of kindOf(list, 'dice')) {
      dice++;
      const got = g.actions.reduce((n, a, i) => (a.type === 'roll' ? n + Object.keys(states[i].players[player].resources).reduce((x, r) => x + states[i + 1].players[player].resources[r] - states[i].players[player].resources[r], 0) : n), 0);
      true3 &&= d.got === got && d.expected > 0;
    }
    for (const r of kindOf(list, 'robber')) { robbed++; true4 &&= r.stolen === stolen[player] && r.blocked === kept[player] && r.most === (stolen[player] + kept[player] === Math.max(...stolen.map((x, i) => x + kept[i]))); }
  }
}
check(`missing resources are missing, and for as long as it says (${missing} in ${games})`, true1 && missing > 0);
check(`the first growth is on that turn, and the fastest is the fastest (${slow})`, true2 && slow > 0 && slow < games);
check(`every player with rolls has their dice, counted right (${dice})`, true3 && dice === games);
check(`steals and blocked cards (${robbed})`, true4 && robbed > 0 && robbed < games);

// A set position: one player without brick, wood or sheep.
{
  const scripted = totals => newGame({ seed: 4, diceMode: 'scripted', diceQueue: totals.map(total => ({ total })) });
  const place = (player, vertex) => edit({ op: 'setBuilding', player, vertex, kind: 'settlement' });
  const g = run(scripted([12, 12]), [place(0, 0), place(1, 20), place(2, 40), place(3, 50), edit({ op: 'setTurn', player: 0, rolled: false }), edit({ op: 'resume' }), { type: 'roll' }]);
  const [m] = kindOf(reasonsOf(g, 0), 'missing');
  check('a position set up by hand has no opening to go back to', m !== undefined && m.index === null && m.until === null);
  // The same player with a settlement on each kind of land has nothing missing.
  const spots = ['brick', 'wood', 'ore', 'wheat', 'sheep'].map(r => VERTEX_TO_HEXES.findIndex(hs => hs.some(h => TILE_TO_RESOURCE[g.state.board.tiles[h]] === r)));
  const all = run(g, [...spots.map(v => place(0, v)), edit({ op: 'resume' })]);
  check('a player on every kind of land misses nothing', playerPips(all.state)[0].brick > 0 && kindOf(reasonsOf(all, 0), 'missing').length === 0);
  check('nobody was robbed there', kindOf(reasonsOf(g, 0), 'robber').length === 0);
}
check('a game in its setup has none', reasons(replay(newGame({ seed: 1 }).options, []).states, [], 0).length === 0);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
