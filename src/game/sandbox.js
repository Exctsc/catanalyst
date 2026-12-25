// Sandbox / position setup. Each edit ignores costs and placement rules and is
// dispatched as a recorded { type: 'sandbox', edit } action, so replays include
// it. The final { op: 'resume' } edit turns the result back into a normal
// play-phase position.
import { COLOURS } from './gameState.js';
import { EDGES, VERTICES, VERTEX_ADJACENCY } from './gameRules.js';
import { DEV_DECK } from './gameState.js';
import { PIECE_LIMITS, recomputeAwards, withPublicVP } from './gameActions.js';
import { revealBoard } from './twist.js';

const RES = ['brick', 'wood', 'ore', 'wheat', 'sheep'];
const DEV_TYPES = ['knight', 'victoryPoint', 'roadBuilding', 'yearOfPlenty', 'monopoly'];
const BANK_SIZE = 19;
// `dice` stands for "has rolled this turn"; a sandbox-set roll has no values.
export const SANDBOX_ROLLED = { die1: null, die2: null, total: null, isRobber: false };

const isIndex = (n, length) => Number.isInteger(n) && n >= 0 && n < length;
const isCount = n => Number.isInteger(n) && n >= 0 && n <= 99;

function mapPlayer(state, index, fn) {
  return { ...state, players: state.players.map((p, i) => (i === index ? fn(p) : p)) };
}

function setBuilding(state, { vertex, player, kind }) {
  if (!isIndex(vertex, VERTICES.length)) return 'Invalid intersection';
  if (kind !== null && (!isIndex(player, state.players.length) || !['settlement', 'city'].includes(kind))) return 'Invalid building';
  const players = state.players.map((p, i) => {
    const settlements = p.settlements.filter(b => b.intersectionIndex !== vertex);
    const cities = p.cities.filter(b => b.intersectionIndex !== vertex);
    if (i === player && kind === 'settlement') settlements.push({ intersectionIndex: vertex });
    if (i === player && kind === 'city') cities.push({ intersectionIndex: vertex });
    return { ...p, settlements, cities };
  });
  return { ...state, players };
}

function setRoad(state, { edge, player }) {
  if (!isIndex(edge, EDGES.length)) return 'Invalid edge';
  if (player !== null && !isIndex(player, state.players.length)) return 'Invalid player';
  const players = state.players.map((p, i) => {
    const roads = p.roads.filter(r => r.edgeIndex !== edge);
    if (i === player) roads.push({ edgeIndex: edge });
    return { ...p, roads };
  });
  return { ...state, players };
}

function setHand(state, { player, resources }) {
  if (!isIndex(player, state.players.length)) return 'Invalid player';
  if (!resources || !RES.every(r => isCount(resources[r]))) return 'Hand counts must be whole numbers 0–99';
  return mapPlayer(state, player, p => ({ ...p, resources: Object.fromEntries(RES.map(r => [r, resources[r]])) }));
}

const cardCount = (list, type) => list.filter(t => t === type).length;
const DEV_TOTAL = Object.fromEntries(DEV_TYPES.map(t => [t, cardCount(DEV_DECK, t)]));
// How many cards of a type the players hold or, for knights, have played.
const devOut = (players, type) => players.reduce((sum, p) =>
  sum + p.devCards.filter(c => c.type === type).length + (type === 'knight' ? p.knightsPlayed : 0), 0);

// Cards added come out of the draw pile when it has one of that type; cards
// removed go to the bottom of the pile (the draw end is the top).
function setDevCards(state, { player, counts }) {
  if (!isIndex(player, state.players.length)) return 'Invalid player';
  if (!counts || !DEV_TYPES.every(t => isCount(counts[t] ?? 0))) return 'Dev card counts must be whole numbers';
  let deck = [...state.devCardDeck];
  const hand = [];
  for (const t of DEV_TYPES) {
    const have = state.players[player].devCards.filter(c => c.type === t).length;
    const want = counts[t] ?? 0;
    for (let k = have; k < want; k++) {
      const at = deck.indexOf(t);
      if (at >= 0) deck.splice(at, 1);
    }
    for (let k = want; k < have; k++) deck.unshift(t);
    for (let k = 0; k < want; k++) hand.push({ type: t, newlyBought: false });
  }
  return trimDeck(mapPlayer({ ...state, devCardDeck: deck }, player, p => ({ ...p, devCards: hand })));
}

