// Moments of a game worth another look, for finding the turn that cost it. Facts
// only, no verdict: what a player could have built and did not, and what they lost.
import { legalSpots, dispatch, BUILD_COSTS } from './engine.js';
import { portRate, vpCardCount } from './gameActions.js';

const total = cards => Object.values(cards).reduce((a, b) => a + b, 0);
const canPay = (player, cost) => Object.entries(cost).every(([r, n]) => player.resources[r] >= n);

// The one or two bank trades that would have paid for it from cards it doesn't need:
// [] if the hand pays already, null if there are none. [{ give, n, get }]
export function tradesFor(state, player, cost) {
  const trades = [];
  let s = state;
  while (!canPay(s.players[player], cost)) {
    const hand = s.players[player].resources, get = Object.keys(cost).find(r => hand[r] < cost[r]);
    const give = Object.keys(hand).find(r => hand[r] - (cost[r] ?? 0) >= portRate(s, player, r));
    if (trades.length === 2 || !give) return null;
    trades.push({ give, n: portRate(s, player, give), get });
    s = dispatch(s, { type: 'bankTrade', player, give, receive: get });
    if (typeof s === 'string') return null;
  }
  return trades;
}

// The one move that would win the game for the player whose turn it is, after up to two
// trades with the bank: { build: 'army' | 'road' | 'settlement' | 'city', trades }, or null.
export function winningMove(state) {
  const player = state.currentPlayerIndex, p = state.players[player];
  if (state.winner !== null || p.victoryPoints + vpCardCount(p) < 8) return null; // Longest Road or Largest Army is two
  const wins = (s, a) => dispatch(s, { ...a, player }).winner === player; // a refused move is a string
  if (wins(state, { type: 'playKnight' })) return { build: 'army', trades: [] };
  for (const [build, type, spot] of [['settlement', 'placeSettlement', 'vertex'], ['city', 'upgradeToCity', 'vertex'], ['road', 'placeRoad', 'edge']]) {
    const trades = build === 'road' && state.roadBuilding ? [] : tradesFor(state, player, BUILD_COSTS[build]);
    if (!trades) continue;
    const paid = trades.reduce((s, t) => dispatch(s, { type: 'bankTrade', player, give: t.give, receive: t.get }), state);
    if (legalSpots(paid, build).some(at => wins(paid, { type, [spot]: at }))) return { build, trades };
  }
  return null;
}

// In order: [{ index, turn, player, kinds: [{ kind, n?, held?, trades? }] }]. `index` is the last
// point where that player could still have done something else: just before their
// turn ended, also for what happened to them after it. Kinds: 'city' or 'settlement'
// (could have been built, after these bank trades if any), 'discard' (held so many cards at the end of the turn, had so many when the 7 came, and `times` 7s took n), 'road' or 'army' (lost
// Longest Road or Largest Army). Edits of the position are no moments.
export function keyMoments(states, actions) {
  const found = new Map(), lastEnd = {}; // player → where they last ended a turn
  let lastRoll = 0;
  const note = (index, player, kind, more) => {
    const key = `${index} ${player}`;
    if (!found.has(key)) found.set(key, { index, turn: states[index].turn, player, kinds: [] });
    // Two 7s before the next turn: one loss of cards, the sum of both.
    const { kinds } = found.get(key), same = kind === 'discard' && kinds.find(k => k.kind === kind);
    if (same) { same.n += more.n; same.times += 1; } else kinds.push({ kind, ...more });
  };
  actions.forEach((a, i) => {
    const before = states[i], after = states[i + 1];
    // Changed by hand: nobody's loss, and what comes after is measured from here.
    if (a.type === 'sandbox' && ['setName', 'setColour', 'resume'].includes(a.edit.op)) return;
    if (a.type === 'sandbox') { for (const p in lastEnd) delete lastEnd[p]; lastRoll = i + 1; return; }
    if (before.phase !== 'play' || !after) return;
    const player = before.currentPlayerIndex;
    if (a.type === 'roll') lastRoll = i;
    if (a.type === 'endTurn') {
      lastEnd[player] = i;
      for (const kind of ['city', 'settlement']) {
        const trades = tradesFor(before, player, BUILD_COSTS[kind]);
        if (!trades) continue;
        const paid = trades.reduce((s, t) => dispatch(s, { type: 'bankTrade', player, give: t.give, receive: t.get }), before);
        if (legalSpots(paid, kind).length) note(i, player, kind, trades.length ? { trades } : undefined);
      }
    }
    if (a.type === 'discard') {
      const index = lastEnd[a.player] ?? lastRoll;
      note(index, a.player, 'discard', { n: total(a.cards), times: 1, held: total(states[index].players[a.player].resources), had: total(before.players[a.player].resources) });
    }
    for (const [kind, holder] of [['road', 'longestRoad'], ['army', 'largestArmy']]) {
      if (before[holder] !== null && after[holder] !== before[holder]) note(lastEnd[before[holder]] ?? lastRoll, before[holder], kind);
    }
  });
  return [...found.values()].sort((x, y) => x.index - y.index);
}

// A moment in a few signs, for the list of turns to jump to.
const MARKS = { city: () => 'could build', settlement: () => 'could build', discard: n => `−${n} 🃏`, road: () => '−🛣️', army: () => '−⚔️' };
export const momentMark = moment => [...new Set(moment.kinds.map(k => MARKS[k.kind](k.n)))].join(' ');
