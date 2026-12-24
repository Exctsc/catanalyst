// What held a player back over a whole game. Facts only, like the moments: what they
// never produced, how soon they grew, what the dice gave them, what the robber took.
import { VERTEX_TO_HEXES, TILE_TO_RESOURCE } from './gameRules.js';
import { RESOURCES, playerPips, expectedPerRoll } from './analysis.js';

const total = cards => Object.values(cards).reduce((a, b) => a + b, 0);
const size = p => p.settlements.length + 2 * p.cities.length;

// Where a settlement or city was put or taken by hand it is another position, so all
// is counted from the last such edit on. Other edits (names, cards) leave the facts true.
const lastSetUp = actions => actions.findLastIndex(a => a.type === 'sandbox' && a.edit.op === 'setBuilding');
const startOf = (states, actions) => states.findIndex((s, i) => i > lastSetUp(actions) && s.phase === 'play');

// The turn it counts from if that is not the start of the game, else null.
export const countedFrom = (states, actions) => (lastSetUp(actions) < 0 ? null : states[startOf(states, actions)]?.turn ?? null);

// [{ kind, ... }], in this order, each only when there is something to say:
//   missing  { resources, until, index }  no pips on these at the start, until that turn (null: never).
//            `index` is their second settlement, null if the position was set up by hand
//   slow     { turn, best: { player, turn } }  first new settlement or city (null: none), against the quickest
//   dice     { got, expected }  cards from rolls, against what their numbers bring on average
//   robber   { stolen, blocked, most }  cards taken, cards the robber's hex kept back, and whether nobody lost more
export function reasons(states, actions, player) {
  const start = startOf(states, actions);
  if (start < 0) return [];
  const out = [], since = states.slice(start);

  const pipsAt = since.map(s => playerPips(s)[player]), waits = new Map();
  for (const r of RESOURCES.filter(r => pipsAt[0][r] === 0)) {
    const until = since[pipsAt.findIndex(p => p[r] > 0)]?.turn ?? null;
    waits.set(until, [...(waits.get(until) ?? []), r]);
  }
  const second = lastSetUp(actions) >= 0 ? -1 : actions.findIndex((a, i) => a.type === 'placeSettlement' && states[i].phase === 'setup'
    && states[i].currentPlayerIndex === player && states[i].players[player].settlements.length === 1);
  for (const [until, resources] of [...waits].sort((a, b) => (b[0] ?? Infinity) - (a[0] ?? Infinity))) {
    out.push({ kind: 'missing', resources, until, index: second < 0 ? null : second });
  }

  const grew = since[0].players.map((p, i) => since.find(s => size(s.players[i]) > size(p))?.turn ?? null);
  const quickest = grew.reduce((best, t, i) => (t !== null && (best === null || t < grew[best]) ? i : best), null);
  if (quickest !== null && (grew[player] === null || grew[player] > grew[quickest])) {
    out.push({ kind: 'slow', turn: grew[player], best: { player: quickest, turn: grew[quickest] } });
  }

  let rolls = 0, got = 0, expected = 0;
  const stolen = states[0].players.map(() => 0), blocked = states[0].players.map(() => 0);
  actions.forEach((a, i) => {
    const before = states[i], after = states[i + 1];
    if (i < start || !after) return;
    if (a.type === 'roll') {
      rolls++;
      got += total(after.players[player].resources) - total(before.players[player].resources);
      expected += total(expectedPerRoll(before)[player]);
      const hex = before.robberHex;
      if (TILE_TO_RESOURCE[before.board.tiles[hex]] && before.board.numbers[hex] === after.dice?.total) {
        before.players.forEach((p, n) => {
          const there = list => list.filter(b => VERTEX_TO_HEXES[b.intersectionIndex].includes(hex)).length;
          blocked[n] += there(p.settlements) + 2 * there(p.cities);
        });
      }
    }
    if (a.type === 'steal') before.players.forEach((p, n) => { if (total(after.players[n].resources) < total(p.resources)) stolen[n]++; });
  });
  if (rolls) out.push({ kind: 'dice', got, expected });
  const lost = stolen.map((n, i) => n + blocked[i]);
  if (lost[player]) out.push({ kind: 'robber', stolen: stolen[player], blocked: blocked[player], most: lost[player] === Math.max(...lost) });
  return out;
}