// No more of a card in the pile than the box has left. Old games keep theirs,
// since the pile decides what was drawn later.
function trimDeck(state) {
  if (state.rules === 1) return state;
  const devCardDeck = [...state.devCardDeck];
  for (const t of DEV_TYPES)
    for (let over = cardCount(devCardDeck, t) + devOut(state.players, t) - DEV_TOTAL[t]; over > 0 && devCardDeck.includes(t); over--)
      devCardDeck.splice(devCardDeck.indexOf(t), 1);
  return { ...state, devCardDeck };
}

function setKnights(state, { player, count }) {
  if (!isIndex(player, state.players.length) || !isCount(count)) return 'Invalid knight count';
  const back = state.rules === 1 ? 0 : Math.max(0, state.players[player].knightsPlayed - count);
  return trimDeck(mapPlayer({ ...state, devCardDeck: [...Array(back).fill('knight'), ...state.devCardDeck] }, player, p => ({ ...p, knightsPlayed: count })));
}

function setRobber(state, { hex }) {
  if (!isIndex(hex, 19)) return 'Invalid hex';
  return { ...state, robberHex: hex };
}

export const TURN_MAX = 200;

function setTurn(state, { player, rolled, turn: wanted }) {
  const turn = wanted ?? state.turn;
  if (!isIndex(player, state.players.length)) return 'Invalid player';
  if (!Number.isInteger(turn) || turn < (state.turn === 0 ? 0 : 1) || turn > TURN_MAX) return `A turn is 1 to ${TURN_MAX}`;
  return {
    ...state,
    currentPlayerIndex: player,
    turn,
    dice: rolled ? (state.dice ?? SANDBOX_ROLLED) : null,
    // Still the same turn if only its number changed.
    devCardPlayedThisTurn: wanted !== undefined && player === state.currentPlayerIndex && rolled === (state.dice !== null) && state.devCardPlayedThisTurn,
  };
}

export const NAME_MAX = 20;

function setName(state, { player, name }) {
  if (!isIndex(player, state.players.length)) return 'Invalid player';
  const clean = typeof name === 'string' ? name.trim() : '';
  if (!clean || clean.length > NAME_MAX) return `A name is 1 to ${NAME_MAX} characters`;
  if (state.players.some((p, i) => i !== player && p.name === clean)) return `Another player is already called ${clean}`;
  return mapPlayer(state, player, p => ({ ...p, name: clean }));
}

// Take one of the four colours; whoever had it gets this player's.
function setColour(state, { player, colour }) {
  if (!isIndex(player, state.players.length)) return 'Invalid player';
  if (!COLOURS.includes(colour)) return 'Unknown colour';
  const old = state.players[player].colour;
  return { ...state, players: state.players.map((p, i) => (i === player ? { ...p, colour } : p.colour === colour ? { ...p, colour: old } : p)) };
}

// Back to normal rules: play phase, nothing pending, the bank holds whatever
// the hands do not, and awards / VP / winner reflect the edited position. A
// board still hidden by a twist is dealt now; the hands stay as they were typed.
function resume(state) {
  const bank = Object.fromEntries(RES.map(r =>
    [r, Math.max(0, BANK_SIZE - state.players.reduce((sum, p) => sum + p.resources[r], 0))]));
  const s = recomputeAwards({
    ...revealBoard(state), phase: 'play', setup: null, robber: null, roadBuilding: null, tradeOffer: null, bank,
  });
  const p = s.players[s.currentPlayerIndex];
  // Set up from nothing: the log's first line asks for a settlement nobody will place.
  const log = state.phase === 'setup' && s.log.length === 1 ? [{ ...s.log[0], text: 'Position set up by hand' }] : s.log;
  return {
    ...s,
    log: [...log, { id: log.length, playerIndex: null, text: `Position edited: ${p.name} to ${s.dice ? 'act' : 'roll'} on turn ${s.turn}` }],
  };
}

const OPS = { setBuilding, setRoad, setHand, setDevCards, setKnights, setRobber, setTurn, setName, setColour, resume };

export function sandboxEdit(state, edit) {
  const op = edit && OPS[edit.op];
  if (!op) return `Unknown sandbox edit: ${edit && edit.op}`;
  const next = op(state, edit);
  return typeof next === 'string' ? next : withPublicVP(next);
}

// The edit a click on the board means in the position editor, or null for none.
// With the build tool the same corner goes settlement, city, clear, and the same
// edge road, clear, so a position is built without changing tools.
export function clickEdit(state, { player, tool }, { vertex, edge, hex }) {
  if (hex !== undefined) return tool === 'robber' ? { op: 'setRobber', hex } : null;
  if (tool === 'robber') return null;
  const remove = tool === 'remove', p = state.players[player];
  if (edge !== undefined) {
    const gone = remove || p.roads.some(r => r.edgeIndex === edge);
    return { op: 'setRoad', edge, player: gone ? null : player };
  }
  const has = list => list.some(b => b.intersectionIndex === vertex);
  if (remove || has(p.cities)) return { op: 'setBuilding', vertex, player: null, kind: null };
  return { op: 'setBuilding', vertex, player, kind: has(p.settlements) ? 'city' : 'settlement' };
}

