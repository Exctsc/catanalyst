// Moments worth another look: facts about a finished game that help a player
// find the turn that cost it.
import { replay, newGame, applyAction, legalSpots, dispatch } from '../src/game/engine.js';
import { keyMoments, worthALook, canGetUnder, couldBuild } from '../src/game/moments.js';
import { VERTEX_ADJACENCY } from '../src/game/gameRules.js';
import { playGame } from './bot.mjs';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}
const momentsOf = game => keyMoments(replay(game.options, game.actions).states, game.actions);
const run = (game, actions) => actions.reduce((g, a) => { const n = applyAction(g, a); if (typeof n === 'string') throw new Error(`${a.type}: ${n}`); return n; }, game);
const edit = e => ({ type: 'sandbox', edit: e });
const hand = (n = {}) => ({ brick: 0, wood: 0, ore: 0, wheat: 0, sheep: 0, ...n });
const only = (moments, player) => moments.filter(m => m.player === player);

// A set position: player 0 to act, one settlement each, everyone's hand empty.
const scripted = totals => newGame({ seed: 4, diceMode: 'scripted', diceQueue: totals.map(total => ({ total })) });
const place = (player, vertex, kind = 'settlement') => edit({ op: 'setBuilding', player, vertex, kind });
const setUp = (totals, ...edits) => run(scripted(totals), [
  place(0, 0), place(1, 20), place(2, 40), place(3, 50), ...edits,
  edit({ op: 'setTurn', player: 0, rolled: false }), edit({ op: 'resume' }),
]);
const roll = { type: 'roll' }, end = { type: 'endTurn' };
const give = (player, resources) => edit({ op: 'setHand', player, resources: hand(resources) });

let game = run(setUp([12, 12], give(0, { ore: 3, wheat: 2 })), [roll, end, roll, end]);
let found = momentsOf(game);
check('ending a turn with a city in hand is one', only(found, 0).length === 1 && only(found, 0)[0].kinds.map(k => k.kind).join() === 'city');
check('it stands just before the turn was ended', game.actions[found[0].index].type === 'endTurn' && replay(game.options, game.actions).states[found[0].index].currentPlayerIndex === 0 && found[0].turn === 1);
check('nothing for the player who could build nothing', only(found, 1).length === 0);

game = run(setUp([12, 12], give(0, { ore: 3, wheat: 2 })), [roll, { type: 'upgradeToCity', player: 0, vertex: 0 }, end]);
check('built it: nothing to look at', momentsOf(game).length === 0);
game = run(setUp([12], give(0, { brick: 1, wood: 1, wheat: 1, sheep: 1 })), [roll, end]);
check('cards for a settlement but nowhere to put it: nothing either', momentsOf(game).length === 0);

// Player 0 keeps ten cards, then player 1 rolls a 7.
game = run(setUp([12, 7], give(0, { wood: 10 })), [roll, end, roll]);
game = run(game, [{ type: 'discard', player: 0, cards: hand({ wood: 5 }) }]);
found = momentsOf(game);
check('cards lost to a 7 point back at the end of your own last turn', found.length === 1 && found[0].player === 0 && game.actions[found[0].index].type === 'endTurn' && found[0].kinds[0].kind === 'discard' && found[0].kinds[0].n === 5);
check('with the hand the turn was ended on', found[0].kinds[0].held === 10);
game = run(setUp([12, 7, 7], give(0, { wood: 16 })), [roll, end, roll, { type: 'discard', player: 0, cards: hand({ wood: 8 }) }]);
game = run(game, [{ type: 'moveRobber', player: 1, hex: game.state.robberHex === 9 ? 10 : 9 }]);
if (game.state.robber?.stage === 'steal') game = run(game, [{ type: 'steal', player: 1, victim: game.state.robber.candidates[0] }]);
game = run(game, [end, roll, { type: 'discard', player: 0, cards: hand({ wood: 4 }) }]);
found = only(momentsOf(game), 0);
check('two 7s before the next turn are one line, with both losses', found.length === 1 && found[0].kinds.length === 1 && found[0].kinds[0].n === 12 && found[0].kinds[0].held === 16 && found[0].kinds[0].times === 2);
game = run(setUp([12, 7], give(0, { ore: 6, wheat: 4 })), [roll, end, roll, { type: 'discard', player: 0, cards: hand({ ore: 5 }) }]);
check('could have built and then lost cards: one moment with both', momentsOf(game).length === 1 && momentsOf(game)[0].kinds.map(k => k.kind).join() === 'city,discard');
game = run(setUp([7], give(0, { wood: 9 })), [roll, { type: 'discard', player: 0, cards: hand({ wood: 4 }) }]);
check('a 7 before your first turn was over: the roll itself', momentsOf(game).length === 1 && game.actions[momentsOf(game)[0].index].type === 'roll');

