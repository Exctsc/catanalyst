// What held a player back over a whole game. Facts only, like the moments: what they
// never produced, how soon they grew, what the dice gave them, what the robber took.
import { VERTEX_TO_HEXES, TILE_TO_RESOURCE } from './gameRules.js';
import { RESOURCES, playerPips, expectedPerRoll, openIntersectionPips, vertexPips } from './analysis.js';
import { vpCardCount } from './gameActions.js';
import { legalSpots, BUILD_COSTS } from './engine.js';
import { tradesFor } from './moments.js';
import { missedWins, lastCall } from './winline.js';
import { formatOf } from './format.js';

const total = cards => Object.values(cards).reduce((a, b) => a + b, 0);
const points = p => p.victoryPoints + vpCardCount(p); // hidden cards too: the game is over
const size = p => p.settlements.length + 2 * p.cities.length;

// Where a settlement or city was put or taken by hand it is another position, so all
// is counted from the last such edit on. Other edits (names, cards) leave the facts true.
const lastSetUp = actions => actions.findLastIndex(a => a.type === 'sandbox' && a.edit.op === 'setBuilding');
export const startOf = (states, actions) => states.findIndex((s, i) => i > lastSetUp(actions) && s.phase === 'play');

// The turn it counts from if that is not the start of the game, else null.
export const countedFrom = (states, actions) => (lastSetUp(actions) < 0 ? null : states[startOf(states, actions)]?.turn ?? null);

// Where a player's points come from.
const pointsOf = (s, i) => ({
  vp: points(s.players[i]), settlements: s.players[i].settlements.length, cities: s.players[i].cities.length,
  road: s.longestRoad === i ? 1 : 0, army: s.largestArmy === i ? 1 : 0, cards: vpCardCount(s.players[i]),
});

// The building worth the last point that was closest at the end of a player's last turn,
// if they were one short then: { build, trades, missing: { resource: n }, turn, index }.
// `trades`: the bank trades that would have paid for it, else null with what was `missing`.
// Null if there was no place for one.
function lastPoint(states, actions, player, start) {
  const index = actions.findLastIndex((a, i) => i >= start && a.type === 'endTurn' && states[i].currentPlayerIndex === player);
  if (index < 0 || points(states[index].players[player]) !== formatOf(states[index]).points - 1) return null;
  const state = states[index], hand = state.players[player].resources;
  const able = { ...state, players: state.players.map((p, i) => (i === player ? { ...p, resources: Object.fromEntries(RESOURCES.map(r => [r, 9])) } : p)) };
  const options = ['city', 'settlement'].filter(build => legalSpots(able, build).length).map(build => ({
    build, trades: tradesFor(state, player, BUILD_COSTS[build]), turn: state.turn, index,
    missing: Object.fromEntries(Object.entries(BUILD_COSTS[build]).filter(([r, n]) => hand[r] < n).map(([r, n]) => [r, n - hand[r]])),
  }));
  return options.sort((a, b) => (a.trades ? a.trades.length : 9) - (b.trades ? b.trades.length : 9) || total(a.missing) - total(b.missing))[0] ?? null;
}

