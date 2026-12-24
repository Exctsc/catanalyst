import { isDeepStrictEqual } from 'node:util';
import { exportGame, importGame, serializeLibrary, parseLibrary, rebuildGame, mergeLibrary, takeStored, openLibrary, saveLibrary, freeName, renamed, STORAGE_KEY, OLD_KEY } from '../src/game/saveFile.js';
import { applyAction } from '../src/game/engine.js';
import { generateBoard } from '../src/game/boardGen.js';
import { createRng } from '../src/game/rng.js';
import { playGame } from './bot.mjs';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}

const [board] = generateBoard(createRng(31), { balanced: true });
let game = playGame({ seed: 31, board, diceMode: 'scripted', diceQueue: [{ total: 6 }, { die1: 2, die2: 2 }] }, 120);
game = applyAction(game, { type: 'sandbox', edit: { op: 'setRobber', hex: 3 } });

// --- export → import round trip
const text = exportGame(game, 'Training position');
const data = JSON.parse(text);
check('file holds board, seed and actions', data.options.seed === 31 && isDeepStrictEqual(data.options.board, board) && data.actions.length === game.actions.length);
const loaded = importGame(text);
check('import succeeds', typeof loaded !== 'string');
check('import keeps the name', loaded.name === 'Training position');
check('imported game is the identical state', isDeepStrictEqual(loaded.game.state, game.state));
check('imported game keeps its actions for replay', isDeepStrictEqual(loaded.game.actions, game.actions));
check('imported game can keep playing', typeof applyAction(loaded.game, { type: 'sandbox', edit: { op: 'setRobber', hex: 4 } }) !== 'string');

// --- malformed files are rejected with a clear message
const variant = patch => JSON.stringify({ ...data, ...patch });
const cases = [
  ['not JSON', '{oops', 'not valid JSON'],
  ['empty file', '', 'not valid JSON'],
  ['JSON but not a game', '[1,2,3]', 'not a Catanalyst game file'],
  ['wrong format tag', variant({ format: 'other' }), 'not a Catanalyst game file'],
  ['future version', variant({ version: 99 }), 'Unsupported game file version'],
  ['missing options', variant({ options: undefined }), 'Missing game options'],
  ['bad seed', variant({ options: { ...data.options, seed: 'abc' } }), 'Seed'],
  ['bad board', variant({ options: { ...data.options, board: { tiles: [] } } }), 'Board'],
  ['bad dice mode', variant({ options: { ...data.options, diceMode: 'loaded' } }), 'dice mode'],
  ['bad dice queue', variant({ options: { ...data.options, diceQueue: [{ total: 13 }] } }), 'Dice queue'],
  ['actions not a list', variant({ actions: 'roll' }), 'Actions must be a list'],
  ['unknown action', variant({ actions: [{ type: 'cheat' }] }), 'Action 1 is not a recognised action'],
  ['moves that do not replay', variant({ actions: [...data.actions.slice(0, 3), { type: 'placeRoad', player: 0, edge: 999 }] }), 'do not replay'],
];
for (const [label, input, expected] of cases) {
  const r = importGame(input);
  check(`rejects ${label}`, typeof r === 'string' && r.includes(expected));
}

// --- autosave library
const other = playGame({ seed: 8, board }, 30);
const library = [{ id: 'a', name: 'First', game }, { id: 'b', name: 'Second', game: other }];
const stored = serializeLibrary(library, 'b');
const back = parseLibrary(stored);
check('library round-trips every game', back.games.length === 2 && isDeepStrictEqual(back.games[0].game.state, game.state) && isDeepStrictEqual(back.games[1].game.state, other.state));
check('library remembers the open game', back.currentId === 'b');
check('library keeps names', back.games.map(g => g.name).join() === 'First,Second');
check('corrupt storage gives an empty library', isDeepStrictEqual(parseLibrary('{nope'), { games: [], currentId: null }));
check('missing storage gives an empty library', isDeepStrictEqual(parseLibrary(null), { games: [], currentId: null }));
const damaged = JSON.parse(stored);
damaged.games[0].actions = [{ type: 'teleport' }];
const partial = parseLibrary(JSON.stringify(damaged));
check('one broken entry is dropped, the rest survive', partial.games.length === 1 && partial.games[0].id === 'b');
check('stale current id falls back to none', parseLibrary(serializeLibrary(library, 'zzz')).currentId === null);
check('rebuildGame reports errors as strings', typeof rebuildGame({ seed: 1 }, []) === 'string');

