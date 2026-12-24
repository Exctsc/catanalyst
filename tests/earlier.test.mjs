// One turn further back: a turn played another way, and the next one wins, on the real dice.
import { newGame, applyAction, dispatch, replay } from '../src/game/engine.js';
import { setUpWin } from '../src/game/earlier.js';
import { verdictParts } from '../src/game/verdict.js';
import { missedWins } from '../src/game/winline.js';
import { whatIf, playReal } from '../src/game/whatif.js';
import { vpCardCount } from '../src/game/gameActions.js';
import { EDGES, VERTICES, VERTEX_ADJACENCY, HEX_TO_VERTICES } from '../src/game/gameRules.js';
import { chooseAction } from './bot.mjs';
import { oracle } from './win-oracle.mjs';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}
const run = (game, actions) => actions.reduce((g, a) => { const n = applyAction(g, a); if (typeof n === 'string') throw new Error(`${a.type}: ${n}`); return n; }, game);
const edit = e => ({ type: 'sandbox', edit: e });
const hand = (n = {}) => ({ brick: 0, wood: 0, ore: 0, wheat: 0, sheep: 0, ...n });
const place = (player, vertex, kind = 'settlement') => edit({ op: 'setBuilding', player, vertex, kind });
const give = (player, resources) => edit({ op: 'setHand', player, resources: hand(resources) });
const far = [];
for (let v = 0; v < VERTICES.length; v++) if (!far.some(f => VERTEX_ADJACENCY[f].includes(v))) far.push(v);
const roll = { type: 'roll' }, end = { type: 'endTurn' };

// Eight points and cards for one city and most of another. A seven comes round before the
// next turn: kept, half of them are thrown away; built, the rest is safe and wins.
{
  const board = newGame({ seed: 4 }).state.board, wheat = board.tiles.findIndex((t, h) => t === 'fields' && board.numbers[h]);
  const own = HEX_TO_VERTICES[wheat][0], others = far.filter(v => v !== own && !VERTEX_ADJACENCY[own].includes(v) && !HEX_TO_VERTICES[wheat].includes(v));
  const totals = [12, 7, 12, 12, board.numbers[wheat], 12];
  let g = run(newGame({ seed: 4, diceMode: 'scripted', diceQueue: totals.map(total => ({ total })) }), [
    place(0, own, 'city'), place(0, others[0], 'city'), place(0, others[1]), place(0, others[2]), place(0, others[3]), place(0, others[4]), place(1, others[8]),
    give(0, { ore: 6, wheat: 3 }), edit({ op: 'setTurn', player: 0, rolled: false }), edit({ op: 'resume' }), roll, end, roll]);
  check('nine cards at the seven', g.state.robber.stage === 'discard' && g.state.players[0].victoryPoints === 8);
  g = run(g, [{ type: 'discard', player: 0, cards: { ore: 3, wheat: 1 } }, { type: 'moveRobber', player: 1, hex: [...board.tiles.keys()].find(h => h !== g.state.robberHex && h !== wheat && !HEX_TO_VERTICES[h].some(v => [own, ...others.slice(0, 5)].includes(v))) }, end, roll, end, roll, end, roll, end]);
  const { states } = replay(g.options, g.actions), start = states.findIndex((s, i) => i > 0 && s.phase === 'play' && g.actions[i - 1].type === 'sandbox' && g.actions[i]?.type === 'roll');
  check('no win in any one turn', missedWins(states, g.actions, 0, start).sure === null);
  const early = setUpWin(g, states, 0, start);
  check('build the first city before the seven, and the next turn wins', early?.turn === 1 && early.line.map(a => a.type).join() === 'upgradeToCity' && early.next.turn === 2 && early.next.line.at(-1).type === 'upgradeToCity');
}

