// A whole game packed into a link, opened at one exact moment: "try my
// position" for coaches and videos. Nothing is uploaded; the game is the link.
//
// The code is a short text form of the game, deflated, in base64url. A move is
// one letter plus one character per number in it. The player is left out when
// it is whoever's turn it is, so moves are packed and unpacked while replaying.
// Any move the letters can't say exactly is written as JSON instead, so a link
// never changes a game.
import { dispatch } from './engine.js';
import { createGame } from './gameState.js';
import { rebuildGame } from './saveFile.js';
import { encodeBoard, decodeBoard } from './boardCode.js';
import { DEFAULT_BOARD } from './gameRules.js';
import { DICE_MODES, formatDiceQueue, parseDiceScript } from './dice.js';

const VERSION = 1;
const MAX_MOVES = 3000;
const MAX_TEXT = 400_000; // characters after unpacking; a real game is under 5,000
const RES = ['brick', 'wood', 'ore', 'wheat', 'sheep'];

const BROKEN = 'This link is damaged. Ask for it again, and check that all of it was copied.';

const char = n => String.fromCharCode(48 + n);
const counts = cards => RES.map(r => char(cards[r] ?? 0)).join('');
const cardsOf = (nums, all) => Object.fromEntries(RES.flatMap((r, i) => (all || nums[i] ? [[r, nums[i]]] : [])));

// letter: [type, how many characters follow, pack(action), unpack(numbers, player)]
const simple = type => [type, 0, () => '', (_, player) => ({ type, player })];
const spot = (type, key) => [type, 1, a => char(a[key]), ([n], player) => ({ type, player, [key]: n })];
const answer = type => [type, 1, a => char(a.player), ([player]) => ({ type, player })];
const discard = all => ['discard', 6, a => char(a.player) + counts(a.cards), ([player, ...n]) => ({ type: 'discard', player, cards: cardsOf(n, all) })];
const MOVES = {
  r: ['roll', 0, () => '', () => ({ type: 'roll' })],
  e: ['endTurn', 0, () => '', () => ({ type: 'endTurn' })],
  s: spot('placeSettlement', 'vertex'),
  w: spot('placeRoad', 'edge'),
  c: spot('upgradeToCity', 'vertex'),
  h: spot('moveRobber', 'hex'),
  t: spot('steal', 'victim'),
  v: simple('buyDevCard'),
  k: simple('playKnight'),
  o: simple('playRoadBuilding'),
  q: simple('skipRoadBuilding'),
  a: answer('acceptTrade'),
  f: answer('declineTrade'),
  x: discard(false),
  X: discard(true),
  b: ['bankTrade', 2, a => char(RES.indexOf(a.give)) + char(RES.indexOf(a.receive)), ([g, r], player) => ({ type: 'bankTrade', player, give: RES[g], receive: RES[r] })],
  m: ['playMonopoly', 1, a => char(RES.indexOf(a.resource)), ([r], player) => ({ type: 'playMonopoly', player, resource: RES[r] })],
  y: ['playYearOfPlenty', 2, a => a.picks.map(r => char(RES.indexOf(r))).join(''), (n, player) => ({ type: 'playYearOfPlenty', player, picks: n.map(i => RES[i]) })],
  p: ['proposeTrade', 11, a => char(a.to) + counts(a.give) + counts(a.get), ([to, ...n], player) => ({ type: 'proposeTrade', player, to, give: cardsOf(n.slice(0, 5), true), get: cardsOf(n.slice(5), true) })],
};
const JSON_MOVE = 'j'; // followed by JSON and a line break, which JSON never contains

// The same move or board. The order of an action's own keys means nothing, but
// the order of the cards inside it does: the log lists them that way.
const flat = v => JSON.stringify(Object.keys(v).sort().map(k => [k, v[k]]));
const equal = (a, b) => flat(a) === flat(b);

