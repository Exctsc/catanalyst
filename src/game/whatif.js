// "What if?" lines: a new game cut from any point of another one that keeps
// getting the first game's dice, so the only thing that changed is the move.
// All pure; the library remembers which game a line came from ({ id, at }).
import { applyAction, branchGame, dispatch, replay, BUILD_COSTS } from './engine.js';
import { cardMoves } from './events.js';
import { tradesFor } from './moments.js';
import { vpCardCount } from './gameActions.js';
import { VERTEX_TO_HEXES } from './gameRules.js';

const RES = ['brick', 'wood', 'ore', 'wheat', 'sheep'];
const DEV = ['knight', 'victoryPoint', 'roadBuilding', 'yearOfPlenty', 'monopoly'];

const isRoll = (states, actions, i) => actions[i].type === 'roll' && states[i + 1]?.dice?.die1 != null && states[i].dice === null;

// Every roll `actions` makes from `index` on, as exact pairs.
export function rollsAfter(states, actions, index) {
  return actions.flatMap((_, i) => (i >= index && isRoll(states, actions, i)
    ? [{ die1: states[i + 1].dice.die1, die2: states[i + 1].dice.die2 }] : []));
}

const canCut = (game, index) => Number.isInteger(index) && index >= 0 && index <= game.actions.length;

// Same position, same dice as the game went on to roll.
export function whatIf(game, index) {
  if (!canCut(game, index)) return 'No such move in this game';
  const { states, error } = replay(game.options, game.actions);
  if (error) return error;
  const branch = branchGame(game, index);
  if (typeof branch === 'string') return branch;
  return applyAction(branch, { type: 'setDiceLine', rolls: rollsAfter(states, game.actions, index) });
}

// Same position, new luck: dice, steals and the order of the unseen dev cards.
export function freshBranch(game, index, seed) {
  if (!canCut(game, index)) return 'No such move in this game';
  const branch = branchGame(game, index);
  return typeof branch === 'string' ? branch : applyAction(branch, { type: 'freshLuck', seed });
}

function row(state, i) {
  const p = state.players[i];
  return {
    vp: p.victoryPoints + vpCardCount(p),
    cards: RES.reduce((sum, r) => sum + p.resources[r], 0),
    settlements: p.settlements.length,
    cities: p.cities.length,
    roads: p.roads.length,
    devCards: p.devCards.length,
    hand: p.resources,
    dev: Object.fromEntries(DEV.map(t => [t, p.devCards.filter(c => c.type === t).length])),
  };
}

// The cards the line has more (or less) of than the real game: [{ card, d }].
function cardChanges(real, line) {
  return [['hand', RES], ['dev', DEV]].flatMap(([kind, cards]) => cards.map(card => ({ card, d: line[kind][card] - real[kind][card] })))
    .filter(({ d }) => d !== 0);
}

// The first moves of a "what if" line only set its luck; nobody made them.
const isLuck = a => a.type === 'setDiceLine' || a.type === 'freshLuck';

// Somebody has to choose before anything else can happen: whom to rob, where to settle.
const waiting = s => s.robber !== null || Boolean(s.roadBuilding) || s.phase === 'setup';

// What they have to choose, in words.
function choice(s) {
  const name = i => s.players[i].name, now = name(s.currentPlayerIndex);
  if (s.robber?.stage === 'discard') return `${name(s.robber.pending[0])} must discard ${s.robber.required[s.robber.pending[0]]} cards`;
  if (s.robber?.stage === 'move') return `${now} moves the robber`;
  if (s.robber) return `${now} chooses who to rob`;
  return `${now} places a ${s.phase === 'setup' ? s.setup.expecting : 'free road'}`;
}

