// How a game was won, and whether the player who lost could still have stopped it with the
// robber on their last turn: tried on every hex, on the real dice, with everyone else's
// real moves.
import { applyAction, legalSpots, BUILD_COSTS } from './engine.js';
import { vpCardCount } from './gameActions.js';
import { tradesFor } from './moments.js';
import { whatIf, playReal } from './whatif.js';

const HOW = { upgradeToCity: 'city', placeSettlement: 'settlement', placeRoad: 'road', playKnight: 'army', buyDevCard: 'card' };

// The roll since the winner's last turn that brought the most of what the winning move was
// still short of: { index, roller, total, turn, cards: { resource: n } }, null if none did.
// Cards they already held, and those spent or lost again before that move, don't count.
function cameWith(states, actions, winner, cost) {
  const from = actions.findLastIndex((a, i) => a.type === 'endTurn' && states[i].currentPlayerIndex === winner);
  const held = (i, r) => states[i].players[winner].resources[r], rolls = new Map();
  for (const [r, n] of Object.entries(cost)) {
    const index = states.findLastIndex((s, i) => i < actions.length && held(i, r) < n);
    if (index > from && actions[index].type === 'roll') rolls.set(index, { ...rolls.get(index), [r]: n - held(index, r) });
  }
  const sum = ([, cards]) => Object.values(cards).reduce((a, b) => a + b, 0);
  const [best] = [...rolls].sort((a, b) => sum(b) - sum(a));
  return best ? { index: best[0], roller: states[best[0]].currentPlayerIndex, total: states[best[0] + 1].dice.total, turn: states[best[0]].turn, cards: best[1] } : null;
}

// Whether the player whose turn it is could win with one more move, after up to two trades
// with the bank for it. 'draw': only with a dev card, which happens to be a victory point.
function couldWin(game) {
  const player = game.state.currentPlayerIndex, p = game.state.players[player];
  if (p.victoryPoints + vpCardCount(p) < 8) return false; // Longest Road or Largest Army is two
  const wins = (g, a) => { const n = applyAction(g, { ...a, player }); return typeof n !== 'string' && n.state.winner === player; };
  const paid = kind => (tradesFor(game.state, player, BUILD_COSTS[kind]) ?? [null]).reduce((g, t) => (g && t ? applyAction(g, { type: 'bankTrade', player, give: t.give, receive: t.get }) : null), game);
  const build = (kind, moves) => { const g = paid(kind); return g !== null && moves(g).some(a => wins(g, a)); };
  return wins(game, { type: 'playKnight' })
    || build('road', g => legalSpots(g.state, 'road').map(edge => ({ type: 'placeRoad', edge })))
    || build('settlement', g => legalSpots(g.state, 'settlement').map(vertex => ({ type: 'placeSettlement', vertex })))
    || build('city', g => legalSpots(g.state, 'city').map(vertex => ({ type: 'upgradeToCity', vertex })))
    || (build('devCard', () => [{ type: 'buyDevCard' }]) && 'draw');
}

// Whether `winner` still wins when the real `moves` go on from this position: true, false or
// 'draw'. Null if that can't be told: a choice came up that the real game has no answer to.
function stillWins(line, moves, winner) {
  const { game, stuck } = playReal(line, moves), { state } = game;
  if (state.winner !== null) return state.winner === winner;
  if (stuck || state.currentPlayerIndex !== winner) return null;
  const could = couldWin(game);
  return could === 'draw' && moves.at(-1).type === 'buyDevCard' ? true : could; // the very card they won with
}

// The line after every card that `victim` could have lost to the robber instead.
function everyCard(before, after, player, victim) {
  const hand = before.state.players[victim].resources, own = before.state.players[player].resources;
  return Object.keys(hand).filter(r => hand[r] > 0).map(r => ({
    ...after,
    state: { ...after.state, players: after.state.players.map((p, i) => (i === victim ? { ...p, resources: { ...hand, [r]: hand[r] - 1 } } : i === player ? { ...p, resources: { ...own, [r]: own[r] + 1 } } : p)) },
  }));
}

