// Could the player whose turn it is win before this turn is over? Looks at every way to
// spend the hand: trades with the bank, any number of builds, a dev card they hold.
// What depends on luck (a card drawn or stolen) is a chance, never a win. Trades with
// other players are left out: nobody can know who would have said yes.
import { dispatch } from './engine.js';
import { EDGES, VERTICES, VERTEX_ADJACENCY, HEX_TO_VERTICES } from './gameRules.js';
import { longestRoadLength, roadHolder, vpCardCount, portRate, PIECE_LIMITS } from './gameActions.js';
import { vertexPips } from './analysis.js';

const RES = ['brick', 'wood', 'ore', 'wheat', 'sheep'];
const COST = { road: [1, 1, 0, 0, 0], settlement: [1, 1, 0, 1, 1], city: [0, 0, 3, 2, 0], card: [0, 0, 1, 1, 1] };
const EDGES_AT = VERTICES.map((_, v) => EDGES.flatMap((e, i) => (e.includes(v) ? [i] : [])));
const total = list => list.reduce((a, b) => a + b, 0);
const TOO_MANY = Symbol('too many lines');

// Can this hand pay all of it, trading what is left over at these rates?
function pays(hand, cost, rates) {
  let short = 0, trades = 0;
  for (let r = 0; r < 5; r++) {
    const d = hand[r] - cost[r];
    if (d < 0) short -= d; else trades += Math.floor(d / rates[r]);
  }
  return trades >= short;
}

// Every hand left after paying `cost`, with the trades made just for it: [{ hand, bank, trades }].
// Trading only when a build needs it loses nothing: a port can only make it cheaper later.
function payments(hand, bank, cost, rates, trades = []) {
  const get = hand.findIndex((n, r) => n < cost[r]);
  if (get < 0) return [{ hand: hand.map((n, r) => n - cost[r]), bank: bank.map((n, r) => n + cost[r]), trades }];
  if (bank[get] < 1) return [];
  const out = new Map();
  for (let give = 0; give < 5; give++) {
    if (hand[give] - cost[give] < rates[give]) continue;
    const paid = payments(hand.map((n, r) => (r === give ? n - rates[r] : r === get ? n + 1 : n)), bank.map((n, r) => (r === give ? n + rates[r] : r === get ? n - 1 : n)), cost, rates, [...trades, [give, get]]);
    for (const p of paid) if (!out.has(p.hand.join())) out.set(p.hand.join(), p);
  }
  return [...out.values()];
}

// The chance that `n` cards out of `all`, `good` of them good, hold at least `need` good ones.
function atLeast(need, n, good, all) {
  const choose = (a, b) => { let c = b < 0 || b > a ? 0 : 1; for (let i = 0; i < b && c; i++) c = c * (a - i) / (i + 1); return c; };
  let odds = 0;
  for (let k = need; k <= Math.min(n, good); k++) odds += choose(good, k) * choose(all - good, n - k) / choose(all, n);
  return odds;
}

