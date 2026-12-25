// Game files and the autosave library. A game is stored as its creation
// options (seed, board, dice) plus its action list; the state is rebuilt by
// replaying, which also proves the file is internally consistent.
import { replay, ACTION_TYPES } from './engine.js';
import { validateBoard } from './boardGen.js';
import { RULES } from './gameState.js';
import { TWISTS } from './twist.js';
import { isFormat } from './format.js';
import { DICE_MODES, parseDiceScript, formatDiceQueue } from './dice.js';

export const FILE_FORMAT = 'catanalyst-game';
export const FILE_VERSION = 1;
const DUEL_VERSION = 2; // a game with a format of its own: the version before would play it by the wrong rules
export const STORAGE_KEY = 'catanalyst.games.v2';
// Where the site kept games before 2026-12-24. A tab still running that version
// rewrites this whole slot with only what it can read, so it is read, never written.
export const OLD_KEY = 'catanalyst.games';

export function exportGame(game, name = 'Catanalyst game') {
  const { seed, board, diceMode = 'random', diceQueue = [], rules = RULES, twist, format } = game.options;
  return JSON.stringify({
    format: FILE_FORMAT, version: format ? DUEL_VERSION : FILE_VERSION, name,
    options: { seed, board, diceMode, diceQueue, rules, twist, format }, actions: game.actions,
  }, null, 2);
}

// Checks the options object of a file. Returns clean options or an error string.
function readOptions(o) {
  if (!o || typeof o !== 'object') return 'Missing game options';
  if (!Number.isInteger(o.seed) || o.seed < 0 || o.seed > 0xFFFFFFFF) return 'Seed must be a whole number';
  const boardErrors = validateBoard(o.board, { free: true });
  if (boardErrors.length) return `Board: ${boardErrors[0]}`;
  const diceMode = o.diceMode ?? 'random';
  if (!DICE_MODES.includes(diceMode)) return `Unknown dice mode "${diceMode}"`;
  const queue = parseDiceScript(formatDiceQueue(Array.isArray(o.diceQueue) ? o.diceQueue : []));
  if (typeof queue === 'string' || (o.diceQueue !== undefined && !Array.isArray(o.diceQueue))) return 'Dice queue is malformed';
  // A game from before the rules were numbered replays under the first ones.
  const rules = o.rules ?? 1;
  if (!Number.isInteger(rules) || rules < 1 || rules > RULES) return `Unknown rules version ${o.rules}`;
  if (o.twist != null && !TWISTS.includes(o.twist)) return `Unknown twist "${o.twist}"`;
  if (o.format != null && !isFormat(o.format)) return `Unknown format "${o.format}"`;
  return {
    ...(o.twist ? { twist: o.twist } : {}),
    ...(o.format && o.format !== 'four' ? { format: o.format } : {}),
    rules,
    seed: o.seed,
    board: { tiles: o.board.tiles, numbers: o.board.numbers, ports: o.board.ports },
    diceMode,
    diceQueue: queue,
  };
}

// Rebuilds a game from stored options + actions. Returns the record or an error.
export function rebuildGame(rawOptions, actions) {
  const options = readOptions(rawOptions);
  if (typeof options === 'string') return options;
  if (!Array.isArray(actions)) return 'Actions must be a list';
  const unknown = actions.findIndex(a => !a || typeof a !== 'object' || !ACTION_TYPES.includes(a.type));
  if (unknown >= 0) return `Action ${unknown + 1} is not a recognised action`;
  const { states, error } = replay(options, actions);
  if (error) return `The moves do not replay: ${error}`;
  return { options, actions, state: states.at(-1) };
}

// Parses an imported file. Returns { name, game } or a message saying why not.
export function importGame(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return 'This file is not valid JSON.';
  }
  if (!data || typeof data !== 'object' || data.format !== FILE_FORMAT) return 'This is not a Catanalyst game file.';
  if (data.version !== FILE_VERSION && data.version !== DUEL_VERSION) return `Unsupported game file version ${data.version}.`;
  const game = rebuildGame(data.options, data.actions);
  if (typeof game === 'string') return `Could not load this game. ${game}.`;
  return { name: typeof data.name === 'string' && data.name.trim() ? data.name.trim().slice(0, 120) : 'Imported game', game };
}

// --- autosave library: [{ id, name, game, parent? }] plus the open game's id ---

const packEntry = ({ id, name, game, parent }) => ({ id, name, options: game.options, actions: game.actions, parent });

export const serializeLibrary = (games, currentId) => mergeLibrary(null, games, currentId, new Map());

// Reads one stored game back into a library entry, or null if it can't be read.
function readEntry(entry) {
  if (!entry || typeof entry.id !== 'string') return null;
  const game = rebuildGame(entry.options, entry.actions);
  return typeof game === 'string' ? null : { id: entry.id, name: String(entry.name ?? 'Saved game'), game, ...readParent(entry.parent) };
}

// The stored library as it is, unread, or null if there is none in the text.
function rawLibrary(text) {
  try {
    const lib = JSON.parse(text);
    return { ...lib, games: lib.games.filter(e => typeof e?.id === 'string') };
  } catch {
    return null;
  }
}

// `name`, with a number if one of `names` has it already.
export function freeName(name, names) {
  let free = name;
  for (let n = 2; names.includes(free); n++) free = `${name} (${n})`;
  return free;
}