// --- two tabs, one library. `synced` is what this tab last read or wrote, by id.
const entry = (id, g, extra = {}) => ({ id, name: id, game: g, ...extra });
const syncedWith = games => new Map(games.map(e => [e.id, e.game]));
const ids = text => JSON.parse(text).games.map(e => e.id).join();
const moves = (text, id) => JSON.parse(text).games.find(e => e.id === id)?.actions.length;
const start = playGame({ seed: 9, board }, 20), later = applyAction(start, { type: 'sandbox', edit: { op: 'setRobber', hex: 5 } });
const here = [entry('g', start)];
check('merge: with nothing stored it is just this library', isDeepStrictEqual(JSON.parse(mergeLibrary(null, here, 'g', new Map())), JSON.parse(serializeLibrary(here, 'g'))));
check('merge: damaged storage does not stop a save', ids(mergeLibrary('{nope', here, 'g', syncedWith(here))) === 'g');
const other2 = serializeLibrary([entry('new', other, { parent: { id: 'g', at: 3 } }), entry('g', later)], 'new');
let merged = mergeLibrary(other2, here, 'g', syncedWith(here));
check('merge: a game made in another tab is kept, parent and all', ids(merged) === 'new,g' && JSON.parse(merged).games[0].parent.at === 3);
check('merge: moves made in another tab are kept', moves(merged, 'g') === 21);
merged = mergeLibrary(other2, [entry('g', other)], 'g', syncedWith(here));
check('merge: a game played on here is saved from here', moves(merged, 'g') === 30);
check('merge: a game deleted here stays deleted', ids(mergeLibrary(other2, [], null, syncedWith(here))) === 'new');
check('merge: an entry this version cannot read is left alone', ids(mergeLibrary(JSON.stringify(damaged), [entry('b', other)], 'b', syncedWith([entry('b', other)]))) === 'a,b');

let synced = syncedWith(here), taken = takeStored(other2, here, synced);
check('take: new games and new moves come in, newest first', taken.map(e => e.id).join() === 'new,g' && taken[1].game.actions.length === 21 && taken[0].parent.at === 3);
check('take: taking again changes nothing, not even the list itself', takeStored(other2, taken, synced) === taken);
synced = syncedWith(here);
const played = [entry('g', other)];
check('take: a game with unsaved moves here is left alone', takeStored(serializeLibrary([entry('g', later)], 'g'), played, synced)[0].game === other);
check('take: a game that is being hosted here is left alone', takeStored(serializeLibrary([entry('g', later)], 'g'), here, syncedWith(here), 'g') === here);
check('take: a game deleted in the other tab goes away', takeStored(serializeLibrary([], null), here, syncedWith(here)).length === 0);
check('take: but not one that was never saved', takeStored(serializeLibrary([], null), here, new Map()) === here);
check('take: storage that was cleared or damaged takes nothing away', takeStored(null, here, syncedWith(here)) === here && takeStored('{nope', here, syncedWith(here)) === here);
check('take: a game deleted here does not come back', takeStored(other2, [], new Map([['g', start], ['new', other]])).length === 0);

// --- names
check('a name nobody has is kept', freeName('Final', ['Game 1']) === 'Final');
check('a second one of the same name gets a number', freeName('Final', ['Final', 'Final (2)', 'x']) === 'Final (3)');
{
  const list = [entry('a', start), entry('b', other)], was = syncedWith(list), text = serializeLibrary(list, 'a');
  const mine = renamed(list, 'a', '  Lost to Mia  ');
  check('a new name is trimmed, and nothing else changes', mine[0].name === 'Lost to Mia' && isDeepStrictEqual(mine[0].game, list[0].game) && mine[1] === list[1]);
  check('an empty name is no name', renamed(list, 'a', '   ') === list);
  const saved = mergeLibrary(text, mine, 'a', was);
  check('a new name is saved', parseLibrary(saved).games.map(g => g.name).join() === `Lost to Mia,${list[1].name}`);
  check('and reaches another open tab', takeStored(saved, list, syncedWith(list)).map(g => g.name).join() === `Lost to Mia,${list[1].name}`);
}

