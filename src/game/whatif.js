// "What if?" lines: a new game cut from any point of another one that keeps
// getting the first game's dice, so the only thing that changed is the move.
// All pure; the library remembers which game a line came from ({ id, at }).
import { applyAction, branchGame, replay } from './engine.js';
import { vpCardCount } from './gameActions.js';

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
  return states[i + 1].log[states[i].log.length]?.text ?? null;
}

// `line` was cut from `parent` after `at` actions. Lines the two games up by
// number of rolls since the cut: the line as it stands, and the real game at
// the end of the same roll's turn. Null if `parent` is not where it came from.
export function compareLines(parent, at, line) {
  if (!canCut(parent, at) || JSON.stringify(parent.actions.slice(0, at)) !== JSON.stringify(line.actions.slice(0, at))
    || JSON.stringify(parent.options) !== JSON.stringify(line.options)) return null;
  const real = replay(parent.options, parent.actions).states;
  const mine = replay(line.options, line.actions).states;
  const rollsOf = (states, actions) => actions.map((_, i) => i).filter(i => i >= at && isRoll(states, actions, i));
  const realRolls = rollsOf(real, parent.actions), lineRolls = rollsOf(mine, line.actions);
  const rolled = lineRolls.length;
  // Step k: both games after k rolls, each at the end of that roll's turn.
  const steps = Array.from({ length: rolled + 1 }, (_, k) => {
    const r = real[realRolls[k] ?? parent.actions.length], l = k === rolled ? line.state : mine[lineRolls[k]];
    return {
      dice: k === 0 ? null : mine[lineRolls[k - 1] + 1].dice,
      real: r, line: l, rows: l.players.map((_, i) => ({ real: row(r, i), line: row(l, i) })),
    };
  });

  const moves = line.actions.map((a, i) => [a, i]).filter(([a, i]) => i >= at && a.type !== 'setDiceLine' && a.type !== 'freshLuck');
  const k = moves.findIndex(([a], n) => JSON.stringify(a) !== JSON.stringify(parent.actions[at + n]));
  const split = k >= 0 && at + k < parent.actions.length ? {
    real: moveText(real, parent.actions, at + k), realAction: parent.actions[at + k],
    line: moveText(mine, line.actions, moves[k][1]), lineAction: moves[k][0],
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