// The library with one game's name changed. The game is a new object, so that it
// counts as changed when it is saved.
export function renamed(games, id, name) {
  const clean = name.trim().slice(0, 120);
  return clean ? games.map(g => (g.id === id ? { ...g, name: clean, game: { ...g.game } } : g)) : games;
}

// Two tabs share one library. `synced` holds, by id, the game this tab last read
// or wrote, so a game that is no longer that one was played on here.

// What to store: this tab's changes on top of whatever is there now.
export function mergeLibrary(storedText, games, currentId, synced) {
  const { games: stored, old } = rawLibrary(storedText) ?? { games: [] };
  const added = stored.filter(e => !synced.has(e.id) && !games.some(g => g.id === e.id));
  const mine = games.map(g => (synced.get(g.id) === g.game && stored.find(e => e.id === g.id)) || packEntry(g));
  return JSON.stringify({ version: FILE_VERSION, currentId, old, games: [...added, ...mine] });
}

// Stores the library's text. If there is no room, the old slot makes way: its games
// are in the text. Throws, with everything as it was, if that is not enough.
function store(storage, text) {
  try {
    storage.setItem(STORAGE_KEY, text);
  } catch (full) {
    const oldText = storage.getItem(OLD_KEY);
    if (oldText === null) throw full;
    storage.removeItem(OLD_KEY);
    try {
      storage.setItem(STORAGE_KEY, text);
    } catch {
      storage.setItem(OLD_KEY, oldText);
      throw full;
    }
  }
}

export const saveLibrary = (storage, games, currentId, synced) =>
  store(storage, mergeLibrary(storage.getItem(STORAGE_KEY), games, currentId, synced));

// The library after another tab stored `storedText`: its new games, moves and
// deletions, except where this tab has moves of its own to save or is hosting
// the game (`hostedId`). Marks what it takes as synced. The same list if nothing changed.
export function takeStored(storedText, games, synced, hostedId = null) {
  const stored = rawLibrary(storedText)?.games;
  if (!stored) return games;
  const mine = g => g.id === hostedId || synced.get(g.id) !== g.game;
  const take = e => {
    const entry = readEntry(e);
    if (entry) synced.set(entry.id, entry.game);
    return entry;
  };
  const next = games.flatMap(g => {
    if (mine(g)) return [g];
    const e = stored.find(x => x.id === g.id);
    if (!e) return [];
    return e.name === g.name && JSON.stringify(e.actions) === JSON.stringify(g.game.actions) ? [g] : [take(e) ?? g];
  });
  const added = stored.filter(e => !synced.has(e.id) && !games.some(g => g.id === e.id)).map(take).filter(Boolean);
  const same = !added.length && next.length === games.length && next.every((g, i) => g === games[i]);
  return same ? games : [...added, ...next];
}

// The library with the old slot's games in it. `old` remembers how many moves each
// had when it was taken in: that version could only add moves, so more means new ones.
function withOldGames(text, oldText) {
  const from = rawLibrary(oldText), lib = rawLibrary(text) ?? { ...from, games: [] };
  const fresh = (from?.games ?? []).filter(e => Array.isArray(e.actions) && lib.old?.[e.id] !== e.actions.length);
  if (!fresh.length) return text;
  const startsWith = (long, short) => Array.isArray(short) && Array.isArray(long) && JSON.stringify(long.slice(0, short.length)) === JSON.stringify(short);
  const games = [...lib.games], added = [];
  for (const e of fresh) {
    // The game, and the copy made if it was once played on differently in both.
    const copy = `${e.id}-old`, i = games.findIndex(g => (g.id === e.id || g.id === copy) && startsWith(e.actions, g.actions));
    if (i >= 0) games[i] = { ...games[i], actions: e.actions };
    else if (!games.some(g => g.id === e.id)) added.push(e);
    else if (!games.some(g => (g.id === e.id || g.id === copy) && startsWith(g.actions, e.actions))) added.push({ ...e, id: games.some(g => g.id === copy) ? `${copy}-${e.actions.length}` : copy, name: `${e.name} (other tab)` });
  }
  const old = { ...lib.old, ...Object.fromEntries(fresh.map(e => [e.id, e.actions.length])) };
  return JSON.stringify({ ...lib, old, games: [...added, ...games] });
}

// Reads the library when the site opens. The old slot is left alone, so nothing is
// lost if the site ever goes back a version, unless there is no room for both.
export function openLibrary(storage) {
  const stored = storage.getItem(STORAGE_KEY), oldText = storage.getItem(OLD_KEY);
  const text = withOldGames(stored, oldText);
  if (text !== stored) {
    try {
      store(storage, text);
    } catch {
      // no room: play on with what was read
    }
  }
  return parseLibrary(text);
}

// Which game a branch was cut from and after how many actions.
const readParent = p => (p && typeof p.id === 'string' && Number.isInteger(p.at) && p.at >= 0 ? { parent: { id: p.id, at: p.at } } : {});

// Tolerant: corrupt or foreign storage gives an empty library, and any single
// entry that no longer replays is dropped rather than breaking the rest.
export function parseLibrary(text) {
  try {
    const data = JSON.parse(text);
    if (!data || !Array.isArray(data.games)) return { games: [], currentId: null };
    const games = data.games.map(readEntry).filter(Boolean);
    const currentId = games.some(g => g.id === data.currentId) ? data.currentId : null;
    return { games, currentId };
  } catch {
    return { games: [], currentId: null };
  }
}
