// Moments of a game worth another look, for finding the turn that cost it. Facts
// only, no verdict: what a player could have built and did not, and what they lost.
import { legalSpots, dispatch, BUILD_COSTS } from './engine.js';
import { portRate } from './gameActions.js';
import { formatOf } from './format.js';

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

// Where a player could have built a 'city' or a 'settlement' there, had they the cards for it: [{ vertex }].
export function couldBuild(state, player, build) {
  const able = { ...state, currentPlayerIndex: player, players: state.players.map((p, i) => (i === player ? { ...p, resources: Object.fromEntries(Object.keys(p.resources).map(r => [r, 9])) } : p)) };
  return legalSpots(able, build).map(vertex => ({ vertex }));
}

// Whether they could have got down to a hand that a 7 leaves alone that turn, by building or trading with the bank.
export function canGetUnder(state, player) {
  const seen = new Set(), { hand: most } = formatOf(state);
  const go = s => {
    const p = s.players[player], hand = p.resources, key = Object.values(hand).join();
    if (total(hand) <= most || s.winner !== null) return true;
    if (seen.has(key)) return false;
    seen.add(key);
    const next = [
      ...['city', 'settlement', 'road'].flatMap(kind => legalSpots(s, kind).slice(0, 1).map(at => ({ type: { city: 'upgradeToCity', settlement: 'placeSettlement', road: 'placeRoad' }[kind], player, [kind === 'road' ? 'edge' : 'vertex']: at }))),
      { type: 'buyDevCard', player },
      // Trading for anything makes the hand smaller; what they get only matters for a build after it.
      ...Object.keys(hand).filter(r => hand[r] >= portRate(s, player, r)).flatMap(give => Object.keys(hand).filter(r => r !== give).map(receive => ({ type: 'bankTrade', player, give, receive }))),
    ];
    return next.some(a => { const after = dispatch(s, a); return typeof after !== 'string' && after !== s && go(after); });
  };
  return go(state);
}

// The moments worth a player's time: a lost hand only if they kept too many cards though they could
// have got under that. Cards that came after their turn were nobody's mistake.
export const worthALook = (moments, states) => moments.flatMap(m => {
  const kinds = m.kinds.filter(k => k.kind !== 'discard' || (k.held > formatOf(states[m.index]).hand && canGetUnder(states[m.index], m.player)));
  return kinds.length ? [{ ...m, kinds }] : [];
});

// In order: [{ index, turn, player, kinds: [{ kind, n?, held?, trades? }] }]. `index` is the last
// point where that player could still have done something else: just before their
// turn ended, also for what happened to them after it. Kinds: 'city' or 'settlement'
// (could have been built, after these bank trades if any), 'discard' (held so many cards at the end of the turn, had so many when the 7 came, and `times` 7s took n), 'road' or 'army' (lost
// Longest Road or Largest Army on turn `on`, `to` a player or null). Edits of the position are no moments.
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
      if (before[holder] !== null && after[holder] !== before[holder]) note(lastEnd[before[holder]] ?? lastRoll, before[holder], kind, { to: after[holder], on: before.turn });
    }
  });
  return [...found.values()].sort((x, y) => x.index - y.index);
}

// Each kind of moment in a few words.
export const SAYS = { city: 'a city was possible', settlement: 'a settlement was possible', discard: 'half a hand lost to a 7', road: 'Longest Road lost', army: 'Largest Army lost' };