// The last time `player` moved the robber in their last turn, or else the end of it if a
// knight could still be played there. { index, knight, hexes, draw, lucky, none }: the other
// hexes that stop the winner whichever card is stolen, those that leave them nothing but a
// dev card (a victory point), those that need the right card stolen, and whether it is
// certain that there are none of these. Null without such a moment.
function robberChance(game, states, player, winner) {
  const { actions } = game, mine = i => states[i].currentPlayerIndex === player && states[i].phase === 'play';
  const end = actions.findLastIndex((a, i) => a.type === 'endTurn' && mine(i));
  const start = actions.findLastIndex((a, i) => i < end && !mine(i)) + 1;
  if (end < 0 || actions.slice(start).some(a => a.type === 'sandbox')) return null;
  const moved = actions.findLastIndex((a, i) => i >= start && i < end && a.type === 'moveRobber'), knight = moved < 0;
  const index = knight ? end : moved, cut = whatIf(game, index);
  const ready = knight ? applyAction(cut, { type: 'playKnight', player }) : cut;
  if (typeof ready === 'string' || ready.state.winner !== null) return null; // no knight to play, or it wins
  const moves = actions.slice(knight ? end : actions[moved + 1].type === 'steal' ? moved + 2 : moved + 1);
  const hexes = [], draw = [], lucky = [];
  let none = true;
  for (const hex of states[index].board.tiles.keys()) {
    const there = hex === actions[index].hex ? '' : applyAction(ready, { type: 'moveRobber', player, hex });
    if (typeof there === 'string') continue;
    const victims = [winner, ...states[0].players.keys()].filter((v, i, all) => all.indexOf(v) === i);
    const lines = there.state.robber ? victims.flatMap(victim => {
      const after = applyAction(there, { type: 'steal', player, victim });
      return typeof after === 'string' ? [] : [everyCard(there, after, player, victim)];
    }) : [[there]];
    let sure = false, but = false, some = false;
    for (const cards of lines) {
      const results = cards.map(line => stillWins(line, moves, winner));
      sure = results.every(r => r === false);
      but ||= results.every(r => r === false || r === 'draw');
      some ||= results.includes(false) || results.includes('draw');
      if (results.includes(null)) none = false;
      if (sure) break;
    }
    if (some) none = false;
    if (some) (sure ? hexes : but ? draw : lucky).push(hex);
  }
  return { index, knight, hexes, draw, lucky, none };
}

// { winner, how, came, robber, index }; null for the winner, or if there is none. `how`:
// 'city', 'settlement', 'road' (Longest Road), 'army' or 'card', null if the points were
// there when their turn began. `index`: where the player's last turn began, or its robber.
export function finish(whole, all, player) {
  // Up to the winning move: a name can still be changed after it, and a win undone by hand is none.
  const over = all.findLastIndex((s, i) => i > 0 && s.winner !== null && all[i - 1].winner === null), states = all.slice(0, over + 1);
  if (over < 1 || all.at(-1).winner === null) return null;
  const actions = whole.actions.slice(0, over), game = { ...whole, actions, state: states.at(-1) }, { winner } = game.state;
  const last = actions.at(-1), before = states.at(-2);
  // In older games the points could come in someone else's turn: nothing to say about those.
  if (winner === player || last.type === 'sandbox' || game.state.currentPlayerIndex !== winner) return null;
  const how = before.currentPlayerIndex === winner ? HOW[last.type] ?? null : null;
  const cost = how === 'card' ? BUILD_COSTS.devCard : before.roadBuilding ? null : BUILD_COSTS[how];
  const robber = robberChance(game, states, player, winner);
  const end = actions.findLastIndex((a, i) => a.type === 'endTurn' && states[i].currentPlayerIndex === player && states[i].phase === 'play');
  return {
    winner, how, robber,
    came: cost ? cameWith(states, actions, winner, cost) : null,
    index: robber?.index ?? (end < 0 ? null : actions.findLastIndex((a, i) => i < end && states[i].currentPlayerIndex !== player) + 1),
  };
}
