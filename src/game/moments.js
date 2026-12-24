// Moments of a game worth another look, for finding the turn that cost it. Facts
// only, no verdict: what a player could have built and did not, and what they lost.
import { legalSpots, BUILD_COSTS } from './engine.js';

const total = cards => Object.values(cards).reduce((a, b) => a + b, 0);
const canPay = (player, cost) => Object.entries(cost).every(([r, n]) => player.resources[r] >= n);

// In order: [{ index, turn, player, kinds: [{ kind, n?, held? }] }]. `index` is the last
// point where that player could still have done something else: just before their
// turn ended, also for what happened to them after it. Kinds: 'city' or 'settlement'
// (could have been built), 'discard' (held so many cards, and a 7 took n), 'road' or 'army' (lost
// Longest Road or Largest Army).
export function keyMoments(states, actions) {
  const found = new Map(), lastEnd = {}; // player → where they last ended a turn
  let lastRoll = 0;
  const note = (index, player, kind, more) => {
    const key = `${index} ${player}`;
    if (!found.has(key)) found.set(key, { index, turn: states[index].turn, player, kinds: [] });
    found.get(key).kinds.push({ kind, ...more });
  };
  actions.forEach((a, i) => {
    const before = states[i], after = states[i + 1];
    if (before.phase !== 'play' || !after) return;
    const player = before.currentPlayerIndex;
    if (a.type === 'roll') lastRoll = i;
    if (a.type === 'endTurn') {
      lastEnd[player] = i;
      for (const kind of ['city', 'settlement']) {
        if (canPay(before.players[player], BUILD_COSTS[kind]) && legalSpots(before, kind).length) note(i, player, kind);
      }
    }
    if (a.type === 'discard') {
      const index = lastEnd[a.player] ?? lastRoll;
      note(index, a.player, 'discard', { n: total(a.cards), held: total(states[index].players[a.player].resources) });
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