// The moves from `at` on, cut into turns as { player, moves, chosen }; the last one is the
// turn still going on. `chosen[k]`: whether move k was such a choice. A setup turn ends with its road, nobody presses anything there.
function turnsAfter(states, actions, at) {
  const turns = [{ player: states[at].currentPlayerIndex, moves: [], chosen: [] }];
  actions.forEach((a, i) => {
    if (i < at || isLuck(a)) return;
    turns.at(-1).moves.push(a);
    turns.at(-1).chosen.push(waiting(states[i]));
    if (a.type === 'endTurn' || (a.type === 'placeRoad' && states[i].phase === 'setup')) turns.push({ player: states[i + 1].currentPlayerIndex, moves: [], chosen: [] });
  });
  return turns;
}

// The whole turns after the one with the first new move, and how many of them went
// move for move as in the real game: the rest is somebody's own play, not the change.
// The turn still going on is not counted, unless it won the game.
function sinceSplit(real, realActions, mine, lineActions, at) {
  const then = turnsAfter(real, realActions, at), now = turnsAfter(mine, lineActions, at).slice(0, mine.at(-1).winner === null ? -1 : undefined);
  const same = now.map((t, i) => t.player === then[i]?.player && JSON.stringify(t.moves) === JSON.stringify(then[i].moves)), split = same.indexOf(false);
  const after = split < 0 ? [] : same.slice(split + 1);
  return { same: after.filter(Boolean).length, all: after.length };
}

const CHOICES = ['discard', 'moveRobber', 'steal', 'placeRoad', 'placeSettlement'];

// How far into the real turn's `moves` the line's turn has come. A real move it does not
// have did not fit here, or was passed over; it can still be made by hand. A choice made
// here stands for the real one of its kind, and a trade with the bank changes nothing
// about where the turn is going. -1 if the line has gone another way.
function placeIn(moves, now, k = 0, place = 0, used = []) {
  if (k === now.moves.length) return place;
  const a = now.moves[k], same = b => JSON.stringify(a) === JSON.stringify(b), next = (at, i) => placeIn(moves, now, k + 1, at, [...used, i]);
  if (now.chosen[k]) {
    const found = moves.findIndex((b, i) => i >= place && b.type === a.type && (a.type !== 'discard' || a.player === b.player));
    return found >= 0 && moves.slice(place, found).every(b => CHOICES.includes(b.type)) ? next(found + 1, found) : next(place, -1);
  }
  const found = moves.findIndex((b, i) => i >= place && same(b)), late = moves.findIndex((b, i) => i < place && !used.includes(i) && same(b));
  const on = found >= 0 ? next(found + 1, found) : -1;
  if (on >= 0) return on;
  return late >= 0 ? next(place, late) : a.type === 'bankTrade' ? next(place, -1) : -1;
}

// The real moves still to come in a turn, up to where the real game was edited by hand.
// Null if there are none, the line has gone another way, or it was somebody else's turn
// (the editor can pass it).
function restOfTurn(then, now, state) {
  const place = then?.player === state.currentPlayerIndex ? placeIn(then.moves, now) : -1;
  if (place < 0 || state.winner !== null) return null;
  const rest = then.moves.slice(place), edit = rest.findIndex(a => a.type === 'sandbox');
  const actions = edit < 0 ? rest : rest.slice(0, edit);
  return actions.length ? actions : null;
}

const BUILDING = { upgradeToCity: 'city', placeSettlement: 'settlement' };