// Why a hand can't be dealt from the 19 cards of each kind, or null if it can.
// The editor checks this before recording a hand; the engine stays lenient so
// positions saved before the check still open.
export function handProblem(state, player, resources) {
  for (const r of RES) {
    const left = BANK_SIZE - state.players.reduce((sum, p, i) => sum + (i === player ? 0 : p.resources[r]), 0);
    if (resources[r] > left) return `Only ${Math.max(0, left)} ${r} left: the other players hold the rest of the ${BANK_SIZE}`;
  }
  return null;
}

// The same for dev cards: `dev` in the player's hand and `knights` already played.
export function devProblem(state, player, dev, knights) {
  const others = state.players.filter((_, i) => i !== player);
  for (const t of DEV_TYPES) {
    const left = Math.max(0, DEV_TOTAL[t] - devOut(others, t));
    if ((dev[t] ?? 0) + (t === 'knight' ? knights : 0) > left) return `Only ${left} ${DEV_NAMES[t]} left for this player: there are ${DEV_TOTAL[t]} in the game`;
  }
  return null;
}
const DEV_NAMES = { knight: 'knights', victoryPoint: 'victory point cards', roadBuilding: 'Road Building cards', yearOfPlenty: 'Year of Plenty cards', monopoly: 'Monopoly cards' };

// Why the editor should refuse these edits of one player, or null if they are fine.
export function editProblem(state, edits) {
  const find = op => edits.find(e => e.op === op);
  const hand = find('setHand'), dev = find('setDevCards'), played = find('setKnights');
  const problem = hand && handProblem(state, hand.player, hand.resources);
  if (problem || !(dev || played)) return problem || null;
  const { player } = dev ?? played, p = state.players[player];
  const held = Object.fromEntries(DEV_TYPES.map(t => [t, p.devCards.filter(c => c.type === t).length]));
  return devProblem(state, player, dev?.counts ?? held, played?.count ?? p.knightsPlayed);
}

// What could not happen in a real game, as [{ text, marks }] with the spots to ring.
// Only pointed out: half a position, or a house rule, is still worth studying.
export function positionWarnings(state) {
  const warnings = [];
  const corners = p => [...p.settlements, ...p.cities].map(b => b.intersectionIndex);
  const built = state.players.flatMap(corners);
  const close = built.filter(v => VERTEX_ADJACENCY[v].some(n => built.includes(n)));
  if (close.length) warnings.push({ text: 'These are too close together', marks: close.map(vertex => ({ vertex })) });
  const loose = state.players.flatMap(p => {
    let left = p.roads.map(r => r.edgeIndex);
    const reached = new Set(corners(p));
    for (let found = true; found;) {
      const joined = left.filter(e => EDGES[e].some(v => reached.has(v)));
      joined.forEach(e => EDGES[e].forEach(v => reached.add(v)));
      left = left.filter(e => !joined.includes(e));
      found = joined.length > 0;
    }
    return left;
  });
  if (loose.length) warnings.push({ text: loose.length === 1 ? 'This road leads to no settlement' : 'These roads lead to no settlement', marks: loose.map(edge => ({ edge })) });
  for (const p of state.players)
    for (const [kind, max] of Object.entries(PIECE_LIMITS))
      if (p[kind].length > max) warnings.push({ text: `${p.name} has ${p[kind].length} ${kind}. There are only ${max}`, marks: [] });
  return warnings;
}

// The edits needed to make a player match what was typed in the editor.
// `draft` holds only the fields that were touched: { name, hand, dev, knights }.
export function draftEdits(state, player, { name, hand, dev, knights }) {
  const p = state.players[player];
  const edits = [];
  if (name !== undefined && name.trim() && name.trim() !== p.name) edits.push({ op: 'setName', player, name: name.trim() });
  if (hand && RES.some(r => hand[r] !== p.resources[r])) edits.push({ op: 'setHand', player, resources: hand });
  if (dev && DEV_TYPES.some(t => (dev[t] ?? 0) !== p.devCards.filter(c => c.type === t).length)) edits.push({ op: 'setDevCards', player, counts: dev });
  if (knights !== undefined && knights !== p.knightsPlayed) edits.push({ op: 'setKnights', player, count: knights });
  return edits;
}
