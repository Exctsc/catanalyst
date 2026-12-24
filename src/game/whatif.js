// "What if?" lines: a new game cut from any point of another one that keeps
// getting the first game's dice, so the only thing that changed is the move.
// All pure; the library remembers which game a line came from ({ id, at }).
import { applyAction, branchGame, dispatch, replay } from './engine.js';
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

// The moves from `at` on, cut into turns as { player, moves }; the last one is the
// turn still going on. A setup turn ends with its road, nobody presses anything there.
function turnsAfter(states, actions, at) {
  const turns = [{ player: states[at].currentPlayerIndex, moves: [] }];
  actions.forEach((a, i) => {
    if (i < at || isLuck(a)) return;
    turns.at(-1).moves.push(a);
    if (a.type === 'endTurn' || (a.type === 'placeRoad' && states[i].phase === 'setup')) turns.push({ player: states[i + 1].currentPlayerIndex, moves: [] });
  });
  return turns;
}

// The whole turns after the one with the first new move, and how many of them went
// move for move as in the real game: the rest is somebody's own play, not the change.
// The turn still going on is not counted, unless it won the game.
function sinceSplit(real, realActions, mine, lineActions, at) {
  const then = turnsAfter(real, realActions, at), now = turnsAfter(mine, lineActions, at).slice(0, mine.at(-1).winner === null ? -1 : undefined);
  const same = now.map((t, i) => JSON.stringify(t) === JSON.stringify(then[i])), split = same.indexOf(false);
  const after = split < 0 ? [] : same.slice(split + 1);
  return { same: after.filter(Boolean).length, all: after.length };
}

// The rest of this turn the way it went in the real game, as { player, actions },
// for a line that has not done anything else in it. Turns match by how many have
// passed since the cut. Null if there is none, it was somebody else's (the editor can
// pass the turn), or its next move is not possible here.
// Otherwise { problem }, in words, if that is only because of a rule.
function restOfRealTurn(real, realActions, mine, lineActions, at) {
  const state = mine.at(-1), passed = turnsAfter(mine, lineActions, at);
  const now = passed.at(-1).moves, then = turnsAfter(real, realActions, at)[passed.length - 1];
  if (then?.player !== state.currentPlayerIndex || !now.every((a, i) => JSON.stringify(a) === JSON.stringify(then.moves[i]))) return null;
  const rest = then.moves.slice(now.length), edit = rest.findIndex(a => a.type === 'sandbox');
  const actions = edit < 0 ? rest : rest.slice(0, edit);
  if (!actions.length) return null;
  const first = dispatch(state, actions[0]);
  return typeof first === 'string' ? { problem: first } : { player: state.currentPlayerIndex, actions };
}

// Play `actions` on the line until one is not possible any more. Returns the
// game, the moves made, and why it stopped (null if they all fit).
export function playReal(line, actions) {
  let game = line;
  for (const [i, action] of actions.entries()) {
    const next = applyAction(game, action);
    if (typeof next === 'string') return { game, done: actions.slice(0, i), problem: next };
    game = next;
  }
  return { game, done: actions, problem: null };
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
function spotName(board, vertex) {
  const around = VERTEX_TO_HEXES[vertex].map(h => board.numbers[h]).filter(n => n !== null).sort((a, b) => a - b);
  return around.length ? ` on ${around.join('-')}` : '';
}

// What stands on board `a` and not on board `b`, as { vertex }, { edge } or
// { hex } (the robber): the same spot counts only for the same player and piece.
export function piecesOnlyIn(a, b) {
  const found = a.players.flatMap((p, i) => {
    const missing = (kind, id) => p[kind].map(x => x[id]).filter(at => !b.players[i][kind].some(x => x[id] === at));
    return [
      ...missing('settlements', 'intersectionIndex').map(vertex => ({ vertex })),
      ...missing('cities', 'intersectionIndex').map(vertex => ({ vertex })),
      ...missing('roads', 'edgeIndex').map(edge => ({ edge })),
    ];
  });
  return a.robberHex === b.robberHex || a.robberHex === null ? found : [...found, { hex: a.robberHex }];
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
  const steps = Array.from({ length: rolled + 1 }, (_, k) => {
    const last = k === rolled;
    const r = last && firstNew < 0 ? real[moves.length ? realMoves[moves.length - 1][1] + 1 : at] : real[realRolls[k] ?? parent.actions.length];
    const l = last ? line.state : mine[lineRolls[k]];
    return {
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
  const next = sameDice ? restOfRealTurn(real, parent.actions, mine, line.actions, at) : null;
  return {
    sameDice,
    turn: next?.actions ? next : null,
    turnProblem: next?.problem ?? null,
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