// Play real moves on a line. One that is not possible here is left out, but a settlement
// or city that one or two trades with the bank still pay for is built: nobody lets a
// point go for that. Returns the game, the moves `done`, those `skipped` as { action,
// why }, those trades as `traded` { player, kind, trades, actions }, and what it is
// `stuck` on, in words: a choice the real moves don't answer (null if they came to
// their end).
export function playReal(line, actions) {
  let game = line;
  const done = [], skipped = [], traded = [];
  // Rolling or ending the turn too early changes nothing, and gives no reason.
  const refused = (state, a) => { const next = dispatch(state, a); return typeof next === 'string' ? next : next === state ? 'Not now' : null; };
  for (let i = 0; i < actions.length && game.state.winner === null; i++) {
    // An offer nobody could take here is not made.
    const answer = actions[i].type === 'proposeTrade' && actions[i + 1]?.type === 'acceptTrade' ? actions[i + 1] : null;
    const why = refused(game.state, actions[i]) ?? (answer && refused(dispatch(game.state, actions[i]), answer));
    if (!why) { game = applyAction(game, actions[i]); done.push(actions[i]); continue; }
    const kind = BUILDING[actions[i].type], { player } = actions[i];
    const trades = (kind && !waiting(game.state) && game.state.dice && player === game.state.currentPlayerIndex && tradesFor(game.state, player, BUILD_COSTS[kind])) || [];
    const swaps = trades.map(({ give, get }) => ({ type: 'bankTrade', player, give, receive: get }));
    const paid = swaps.reduce((g, a) => (typeof g === 'string' ? g : applyAction(g, a)), game);
    if (swaps.length && typeof paid !== 'string' && !refused(paid.state, actions[i])) {
      game = applyAction(paid, actions[i]);
      done.push(...swaps, actions[i]);
      traded.push({ player, kind, trades, actions: swaps });
      continue;
    }
    // Only another answer to the same question will do: a road paid for later is no free road.
    const answers = actions.slice(i + 1), over = answers.findIndex(a => !CHOICES.includes(a.type));
    if (waiting(game.state) && (game.state.roadBuilding || answers.slice(0, over < 0 ? undefined : over).every(a => refused(game.state, a)))) return { game, done, skipped, traded, stuck: choice(game.state) };
    skipped.push({ action: actions[i], why });
    if (answer) skipped.push({ action: actions[++i], why });
  }
  return { game, done, skipped, traded, stuck: null };
}

// Everyone's real moves on a line cut from `parent` at `at`, up to `player`'s next turn,
// or until a choice or the end of the real game stops it. Returns what playReal does.
export function playRound(parent, at, line, player) {
  const then = turnsAfter(replay(parent.options, parent.actions).states, parent.actions, at);
  const passed = turnsAfter(replay(line.options, line.actions).states, line.actions, at);
  const out = { game: line, done: [], skipped: [], traded: [], stuck: null };
  for (let n = passed.length - 1, now = passed[n]; ; n++, now = { moves: [], chosen: [] }) {
    const actions = restOfTurn(then[n], now, out.game.state);
    if (!actions) return out;
    const { game, done, skipped, traded, stuck } = playReal(out.game, actions);
    Object.assign(out, { game, stuck, done: [...out.done, ...done], skipped: [...out.skipped, ...skipped], traded: [...out.traded, ...traded] });
    const over = n < then.length - 1 && done.at(-1) === then[n].moves.at(-1);
    if (stuck || !over || game.state.winner !== null || game.state.currentPlayerIndex === player) return out;
  }
}

const NAMES = {
  bankTrade: a => `trade of ${a.give} for ${a.receive}`, proposeTrade: () => 'trade', placeRoad: () => 'road', placeSettlement: () => 'settlement',
  upgradeToCity: () => 'city', buyDevCard: () => 'dev card', playKnight: () => 'knight', playMonopoly: () => 'Monopoly', playYearOfPlenty: () => 'Year of Plenty', playRoadBuilding: () => 'Road Building',
};

// The trades made to still build, in one line; null if there were none.
export function tradedFor(traded, players) {
  const all = traded.map(({ player, kind, trades }) => `${players[player].name} traded ${trades.map(t => `${t.n} ${t.give} for 1 ${t.get}`).join(' and ')}, to still build the ${kind}.`);
  return all.join(' ') || null;
}

// The skipped moves in one line, for whoever pressed; null if none is worth a word.
export function leftOut(skipped, players) {
  const all = skipped.filter(s => NAMES[s.action.type]).map(({ action }) => `${players[action.player].name}'s ${NAMES[action.type](action)}`);
  const some = [...new Set(all)], more = some.length - 3;
  return some.length ? `Not possible here, so left out: ${some.slice(0, 3).join(', ')}${more > 0 ? ` and ${more} more` : ''}.` : null;
}