// --- moving to the new storage slot, which a tab still running the old site can't overwrite
const storage = (items = {}, room = Infinity) => ({
  items,
  getItem: k => items[k] ?? null,
  setItem(k, v) {
    if (Object.entries({ ...items, [k]: v }).reduce((n, [, x]) => n + x.length, 0) > room) throw new Error('QuotaExceededError');
    items[k] = v;
  },
  removeItem(k) { delete items[k]; },
});
// The old site stored no rules, twist or parent.
const oldText = (games, currentId = null) => JSON.stringify({ version: 1, currentId, games: games.map(({ id, name, game: { options: { seed, board: b, diceMode, diceQueue }, actions } }) => ({ id, name, options: { seed, board: b, diceMode, diceQueue }, actions })) });
const names = lib => lib.games.map(e => `${e.id}:${e.game.actions.length}`).join();
const shorter = playGame({ seed: 9, board }, 12);
check('the new slot is not the old one', STORAGE_KEY !== OLD_KEY && OLD_KEY === 'catanalyst.games');
let box = storage({ [OLD_KEY]: oldText([entry('g', shorter), entry('h', other)], 'h') });
const before = box.items[OLD_KEY];
let lib = openLibrary(box);
check('first visit: every old game is there, under the old rules', names(lib) === 'g:12,h:30' && lib.currentId === 'h' && lib.games.every(e => e.game.options.rules === 1));
check('first visit: the old slot is left as it was', box.items[OLD_KEY] === before);
const saveNew = (games, was) => box.setItem(STORAGE_KEY, mergeLibrary(box.getItem(STORAGE_KEY), games, null, syncedWith(was)));
saveNew([entry('new', start), lib.games[0]], lib.games); // made one, deleted h
check('a game deleted since does not come back', names(openLibrary(box)) === 'new:20,g:12');
box.items[OLD_KEY] = oldText([entry('g', start), entry('late', other)]);
lib = openLibrary(box);
check('moves and games from a tab still on the old site come in', names(lib) === 'late:30,new:20,g:20');
check('and only once', names(openLibrary(box)) === 'late:30,new:20,g:20');
const forked = applyAction(lib.games[2].game, { type: 'sandbox', edit: { op: 'setRobber', hex: 5 } });
saveNew([...lib.games.slice(0, 2), { ...lib.games[2], game: forked }], lib.games);
box.items[OLD_KEY] = oldText([entry('g', playGame({ seed: 9, board }, 25)), entry('late', other)]);
lib = openLibrary(box);
check('a game played on in both tabs is kept both ways', lib.games.length === 4 && lib.games.some(e => e.id === 'g' && e.game.actions.length === 21) && lib.games.some(e => e.id !== 'g' && e.name.startsWith('g ') && e.game.actions.length === 25));
box.items[OLD_KEY] = oldText([entry('g', playGame({ seed: 9, board }, 28)), entry('late', other)]);
lib = openLibrary(box);
check('and the old tab\'s copy grows, instead of a new copy at each visit', lib.games.length === 4 && lib.games.filter(e => e.name.startsWith('g ')).map(e => e.game.actions.length).join() === '28');
box = storage({ [OLD_KEY]: oldText([entry('g', start)]) }); box.setItem(STORAGE_KEY, serializeLibrary([entry('g', later)], 'g'));
check('an old tab that is behind changes nothing', names(openLibrary(box)) === 'g:21');
box = storage({ [OLD_KEY]: before }, before.length * 1.5);
lib = openLibrary(box);
check('no room for both copies: the games move over', names(lib) === 'g:12,h:30' && names(parseLibrary(box.items[STORAGE_KEY])) === 'g:12,h:30' && !(OLD_KEY in box.items));
box = storage({ [OLD_KEY]: before }, before.length); // not even that
check('no room at all: nothing is lost', names(openLibrary(box)) === 'g:12,h:30' && box.items[OLD_KEY] === before);
box = storage({}, before.length * 2.4);
box.items[OLD_KEY] = before; lib = openLibrary(box); // both fit, until there is more to save
saveLibrary(box, [entry('new', playGame({ seed: 9, board }, 60)), ...lib.games], 'new', syncedWith(lib.games));
check('room runs out while playing: the old slot makes way', names(openLibrary(box)) === 'new:60,g:12,h:30' && !(OLD_KEY in box.items));
box = storage({ [OLD_KEY]: before, [STORAGE_KEY]: 'x' }, before.length + 1);
let refused = false;
try { saveLibrary(box, lib.games, null, new Map()); } catch { refused = true; }
check('no room even then: says so and leaves the old slot', refused && box.items[OLD_KEY] === before);
check('a first-time visitor gets an empty library', names(openLibrary(storage())) === '');
check('a damaged old slot is ignored', names(openLibrary(storage({ [OLD_KEY]: '{nope' }))) === '');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
