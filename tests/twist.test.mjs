// Flip the pips: settle on hexes you can see, then the numbers are dealt.
// Flip the hexes: settle on numbers you can see, then the terrain is dealt.
import { isDeepStrictEqual } from 'node:util';
import { newGame, applyAction, replay, undo } from '../src/game/engine.js';
import { createGame } from '../src/game/gameState.js';
import { generateBoard, isBalanced, validateBoard } from '../src/game/boardGen.js';
import { createRng } from '../src/game/rng.js';
import { DEFAULT_BOARD, VERTEX_TO_HEXES, TILE_TO_RESOURCE } from '../src/game/gameRules.js';
import { vertexPips } from '../src/game/analysis.js';
import { exportGame, importGame } from '../src/game/saveFile.js';
import { createRoom, hostReceive, guestReceive, emptyView } from '../src/game/online.js';
import { whatIf, freshBranch, compareLines } from '../src/game/whatif.js';
import { chooseAction, playGame } from './bot.mjs';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}
const sorted = a => [...a].map(String).sort();
const total = r => Object.values(r).reduce((x, y) => x + y, 0);
const [balanced] = generateBoard(createRng(5), { balanced: true });
const desert = balanced.tiles.indexOf('desert');

// Plays setup up to and including `n` of its 16 actions.
function setup(game, n = 16) {
  let g = game;
  for (let i = 0; i < n; i++) g = applyAction(g, chooseAction(g.state, {}));
  return g;
}

// --- Flip the pips
const pips = newGame({ seed: 11, board: balanced, twist: 'pips' });
check('pips: every number is hidden at the start', pips.state.board.numbers.every(n => n === null));
check('pips: the hexes and ports are in plain sight', isDeepStrictEqual(pips.state.board.tiles, balanced.tiles) && isDeepStrictEqual(pips.state.board.ports, balanced.ports));
check('pips: says which hexes hide a number, and it is not the desert', pips.state.hidden.kind === 'pips' && pips.state.hidden.hexes.length === 18 && !pips.state.hidden.hexes.includes(desert));
check('pips: the state does not give away where the numbers were', isDeepStrictEqual(pips.state.hidden.pool, [...pips.state.hidden.pool].sort((a, b) => a - b)));
const almost = setup(pips, 15);
check('pips: still hidden before the last road', almost.state.hidden !== null && almost.state.board.numbers.every(n => n === null));
const second = almost.state.players.map(p => p.settlements[1]).filter(Boolean);
check('pips: starting cards come from the hexes, as usual', second.length === 4 && almost.state.players.every((p, i) =>
  total(p.resources) === VERTEX_TO_HEXES[almost.state.players[i].settlements[1].intersectionIndex].filter(h => TILE_TO_RESOURCE[balanced.tiles[h]]).length));
const dealt = setup(pips);
check('pips: the numbers land with the last road', dealt.state.phase === 'play' && dealt.state.hidden === null);
check('pips: the same 18 numbers, none on the desert', isDeepStrictEqual(sorted(dealt.state.board.numbers), sorted(balanced.numbers)) && dealt.state.board.numbers[desert] === null);
check('pips: in new places', !isDeepStrictEqual(dealt.state.board.numbers, balanced.numbers));
check('pips: the board that was started from is not changed', pips.options.board === balanced && balanced.numbers.some(n => n !== null));
check('pips: a finished board is a legal board', validateBoard(dealt.state.board).length === 0);
check('pips: the log says so', dealt.state.log.some(l => /numbers/i.test(l.text)));
const seeds = Array.from({ length: 25 }, (_, i) => setup(newGame({ seed: 100 + i, board: balanced, twist: 'pips' })).state.board.numbers);
check('pips: a balanced board stays balanced after the deal', seeds.every(isBalanced));
check('pips: every game deals differently', new Set(seeds.map(String)).size === 25);
const loose = generateBoard(createRng(2), {})[0];
check('pips: fixture board is not balanced', !isBalanced(loose.numbers));
check('pips: an unbalanced board deals freely', Array.from({ length: 25 }, (_, i) => setup(newGame({ seed: i, board: loose, twist: 'pips' })).state.board.numbers).some(n => !isBalanced(n)));