// Action `i` in words, from the log line it wrote; null past either end.
export function moveText(states, actions, i) {
  if (!actions[i] || !states[i + 1]) return null;
  if (actions[i].type === 'endTurn') return `${states[i].players[states[i].currentPlayerIndex].name} ended the turn`;
  if (actions[i].type === 'sandbox') return 'Position edited by hand';
  if (isLuck(actions[i])) return 'A "what if" starts here';
  const text = states[i + 1].log[states[i].log.length]?.text ?? null;
  return text && Number.isInteger(actions[i].vertex) ? text + spotName(states[i].board, actions[i].vertex) : text;
}

// What a player did from action `i` to the end of that turn, in one line. Ending
// it is only worth a word if they did nothing else.
function turnText(states, actions, i) {
  const { turn, currentPlayerIndex: player, players } = states[i], name = players[player].name;
  const texts = [];
  for (let k = i; k < actions.length && states[k].turn === turn && states[k].currentPlayerIndex === player; k++) {
    const text = actions[k].type === 'endTurn' && texts.length ? null : moveText(states, actions, k);
    if (text) texts.push(texts.length && text.startsWith(`${name} `) ? text.slice(name.length + 1) : text);
  }
  return texts.join(', ');
}

// Players name a corner by the numbers around it: " on 5-9-10".
export function spotName(board, vertex) {
  const around = VERTEX_TO_HEXES[vertex].map(h => board.numbers[h]).filter(n => n !== null).sort((a, b) => a - b);
  return around.length ? ` on ${around.join('-')}` : '';
}

// What stands on board `a` and not on board `b`, as { vertex } or { edge } with its `piece` ('house', 'city',
// 'road') and `colour`, or { hex } (the robber): the same spot counts only for the same player and piece.
export function piecesOnlyIn(a, b) {
  const found = a.players.flatMap((p, i) => {
    const missing = (kind, id) => p[kind].map(x => x[id]).filter(at => !b.players[i][kind].some(x => x[id] === at));
    return [
      ...missing('settlements', 'intersectionIndex').map(vertex => ({ vertex, piece: 'house', colour: p.colour })),
      ...missing('cities', 'intersectionIndex').map(vertex => ({ vertex, piece: 'city', colour: p.colour })),
      ...missing('roads', 'edgeIndex').map(edge => ({ edge, piece: 'road', colour: p.colour })),
    ];
  });
  return a.robberHex === b.robberHex || a.robberHex === null ? found : [...found, { hex: a.robberHex }];
}

// The start of every turn up to where the two games part.
const turnStarts = states => states.filter((s, i) => i === states.length - 1 || s.turn !== states[i - 1]?.turn || s.currentPlayerIndex !== states[i - 1].currentPlayerIndex);

// What one roll paid in both games, [{ to, resource, n, hex, vertex, only }]: `only` where the other game was not paid the same.
function bothPaid(real, line) {
  const key = p => `${p.to} ${p.hex} ${p.vertex} ${p.n}`, has = { real: new Set(real.map(key)), line: new Set(line.map(key)) };
  return { real: real.map(p => ({ ...p, only: !has.line.has(key(p)) })), line: line.map(p => ({ ...p, only: !has.real.has(key(p)) })) };
}

