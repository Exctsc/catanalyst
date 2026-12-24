// Two setup twists, chosen when a game starts (options.twist):
//   pips   everyone settles on hexes they can see, then the numbers are dealt
//   hexes  everyone settles on numbers they can see, then the terrain is dealt
// While hidden, state.board has nothing in the hidden places and state.hidden
// holds the unplaced pieces in sorted order, so neither gives anything away.
// Ports stay visible, and so does the hex without a number (the desert).
import { VERTEX_TO_HEXES, TILE_TO_RESOURCE } from './gameRules.js';
import { isBalanced } from './boardGen.js';
import { shuffle } from './rng.js';

export const TWISTS = ['pips', 'hexes'];
export const HIDDEN_TILE = 'hidden';

// Returns { board, hidden } to start from; hidden is null in a normal game.
export function hideBoard(board, twist) {
  if (!TWISTS.includes(twist)) return { board, hidden: null };
  const hexes = board.numbers.flatMap((n, h) => (n === null ? [] : [h]));
  if (twist === 'pips') {
    return {
      board: { ...board, numbers: board.numbers.map(() => null) },
      hidden: { kind: 'pips', hexes, pool: hexes.map(h => board.numbers[h]).sort((a, b) => a - b), balanced: isBalanced(board.numbers) },
    };
  }
  return {
    board: { ...board, tiles: board.tiles.map((t, h) => (hexes.includes(h) ? HIDDEN_TILE : t)) },
    hidden: { kind: 'hexes', hexes, pool: hexes.map(h => board.tiles[h]).sort() },
  };
}

const place = (row, hexes, pieces) => { const out = [...row]; hexes.forEach((h, i) => { out[h] = pieces[i]; }); return out; };

// Deal the hidden pieces from the game's rng. A board that started balanced is
// dealt again until it is balanced (a few dozen tries; see generateBoard).
export function revealBoard(state) {
  if (!state.hidden) return state;
  const { kind, hexes, pool, balanced } = state.hidden;
  let rng = state.rng, deal, board;
  for (let attempt = 0; ; attempt++) {
    [deal, rng] = shuffle(rng, pool);
    board = kind === 'pips'
      ? { ...state.board, numbers: place(state.board.numbers, hexes, deal) }
      : { ...state.board, tiles: place(state.board.tiles, hexes, deal) };
    if (!balanced || isBalanced(board.numbers) || attempt > 20000) break;
  }
  const text = kind === 'pips' ? 'The numbers are dealt onto the board' : 'The hexes are dealt onto the board';
  return { ...state, board, rng, hidden: null, log: [...state.log, { id: state.log.length, playerIndex: null, text }] };
}

// Starting cards for a board that was hidden when the second settlements went
// down: one per hex around each of them, in seat order.
export function payStartingCards(state) {
  const bank = { ...state.bank };
  const log = [...state.log];
  const players = state.players.map((p, i) => {
    const vertex = p.settlements[1]?.intersectionIndex;
    if (vertex === undefined) return p;
    const got = {};
    for (const h of VERTEX_TO_HEXES[vertex]) {
      const r = TILE_TO_RESOURCE[state.board.tiles[h]];
      if (r && bank[r] > 0) { got[r] = (got[r] || 0) + 1; bank[r] -= 1; }
    }
    const detail = Object.entries(got).map(([r, n]) => `${n} ${r}`).join(', ');
    if (detail) log.push({ id: log.length, playerIndex: i, text: `${p.name} received starting resources: ${detail}` });
    return { ...p, resources: Object.fromEntries(Object.entries(p.resources).map(([r, n]) => [r, n + (got[r] || 0)])) };
  });
  return { ...state, players, bank, log };
}
