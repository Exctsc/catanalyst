// What there is to see in a move, for the board to show: cards on their way, a winner's points
// one by one, and how late in the day it is.
import { RESOURCES } from './analysis.js';
import { EDGES, HEX_TO_VERTICES, TILE_TO_RESOURCE } from './gameRules.js';
import { longestRoadLength, vpCardCount } from './gameActions.js';

const held = p => RESOURCES.reduce((sum, r) => sum + p.resources[r], 0);

// The cards that change place between two states a move apart: { to, resource, n } with { hex, vertex }
// for what a roll brings and { from } for a stolen card.
export function cardMoves(before, after) {
  const gained = after.players.map((p, i) => Object.fromEntries(RESOURCES.map(r => [r, p.resources[r] - before.players[i].resources[r]])));
  if (after.dice && after.dice !== before.dice) {
    return after.board.numbers.flatMap((number, hex) => {
      const resource = TILE_TO_RESOURCE[after.board.tiles[hex]];
      if (number !== after.dice.total || hex === after.robberHex || !resource) return [];
      return after.players.flatMap((p, to) => [...p.settlements.map(b => [b, 1]), ...p.cities.map(b => [b, 2])].flatMap(([{ intersectionIndex: vertex }, owed]) => {
        // Never more than came: the bank may have run short.
        const n = HEX_TO_VERTICES[hex].includes(vertex) ? Math.min(owed, gained[to][resource]) : 0;
        if (n <= 0) return [];
        gained[to][resource] -= n;
        return [{ hex, vertex, to, resource, n }];
      }));
    });
  }
  if (before.robber?.stage !== 'steal' || after.robber?.stage === 'steal') return [];
  const from = after.players.findIndex((p, i) => held(p) < held(before.players[i])), to = after.players.findIndex((p, i) => held(p) > held(before.players[i]));
  return from === -1 || to === -1 ? [] : [{ from, to, resource: RESOURCES.find(r => gained[to][r] > 0), n: 1 }];
}

// When the count of a winner's points starts, and how long it stays on each, in ms.
export const COUNT = { start: 700, step: 400 };

// A player's points one after another, as they lie on the board: houses, cities, the longest
// road, then what lies in front of them.
export function countPoints(state, player) {
  const p = state.players[player], steps = [
    ...p.settlements.map(b => ({ kind: 'house', vertex: b.intersectionIndex, points: 1 })),
    ...p.cities.map(b => ({ kind: 'city', vertex: b.intersectionIndex, points: 2 })),
  ];
  if (state.longestRoad === player) {
    const edges = [];
    longestRoadLength(state, player, edges);
    steps.push({ kind: 'road', edges, points: 2 });
  }
  if (state.largestArmy === player) steps.push({ kind: 'army', points: 2 });
  if (vpCardCount(p) > 0) steps.push({ kind: 'cards', points: vpCardCount(p) });
  return steps;
}

// The light over the island goes with the points everyone can see: 0 morning, 1 noon, 2 afternoon,
// 3 the sun is low, 4 dusk (someone needs one more), 5 night (someone has won).
export function hour(state) {
  if (state.winner !== null) return 5;
  const leader = Math.max(...state.players.map(p => p.victoryPoints));
  return leader >= 9 ? 4 : leader === 8 ? 3 : leader >= 6 ? 2 : leader >= 4 ? 1 : 0;
}

// Roads in the order a light would run along them: from an end, always on to one that touches.
export function inARow(edges) {
  const left = new Set(edges), row = [], touching = v => [...left].find(e => EDGES[e].includes(v));
  while (left.size) {
    const ends = [...left].filter(e => EDGES[e].some(v => [...left].every(o => o === e || !EDGES[o].includes(v))));
    let e = ends[0] ?? [...left][0];
    while (e !== undefined) { row.push(e); left.delete(e); e = touching(EDGES[e][0]) ?? touching(EDGES[e][1]); }
  }
  return row;
}
