// What the replay's timeline draws: every turn as a stretch in its player's colour, and the
// race for points above it.
import { vpCardCount } from './gameActions.js';

const points = p => p.victoryPoints + vpCardCount(p);

// One step line per player: [[stop, points]], a new entry wherever the points change, and one
// at the end. `states`: the states at the stops.
export function race(states) {
  return states[0].players.map((_, i) => {
    const line = [];
    states.forEach((s, at) => { const vp = points(s.players[i]); if (vp !== line.at(-1)?.[1]) line.push([at, vp]); });
    if (line.at(-1)[0] !== states.length - 1) line.push([states.length - 1, line.at(-1)[1]]);
    return line;
  });
}

// The turns as { from, to, player, turn }, end to end over all the stops. The setup has no player.
export const stretches = (starts, total) => starts.map((t, i) => ({ from: t.index, to: starts[i + 1]?.index ?? total, player: t.player, turn: t.turn })).filter(t => t.to > t.from);

// How long to rest on a move when the replay plays by itself, in ms: as long as it takes to see it.
const REST = { roll: 1150, endTurn: 260, discard: 500, moveRobber: 850, steal: 600, placeSettlement: 900, placeRoad: 620, upgradeToCity: 950, buyDevCard: 600 };
export const rest = action => REST[action?.type] ?? 700;

// The signs on the lines, after the setup: { stop, player, kind, vp } for every house and city built and for
// each new holder of Longest Road or Largest Army.
export function milestones(states) {
  const found = [];
  states.forEach((s, stop) => {
    const was = states[stop - 1];
    if (!was || was.phase === 'setup') return;
    const add = (player, kind) => found.push({ stop, player, kind, vp: points(s.players[player]) });
    s.players.forEach((p, i) => {
      if (p.cities.length > was.players[i].cities.length) add(i, 'city');
      else if (p.settlements.length > was.players[i].settlements.length) add(i, 'house');
    });
    if (s.longestRoad !== null && s.longestRoad !== was.longestRoad) add(s.longestRoad, 'road');
    if (s.largestArmy !== null && s.largestArmy !== was.largestArmy) add(s.largestArmy, 'army');
  });
  return found;
}