// [{ kind, ... }], in this order, each only when there is something to say:
//   end      { winner, mine, theirs, turn, index }  both players' points, and the move the winner went ahead
//            for good with (null if they were ahead from the start)
//   missed   { line, turn, index, instead, counted, again }  a turn they could have won, however many builds it took: the
//            moves (see bestWin) from where it was still there last, and what they did `instead` from there. The one
//            with the fewest moves; `again`: the others, in order
//   chance   { odds, line, gamble, was, turn, index, instead, taken }  if there was none: their best chance to win in one turn;
//            `taken`: they played it, and it did not come
//   searched { turns, unsure }  if there was none: how many of their turns were looked through, and those with
//            too many lines to be sure about
//   short    { build, missing, turn, index }  the cards the last point still needed when their last turn ended
//   missing  { resources, until, index, free, yours, bank }  no pips on these at the start, until that turn (null: never).
//            `index` is their second settlement, null if the position was set up by hand; `bank`: { paid, got }, the
//            cards they traded to the bank for these until then
//   slow     { turn, best: { player, turn }, all }  first new settlement or city (null: none), against the quickest; `all`: everyone's
//   dice     { got, expected, winner }  cards from rolls, against what their numbers bring on average, and the
//            same for the winner as { player, got, expected } (null if there is none, or it is them); `all`: everyone's
//   robber   { stolen, blocked, hexes, most, all }  cards taken, cards the robber's hex kept back, on which `hexes` as { hex, n },
//            whether nobody lost more, and what everyone lost
export function reasons(states, actions, player) {
  const start = startOf(states, actions);
  if (start < 0) return [];
  const out = [], since = states.slice(start), last = states.at(-1);

  const winner = last.winner === player ? null : last.winner;
  if (winner !== null) {
    const level = states.findLastIndex((s, i) => i >= start && points(s.players[winner]) <= points(s.players[player]));
    out.push({ kind: 'end', winner, mine: pointsOf(last, player), theirs: pointsOf(last, winner), turn: level < 0 ? null : states[level].turn, index: level < 0 ? null : level });
    const { sure, maybe, unsure, turns, wins } = missedWins(states, actions, player, start);
    if (sure) {
      const calls = wins.map(w => lastCall(states, actions, player, w)), plain = calls.reduce((a, b) => (b.line.length < a.line.length ? b : a));
      out.push({ kind: 'missed', ...plain, again: calls.filter(c => c !== plain) });
    }
    if (!sure && maybe) {
      const call = lastCall(states, actions, player, maybe), did = call.instead.map(a => JSON.stringify(a));
      out.push({ kind: 'chance', ...call, taken: call.line.length > 0 && call.line.every(a => did.includes(JSON.stringify(a))) });
    }
    if (!sure && turns) out.push({ kind: 'searched', turns, unsure });
    const { trades, missing, ...near } = lastPoint(states, actions, player, start) ?? {};
    // More than two cards away is no near miss: they were spent on something else.
    if (near.build && !trades && !wins.some(w => w.turn === near.turn) && total(missing) <= 2) out.push({ kind: 'short', ...near, missing });
  }

  const pipsAt = since.map(s => playerPips(s)[player]), waits = new Map();
  for (const r of RESOURCES.filter(r => pipsAt[0][r] === 0)) {
    const until = since[pipsAt.findIndex(p => p[r] > 0)]?.turn ?? null;
    waits.set(until, [...(waits.get(until) ?? []), r]);
  }
  const second = lastSetUp(actions) >= 0 ? -1 : actions.findIndex((a, i) => a.type === 'placeSettlement' && states[i].phase === 'setup'
    && states[i].currentPlayerIndex === player && states[i].players[player].settlements.length === 1);
  const paidFor = resources => {
    const bank = { paid: 0, got: 0 }, gave = (i, r) => states[i].players[player].resources[r] - states[i + 1].players[player].resources[r];
    actions.forEach((a, i) => {
      if (i < start || !states[i + 1] || a.type !== 'bankTrade' || a.player !== player || !resources.includes(a.receive) || playerPips(states[i])[player][a.receive] > 0) return;
      bank.paid += gave(i, a.give); bank.got++;
    });
    return bank;
  };
  for (const [until, resources] of [...waits].sort((a, b) => (b[0] ?? Infinity) - (a[0] ?? Infinity))) {
    const then = second < 0 || states[second].hidden ? null : states[second];
    const has = ({ vertex }) => VERTEX_TO_HEXES[vertex].some(h => resources.includes(TILE_TO_RESOURCE[then.board.tiles[h]]));
    out.push({
      kind: 'missing', resources, until, index: second < 0 ? null : second,
      free: then && openIntersectionPips(then).filter(has).sort((a, b) => b.pips - a.pips), yours: then && vertexPips(then.board, actions[second].vertex),
      bank: paidFor(resources),
    });
  }

  const grew = since[0].players.map((p, i) => since.find(s => size(s.players[i]) > size(p))?.turn ?? null);
  const quickest = grew.reduce((best, t, i) => (t !== null && (best === null || t < grew[best]) ? i : best), null);
  if (quickest !== null && (grew[player] === null || grew[player] > grew[quickest])) {
    out.push({ kind: 'slow', turn: grew[player], best: { player: quickest, turn: grew[quickest] }, all: grew });
  }

  let rolls = 0;
  const got = states[0].players.map(() => 0), expected = states[0].players.map(() => 0);
  const stolen = states[0].players.map(() => 0), blocked = states[0].players.map(() => 0), kept = new Map(); // hex -> cards kept from this player
  actions.forEach((a, i) => {
    const before = states[i], after = states[i + 1];
    if (i < start || !after) return;
    if (a.type === 'roll') {
      rolls++;
      expectedPerRoll(before).forEach((cards, n) => {
        got[n] += total(after.players[n].resources) - total(before.players[n].resources);
        expected[n] += total(cards);
      });
      const hex = before.robberHex;
      if (TILE_TO_RESOURCE[before.board.tiles[hex]] && before.board.numbers[hex] === after.dice?.total) {
        before.players.forEach((p, n) => {
          const there = list => list.filter(b => VERTEX_TO_HEXES[b.intersectionIndex].includes(hex)).length;
          const owed = there(p.settlements) + 2 * there(p.cities);
          blocked[n] += owed;
          if (n === player && owed) kept.set(hex, (kept.get(hex) ?? 0) + owed);
        });
      }
    }
    if (a.type === 'steal') before.players.forEach((p, n) => { if (total(after.players[n].resources) < total(p.resources)) stolen[n]++; });
  });
  const dice = n => ({ got: got[n], expected: expected[n] });
  if (rolls) out.push({ kind: 'dice', ...dice(player), winner: winner === null ? null : { player: winner, ...dice(winner) }, all: got.map((_, n) => dice(n)) });
  const lost = stolen.map((n, i) => n + blocked[i]);
  if (lost[player]) out.push({ kind: 'robber', stolen: stolen[player], blocked: blocked[player], hexes: [...kept].map(([hex, n]) => ({ hex, n })), most: lost[player] === Math.max(...lost), all: lost });
  return out;
}