// --- Flip the hexes
const hexes = newGame({ seed: 11, board: balanced, twist: 'hexes' });
check('hexes: every number is in plain sight', isDeepStrictEqual(hexes.state.board.numbers, balanced.numbers));
check('hexes: the terrain is hidden, except the hex with no number', hexes.state.board.tiles.every((t, h) => (h === desert ? t === 'desert' : t === 'hidden')));
check('hexes: the robber still starts on the desert', hexes.state.robberHex === desert);
const almostHex = setup(hexes, 15);
check('hexes: no starting cards while the land is unknown', almostHex.state.players.every(p => total(p.resources) === 0));
const land = setup(hexes);
check('hexes: the land appears with the last road', land.state.hidden === null && !land.state.board.tiles.includes('hidden'));
check('hexes: the same terrain pieces, in new places', isDeepStrictEqual(sorted(land.state.board.tiles), sorted(balanced.tiles)) && !isDeepStrictEqual(land.state.board.tiles, balanced.tiles));
check('hexes: numbers do not move', isDeepStrictEqual(land.state.board.numbers, balanced.numbers));
check('hexes: starting cards are paid from the second settlement then', land.state.players.every(p =>
  total(p.resources) === VERTEX_TO_HEXES[p.settlements[1].intersectionIndex].filter(h => TILE_TO_RESOURCE[land.state.board.tiles[h]]).length));
check('hexes: those cards leave the bank', total(land.state.bank) === 95 - land.state.players.reduce((n, p) => n + total(p.resources), 0));
check('hexes: pips still count while the land is hidden', vertexPips(hexes.state.board, 0) === vertexPips(balanced, 0));

// --- Both, across the rest of the app
for (const twist of ['pips', 'hexes']) {
  const game = playGame({ seed: 21, board: balanced, twist });
  check(`${twist}: a whole game plays to a winner`, game.state.winner !== null);
  check(`${twist}: it replays exactly`, isDeepStrictEqual(replay(game.options, game.actions).states.at(-1), game.state));
  const file = importGame(exportGame(game));
  check(`${twist}: it exports and imports`, typeof file !== 'string' && isDeepStrictEqual(file.game.state, game.state));
  check(`${twist}: undoing the last road hides the board again`, undo(setup(game.options && newGame(game.options))).state.hidden !== null);

  // What if I had settled somewhere else? The deal must be the same one.
  const line = whatIf(game, 0);
  const other = [...Array(54).keys()].reverse().reduce((g, v) => {
    if (g.state.setup?.expecting !== 'settlement' || g.actions.length > 1) return g;
    const next = applyAction(g, { type: 'placeSettlement', player: 0, vertex: v });
    return typeof next === 'string' ? g : next;
  }, line);
  const done = setup(other, 15);
  const after = game.actions.findIndex((_, i) => i >= 16);
  const realBoard = replay(game.options, game.actions).states[after].board;
  check(`${twist}: settling elsewhere on a what-if line gets the same deal`, done.state.hidden === null && isDeepStrictEqual(done.state.board, realBoard));
  check(`${twist}: the two can be compared`, compareLines(game, 0, done) !== null);
  check(`${twist}: new dice from setup means a new deal`, !isDeepStrictEqual(setup(freshBranch(game, 0, 77)).state.board, realBoard));

  // Editing a position during setup and playing on must not leave a blank board.
  const edited = [{ op: 'setHand', player: 0, resources: { brick: 1, wood: 2, ore: 0, wheat: 0, sheep: 0 } }, { op: 'resume' }]
    .reduce((g, edit) => applyAction(g, { type: 'sandbox', edit }), setup(newGame({ seed: 3, board: balanced, twist }), 6));
  check(`${twist}: leaving the editor deals the board`, edited.state.hidden === null && validateBoard(edited.state.board).length === 0);
  check(`${twist}: and keeps the hand that was typed`, isDeepStrictEqual(edited.state.players[0].resources, { brick: 1, wood: 2, ore: 0, wheat: 0, sheep: 0 }));

  // A friend joining online in the middle of setup sees the same hidden board.
  const room = createRoom(setup(newGame({ seed: 8, twist }), 5));
  const { out } = hostReceive(room, 'ann', { t: 'hello', name: 'Ann' });
  const sync = out.find(o => o.msg.t === 'sync').msg;
  const view = guestReceive(emptyView(), JSON.parse(JSON.stringify(sync)));
  check(`${twist}: a guest who joins during setup has the same game`, view.game && isDeepStrictEqual(view.game.state, room.game.state));
}
const plain = createGame({ seed: 1 });
check('a normal game hides nothing', plain.hidden === null && plain.board === DEFAULT_BOARD);
const bad = JSON.parse(exportGame(pips));
bad.options.twist = 'upside down';
check('an unknown twist in a file is refused', typeof importGame(JSON.stringify(bad)) === 'string');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