// Whole games: every moment is true, in order, and Longest Road is in there.
let taken = true, later = 0, traded = 0, honest = true, inOrder = true, roads = 0, armies = 0, count = 0, lostTotal = 0, lostSeen = 0;
for (let seed = 1; seed <= 12; seed++) {
  const g = playGame({ seed, diceMode: 'balanced' }), { states } = replay(g.options, g.actions), list = keyMoments(states, g.actions);
  inOrder &&= list.every((m, i) => i === 0 || m.index >= list[i - 1].index);
  for (const m of list) {
    count++;
    const s = states[m.index];
    honest &&= m.turn === s.turn && m.kinds.length > 0;
    for (const { kind, trades = [] } of m.kinds) if (kind === 'city' || kind === 'settlement') {
      const paid = trades.reduce((x, t) => dispatch(x, { type: 'bankTrade', player: m.player, give: t.give, receive: t.get }), s);
      honest &&= g.actions[m.index].type === 'endTurn' && s.currentPlayerIndex === m.player && legalSpots(paid, kind).length > 0;
      if (trades.length) traded++;
    }
    // Who took it, and on which turn: often a later one than the turn they could still do something.
    for (const k of m.kinds) if (k.kind === 'road' || k.kind === 'army') {
      const holder = { road: 'longestRoad', army: 'largestArmy' }[k.kind], i = states.findIndex((s, n) => n > m.index && states[n - 1][holder] === m.player && s[holder] !== m.player);
      taken &&= k.to === states[i][holder] && k.on === states[i - 1].turn && k.on >= m.turn;
      if (k.on > m.turn) later++;
    }
    roads += m.kinds.filter(k => k.kind === 'road').length; armies += m.kinds.filter(k => k.kind === 'army').length;
    lostSeen += m.kinds.filter(k => k.kind === 'discard').reduce((n, k) => n + k.n, 0);
  }
  lostTotal += g.actions.filter(a => a.type === 'discard').reduce((n, a) => n + Object.values(a.cards).reduce((x, y) => x + y, 0), 0);
  const moved = kind => states.filter((s, i) => i && states[i - 1][kind] !== null && s[kind] !== states[i - 1][kind]).length;
  honest &&= list.flatMap(m => m.kinds).filter(k => k.kind === 'road').length === moved('longestRoad') && list.flatMap(m => m.kinds).filter(k => k.kind === 'army').length === moved('largestArmy');
}
check(`whole games: each of ${count} moments is true`, honest && count > 0);
check(`whole games: some were one or two bank trades away (${traded})`, traded > 0);
check(`whole games: who took Longest Road or Largest Army, and when (${later} on a later turn)`, taken && later > 0);
check('whole games: in the order they happened', inOrder);
// A card that came in between the end of the turn and the 7 counts: 7 take three, 9 take four.
{
  let right = true, grown = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const g = playGame({ seed, diceMode: 'random' }), { states } = replay(g.options, g.actions), sum = p => Object.values(p.resources).reduce((a, b) => a + b, 0);
    for (const m of keyMoments(states, g.actions)) for (const k of m.kinds) {
      if (k.kind !== 'discard' || k.times > 1) continue;
      const i = g.actions.findIndex((a, n) => n > m.index && a.type === 'discard' && a.player === m.player);
      right &&= k.had === sum(states[i].players[m.player]) && k.n === Math.floor(k.had / 2);
      if (k.had !== k.held) grown++;
    }
  }
  check(`what was in hand when the 7 came (${grown} had more or fewer by then)`, right && grown > 3);
}
check(`whole games: every discarded card is in the list (${lostSeen})`, lostSeen === lostTotal && lostTotal > 0);
check(`whole games: losing Longest Road (${roads}) and Largest Army (${armies})`, roads + armies > 0);
// One bank trade away counts too, and says which.
{
  const kinds = cards => only(momentsOf(run(setUp([12, 12], give(0, cards)), [roll, end, roll, end])), 0).flatMap(m => m.kinds);
  const [k] = kinds({ ore: 2, wheat: 2, sheep: 4 });
  check('four sheep for the last ore', k?.kind === 'city' && k.trades.length === 1 && k.trades[0].give === 'sheep' && k.trades[0].n === 4 && k.trades[0].get === 'ore');
  check('three sheep are not enough', kinds({ ore: 2, wheat: 2, sheep: 3 }).length === 0);
  check('nor are cards the city itself needs', kinds({ ore: 2, wheat: 5 }).length === 0);
  check('with the cards in hand there is nothing to trade', kinds({ ore: 3, wheat: 2, sheep: 4 })[0].trades === undefined);
}
// Changing the position by hand is nobody's loss, and what comes after is measured from there.
{
  const g = playGame({ seed: 1 }), { states } = replay(g.options, g.actions), at = states.findIndex(s => s.longestRoad !== null && s.phase === 'play' && !s.robber);
  const holder = states[at].longestRoad, cut = { options: g.options, actions: g.actions.slice(0, at), state: states[at] };
  const bare = run(cut, [...states[at].players[holder].roads.slice(1).map(r => edit({ op: 'setRoad', edge: r.edgeIndex, player: null })), edit({ op: 'resume' })]);
  check('taking roads off by hand does not lose Longest Road', bare.state.longestRoad !== holder && !momentsOf(bare).some(m => m.kinds.some(k => k.kind === 'road')));
  let given = run(setUp([12, 7]), [roll, end, give(0, { sheep: 9 }), edit({ op: 'resume' }), roll]);
  given = run(given, [{ type: 'discard', player: 0, cards: hand({ sheep: 4 }) }]);
  const [lost] = only(momentsOf(given), 0).flatMap(m => m.kinds).filter(k => k.kind === 'discard');
  check('a hand set by hand is the one a 7 takes from', lost.held === 9 && lost.n === 4);
}
// A new name is no new position.
{
  const plain = run(setUp([12, 7], give(0, { sheep: 9 })), [roll, end]), named = run(plain, [edit({ op: 'setName', player: 0, name: 'Ann' }), edit({ op: 'resume' })]);
  const seven = g => { const s = run(g, [roll]); return only(momentsOf(run(s, [{ type: 'discard', player: 0, cards: hand({ sheep: 4 }) }])), 0).find(m => m.kinds.some(k => k.kind === 'discard')); };
  check('a rename does not move a loss to another turn', seven(plain).index === seven(named).index);
}
// Where a build that was possible could have stood.
{
  const { state } = run(setUp([12]), [roll]), me = state.players[0], houses = me.settlements.map(s => s.intersectionIndex).toSorted((a, b) => a - b);
  check('a city goes on one of their own settlements', JSON.stringify(couldBuild(state, 0, 'city').map(s => s.vertex).toSorted((a, b) => a - b)) === JSON.stringify(houses));
  check('whatever they hold, and whoever is to move', me.resources.ore < 3 && couldBuild({ ...state, currentPlayerIndex: 1 }, 0, 'city').length === houses.length);
  check('a settlement never next to another', couldBuild(state, 0, 'settlement').every(({ vertex }) => !VERTEX_ADJACENCY[vertex].some(v => state.players.some(p => p.settlements.some(s => s.intersectionIndex === v)))));
}
check('a game in its setup has none', keyMoments(replay(newGame({ seed: 1 }).options, []).states, []).length === 0);

// Which lost hands were a mistake.
{
  const lost = (n, ...more) => { const g = run(setUp([12, 7], give(0, n)), [roll, end, roll, ...more]); return worthALook(momentsOf(g), replay(g.options, g.actions).states).flatMap(m => m.kinds.filter(k => k.kind === 'discard')); };
  check('kept nine wood that a trade would have cut to six: worth a look', lost({ wood: 9 }, { type: 'discard', player: 0, cards: hand({ wood: 4 }) }).length === 1);
  check('nine cards and nothing to do with them: nobody\'s mistake', lost({ wood: 3, sheep: 3, brick: 0, ore: 3 }, { type: 'discard', player: 0, cards: hand({ wood: 3, sheep: 1 }) }).length === 0);
  const g = run(setUp([12, 7], give(0, { wood: 12 })), [roll]);
  check('twelve wood come down to three', canGetUnder(g.state, 0) === true);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
