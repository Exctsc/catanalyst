// How a game was won, and whether the player who lost could still have stopped it with the
// robber on their last turn: tried on every hex, on the real dice, with everyone else's
// real moves.
import { applyAction, BUILD_COSTS } from './engine.js';
import { whatIf, playRound } from './whatif.js';

const HOW = { upgradeToCity: 'city', placeSettlement: 'settlement', placeRoad: 'road', playKnight: 'army', buyDevCard: 'card' };

// The roll since the winner's last turn that brought most of what the winning move cost:
// { index, roller, total, turn, cards: { resource: n } }, null if no roll did.
function cameWith(states, actions, winner, cost) {
  const from = actions.findLastIndex((a, i) => a.type === 'endTurn' && states[i].currentPlayerIndex === winner);
  const rolls = actions.flatMap((a, index) => {
    if (index <= from || a.type !== 'roll') return [];
    const before = states[index].players[winner].resources, after = states[index + 1];
    const cards = Object.fromEntries(Object.entries(cost).map(([r, n]) => [r, Math.min(n, after.players[winner].resources[r] - before[r])]).filter(([, n]) => n > 0));
    return [{ index, roller: states[index].currentPlayerIndex, total: after.dice.total, turn: states[index].turn, cards }];
  });
  const sum = roll => Object.values(roll.cards).reduce((a, b) => a + b, 0);
  const best = rolls.sort((a, b) => sum(b) - sum(a))[0];
  return best && sum(best) ? best : null;
}

// The last time `player` moved the robber, or could have with a knight, in their last
// turn, and the hexes where nobody would have won by their next turn: { index, hexes }.
function robberChance(game, states, player, winner) {
  const { actions } = game, mine = i => states[i].currentPlayerIndex === player && states[i].phase === 'play';
  const end = actions.findLastIndex((a, i) => a.type === 'endTurn' && mine(i));
  const start = actions.findLastIndex((a, i) => i < end && !mine(i)) + 1;
  if (end < 0 || actions.slice(start).some(a => a.type === 'sandbox')) return null;
  const moved = actions.findLastIndex((a, i) => i >= start && i < end && a.type === 'moveRobber');
  const index = moved < 0 ? end : moved;
  const ready = moved < 0 ? applyAction(whatIf(game, end), { type: 'playKnight', player }) : whatIf(game, moved);
  if (typeof ready === 'string') return null; // no knight to play
  const hexes = states[index].board.tiles.flatMap((_, hex) => {
    let line = applyAction(ready, { type: 'moveRobber', player, hex });
    if (typeof line === 'string' || hex === actions[index].hex) return [];
    if (line.state.robber) line = [winner, ...states[0].players.keys()].map(victim => applyAction(line, { type: 'steal', player, victim })).find(l => typeof l !== 'string');
    const on = line && playRound(game, index, line, player);
    return on && !on.stuck && on.game.state.winner === null ? [hex] : [];
  });
  return { index, hexes };
}

// { winner, how, came, robber, index }; null for the winner, or if there is none. `how`:
// 'city', 'settlement', 'road' (Longest Road), 'army' or 'card', null if the points were
// there already. `index`: where the player's last turn began, or its robber.
export function finish(whole, all, player) {
  // Up to the winning move: a name can still be changed after it.
  const over = all.findIndex(s => s.winner !== null), states = all.slice(0, over + 1);
  if (over < 1 || all.at(-1).winner === null) return null;
  const actions = whole.actions.slice(0, over), game = { ...whole, actions, state: states.at(-1) }, { winner } = game.state;
  if (winner === player) return null;
  const how = states.at(-2).currentPlayerIndex === winner ? HOW[actions.at(-1).type] ?? null : null;
  const robber = robberChance(game, states, player, winner);
  const end = actions.findLastIndex((a, i) => a.type === 'endTurn' && states[i].currentPlayerIndex === player && states[i].phase === 'play');
  return {
    winner, how, robber,
    came: BUILD_COSTS[how] ? cameWith(states, actions, winner, BUILD_COSTS[how]) : null,
    index: robber?.index ?? (end < 0 ? null : actions.findLastIndex((a, i) => i < end && states[i].currentPlayerIndex !== player) + 1),
  };
}
