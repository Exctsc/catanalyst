import { DEFAULT_BOARD } from './gameRules.js';
import { createRng, shuffle } from './rng.js';
import { hideBoard } from './twist.js';
import { FORMATS } from './format.js';

export const DEV_DECK = [
  ...Array(14).fill('knight'),
  ...Array(5).fill('victoryPoint'),
  ...Array(2).fill('roadBuilding'),
  ...Array(2).fill('yearOfPlenty'),
  ...Array(2).fill('monopoly'),
];

export const COLOURS = ['#E74C3C', '#3498DB', '#2ECC71', '#F39C12'];

// Bumped when a rule fix would change how an already saved game replays:
//   1  a short bank paid players in seat order
//   2  a short bank pays nobody (unless only one player is owed)
//   3  dev cards are not sold before the roll
export const RULES = 3;

// Where the robber stands before anyone moves it: on the desert, or nowhere.
export const robberStart = tiles => (tiles.includes('desert') ? tiles.indexOf('desert') : null);

// A new game is a pure function of its options, so a saved game only needs
// these options plus its action list to be rebuilt exactly.
export function createGame({ seed = 1, board = DEFAULT_BOARD, diceMode = 'random', diceQueue = [], rules = RULES, twist = null, format = 'four' } = {}) {
  const { board: shown, hidden } = hideBoard(board, twist);
  const [devCardDeck, rng] = shuffle(createRng(seed), DEV_DECK);
  return {
    ...(format === 'four' ? {} : { format }),
    players: COLOURS.slice(0, FORMATS[format].players).map((colour, id) => ({
      id, name: `Player ${id + 1}`, colour,
      resources: { brick: 0, wood: 0, ore: 0, wheat: 0, sheep: 0 },
      settlements: [], roads: [], cities: [], devCards: [], knightsPlayed: 0, victoryPoints: 0,
    })),
    rules,
    currentPlayerIndex: 0,
    phase: 'setup',
    // Snake-order setup: turnIndex 0–7 maps to players 1,2,3,4,4,3,2,1, with two of them 1,2,2,1.
    // Each setup turn is one settlement then one connected road.
    setup: {
      turnIndex: 0,
      settlementsPlaced: Array(FORMATS[format].players).fill(0),
      roadsPlaced: Array(FORMATS[format].players).fill(0),
      expecting: 'settlement',
      lastSettlementIndex: null,
    },
    dice: null,
    // Dice mode (see dice.js): the balanced deck is dealt on first roll, the
    // scripted queue is popped one entry per roll.
    diceMode,
    diceDeck: [],
    diceQueue,
    // Rolls still to repeat from the game a "what if" line was cut from.
    diceLine: [],
    // Board layout for this game: tiles (terrain per hex), numbers (token per
    // hex, null on the desert) and ports ({ type, vertices, x, y } per slot).
    board: shown,
    // Non-null while a twist keeps the numbers or the terrain face down; see twist.js.
    hidden,
    // On the desert; a free-mode board without one starts with the robber off-board.
    robberHex: robberStart(board.tiles),
    // Non-null while a rolled 7 is being resolved:
    //   { stage: 'discard', pending: [playerIndexes], required: { playerIndex: count } }
    //   { stage: 'move' }
    //   { stage: 'steal', candidates: [playerIndexes] }
    robber: null,
    bank: { brick: 19, wood: 19, ore: 19, wheat: 19, sheep: 19 },
    // Draw pile (shuffled from the seed). Players' devCards hold { type, newlyBought }
    // objects; newlyBought blocks playing a card the same turn it was bought.
    devCardDeck,
    // Seeded generator for every random event (dice, steals); see rng.js.
    rng,
    // At most one dev card may be *played* per turn; reset by endTurn.
    devCardPlayedThisTurn: false,
    // Non-null while resolving a played Road Building card: { remaining: 1|2 }.
    roadBuilding: null,
    // Pending player-to-player offer: { from, to, give: {res: n}, get: {res: n} }.
    tradeOffer: null,
    // Holder player index (or null). longestRoad needs a 5+ chain, largestArmy 3+ knights.
    longestRoad: null,
    largestArmy: null,
    winner: null,
    turn: 1,
    // Append-only event log: { id, playerIndex (null = system), text }
    log: [{ id: 0, playerIndex: null, text: 'Setup: Player 1, place a settlement' }],
  };
}

// Everything standing on the board, in the shape HexBoard draws.
export function boardPieces(state) {
  const each = (key, id) => state.players.flatMap(p => p[key].map(b => ({ [id]: b[id], colour: p.colour })));
  return {
    placements: each('settlements', 'intersectionIndex'),
    cities: each('cities', 'intersectionIndex'),
    roads: each('roads', 'edgeIndex'),
  };
}

// A fixed-seed game for tests and as a harmless default.
const initialGameState = createGame();
export default initialGameState;
