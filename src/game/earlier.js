// One turn further back: could they have played a turn differently and won on their next one?
// Only on the dice this game really rolled, and only if everyone else had made the same
// moves. Nobody could have known those dice, so it is hindsight and must be called that.
import { dispatch } from './engine.js';
import { whatIf, playReal } from './whatif.js';
import { bestWin, twoTurns } from './winline.js';
import { VERTEX_TO_HEXES, TILE_TO_RESOURCE } from './gameRules.js';

const RES = ['brick', 'wood', 'ore', 'wheat', 'sheep'];

// The cards a set of corners would have made from the end of this turn to the roll of the
// next: { vertex → [n per resource] }, from the real rolls and where the robber really was.
function income(states, actions, from, to) {
  const made = VERTEX_TO_HEXES.map(() => [0, 0, 0, 0, 0]);
  for (let i = from; i <= to; i++) {
    const { board, robberHex } = states[i], rolled = states[i + 1].dice?.total;
    if (actions[i].type !== 'roll') continue;
    made.forEach((cards, v) => VERTEX_TO_HEXES[v].forEach(h => {
      const r = RES.indexOf(TILE_TO_RESOURCE[board.tiles[h]]);
      if (h !== robberHex && board.numbers[h] === rolled && r >= 0) cards[r]++;
    }));
  }
  return made;
}

// Everyone's real moves up to the player's next roll, on every card that could be stolen from
// them on the way. The states it can end in, or null if the real moves don't all fit.
function playedOn(line, moves, player) {
  const at = moves.findIndex(a => a.type === 'steal' && a.victim === player);
  const { game, skipped, traded, stuck } = playReal(line, at < 0 ? moves : moves.slice(0, at));
  // A turn that spent the cards leaves nothing to throw away on a seven.
  if (stuck || traded.length || game.state.winner !== null || skipped.some(({ action: a }) => a.type !== 'discard' || a.player !== player)) return null;
  if (at < 0) return [game.state];
  const before = game.state, after = dispatch(before, moves[at]);
  if (typeof after === 'string') return null;
  const hand = before.players[player].resources, thief = moves[at].player, theirs = before.players[thief].resources, out = [];
  for (const r of RES.filter(x => hand[x] > 0)) {
    const state = { ...after, players: after.players.map((p, i) => (i === player ? { ...p, resources: { ...hand, [r]: hand[r] - 1 } } : i === thief ? { ...p, resources: { ...theirs, [r]: theirs[r] + 1 } } : p)) };
    const rest = playedOn({ ...game, state }, moves.slice(at + 1), player);
    if (!rest) return null;
    out.push(...rest);
  }
  return out;
}

// The first turn that, played another way, would have won on the player's next: { index, turn,
// line, next: { index, turn, line, counted }, moves }. `line`: the moves of that turn (none: keep the
// cards), `next.line`: the winning ones after the real roll, `moves`: all of it with everyone's real
// moves in between. Null if none was found, which is no proof that there is none: it does not look
// at cards bought, knights or trades in that turn that are not for a build.
// `work`: how many positions it may look at, so that a tangled game does not take a minute.
export function setUpWin(game, states, player, from = 0, work = { left: 20000 }) {
  for (const end of ownEnds(game, states, player, from)) {
    const found = setUpAt(game, states, player, end, from, work);
    if (found) return found;
  }
  return null;
}

// Where the player's turns ended, for the search turn by turn.
export const ownEnds = ({ actions }, states, player, from) => actions.flatMap((a, i) => (i >= from && a.type === 'endTurn' && states[i].phase === 'play' && states[i].currentPlayerIndex === player ? [i] : []));

export function setUpAt(game, states, player, end, from, work) {
  const { actions } = game, mine = i => states[i].phase === 'play' && states[i].currentPlayerIndex === player, sure = { limit: 600, chances: false, work };
  const roll = actions.findIndex((a, i) => i > end && a.type === 'roll' && mine(i)), next = actions.findIndex((a, i) => i > end && a.type === 'endTurn' && mine(i));
  if (roll < 0 || (next >= 0 && next < roll) || actions.slice(end, roll).some(a => a.type === 'sandbox')) return null;
  const start = actions.findLastIndex((a, i) => i < end && !mine(i)) + 1;
  // From where nothing more came in by luck: after the roll and the robber.
  const index = states.findIndex((s, i) => i >= Math.max(start, from) && i <= end && s.dice !== null && s.robber === null && !s.roadBuilding && mine(i));
  if (index < 0 || actions.slice(index, end).some(a => a.type === 'sandbox')) return null;
  const s = states[index], made = income(states, actions, end, roll);
  let line = null;
  const found = twoTurns(s, made, moves => {
    line ??= whatIf({ ...game, state: states.at(-1) }, index);
    const ended = [...moves, { type: 'endTurn' }].reduce((x, a) => (typeof x === 'string' ? x : dispatch(x, a)), line.state);
    if (typeof ended === 'string' || ended.winner !== null) return false;
    const after = playedOn({ ...line, state: ended }, actions.slice(end + 1, roll + 1), player);
    work.left -= 40; // playing the real moves is work too
    if (!after?.every(x => bestWin(x, sure)?.odds === 1)) return false;
    // Every card that could be stolen on the way wins: go on with the one this game's luck takes.
    const { game: played } = playReal({ ...line, state: ended }, actions.slice(end + 1, roll + 1)), win = bestWin(played.state, sure);
    return win?.odds === 1 ? { line: moves, win, moves: [...moves, { type: 'endTurn' }, ...played.actions.slice(line.actions.length), ...win.line] } : false;
  }, work);
  return found?.win ? { index, turn: s.turn, line: found.line, next: { index: roll, turn: states[roll].turn, ...found.win }, moves: found.moves } : null;
}
