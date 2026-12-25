// Could the player whose turn it is win before this turn is over? Looks at every way to
// spend the hand: trades with the bank, any number of builds, a dev card they hold.
// What depends on luck (a card drawn or stolen) is a chance, never a win. Trades with
// other players are left out: nobody can know who would have said yes.
import { dispatch } from './engine.js';
import { EDGES, VERTICES, VERTEX_ADJACENCY, HEX_TO_VERTICES } from './gameRules.js';
import { longestRoadLength, roadHolder, vpCardCount, portRate, robberHexes, PIECE_LIMITS } from './gameActions.js';
import { formatOf } from './format.js';
import { vertexPips } from './analysis.js';

const RES = ['brick', 'wood', 'ore', 'wheat', 'sheep'];
const COST = { road: [1, 1, 0, 0, 0], settlement: [1, 1, 0, 1, 1], city: [0, 0, 3, 2, 0], card: [0, 0, 1, 1, 1] };
const EDGES_AT = VERTICES.map((_, v) => EDGES.flatMap((e, i) => (e.includes(v) ? [i] : [])));
const total = list => list.reduce((a, b) => a + b, 0);
const TOO_MANY = Symbol('too many lines');

// Can this hand pay all of it, trading what is left over at these rates? `wild`: cards that may be anything.
// The number of trades it takes, Infinity if they are not enough.
function tradesNeeded(hand, cost, rates, wild = 0) {
  let short = -wild, trades = 0;
  for (let r = 0; r < 5; r++) {
    const d = hand[r] - cost[r];
    if (d < 0) short -= d; else trades += Math.floor(d / rates[r]);
  }
  return trades >= short ? Math.max(0, short) : Infinity;
}

// Every hand left after paying `cost`, with the trades made just for it: [{ hand, bank, trades, picks }].
// Trading only when a build needs it loses nothing: a port can only make it cheaper later. So
// it is with `wild` cards still to pick (Year of Plenty): each is picked when something needs it.
function payments(hand, bank, cost, rates, wild = 0, trades = [], picks = []) {
  const get = hand.findIndex((n, r) => n < cost[r]);
  if (get < 0) return [{ hand: hand.map((n, r) => n - cost[r]), bank: bank.map((n, r) => n + cost[r]), trades, picks }];
  if (bank[get] < 1) return [];
  const out = new Map(), key = p => `${p.hand}|${p.picks.length}`;
  const go = (give, rate) => {
    const paid = payments(hand.map((n, r) => (r === get ? n + 1 : r === give ? n - rate : n)), bank.map((n, r) => (r === get ? n - 1 : r === give ? n + rate : n)), cost, rates, give < 0 ? wild - 1 : wild, give < 0 ? trades : [...trades, [give, get]], give < 0 ? [...picks, get] : picks);
    for (const p of paid) if (!out.has(key(p))) out.set(key(p), p);
  };
  if (wild) go(-1, 0);
  for (let give = 0; give < 5; give++) if (hand[give] - cost[give] >= rates[give]) go(give, rates[give]);
  return [...out.values()];
}

// The chance that `n` cards out of `all`, `good` of them good, hold at least `need` good ones.
function atLeast(need, n, good, all) {
  const choose = (a, b) => { let c = b < 0 || b > a ? 0 : 1; for (let i = 0; i < b && c; i++) c = c * (a - i) / (i + 1); return c; };
  let odds = 0;
  for (let k = need; k <= Math.min(n, good); k++) odds += choose(good, k) * choose(all - good, n - k) / choose(all, n);
  return odds;
}