function packMove(action, player) {
  for (const [letter, [type, length, pack, unpack]] of Object.entries(MOVES)) {
    if (type !== action.type) continue;
    try {
      const text = pack(action);
      if (text.length === length && equal(unpack(numbers(text), player), action)) return letter + text;
    } catch { /* an odd move: write it out below */ }
  }
  return `${JSON_MOVE}${JSON.stringify(action)}\n`;
}
const numbers = text => [...text].map(c => c.charCodeAt(0) - 48);

function packMoves(options, actions) {
  let state = createGame(options), text = '';
  for (const action of actions) {
    text += packMove(action, state.currentPlayerIndex);
    state = dispatch(state, action);
  }
  return text;
}

// Returns the actions, or null when a move is unreadable or not allowed.
function unpackMoves(options, text) {
  let state = createGame(options);
  const actions = [];
  for (let i = 0; i < text.length;) {
    if (actions.length >= MAX_MOVES) return null;
    let action;
    if (text[i] === JSON_MOVE) {
      const end = text.indexOf('\n', i);
      if (end < 0) return null;
      action = JSON.parse(text.slice(i + 1, end));
      i = end + 1;
    } else {
      const move = MOVES[text[i]];
      if (!move) return null;
      const args = text.slice(i + 1, i + 1 + move[1]);
      if (args.length !== move[1]) return null;
      action = move[3](numbers(args), state.currentPlayerIndex);
      i += 1 + move[1];
    }
    const next = dispatch(state, action);
    if (typeof next === 'string') return null;
    actions.push(action);
    state = next;
  }
  return actions;
}

const toBase64 = bytes => btoa(Array.from(bytes, b => String.fromCharCode(b)).join('')).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const fromBase64 = code => Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));

async function deflate(text) {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// Unpacks a piece at a time, so a link that grows without end is dropped early.
async function inflate(bytes) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const decoder = new TextDecoder();
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    text += decoder.decode(value, { stream: true });
    if (text.length > MAX_TEXT) { reader.cancel().catch(() => {}); throw new Error('too long'); }
  }
}

// The code for a game opened after `at` moves, or null if it is too long to share.
export async function encodeShare({ name, game, at = game.actions.length }) {
  if (game.actions.length > MAX_MOVES) return null;
  const { seed, board = DEFAULT_BOARD, diceMode = 'random', diceQueue = [], rules = 1, twist = null } = game.options;
  const code = encodeBoard(board);
  return toBase64(await deflate(JSON.stringify([
    VERSION, [...String(name ?? '')].slice(0, 120).join(''), at, rules, seed, DICE_MODES.indexOf(diceMode), formatDiceQueue(diceQueue), twist,
    equal(decodeBoard(code), board) ? code : board,
    packMoves(game.options, game.actions),
  ])));
}

// Returns { name, game, at }, or a message saying why the link can't be opened.
export async function decodeShare(code) {
  if (typeof code !== 'string' || !/^[\w-]+$/.test(code)) return BROKEN;
  try {
    const data = JSON.parse(await inflate(fromBase64(code)));
    if (!Array.isArray(data)) return BROKEN;
    const [version, name, at, rules, seed, dice, queue, twist, board, moves] = data;
    if (version !== VERSION) return 'This link was made by a newer version. Reload the page and try again.';
    const raw = {
      seed, rules, diceMode: DICE_MODES[dice], diceQueue: parseDiceScript(String(queue)), twist,
      board: typeof board === 'string' ? decodeBoard(board) : board,
    };
    const start = rebuildGame(raw, []); // checks the options before any move is read
    if (typeof start === 'string' || typeof moves !== 'string') return BROKEN;
    const actions = unpackMoves(start.options, moves);
    if (!actions) return BROKEN;
    const game = rebuildGame(raw, actions);
    if (typeof game === 'string') return BROKEN;
    return {
      name: typeof name === 'string' && name.trim() ? name.trim().slice(0, 120) : 'Shared game',
      game,
      at: Number.isInteger(at) ? Math.max(0, Math.min(actions.length, at)) : actions.length,
    };
  } catch {
    return BROKEN;
  }
}

export const shareLink = (code, base) => `${base}#game=${code}`;
export const readShareHash = hash => (hash.startsWith('#game=') ? hash.slice(6) : null);