// Whole games of a player who only ever saves: the claim, played out move by move.
{
  const saves = (seed, player) => {
    const memo = {};
    let game = newGame({ seed, diceMode: 'random' });
    const idle = (a, s) => s.phase === 'play' && s.players[player].victoryPoints + vpCardCount(s.players[player]) >= 7 && ['placeSettlement', 'upgradeToCity', 'bankTrade'].includes(a.type) && s.turn % 3;
    for (let a; game.actions.length < 4000 && (a = chooseAction(game.state, memo));) game = applyAction(game, a.player === player && idle(a, game.state) ? { type: 'endTurn' } : a);
    return game;
  };
  let found = 0, games = 0, ms = 0, slowest = 0;
  const wrong = [];
  for (let seed = 1; seed <= 45; seed++) for (const player of [seed % 4]) {
    const g = saves(seed, player), { states } = replay(g.options, g.actions);
    if (g.state.winner === null || g.state.winner === player) continue;
    games++;
    const t = performance.now(), early = setUpWin(g, states, player);
    const took = performance.now() - t; ms += took; slowest = Math.max(slowest, took);
    if (!early) continue;
    found++;
    const stop = g.actions.findIndex((a, i) => i >= early.index && a.type === 'endTurn' && states[i].currentPlayerIndex === player);
    let line = whatIf(g, early.index);
    for (const a of [...early.line, end]) { const n = applyAction(line, a); if (typeof n === 'string' || n === line) { wrong.push(`${seed}: ${a.type} ${n}`); break; } line = n; }
    const { game, skipped, stuck } = playReal(line, g.actions.slice(stop + 1, early.next.index + 1));
    if (stuck || skipped.some(k => k.action.type !== 'discard') || game.state.turn !== early.next.turn || game.state.currentPlayerIndex !== player) wrong.push(`${seed}: the real moves do not fit ${stuck}`);
    const last = early.next.line.reduce((s, a) => (typeof s === 'string' ? s : dispatch(s, a)), game.state);
    if (last.winner !== player) wrong.push(`${seed}: that line does not win`);
    if (run(whatIf(g, early.index), early.moves).state.winner !== player) wrong.push(`${seed}: nor does all of it in one go`);
  }
  // The slow way, for a few of them: every end of every turn, from the rules alone.
  const RES = ['brick', 'wood', 'ore', 'wheat', 'sheep'];
  let slow = 0, big = 0;
  for (let seed = 1; seed <= 60 && slow < 6; seed++) {
    const player = seed % 4, g = saves(seed, player), { states } = replay(g.options, g.actions);
    if (g.state.winner === null || g.state.winner === player) continue;
    slow++;
    const early = setUpWin(g, states, player);
    let first = null;
    for (let i = 0; i < g.actions.length && !first; i++) {
      if (states[i].phase !== 'play' || states[i].currentPlayerIndex !== player || states[i].dice === null || states[i].robber || states[i].roadBuilding || (states[i - 1].dice !== null && !states[i - 1].robber)) continue;
      if (states[i].players[player].victoryPoints < 6) continue;
      const stop = g.actions.findIndex((a, k) => k >= i && a.type === 'endTurn'), next = g.actions.findIndex((a, k) => k > stop && a.type === 'roll' && states[k].currentPlayerIndex === player);
      if (next < 0) break;
      const line = whatIf(g, i), seen = new Set(), queue = [line.state];
      for (let q = 0; q < queue.length && !first; q++) {
        const s = queue[q], p = s.players[player], key = JSON.stringify([p.resources, p.roads.map(r => r.edgeIndex).sort(), p.settlements, p.cities]);
        if (seen.has(key)) continue;
        seen.add(key);
        if (seen.size > 250) { big++; break; }
        for (const a of [...p.settlements.map(b => ({ type: 'upgradeToCity', vertex: b.intersectionIndex })), ...VERTICES.map((_, vertex) => ({ type: 'placeSettlement', vertex })), ...EDGES.map((_, edge) => ({ type: 'placeRoad', edge })), ...RES.flatMap(give => RES.filter(r => r !== give).map(receive => ({ type: 'bankTrade', give, receive })))]) {
          const n = dispatch(s, { ...a, player });
          if (typeof n !== 'string') queue.push(n);
        }
        const ended = dispatch(s, end);
        if (typeof ended === 'string' || ended.winner !== null) continue;
        const { game, skipped, stuck, traded } = playReal({ ...line, state: ended }, g.actions.slice(stop + 1, next + 1));
        if (stuck || traded.length || game.state.winner !== null || game.state.currentPlayerIndex !== player || skipped.some(k => k.action.type !== 'discard' || k.action.player !== player)) continue;
        // It looks at builds: a trade that only makes the hand smaller, or a lucky theft, is not one.
        if ((s !== line.state && s.log.at(-1).text.includes('traded')) || g.actions.slice(stop, next).some(a => a.type === 'steal' && a.victim === player)) continue;
        if (oracle(game.state, 400) === true) first = states[i].turn;
      }
    }
    if (first !== null && !(early && early.turn <= first)) wrong.push(`${seed}: the slow way finds turn ${first}, this ${early?.turn}`);
    if (first === null && early && !g.actions.slice(early.index, early.next.index).some(a => a.type === 'steal')) console.log(`  ${seed}: only the quick way finds turn ${early.turn}`);
  }
  console.log(`  ${slow} games the slow way too, ${big} turns too big for it`);
  if (wrong.length) console.log(wrong.slice(0, 8).join('\n'));
  check(`every one played out wins, and the slow way finds none sooner (${found} of ${games} games)`, wrong.length === 0 && found > 2);
  console.log(`  ${Math.round(ms / games)} ms a game, at most ${Math.round(slowest)}`);
}

// The pieces a worker posts: the list at once, then the turn before if there was no sure win.
{
  let ended = 0, right = true;
  for (let seed = 1; seed <= 6; seed++) {
    const memo = {};
    let game = newGame({ seed, diceMode: 'random' });
    for (let a; game.actions.length < 4000 && (a = chooseAction(game.state, memo));) game = applyAction(game, a);
    const who = (game.state.winner + 1) % 4, parts = [...verdictParts({ options: game.options, actions: game.actions }, who)];
    const kinds = parts[0].list.map(r => r.kind);
    ended++;
    right &&= kinds[0] === 'end' && kinds.indexOf('finish') === (kinds.includes('missed') ? 2 : 1) && parts.length === (kinds.includes('missed') ? 1 : 2) && (parts.length === 1 || 'early' in parts[1]);
  }
  check(`the verdict comes in its order (${ended})`, right && ended === 6);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
