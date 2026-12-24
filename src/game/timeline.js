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
      const q = was.players[i], cities = p.cities.length - q.cities.length, houses = p.settlements.length - q.settlements.length + cities;
      for (let n = 0; n < cities; n++) add(i, 'city');
      for (let n = 0; n < houses; n++) add(i, 'house');
    });
    if (s.longestRoad !== null && s.longestRoad !== was.longestRoad) add(s.longestRoad, 'road');
    if (s.largestArmy !== null && s.largestArmy !== was.largestArmy) add(s.largestArmy, 'army');
  });
  return found;
}

// One player's signs in two games that part (compareLines): on the way they share, one stop for each turn, then
// on each branch, one stop for each roll. There the roads laid count as well: { kind: 'laid', n }.
export function forkSigns(cmp, who) {
  const mine = states => milestones(states).filter(m => m.player === who);
  const branch = side => {
    const states = [cmp.trail.at(-1), ...cmp.steps.map(s => s[side])], roads = states.map(s => s.players[who].roads.length);
    const laid = roads.flatMap((n, stop) => (stop && n > roads[stop - 1] ? [{ stop, player: who, kind: 'laid', n: n - roads[stop - 1] }] : []));
    return [...laid, ...mine(states)].sort((a, b) => a.stop - b.stop).map(m => ({ ...m, stop: m.stop - 1 }));
  };
  return { trunk: mine(cmp.trail), real: branch('real'), line: branch('line') };
}

// Signs in the order of their stops, in groups where the next lies less than `apart` stops from the group's first.
export function together(signs, apart) {
  const groups = [];
  for (const sign of signs) { if (groups.length && sign.stop - groups.at(-1)[0].stop < apart) groups.at(-1).push(sign); else groups.push([sign]); }
  return groups;
}