// `line` was cut from `parent` after `at` actions. Lines the two games up by
// number of rolls since the cut: the line as it stands, and the real game at
// the end of the same roll's turn. A line that has only repeated the real moves
// so far is put against the very same moment instead, so it starts out level.
// Null if `parent` is not where it came from.
export function compareLines(parent, at, line) {
  if (!canCut(parent, at) || JSON.stringify(parent.actions.slice(0, at)) !== JSON.stringify(line.actions.slice(0, at))
    || JSON.stringify(parent.options) !== JSON.stringify(line.options)) return null;
  const real = replay(parent.options, parent.actions).states;
  const mine = replay(line.options, line.actions).states;
  const rollsOf = (states, actions) => actions.map((_, i) => i).filter(i => i >= at && isRoll(states, actions, i));
  const realRolls = rollsOf(real, parent.actions), lineRolls = rollsOf(mine, line.actions);
  const rolled = lineRolls.length;
  const movesOf = actions => actions.map((a, i) => [a, i]).filter(([a, i]) => i >= at && !isLuck(a));
  const moves = movesOf(line.actions), realMoves = movesOf(parent.actions);
  const firstNew = moves.findIndex(([a], n) => JSON.stringify(a) !== JSON.stringify(realMoves[n]?.[0]));
  // Step k: both games after k rolls, each at the end of that roll's turn.
  const gap = line.state.players.map(() => Object.fromEntries(RES.map(r => [r, 0]))); // cards the rolls brought here and not there, so far
  const paid = (states, i) => (states[i + 1] ? cardMoves(states[i], states[i + 1]) : []);
  const steps = Array.from({ length: rolled + 1 }, (_, k) => {
    const last = k === rolled;
    const r = last && firstNew < 0 ? real[moves.length ? realMoves[moves.length - 1][1] + 1 : at] : real[realRolls[k] ?? parent.actions.length];
    const l = last ? line.state : mine[lineRolls[k]];
    const pays = k === 0 ? null : bothPaid(realRolls[k - 1] === undefined ? [] : paid(real, realRolls[k - 1]), paid(mine, lineRolls[k - 1]));
    pays?.line.forEach(p => { gap[p.to][p.resource] += p.n; });
    pays?.real.forEach(p => { gap[p.to][p.resource] -= p.n; });
    return {
      pays, gap: gap.map(cards => ({ n: Object.values(cards).reduce((a, b) => a + b, 0), cards: { ...cards } })),
      dice: k === 0 ? null : mine[lineRolls[k - 1] + 1].dice,
      real: r, line: l, rows: l.players.map((_, i) => {
        const sides = { real: row(r, i), line: row(l, i) };
        return { ...sides, changes: cardChanges(sides.real, sides.line) };
      }),
    };
  });

  const split = firstNew >= 0 && firstNew < realMoves.length ? {
    real: moveText(real, parent.actions, realMoves[firstNew][1]), realAction: realMoves[firstNew][0],
    line: moveText(mine, line.actions, moves[firstNew][1]), lineAction: moves[firstNew][0],
    turn: mine[moves[firstNew][1]].phase === 'setup' ? 0 : mine[moves[firstNew][1]].turn,
    realTurn: turnText(real, parent.actions, realMoves[firstNew][1]), lineTurn: turnText(mine, line.actions, moves[firstNew][1]),
  } : null;

  const sameDice = line.actions[at]?.type === 'setDiceLine';
  // The rest of the real turn, if any of it is possible here; else what is in its way.
  const passed = turnsAfter(mine, line.actions, at);
  const actions = sameDice ? restOfTurn(turnsAfter(real, parent.actions, at)[passed.length - 1], passed.at(-1), line.state) : null;
  const tried = actions && playReal(line, actions);
  const trail = turnStarts(real.slice(0, at + 1));
  return {
    sameDice,
    turn: tried?.done.length ? { player: line.state.currentPlayerIndex, actions } : null,
    turnProblem: tried && !tried.done.length ? tried.stuck : null,
    mover: mine[at].currentPlayerIndex, // whose move it was where the line was cut
    trail, past: trail.map(s => s.players.map(p => p.victoryPoints + vpCardCount(p))), // the one game up to there
    since: sameDice ? sinceSplit(real, parent.actions, mine, line.actions, at) : null, // new dice: no turn is the real one
    rolled,
    dice: realRolls.map(i => real[i + 1].dice),
    split,
    steps,
    realState: steps.at(-1).real,
    lineState: line.state,
    rows: steps.at(-1).rows,
  };
}
