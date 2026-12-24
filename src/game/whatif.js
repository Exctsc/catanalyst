// "What if?" lines: a new game cut from any point of another one that keeps
// getting the first game's dice, so the only thing that changed is the move.
// All pure; the library remembers which game a line came from ({ id, at }).
import { applyAction, branchGame, replay } from './engine.js';
import { vpCardCount } from './gameActions.js';
import { VERTEX_TO_HEXES } from './gameRules.js';

const RES = ['brick', 'wood', 'ore', 'wheat', 'sheep'];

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
  };
}

// Action `i` in words, from the log line it wrote; null past either end.
export function moveText(states, actions, i) {
  if (!actions[i] || !states[i + 1]) return null;
  if (actions[i].type === 'endTurn') return `${states[i].players[states[i].currentPlayerIndex].name} ended the turn`;
  if (actions[i].type === 'sandbox') return 'Position edited by hand';
  if (actions[i].type === 'setDiceLine' || actions[i].type === 'freshLuck') return 'A "what if" starts here';
  const text = states[i + 1].log[states[i].log.length]?.text ?? null;
  return text && Number.isInteger(actions[i].vertex) ? text + spotName(states[i].board, actions[i].vertex) : text;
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
  const moves = line.actions.map((a, i) => [a, i]).filter(([a, i]) => i >= at && a.type !== 'setDiceLine' && a.type !== 'freshLuck');
  const firstNew = moves.findIndex(([a], n) => JSON.stringify(a) !== JSON.stringify(parent.actions[at + n]));
  // Step k: both games after k rolls, each at the end of that roll's turn.
  const steps = Array.from({ length: rolled + 1 }, (_, k) => {
    const last = k === rolled;
    const r = last && firstNew < 0 ? real[at + moves.length] : real[realRolls[k] ?? parent.actions.length];
    const l = last ? line.state : mine[lineRolls[k]];
    return {
      dice: k === 0 ? null : mine[lineRolls[k - 1] + 1].dice,
      real: r, line: l, rows: l.players.map((_, i) => ({ real: row(r, i), line: row(l, i) })),
    };
  });

  const split = firstNew >= 0 && at + firstNew < parent.actions.length ? {
    real: moveText(real, parent.actions, at + firstNew), realAction: parent.actions[at + firstNew],
    line: moveText(mine, line.actions, moves[firstNew][1]), lineAction: moves[firstNew][0],
  } : null;

  return {
    sameDice: line.actions[at]?.type === 'setDiceLine',
    rolled,
    dice: realRolls.map(i => real[i + 1].dice),
    split,
    steps,
    realState: steps.at(-1).real,
    lineState: line.state,
    rows: steps.at(-1).rows,
  };
}
