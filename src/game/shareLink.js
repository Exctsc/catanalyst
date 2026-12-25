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

const VERSION = 1, DUEL_VERSION = 2; // 2: with a format after the note, which the version before would leave out and play wrong
const MAX_MOVES = 3000;
const MAX_TEXT = 400_000; // characters after unpacking; a real game is under 5,000
const RES = ['brick', 'wood', 'ore', 'wheat', 'sheep'];

const BROKEN = 'This link is damaged. Ask for it again, and check that all of it was copied.';

const char = n => String.fromCharCode(48 + n);
const counts = cards => RES.map(r => char(cards[r] ?? 0)).join('');
const cardsOf = (nums, all) => Object.fromEntries(RES.flatMap((r, i) => (all || nums[i] ? [[r, nums[i]]] : [])));

// letter: [type, how many characters follow, pack(action), unpack(numbers, player)].
// REST means everything up to a line break.
const REST = -1;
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
  l: ['setDiceLine', REST, a => a.rolls.map(r => char(r.die1) + char(r.die2)).join(''), n => ({ type: 'setDiceLine', rolls: n.flatMap((die1, i) => (i % 2 ? [] : [{ die1, die2: n[i + 1] }])) })],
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
      if ((length === REST || text.length === length) && equal(unpack(numbers(text), player), action)) return letter + text + (length === REST ? '\n' : '');
    } catch { /* an odd move: write it out below */ }
  }
  return `${JSON_MOVE}${JSON.stringify(action)}\n`;
}
const numbers = text => [...text].map(c => c.charCodeAt(0) - 48);

// The moves from number `from` on; the ones before it only set the scene.
function packMoves(options, actions, from = 0) {
  let state = createGame(options), text = '';
  actions.forEach((action, i) => {
    if (i >= from) text += packMove(action, state.currentPlayerIndex);
    state = dispatch(state, action);
  });
  return text;
}

// Returns `before` plus the packed moves, or null when a move is unreadable or not allowed.
function unpackMoves(options, text, before = []) {
  let state = before.reduce(dispatch, createGame(options));
  const actions = [...before];
  for (let i = 0; i < text.length;) {
    const move = MOVES[text[i]];
    const toBreak = text[i] === JSON_MOVE || move?.[1] === REST;
    if (actions.length >= MAX_MOVES || (!move && !toBreak)) return null;
    const end = toBreak ? text.indexOf('\n', i) : i + 1 + move[1];
    if (end < 0 || end > text.length) return null;
    const args = text.slice(i + 1, end);
    const action = move ? move[3](numbers(args), state.currentPlayerIndex) : JSON.parse(args);
    state = dispatch(state, action);
    if (typeof state === 'string') return null;
    actions.push(action);
    i = toBreak ? end + 1 : end;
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

const shortName = name => [...String(name ?? '')].slice(0, 120).join('');
// A word to whoever opens the link, on one line; null if there is none.
export const NOTE_MAX = 200;
const tidyNote = note => (typeof note === 'string' && [...note.replace(/\s+/g, ' ').trim()].slice(0, NOTE_MAX).join('')) || null;

// The code for a game opened after `at` moves, or null if it is too long to share.
// For a what-if line, `real` is { name, game, at }: the game it was cut from and
// after how many moves. Only the real moves after the cut are added.
export async function encodeShare({ name, game, at = game.actions.length, real = null, note = null }) {
  if (game.actions.length > MAX_MOVES || real?.game.actions.length > MAX_MOVES) return null;
  const start = g => JSON.stringify([g.options, g.actions.slice(0, real.at)]);
  const withReal = real && start(real.game) === start(game);
  const { seed, board = DEFAULT_BOARD, diceMode = 'random', diceQueue = [], rules = 1, twist = null, format = null } = game.options;
  const code = encodeBoard(board), words = tidyNote(note);
  return toBase64(await deflate(JSON.stringify([
    format ? DUEL_VERSION : VERSION, shortName(name), at, rules, seed, DICE_MODES.indexOf(diceMode), formatDiceQueue(diceQueue), twist,
    equal(decodeBoard(code), board) ? code : board,
    packMoves(game.options, game.actions),
    ...(withReal ? [[shortName(real.name), real.at, packMoves(game.options, real.game.actions, real.at)]] : words || format ? [null] : []),
    ...(words || format ? [words] : []),
    ...(format ? [format] : []),
  ])));
}

// Returns { name, game, at, real, note }, or a message saying why the link can't be opened.
export async function decodeShare(code) {
  if (typeof code !== 'string' || !/^[\w-]+$/.test(code)) return BROKEN;
  try {
    const data = JSON.parse(await inflate(fromBase64(code)));
    if (!Array.isArray(data)) return BROKEN;
    const [version, name, at, rules, seed, dice, queue, twist, board, moves, realPart = null, note = null, format = null] = data;
    if (version !== VERSION && version !== DUEL_VERSION) return 'This link was made by a newer version. Reload the page and try again.';
    const raw = {
      seed, rules, diceMode: DICE_MODES[dice], diceQueue: parseDiceScript(String(queue)), twist, format,
      board: typeof board === 'string' ? decodeBoard(board) : board,
    };
    const start = rebuildGame(raw, []); // checks the options before any move is read
    if (typeof start === 'string' || typeof moves !== 'string') return BROKEN;
    const actions = unpackMoves(start.options, moves);
    if (!actions) return BROKEN;
    const game = rebuildGame(raw, actions);
    if (typeof game === 'string') return BROKEN;
    const title = (text, otherwise) => (typeof text === 'string' && text.trim() ? text.trim().slice(0, 120) : otherwise);
    let real = null;
    if (realPart) {
      const [realName, cut, rest] = realPart;
      if (!Number.isInteger(cut) || cut < 0 || cut > actions.length || typeof rest !== 'string') return BROKEN;
      const realActions = unpackMoves(start.options, rest, actions.slice(0, cut));
      const realGame = realActions && rebuildGame(raw, realActions);
      if (!realGame || typeof realGame === 'string') return BROKEN;
      real = { name: title(realName, 'Real game'), game: realGame, at: cut };
    }
    return {
      name: title(name, 'Shared game'),
      game,
      real,
      note: tidyNote(note),
      at: Number.isInteger(at) ? Math.max(0, Math.min(actions.length, at)) : actions.length,
    };
  } catch {
    return BROKEN;
  }
}

export const shareLink = (code, base) => `${base}#game=${code}`;
export const readShareHash = hash => (hash.startsWith('#game=') ? hash.slice(6) : null);