// How many cards a fact cost this player, against the one who won: what the robber and the dice left them short, and what
// the bank took for a resource they had no settlement on. 0 where it is no matter of cards, or nobody has won.
const off = d => Math.round(d.got - d.expected);
export function cardCost({ kind, all, bank }, player, winner) {
  if (winner === null) return 0;
  if (kind === 'robber') return Math.max(0, all[player] - all[winner]);
  if (kind === 'dice') return off(all[player]) < 0 ? Math.max(0, off(all[winner]) - off(all[player])) : 0;
  return kind === 'missing' && bank ? bank.paid - bank.got : 0;
}

// Whether a fact set this player back, against the one who won (null: nobody yet). What did not is no reason for a
// loss: better dice than the winner's, fewer cards lost to the robber, or a resource left for a stronger corner and never paid for.
export function setBack(fact, player, winner) {
  const { kind, all, free, yours } = fact;
  if (kind === 'slow') return winner === null || all[player] === null || (all[winner] !== null && all[player] > all[winner]);
  if (kind === 'dice') return off(all[player]) < 0 && (winner === null || cardCost(fact, player, winner) > 0);
  if (kind === 'robber') return winner === null ? all[player] === Math.max(...all) : cardCost(fact, player, winner) > 0;
  if (kind === 'missing' && free?.length) return free[0].pips >= yours || fact.bank.paid > fact.bank.got;
  return true;
}