function searcher(state, limit) {
  const me = state.currentPlayerIndex, player = state.players[me], others = state.players;
  const owner = new Int8Array(VERTICES.length).fill(-1), taken = new Uint8Array(EDGES.length);
  state.players.forEach((p, i) => {
    for (const b of [...p.settlements, ...p.cities]) owner[b.intersectionIndex] = i;
    for (const r of p.roads) taken[r.edgeIndex] = 1;
  });
  const hidden = vpCardCount(player), portAt = new Map(state.board.ports.flatMap(p => p.vertices.map(v => [v, p.type])));
  let left = limit;

  const start = {
    hand: RES.map(r => player.resources[r]), bank: RES.map(r => state.bank[r]), roads: player.roads.map(r => r.edgeIndex).sort((a, b) => a - b),
    spots: player.settlements.map(b => b.intersectionIndex).sort((a, b) => a - b), cities: player.cities.map(b => b.intersectionIndex),
    lengths: others.map((_, i) => longestRoadLength(state, i)), holder: state.longestRoad, army: state.largestArmy, free: state.roadBuilding?.remaining ?? 0,
    rates: RES.map(r => portRate(state, me, r)), steps: 0, from: null, acts: [],
  };
  const points = n => n.spots.length + 2 * n.cities.length + (n.holder === me ? 2 : 0) + (n.army === me ? 2 : 0) + hidden;
  const empty = (n, v) => owner[v] < 0 && !n.spots.includes(v); // a city stands on one of theirs already in `owner` or `cities`
  const open = (n, v) => empty(n, v) && !n.cities.includes(v) && VERTEX_ADJACENCY[v].every(a => empty(n, a) && !n.cities.includes(a));
  const passable = (n, v) => owner[v] < 0 || owner[v] === me;
  const free = (n, e) => !taken[e] && !n.roads.includes(e);

  // The fewest new roads to a corner where a settlement can go.
  function roadsToSpot(n) {
    const far = new Map();
    let ring = [...new Set(n.roads.flatMap(e => EDGES[e]))];
    for (const v of ring) { far.set(v, 0); if (open(n, v)) return 0; }
    // A building of theirs without a road, in a position set up by hand, can start one too.
    for (const v of [...n.spots, ...n.cities]) if (!far.has(v)) { far.set(v, 0); ring.push(v); }
    for (let d = 1; ring.length; d++) {
      const nextRing = [];
      for (const v of ring) if (passable(n, v)) for (const e of EDGES_AT[v]) {
        if (!free(n, e)) continue;
        const w = EDGES[e][0] === v ? EDGES[e][1] : EDGES[e][0];
        if (far.has(w)) continue;
        far.set(w, d);
        if (open(n, w)) return d;
        nextRing.push(w);
      }
      ring = nextRing;
    }
    return Infinity;
  }

  // Whether ten points are still possible from here at all, counting generously. `cards`:
  // with dev cards that turn out to be points.
  function hope(n, rolled, cards) {
    const need = 10 - points(n);
    if (need <= 0) return true;
    const far = rolled ? roadsToSpot(n) : Infinity, cheap = n.rates.map(() => 2);
    const their = Math.max(0, ...n.lengths.filter((_, i) => i !== me)), goal = Math.max(5, their + 1) - n.roads.length;
    for (const way of n.holder === me ? [0] : [0, 1]) {
      const rest = Math.max(0, need - 2 * way);
      for (let c = 0; c <= (rolled ? Math.min(rest, PIECE_LIMITS.cities - n.cities.length) : 0); c++) for (let d = 0; d <= (cards && rolled ? rest - c : 0); d++) {
        const s = rest - c - d;
        if ((s && far === Infinity) || c > n.spots.length + s) continue;
        // A settlement can also cut the longest road of someone else.
        const roads = Math.max(way ? (s ? 5 - n.roads.length : Math.max(1, goal)) : 0, s ? far : 0);
        if (n.roads.length + roads > PIECE_LIMITS.roads) continue;
        const paid = Math.max(0, roads - n.free);
        if (paid && !rolled) continue;
        if (pays(n.hand, COST.road.map((x, r) => x * paid + COST.settlement[r] * s + COST.city[r] * c + COST.card[r] * d), s ? cheap : n.rates)) return true;
      }
    }
    return false;
  }

  const asPlayers = n => state.players.map((p, i) => (i === me ? { roads: n.roads.map(edgeIndex => ({ edgeIndex })), settlements: n.spots.map(intersectionIndex => ({ intersectionIndex })), cities: n.cities.map(intersectionIndex => ({ intersectionIndex })) } : p));
  const step = (n, more, acts) => ({ ...n, ...more, steps: n.steps + acts.length, from: n, acts });
  const swap = ([give, get]) => ({ type: 'bankTrade', player: me, give: RES[give], receive: RES[get] });

  function built(n, kind, act, more, unpaid) {
    const paid = unpaid ? [{ hand: n.hand, bank: n.bank, trades: [] }] : payments(n.hand, n.bank, COST[kind], n.rates);
    return paid.map(({ hand, bank, trades }) => step(n, { ...more, hand, bank }, [...trades.map(swap), { ...act, player: me }]));
  }

  function* nexts(n, rolled) {
    if (rolled && n.cities.length < PIECE_LIMITS.cities && n.spots.length) {
      // For the win it does not matter which one; the best corner is the one a player would pick.
      const vertex = n.spots.reduce((a, b) => (vertexPips(state.board, b) > vertexPips(state.board, a) ? b : a));
      yield* built(n, 'city', { type: 'upgradeToCity', vertex }, { spots: n.spots.filter(v => v !== vertex), cities: [...n.cities, vertex] });
    }
    if (rolled && n.spots.length < PIECE_LIMITS.settlements) {
      for (const vertex of new Set(n.roads.flatMap(e => EDGES[e]))) {
        if (!open(n, vertex)) continue;
        const spots = [...n.spots, vertex].sort((a, b) => a - b), here = { ...n, spots };
        const lengths = n.lengths.map((l, i) => (i !== me && others[i].roads.some(r => EDGES[r.edgeIndex].includes(vertex)) ? longestRoadLength({ players: asPlayers(here) }, i) : l));
        const port = portAt.get(vertex), rates = port ? n.rates.map((rate, r) => (port === RES[r] ? 2 : port === 'generic' ? Math.min(rate, 3) : rate)) : n.rates;
        yield* built(n, 'settlement', { type: 'placeSettlement', vertex }, { spots, lengths, rates, holder: roadHolder(lengths, n.holder) });
      }
    }
    if ((rolled || n.free) && n.roads.length < PIECE_LIMITS.roads) {
      const ends = new Set([...n.roads.flatMap(e => EDGES[e]).filter(v => passable(n, v)), ...n.spots, ...n.cities]);
      for (const edge of new Set([...ends].flatMap(v => EDGES_AT[v]))) {
        if (!free(n, edge)) continue;
        const roads = [...n.roads, edge].sort((a, b) => a - b), length = longestRoadLength({ players: asPlayers({ ...n, roads }) }, me);
        const lengths = n.lengths.map((l, i) => (i === me ? length : l));
        yield* built(n, 'road', { type: 'placeRoad', edge }, { roads, lengths, holder: roadHolder(lengths, n.holder), free: Math.max(0, n.free - 1) }, n.free > 0);
      }
    }
    // The bank can run out of what Year of Plenty should bring until something is paid back.
    if (n.late) yield* plenty(n);
  }

  function* plenty(n) {
    for (let a = 0; a < 5; a++) for (let b = a; b < 5; b++) {
      const hand = [...n.hand], bank = [...n.bank];
      for (const r of [a, b]) if (bank[r] > 0) { bank[r]--; hand[r]++; }
      yield step(n, { hand, bank, late: false }, [{ type: 'playYearOfPlenty', player: me, picks: [RES[a], RES[b]] }]);
    }
  }

  const lineTo = n => (n.from ? [...lineTo(n.from), ...n.acts] : []);

  // The win with the fewest presses from any of these positions, null if there is none, or
  // TOO_MANY. `each` sees every position on the way.
  function shortest(starts, rolled, each) {
    const waiting = [], seen = new Set();
    const add = n => { if (each || hope(n, rolled, false) || n.late) (waiting[n.steps] ??= []).push(n); };
    starts.forEach(add);
    for (let d = 0; d < waiting.length; d++) for (const n of waiting[d] ?? []) {
      if (points(n) >= 10) return n;
      const key = `${n.hand}|${n.roads}|${n.spots}|${n.cities}|${n.free}|${n.holder}|${n.late}|${n.bank.map(b => Math.min(b, 6))}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (left-- <= 0) return TOO_MANY;
      each?.(n);
      for (const m of nexts(n, rolled)) if (!each || hope(m, rolled, true)) add(m);
    }
    return null;
  }

  return { me, player, start, points, step, shortest, plenty, lineTo, hope };
}

// null: no way to win this turn, all of them looked at. Otherwise
//   { odds: 1, line }                   a sure win: the moves, in order. `counted`: { resource, n } if it
//                                       takes a Monopoly on cards only a player who counted would know of
//   { odds: 0 to 1, line, gamble, was } a chance: the moves, and what has to come. `gamble` is
//                                       { kind: 'card', n } dev cards bought, or { kind: 'steal', victim, cards }.
//                                       `was`: whether it would have come, with the real luck of this game
//   { odds: null }                      not sure: too many lines to look at them all
// `real`: with the luck this game really had, so a chance counts only if it would have come.
export function bestWin(state, { limit = 6000, real = false } = {}) {
  if (state.phase !== 'play' || state.winner !== null || state.hidden) return null;
  const find = searcher(state, limit), { me, player, start, points, step } = find;
  const rolled = state.dice !== null, playable = t => !state.devCardPlayedThisTurn && !state.roadBuilding && !state.robber && player.devCards.some(c => c.type === t && !c.newlyBought);
  const held = total(start.hand);
  // Nothing that costs four cards or more, and no award, brings it to ten.
  if (points(start) + 2 * (start.holder !== me) + 2 * (start.army !== me) + Math.floor((held + 20) / 3) < 10) return null;
  const play = line => { const end = line.reduce((s, a) => (typeof s === 'string' ? s : dispatch(s, a)), state); return typeof end !== 'string' && end.winner === me; };
  let unsure = false;
  const done = (win, more) => (play(win) ? { odds: 1, line: win, ...more } : (unsure = true, null)); // the rules have the last word

  // Own cards to throw away first, once everyone else has: every way to do it.
  if (state.robber?.stage === 'discard') {
    if (state.robber.pending.join() !== String(me)) return null;
    const move = moveTo(state, robberSpots(state, me), me);
    const starts = discards(start.hand, state.robber.required[me]).map(out => step(start, { hand: start.hand.map((n, r) => n - out[r]), bank: start.bank.map((n, r) => n + out[r]) }, [{ type: 'discard', player: me, cards: Object.fromEntries(RES.map((r, i) => [r, out[i]]).filter(([, n]) => n)) }, ...move]));
    const win = find.shortest(starts, true);
    return win && (win === TOO_MANY ? { odds: null } : done(find.lineTo(win)) ?? { odds: null });
  }

  // The robber to move, now or after a knight.
  const robber = playable('knight') || state.robber ? (() => {
    const knight = !state.robber, played = player.knightsPlayed + (knight ? 1 : 0), best = Math.max(0, ...state.players.filter((_, i) => i !== me).map(p => p.knightsPlayed));
    const army = !knight ? start.army : start.army === me || (played >= 3 && (start.army === null ? played > best : played > state.players[start.army].knightsPlayed)) ? me : start.army;
    return { knight, base: step(start, { army }, knight ? [{ type: 'playKnight', player: me }] : []) };
  })() : null;
  const spots = robber ? robberSpots(state, me) : null;

  const starts = state.robber ? [] : [start];
  if (playable('roadBuilding')) starts.push(step(start, { free: 2 }, [{ type: 'playRoadBuilding', player: me }]));
  if (rolled && playable('yearOfPlenty')) {
    if (start.bank.some(n => n < 2)) starts.push({ ...start, late: true });
    else starts.push(...find.plenty(start));
  }
  if (robber) {
    const after = points(robber.base) >= 10 ? robber.base : robber.base.army === me || state.robber ? step(robber.base, {}, moveTo(state, spots, me)) : null;
    if (after && (rolled || points(after) >= 10)) starts.push(after);
  }
  const win = find.shortest(starts, rolled);
  if (win && win !== TOO_MANY) { const sure = done(find.lineTo(win)); if (sure) return sure; }
  if (win === TOO_MANY) unsure = true;

  if (rolled && playable('monopoly')) {
    const taken = RES.map(r => total(state.players.map((p, i) => (i === me ? 0 : p.resources[r]))));
    const w = find.shortest(RES.flatMap((r, i) => (taken[i] ? [step(start, { hand: start.hand.map((n, k) => (k === i ? n + taken[k] : n)) }, [{ type: 'playMonopoly', player: me, resource: r }])] : [])), rolled);
    if (w && w !== TOO_MANY) { const line = find.lineTo(w), sure = done(line, { counted: { resource: line[0].resource, n: taken[RES.indexOf(line[0].resource)] } }); if (sure) return sure; }
    if (w === TOO_MANY) unsure = true;
  }

  // No sure win. The best chance: a stolen card, or dev cards.
  let chance = null;
  const better = c => { if (c.odds > (chance?.odds ?? 0) + 1e-9) chance = c; };
  if (robber && rolled) {
    const with1 = RES.map((_, r) => {
      if (![...spots.values()].some(({ victim }) => victim !== null && state.players[victim].resources[RES[r]] > 0)) return null;
      const w = find.shortest([step(robber.base, { hand: robber.base.hand.map((n, k) => (k === r ? n + 1 : n)), bank: robber.base.bank }, [])], true);
      if (w === TOO_MANY) unsure = true;
      return w === TOO_MANY ? null : w;
    });
    for (const [victim, { hex }] of spots) {
      if (victim === null) continue;
      const hand = RES.map(r => state.players[victim].resources[r]), good = RES.flatMap((_, r) => (hand[r] && with1[r] ? [r] : []));
      if (real) { if (good.includes(stolenFrom(state, robber.knight, hex, victim, me))) return { odds: 1, real }; continue; }
      if (!good.length) continue;
      // Whichever card wins: the line goes on with the one it really is. Else with the likeliest.
      const sure = total(good.map(r => hand[r])) === total(hand), likely = sure ? stolenFrom(state, robber.knight, hex, victim, me) : good.reduce((a, b) => (hand[b] > hand[a] ? b : a));
      const move = state.robber?.stage === 'steal' ? [] : [{ type: 'moveRobber', player: me, hex }];
      const line = [...find.lineTo(robber.base), ...move, { type: 'steal', player: me, victim }, ...find.lineTo(with1[likely]).slice(find.lineTo(robber.base).length)];
      better({ odds: sure ? 1 : total(good.map(r => hand[r])) / total(hand), line, gamble: { kind: 'steal', victim, cards: good.map(r => RES[r]), card: RES[likely] } });
    }
    if (chance?.odds === 1) return play(chance.line) ? chance : { odds: null };
  }
  if (rolled && !state.robber && !state.roadBuilding && state.devCardDeck.length) {
    const unseen = [...state.devCardDeck, ...state.players.flatMap((p, i) => (i === me ? [] : p.devCards.map(c => c.type)))], good = unseen.filter(t => t === 'victoryPoint').length;
    const w = good ? find.shortest(starts, true, n => {
      const need = 10 - points(n);
      let most = 0;
      while (most < state.devCardDeck.length && pays(n.hand, COST.card.map(x => x * (most + 1)), n.rates)) most++;
      if (most < need || n.free) return;
      if (real) { if (state.devCardDeck.slice(-most).filter(t => t === 'victoryPoint').length >= need) chance = { odds: 1, real }; return; }
      const odds = atLeast(need, most, good, unseen.length);
      if (odds <= (chance?.odds ?? 0) + 1e-9) return;
      const [paid] = payments(n.hand, n.bank, COST.card.map(x => x * most), n.rates);
      if (paid) better({ odds, line: [...find.lineTo(n), ...paid.trades.map(([give, get]) => ({ type: 'bankTrade', player: me, give: RES[give], receive: RES[get] })), ...Array(most).fill({ type: 'buyDevCard', player: me })], gamble: { kind: 'card', n: most, need } });
    }) : null;
    if (w === TOO_MANY) unsure = true;
  }
  if (real && chance) return chance;
  if (unsure) return { odds: null };
  return chance && { ...chance, was: wins(state, chance.line, me) };
}

// The kind of card (its place in RES) this game's own luck takes from `victim`.
function stolenFrom(state, knight, hex, victim, me) {
  const moves = [...(knight ? [{ type: 'playKnight', player: me }] : []), ...(state.robber?.stage === 'steal' ? [] : [{ type: 'moveRobber', player: me, hex }]), { type: 'steal', player: me, victim }];
  const after = moves.reduce((s, a) => (typeof s === 'string' ? s : dispatch(s, a)), state);
  return typeof after === 'string' ? -1 : RES.findIndex(r => after.players[victim].resources[r] < state.players[victim].resources[r]);
}

// Whether the line wins on this game's own luck. It stops at the win: a second dev card may be too many.
function wins(state, line, me) {
  let s = state;
  for (const a of line) {
    s = dispatch(s, a);
    if (typeof s === 'string') return false;
    if (s.winner === me) return true;
  }
  return false;
}

// Every way to throw away `n` cards.
function discards(hand, n, r = 0) {
  if (r === 5) return n === 0 ? [[]] : [];
  const out = [];
  for (let k = 0; k <= Math.min(n, hand[r]); k++) for (const rest of discards(hand, n - k, r + 1)) out.push([k, ...rest]);
  return out;
}

// Who can be robbed, and from where: victim → { victim, hex }; null for a hex with nobody to rob.
function robberSpots(state, me) {
  const spots = new Map();
  if (state.robber?.stage === 'steal') { for (const victim of state.robber.candidates) spots.set(victim, { victim, hex: state.robberHex }); return spots; }
  HEX_TO_VERTICES.forEach((around, hex) => {
    if (hex === state.robberHex) return;
    const there = state.players.flatMap((p, i) => (i !== me && total(Object.values(p.resources)) && [...p.settlements, ...p.cities].some(b => around.includes(b.intersectionIndex)) ? [i] : []));
    if (!there.length && !spots.has(null)) spots.set(null, { victim: null, hex });
    for (const victim of there) if (!spots.has(victim)) spots.set(victim, { victim, hex });
  });
  return spots;
}

// The robber out of the way, for a win that doesn't need it: on the player with the most points.
function moveTo(state, spots, me) {
  const most = [...spots.values()].sort((a, b) => (b.victim === null ? -1 : state.players[b.victim].victoryPoints) - (a.victim === null ? -1 : state.players[a.victim].victoryPoints))[0];
  return [
    ...(state.robber?.stage === 'steal' ? [] : [{ type: 'moveRobber', player: me, hex: most.hex }]),
    ...(most.victim === null ? [] : [{ type: 'steal', player: me, victim: most.victim }]),
  ];
}

// Moves after which a player holds cards they did not have, or may do what they could not:
// only there can a win appear, for it can be put off but not come from nothing.
const NEWS = ['roll', 'discard', 'steal', 'moveRobber', 'buyDevCard', 'acceptTrade', 'sandbox'];

// All of one player's turns: { sure, maybe, unsure, turns, again }. `sure`: the first turn they could
// have won, as bestWin says it plus { index, turn }; `again`: the later turns they could have too;
// `maybe`: if there was none, their best chance; `unsure`: turns with too many lines to be sure about.
export function missedWins(states, actions, player, from = 0) {
  const out = { sure: null, maybe: null, unsure: [], turns: 0, again: [] };
  let turn = -1, seen = false;
  states.forEach((s, i) => {
    if (i < from || i >= actions.length || s.phase !== 'play' || s.currentPlayerIndex !== player || s.winner !== null) return;
    const starts = i === from || states[i - 1].phase !== 'play' || states[i - 1].currentPlayerIndex !== player || actions[i - 1].type === 'endTurn';
    if (starts) { out.turns++; seen = false; turn = s.turn; }
    if (seen || !(starts || NEWS.includes(actions[i - 1].type)) ) return;
    // Everyone else throws away first, as they really did: it changes nothing for this player.
    const others = s.robber?.stage === 'discard' && s.robber.pending.includes(player) ? s.robber.pending.filter(p => p !== player).map(p => actions.find((a, k) => k >= i && a.type === 'discard' && a.player === p)) : [];
    if (others.includes(undefined)) return;
    const win = bestWin(others.reduce((x, a) => dispatch(x, a), s));
    if (!win) return;
    if (others.length && win.line) win.line = [...others, ...win.line];
    if (win.odds === null) { if (!out.unsure.includes(turn)) out.unsure.push(turn); return; }
    if (win.odds < 1) { if (win.odds > (out.maybe?.odds ?? 0)) out.maybe = { ...win, index: i, turn }; return; }
    seen = true;
    if (out.sure) out.again.push(turn); else out.sure = { ...win, index: i, turn };
  });
  return out;
}
