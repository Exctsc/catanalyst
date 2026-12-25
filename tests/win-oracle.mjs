// Can the player whose turn it is win for certain before the turn is over? Tried the slow
// way, with nothing but the rules: every trade with the bank, every build on every spot,
// every card they hold, and a stolen card counts only if each card it could be wins; a dev
// card only when it cannot be anything but a victory point.
// With `luck` every card is the one this game really had: bought from the top of the deck,
// or stolen as its dice would have it. true, false, or null after `budget` positions.
import { dispatch } from '../src/game/engine.js';
import { EDGES, VERTICES } from '../src/game/gameRules.js';
import { vpCardCount } from '../src/game/gameActions.js';
import { formatOf } from '../src/game/format.js';

const RES = ['brick', 'wood', 'ore', 'wheat', 'sheep'];
const range = n => [...Array(n).keys()], sum = o => Object.values(o).reduce((a, b) => a + b, 0);
const TRADES = RES.flatMap(give => RES.filter(r => r !== give).map(receive => ({ type: 'bankTrade', give, receive })));
const PICKS = RES.flatMap((a, i) => RES.slice(i).map(b => ({ type: 'playYearOfPlenty', picks: [a, b] })));

const ways = (hand, n) => (hand.length === 0 ? (n === 0 ? [[]] : []) : range(Math.min(n, hand[0]) + 1).flatMap(k => ways(hand.slice(1), n - k).map(rest => [k, ...rest])));

export function oracle(state, budget = 5000, luck = false) {
  const player = state.currentPlayerIndex, seen = new Map();
  let left = budget;
  const act = (s, a) => { const n = dispatch(s, { ...a, player }); return typeof n === 'string' || n === s ? null : n; };
  // A dev card is a sure point when every card nobody has seen is one.
  const points = s => [...s.devCardDeck, ...s.players.flatMap((p, i) => (i === player ? [] : p.devCards.map(c => c.type)))].every(t => t === 'victoryPoint');
  // Points that are not Longest Road or Largest Army cost four cards or more each.
  const hopeless = s => {
    const p = s.players[player], can = t => !s.devCardPlayedThisTurn && p.devCards.some(c => c.type === t && !c.newlyBought);
    const cards = sum(p.resources) + (can('monopoly') ? Math.max(...RES.map(r => s.players.reduce((n, q, i) => n + (i === player ? 0 : q.resources[r]), 0))) : 0) + (can('yearOfPlenty') ? 2 : 0) + (can('knight') || s.robber ? 1 : 0);
    return p.victoryPoints + vpCardCount(p) + (s.longestRoad === player ? 0 : 2) + (s.largestArmy === player ? 0 : 2) + Math.floor(cards / (luck || points(s) ? 3 : 4)) < formatOf(s).points;
  };
  const sure = s => {
    if (s.winner !== null) return s.winner === player;
    if (left <= 0 || hopeless(s)) return false;
    const p = s.players[player];
    const key = JSON.stringify([p.resources, p.roads.map(r => r.edgeIndex).sort(), p.settlements.map(b => b.intersectionIndex).sort(), p.cities.map(b => b.intersectionIndex).sort(), s.robber, s.roadBuilding, s.devCardPlayedThisTurn, s.longestRoad, s.largestArmy, s.bank, s.devCardDeck.length]);
    if (seen.has(key)) return seen.get(key);
    seen.set(key, false);
    left--;
    let result;
    if (s.robber?.stage === 'discard') result = s.robber.pending.join() === String(player) && ways(RES.map(r => p.resources[r]), s.robber.required[player]).some(out => { const n = act(s, { type: 'discard', cards: Object.fromEntries(RES.map((r, i) => [r, out[i]])) }); return n && sure(n); });
    else if (s.robber?.stage === 'move') result = range(19).some(hex => { const n = act(s, { type: 'moveRobber', hex }); return n && sure(n); });
    else if (s.robber?.stage === 'steal') {
      result = s.robber.candidates.some(victim => {
        const n = act(s, { type: 'steal', victim }), theirs = s.players[victim].resources;
        if (luck) return sure(n);
        return RES.filter(r => theirs[r] > 0).every(r => sure({ ...n, players: s.players.map((q, i) => (i === player ? { ...q, resources: { ...q.resources, [r]: q.resources[r] + 1 } } : i === victim ? { ...q, resources: { ...theirs, [r]: theirs[r] - 1 } } : q)) }));
      });
    } else {
      const moves = [
        { type: 'playKnight' }, { type: 'playRoadBuilding' }, ...RES.map(resource => ({ type: 'playMonopoly', resource })), ...PICKS,
        ...p.settlements.map(b => ({ type: 'upgradeToCity', vertex: b.intersectionIndex })),
        ...range(VERTICES.length).map(vertex => ({ type: 'placeSettlement', vertex })),
        ...range(EDGES.length).map(edge => ({ type: 'placeRoad', edge })), ...TRADES, ...(luck || points(s) ? [{ type: 'buyDevCard' }] : []),
      ];
      result = moves.some(a => { const n = act(s, a); return n && sure(n); });
    }
    seen.set(key, result);
    return result;
  };
  const result = sure(state);
  return result || left > 0 ? result : null;
}