function searcher(state, limit, work = null) {
  const me = state.currentPlayerIndex, player = state.players[me], others = state.players, goal = formatOf(state).points;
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
    rates: RES.map(r => portRate(state, me, r)), wild: 0, picks: [], steps: 0, from: null, acts: [],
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

  const their = new Uint8Array(VERTICES.length).map((_, v) => (owner[v] >= 0 && owner[v] !== me ? 1 : 0)); // no road goes on through these
  const own = new Uint8Array(EDGES.length), used = new Uint8Array(EDGES.length);

  // The longest road made of these edges.
  function longest(roads) {
    own.fill(0);
    for (const e of roads) own[e] = 1;
    const walk = v => {
      let best = 0;
      for (const e of EDGES_AT[v]) {
        if (!own[e] || used[e]) continue;
        const w = EDGES[e][0] === v ? EDGES[e][1] : EDGES[e][0];
        used[e] = 1;
        best = Math.max(best, 1 + (their[w] ? 0 : walk(w)));
        used[e] = 0;
      }
      return best;
    };
    let best = 0;
    for (const v of new Set(roads.flatMap(e => EDGES[e]))) best = Math.max(best, walk(v));
    return best;
  }

  // The fewest new roads that could give them a road of `goal`, from nine on just nine: the
  // way over their own roads and free edges that needs the fewest. One road saves one at most.
  const fewest = new Map();
  function roadsForLength(n, goal) {
    const key = `${goal}|${n.roads}`;
    if (fewest.has(key)) return fewest.get(key);
    let before = n.from;
    while (before && before.roads === n.roads) before = before.from;
    let roads = Math.max(0, goal - n.roads.length, before ? roadsForLength(before, goal) - (n.roads.length - before.roads.length) : 0), steps = 0;
    own.fill(0);
    for (const e of n.roads) own[e] = 1;
    const walk = (v, length, spare) => {
      if (length >= goal) return true;
      if (their[v] && length) return false;
      if (steps++ > 20000) return true; // too tangled: as if it could be done
      for (const e of EDGES_AT[v]) {
        if (used[e] || (!own[e] && (taken[e] || !spare))) continue;
        used[e] = 1;
        const found = walk(EDGES[e][0] === v ? EDGES[e][1] : EDGES[e][0], length + 1, own[e] ? spare : spare - 1);
        used[e] = 0;
        if (found) return true;
      }
      return false;
    };
    while (roads < 9 && !VERTICES.some((_, v) => walk(v, 0, roads))) roads++;
    fewest.set(key, roads);
    return roads;
  }

  // The fewest presses that could still make enough points from here, counting generously: Infinity
  // when there is no hope. `cards`: with dev cards that turn out to be points.
  function toGo(n, rolled, cards) {
    const need = goal - points(n);
    // With a card they hold for next turn, the most it could add.
    if (n.made) { const [next, ...more] = ends(n, true); return 1 + toGo({ ...next, ...Object.assign({}, ...more) }, true, false); }
    if (need <= 0) return 0;
    const far = rolled ? roadsToSpot(n) : Infinity;
    // A new settlement can sit on a port that is still free.
    const ports = new Set([...portAt].filter(([v]) => open(n, v)).map(([, type]) => type)), cheap = n.rates.map((rate, r) => (ports.has(RES[r]) ? 2 : ports.has('generic') ? Math.min(rate, 3) : rate));
    const longer = Math.max(5, 1 + Math.max(0, ...n.lengths.filter((_, i) => i !== me)));
    let best = Infinity;
    for (const way of n.holder === me ? [0] : [0, 1]) {
      const rest = Math.max(0, need - 2 * way);
      for (let c = 0; c <= (rolled ? Math.min(rest, PIECE_LIMITS.cities - n.cities.length) : 0); c++) for (let d = 0; d <= (cards && rolled ? rest - c : 0); d++) {
        const s = rest - c - d;
        if ((s && far === Infinity) || c > n.spots.length + s) continue;
        // A settlement can also cut the longest road of someone else.
        const roads = Math.max(way ? (s ? roadsForLength(n, 5) : Math.max(1, roadsForLength(n, longer))) : 0, s ? far : 0);
        if (n.roads.length + roads > PIECE_LIMITS.roads || roads + s + c + d >= best) continue;
        const paid = Math.max(0, roads - n.free);
        if (paid && !rolled) continue;
        best = Math.min(best, roads + s + c + d + tradesNeeded(n.hand, COST.road.map((x, r) => x * paid + COST.settlement[r] * s + COST.city[r] * c + COST.card[r] * d), s ? cheap : n.rates, n.wild));
      }
    }
    return best;
  }

  const asPlayers = n => state.players.map((p, i) => (i === me ? { roads: n.roads.map(edgeIndex => ({ edgeIndex })), settlements: n.spots.map(intersectionIndex => ({ intersectionIndex })), cities: n.cities.map(intersectionIndex => ({ intersectionIndex })) } : p));
  const step = (n, more, acts) => ({ ...n, ...more, steps: n.steps + acts.length, from: n, acts });
  const swap = ([give, get]) => ({ type: 'bankTrade', player: me, give: RES[give], receive: RES[get] });

  function built(n, kind, act, more, unpaid) {
    const paid = unpaid ? [{ hand: n.hand, bank: n.bank, trades: [], picks: [] }] : payments(n.hand, n.bank, COST[kind], n.rates, n.wild);
    return paid.map(({ hand, bank, trades, picks }) => step(n, { ...more, hand, bank, wild: n.wild - picks.length, picks: [...n.picks, ...picks] }, [...trades.map(swap), { ...act, player: me }]));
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
        const roads = [...n.roads, edge].sort((a, b) => a - b), length = longest(roads);
        const lengths = n.lengths.map((l, i) => (i === me ? length : l));
        yield* built(n, 'road', { type: 'placeRoad', edge }, { roads, lengths, holder: roadHolder(lengths, n.holder), free: Math.max(0, n.free - 1) }, n.free > 0);
      }
    }
    if (n.made) yield* ends(n);
    // The bank can run out of what Year of Plenty should bring until something is paid back.
    if (n.late) yield* plenty(n);
  }

  // The turn ends here, and the next one starts with what these corners bring until then, and
  // perhaps with a card they hold.
  const held = t => player.devCards.some(c => c.type === t);
  const knight = held('knight') && player.knightsPlayed >= 2 && others.every((p, i) => i === me || p.knightsPlayed <= player.knightsPlayed);
  function* ends(n, rough) {
    const hand = n.hand.map((x, r) => x + total(n.spots.map(v => n.made[v][r])) + 2 * total(n.cities.map(v => n.made[v][r])));
    const next = step(n, { hand, bank: n.bank.map(() => 19), made: null, ended: n }, [{ type: 'endTurn' }]);
    yield next;
    if (held('roadBuilding')) yield rough ? { free: 2 } : step(next, { free: 2 }, [{ type: 'playRoadBuilding', player: me }]);
    if (held('yearOfPlenty')) { if (rough) yield { wild: 2 }; else yield* plenty(next); }
    if (knight && n.army !== me) yield rough ? { army: me } : step(next, { army: me }, [{ type: 'playKnight', player: me }]);
  }

  // Year of Plenty: two cards picked as they are needed, or each pair tried if the bank is short.
  const PLENTY = { type: 'playYearOfPlenty', player: me };
  function* plenty(n) {
    if (n.bank.every(x => x > 1)) { yield step(n, { wild: n.wild + 2 }, [PLENTY]); return; }
    for (let a = 0; a < 5; a++) for (let b = a; b < 5; b++) {
      const hand = [...n.hand], bank = [...n.bank];
      for (const r of [a, b]) if (bank[r] > 0) { bank[r]--; hand[r]++; }
      yield step(n, { hand, bank, late: false }, [{ type: 'playYearOfPlenty', player: me, picks: [RES[a], RES[b]] }]);
    }
  }

  const movesTo = n => (n.from ? [...movesTo(n.from), ...n.acts] : []);
  const lineTo = n => movesTo(n).map(a => (a === PLENTY ? { ...a, picks: [...n.picks, 0, 0].slice(0, 2).map(r => RES[r]) } : a));

  // The win with the fewest presses from any of these positions, null if there is none, or
  // TOO_MANY. `each` sees every position on the way. `check` has a say in a win that takes two turns.
  function shortest(starts, rolled, each, check) {
    // Nearest to a win first: the presses made and the fewest still to make.
    const waiting = [], seen = new Set(), bad = new Set(); // ways to end the turn that `check` said no to
    const add = n => { const all = n.steps + (n.late ? 0 : toGo(n, rolled, Boolean(each))); if (all < Infinity) (waiting[all] ??= []).push(n); };
    starts.forEach(add);
    for (let d = 0; d < waiting.length; d++) for (let next; (next = waiting[d]?.pop());) {
      const n = next;
      if (n.ended && bad.has(n.ended)) continue;
      if (points(n) >= goal && !n.made) { if (!n.ended || check(n.ended)) return n; bad.add(n.ended); continue; }
      const key = `${n.hand}|${n.roads}|${n.spots}|${n.cities}|${n.free}|${n.wild}|${n.holder}|${n.late}|${n.made ? 'now' : ''}|${n.army}|${n.bank.map(b => Math.min(b, 6))}${n.ended ? `|${n.ended.hand}|${n.ended.roads}|${n.ended.spots}|${n.ended.cities}` : ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (left-- <= 0 || (work && work.left-- <= 0)) return TOO_MANY;
      each?.(n);
      for (const m of nexts(n, rolled)) add(m);
    }
    return null;
  }

  return { me, player, goal, start, points, step, shortest, plenty, lineTo };
}

// Ways to play this turn and win on the next, fewest presses first: `made[vertex]` is what that corner
// brings until then. `check` hears the moves of this turn, once for each way to end it, and stops
// the search with anything but false, which is the answer. Null if nothing passed.
export function twoTurns(state, made, check, work) {
  const find = searcher(state, Infinity, work);
  let answer = null;
  find.shortest([{ ...find.start, made }], true, undefined, end => (answer = check(find.lineTo(end)) || null));
  return answer;
}

// null: no way to win this turn, all of them looked at. Otherwise
//   { odds: 1, line }                   a sure win: the moves, in order. `counted`: { resource, n } if it
//                                       takes a Monopoly on cards only a player who counted would know of,
//                                       or { cards } if every one of that many unseen dev cards is a victory point
//   { odds: 0 to 1, line, gamble, was } a chance: the moves, and what has to come. `gamble` is
//                                       { kind: 'card', n } dev cards bought, or { kind: 'steal', victim, cards },
//                                       with how many of the cards it could be are `good`: { good, of }.
//                                       `was`: whether it would have come, with the real luck of this game
//   { odds: null }                      not sure: too many lines to look at them all
// `real`: with the luck this game really had, so a chance counts only if it would have come.
// `chances`: whether to look for those at all. `work`: { left }, positions several searches share.
export function bestWin(state, options = {}) {
  const { limit = 6000, real = false, chances = true, work = null } = options;
  if (state.phase !== 'play' || state.winner !== null || state.hidden) return null;
  const find = searcher(state, limit, work), { me, goal, start, points } = find;
  // Nothing that costs four cards or more, and no award, brings it to the points it takes.
  if (points(start) + 2 * (start.holder !== me) + 2 * (start.army !== me) + Math.floor((total(start.hand) + 20) / 3) < goal) return null;
  if (state.robber?.stage === 'discard') return state.robber.pending.join() === String(me) ? afterDiscard(state, find, options) : null;
  if (state.robber) return afterRobber(state, find, options);

  const rolled = state.dice !== null, playable = t => canPlay(state, me, t);
  let unsure = false, chance = null;
  // The rules have the last word.
  const sure = (line, more) => (wins(state, line, me) ? { odds: 1, line, ...more } : (unsure = true, null));
  const starts = openings(state, find, start, rolled), certain = onlyPoints(state, me);
  const win = find.shortest(starts, rolled);
  if (win === TOO_MANY) unsure = true;
  else if (win) { const w = sure(find.lineTo(win)); if (w) return w; }

  if (playable('knight')) {
    const knight = { type: 'playKnight', player: me }, after = dispatch(state, knight), w = after.winner === me ? { odds: 1, line: [] } : bestWin(after, options);
    if (w?.odds === 1) return real ? w : { ...w, line: [knight, ...w.line] };
    if (w?.odds === null) unsure = true;
    else if (w) chance = { ...w, line: [knight, ...w.line] };
  }

  const monopolies = rolled && playable('monopoly') ? monopolyFrom(state, find, start) : [];
  if (monopolies.length) {
    const w = find.shortest(monopolies, rolled);
    if (w === TOO_MANY) unsure = true;
    else if (w) { const line = find.lineTo(w), { resource } = line[0], won = sure(line, { counted: { resource, n: takenBy(state, me)[RES.indexOf(resource)] } }); if (won) return won; }
  }

  // No sure win. The best chance with dev cards: the search for it is short, so it is called
  // the best one found, not the best there is.
  if ((chances || certain) && rolled && !state.roadBuilding && state.devCardDeck.length) {
    const unseen = unseenCards(state, me), good = unseen.filter(t => t === 'victoryPoint').length;
    const w = good && searcher(state, real || certain ? limit : 700, work).shortest([...starts, ...(real || certain ? monopolies : [])], true, n => {
      const need = goal - points(n);
      let most = 0;
      while (most < state.devCardDeck.length && tradesNeeded(n.hand, COST.card.map(x => x * (most + 1)), n.rates, n.wild) < Infinity) most++;
      if (most < need || n.free) return;
      if (real) { if (state.devCardDeck.slice(-most).filter(t => t === 'victoryPoint').length >= need) chance = { odds: 1, real }; return; }
      if (certain) most = need;
      const odds = atLeast(need, most, good, unseen.length);
      if (odds <= (chance?.odds ?? 0) + 1e-9) return;
      const [paid] = payments(n.hand, n.bank, COST.card.map(x => x * most), n.rates, n.wild);
      if (paid) chance = { odds, line: [...find.lineTo({ ...n, picks: [...n.picks, ...paid.picks] }), ...paid.trades.map(([give, get]) => ({ type: 'bankTrade', player: me, give: RES[give], receive: RES[get] })), ...Array(most).fill({ type: 'buyDevCard', player: me })], gamble: { kind: 'card', n: most, need, good, of: unseen.length } };
    });
    if ((real || certain) && w === TOO_MANY) unsure = true;
  }
  if (real && chance) return chance;
  if (certain && chance?.odds === 1 && wins(state, chance.line, me)) return { odds: 1, line: chance.line, counted: { cards: unseenCards(state, me).length } };
  if (unsure) return { odds: null };
  return chances && chance ? { ...chance, was: wins(state, chance.line, me) } : null;
}

// The dev cards this player has not seen. If they are all victory points, buying one is no gamble.
const unseenCards = (state, me) => [...state.devCardDeck, ...state.players.flatMap((p, i) => (i === me ? [] : p.devCards.map(c => c.type)))];
const onlyPoints = (state, me) => state.devCardDeck.length > 0 && unseenCards(state, me).every(t => t === 'victoryPoint');

const canPlay = (state, me, type) => !state.devCardPlayedThisTurn && !state.roadBuilding && state.players[me].devCards.some(c => c.type === type && !c.newlyBought);
const takenBy = (state, me) => RES.map(r => total(state.players.map((p, i) => (i === me ? 0 : p.resources[r]))));

// A position as it is, or after a card that brings no luck with it.
function openings(state, find, from, rolled) {
  const { me, step } = find, starts = [from];
  if (canPlay(state, me, 'roadBuilding')) starts.push(step(from, { free: 2 }, [{ type: 'playRoadBuilding', player: me }]));
  if (rolled && canPlay(state, me, 'yearOfPlenty')) {
    if (from.bank.some(n => n < 2)) starts.push({ ...from, late: true });
    else starts.push(...find.plenty(from));
  }
  return starts;
}
function monopolyFrom(state, { me, step }, from) {
  const taken = takenBy(state, me);
  return RES.flatMap((resource, i) => (taken[i] ? [step(from, { hand: from.hand.map((n, r) => (r === i ? n + taken[r] : n)) }, [{ type: 'playMonopoly', player: me, resource }])] : []));
}

// With a seven's robber and a knight still to play: could it win if the thief picked both cards and
// the knight brought the Largest Army? If not, there is no need to try them one by one.
const hopeful = (state, find, from) => find.shortest(from.flatMap(n => [...openings(state, find, { ...n, wild: 1 }, true), ...(canPlay(state, find.me, 'monopoly') ? monopolyFrom(state, find, { ...n, wild: 1 }) : []), { ...n, wild: 2, army: find.me }]), true) !== null;

// The robber to move, after a seven or a knight: every player to steal from, and every card it
// may be. It is a sure win only if each of them wins.
function afterRobber(state, find, options) {
  const { real = false, chances = true } = options, { me } = find, stealing = state.robber.stage === 'steal', knight = canPlay(state, me, 'knight');
  if (knight && !chances && !real && !onlyPoints(state, me) && !hopeful(state, find, [find.start])) return null;
  const spots = [...robberSpots(state, me, knight)].sort((a, b) => lead(state, b) - lead(state, a)), known = new Map();
  const place = ({ victim, hex }) => [...(stealing ? [] : [{ type: 'moveRobber', player: me, hex }]), ...(victim === null ? [] : [{ type: 'steal', player: me, victim }])];
  // With this card stolen, or none that matters (-1).
  const holding = ({ victim, hex }, r, how) => {
    const key = `${canPlay(state, me, 'monopoly') && r >= 0 ? victim : ''}|${r}|${knight ? hex : ''}`;
    if (!known.has(key)) known.set(key, bestWin({ ...state, robber: null, robberHex: hex, players: state.players.map((p, i) => (r >= 0 && (i === me || i === victim) ? { ...p, resources: { ...p.resources, [RES[r]]: p.resources[RES[r]] + (i === me ? 1 : -1) } } : p)) }, how));
    return known.get(key);
  };
  let unsure = false, chance = null;
  if (real) {
    for (const spot of spots) {
      const w = bestWin(place(spot).reduce(dispatch, state), options);
      if (w?.odds === 1) return { odds: 1, real };
      if (w) unsure = true;
    }
    return unsure ? { odds: null } : null;
  }
  // First without counting on the card, then with it.
  for (const spot of knight ? spots : spots.slice(0, 1)) {
    const w = holding(spot, -1, options), line = w?.line && [...place(spot), ...w.line];
    if (w?.odds === 1 && wins(state, line, me)) return { ...w, line };
    if (w?.odds === null) unsure = true;
    else if (w?.odds < 1 && w.odds > (chance?.odds ?? 0)) chance = { ...w, line };
  }
  for (const spot of spots) {
    if (spot.victim === null) continue;
    const hand = RES.map(r => state.players[spot.victim].resources[r]), won = RES.map((_, r) => (hand[r] ? holding(spot, r, { ...options, chances: false }) : null));
    if (won.some(w => w?.odds === null)) unsure = true;
    const good = RES.flatMap((_, r) => (won[r]?.odds === 1 ? [r] : []));
    if (!good.length) continue;
    // Whichever card wins: the line goes on with the one it really is. Else with the likeliest.
    const odds = total(good.map(r => hand[r])) / total(hand), card = odds === 1 ? stolenFrom(state, spot, me) : good.reduce((a, b) => (hand[b] > hand[a] ? b : a));
    const w = { ...won[card], odds, line: [...place(spot), ...(won[card]?.line ?? [])] };
    if (odds === 1) { const counted = won.find(x => x?.counted)?.counted; if (wins(state, w.line, me)) return counted ? { ...w, counted } : w; unsure = true; }
    else if (odds > (chance?.odds ?? 0)) chance = { ...w, gamble: { kind: 'steal', victim: spot.victim, cards: good.map(r => RES[r]), card: RES[card], good: total(good.map(r => hand[r])), of: total(hand) } };
  }
  if (unsure) return { odds: null };
  return chances && chance ? { ...chance, was: wins(state, chance.line, me) } : null;
}

// Own cards to throw away first, once everyone else has: every way to do it.
function afterDiscard(state, find, options) {
  const { me, start, step } = find, work = options.work ?? { left: 2 * (options.limit ?? 6000) }, spots = robberSpots(state, me);
  const ways = discards(start.hand, state.robber.required[me]).map(out => ({ type: 'discard', player: me, cards: Object.fromEntries(RES.map((r, i) => [r, out[i]]).filter(([, n]) => n)) }));
  const from = (act, r = -1) => step(start, { hand: start.hand.map((n, i) => n - (act.cards[RES[i]] ?? 0) + (i === r)), bank: start.bank.map((n, i) => n + (act.cards[RES[i]] ?? 0)) }, [act]);
  // All of them at once, holding one card more or not: a quick no for nearly every hand.
  const some = r => ways.flatMap(act => { const n = from(act, r); return [...openings(state, find, n, true), ...(canPlay(state, me, 'monopoly') ? monopolyFrom(state, find, n) : [])]; });
  const possible = r => find.shortest(some(r), true) !== null;
  const hope = options.real || onlyPoints(state, me) || (canPlay(state, me, 'knight') && hopeful(state, find, ways.map(act => from(act)))) || possible(-1) || [...spots].some(({ victim }) => victim !== null && RES.every((res, r) => !state.players[victim].resources[res] || possible(r)));
  if (!hope) return null;
  let unsure = false;
  for (const act of ways) {
    const w = bestWin(dispatch(state, act), { ...options, chances: Boolean(options.real), work });
    if (w?.odds === 1) return options.real ? w : { ...w, line: [act, ...w.line] };
    if (w?.odds === null) unsure = true;
    if (work.left <= 0) return { odds: null };
  }
  return unsure ? { odds: null } : null;
}


// The kind of card (its place in RES) this game's own luck takes from `victim`.
function stolenFrom(state, { victim, hex }, me) {
  const moves = [...(state.robber.stage === 'steal' ? [] : [{ type: 'moveRobber', player: me, hex }]), { type: 'steal', player: me, victim }], after = moves.reduce(dispatch, state);
  return RES.findIndex(r => after.players[victim].resources[r] < state.players[victim].resources[r]);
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

// Who can be robbed, and from where: [{ victim, hex }], victim null for a hex with nobody to rob.
// One hex for each victim, or `all` of them.
function robberSpots(state, me, all = false) {
  if (state.robber.stage === 'steal') return state.robber.candidates.map(victim => ({ victim, hex: state.robberHex }));
  const spots = robberHexes(state).flatMap(hex => {
    const around = HEX_TO_VERTICES[hex];
    const there = state.players.flatMap((p, i) => (i !== me && total(Object.values(p.resources)) && [...p.settlements, ...p.cities].some(b => around.includes(b.intersectionIndex)) ? [i] : []));
    return (there.length ? there : [null]).map(victim => ({ victim, hex }));
  });
  return all ? spots : spots.filter((s, i) => spots.findIndex(t => t.victim === s.victim) === i);
}
const lead = (state, { victim }) => (victim === null ? -1 : state.players[victim].victoryPoints);

const NEWS = ['roll', 'discard', 'steal', 'moveRobber', 'buyDevCard', 'acceptTrade', 'sandbox'];

// The best win from where the game stood after `i` moves, null also where that is no moment to decide.
function winAt(states, actions, player, i) {
  const s = states[i];
  // Everyone else throws away first, as they really did: it changes nothing for this player.
  const others = s.robber?.stage === 'discard' && s.robber.pending.includes(player) ? s.robber.pending.filter(p => p !== player).map(p => actions.find((a, k) => k >= i && a.type === 'discard' && a.player === p)) : [];
  if (others.includes(undefined)) return null;
  const win = bestWin(others.reduce((x, a) => dispatch(x, a), s));
  return win?.line && others.length ? { ...win, line: [...others, ...win.line] } : win;
}

// All of one player's turns: { sure, maybe, unsure, turns, wins }. `wins`: every turn they could
// have won, as bestWin says it plus { index, turn }; `sure`: the first of those; `maybe`: if there
// was none, their best chance; `unsure`: turns with too many lines to be sure about.
// States without news (own builds, trades and played cards) are not looked at: whatever wins
// from there won before it too.
export function missedWins(states, actions, player, from = 0) {
  const out = { sure: null, maybe: null, unsure: [], turns: 0, wins: [] };
  let turn = -1, seen = false;
  states.forEach((s, i) => {
    if (i < from || i >= actions.length || s.phase !== 'play' || s.currentPlayerIndex !== player || s.winner !== null) return;
    const starts = i === from || states[i - 1].phase !== 'play' || states[i - 1].currentPlayerIndex !== player || actions[i - 1].type === 'endTurn';
    if (starts) { out.turns++; seen = false; turn = s.turn; }
    if (seen || !(starts || NEWS.includes(actions[i - 1].type)) ) return;
    const win = winAt(states, actions, player, i);
    if (!win) return;
    if (win.odds === null) { if (!out.unsure.includes(turn)) out.unsure.push(turn); return; }
    if (win.odds < 1) { if (win.odds > (out.maybe?.odds ?? 0)) out.maybe = { ...win, index: i, turn }; return; }
    seen = true;
    out.wins.push({ ...win, index: i, turn });
  });
  out.sure = out.wins[0] ?? null;
  return out;
}

// The same win where it was still there last: { ...win, index, instead }. Whatever they had done by
// then had not cost it, so the line holds only what was still to do. `instead`: what really
// came from there to the end of the turn.
export function lastCall(states, actions, player, win) {
  let end = win.index;
  while (end < actions.length - 1 && actions[end].type !== 'endTurn') end++;
  for (let i = end; i >= win.index; i--) {
    const s = states[i], now = i === win.index ? win : s.currentPlayerIndex === player && s.winner === null ? winAt(states, actions, player, i) : null;
    if (now?.odds >= win.odds) return { ...now, turn: win.turn, index: i, instead: actions.slice(i, end) };
  }
  return null;
}
