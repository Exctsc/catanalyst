// A whole board off a picture, in the light people really play in.
import { readBoard } from '../src/game/readBoard.js';
import { alignFromHexes, readingProblem, fillPorts, overCounted, edgesOutside, toImagePixel } from '../src/game/boardImage.js';
import { readLands } from '../src/game/light.js';
import { lineUp } from '../src/game/lineUp.js';
import { validateBoard } from '../src/game/boardGen.js';
import { generateBoard } from '../src/game/boardGen.js';
import { HEX_CENTERS, SIZE, VERTICES } from '../src/game/gameRules.js';
import { createRng } from '../src/game/rng.js';
import { boardPicture } from './drawings.mjs';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}
const boards = [3, 8].map(n => generateBoard(createRng(n))[0]);
const read = (board, options) => { const p = boardPicture(board, options); return readBoard(p.getPixel, p.placement, p.w); };
const wrong = (r, board) => ({ land: r.tiles.filter((t, h) => t !== board.tiles[h]).length, numbers: r.numbers.filter((n, h) => n !== board.numbers[h]).length });

if (!process.env.QUICK) for (const [name, options] of [
  ['in daylight', {}],
  ['with the screen dimmed', { light: [0.55, 0.55, 0.55] }],
  ['with a warm evening screen', { light: [1, 0.77, 0.54] }],
  ['in a night look', { night: true }],
  ['in a night look with dark tokens', { night: true, dark: true }],
]) {
  for (const [i, board] of boards.entries()) {
    const r = read(board, options), w = wrong(r, board);
    check(`${name}, board ${i + 1}: ${w.land} lands and ${w.numbers} numbers wrong`, w.land === 0 && w.numbers === 0 && readingProblem(r) === null);
  }
}

// The picture ends above the last row of tiles, and the player presses "Use it anyway".
{
  const p = boardPicture(boards[0]), row = toImagePixel({ x: HEX_CENTERS[16].cx, y: HEX_CENTERS[16].cy }, p.placement, p.w).y - 0.8 * SIZE * p.w / p.placement.width;
  const r = readBoard((x, y) => (y > row ? null : p.getPixel(x, y)), p.placement, p.w, Array(19).fill('desert'));
  const looked = new Set([...r.checkLand, ...r.check]);
  check('tiles outside the picture are all to be checked, none is made up without a word', r.outside === 3 && [16, 17, 18].every(h => looked.has(h) && r.numbers[h] === null) && readingProblem(r) !== null);
  check('and the rest is read all the same', r.tiles.slice(0, 16).every((t, h) => t === boards[0].tiles[h] || looked.has(h)) && r.numbers.slice(0, 16).filter((n, h) => n !== boards[0].numbers[h] && !looked.has(h)).length === 0);
}

// Roads and houses on a coast the picture leaves out can't be read, so the player is told.
{
  const p = boardPicture(boards[0]), at = (x, y) => toImagePixel({ x, y }, p.placement, p.w);
  const left = at(Math.min(...VERTICES.map(v => v.x)) + 0.5 * SIZE, 0).x;
  check('a whole board has no coast cut off', edgesOutside(p.getPixel, p.placement, p.w) === 0);
  check('a crop into the tiles at the left loses the three coast edges of its middle row', edgesOutside((x, y) => (x < left ? null : p.getPixel(x, y)), p.placement, p.w) === 3);
}

// Glossy tiles with a thing standing in them, as in this app: the look of the tiles must not pull a
// board that was clicked right away from its place, and clicks beside the middle are still put right.
for (const [name, options] of [['by day', {}], ['at night', { night: true }]]) {
  const p = boardPicture(boards[0], { ...options, art: true });
  const out = at => Math.max(...VERTICES.map(v => { const a = toImagePixel(v, p.placement, p.w), b = toImagePixel(v, at, p.w); return Math.hypot(a.x - b.x, a.y - b.y); })) * p.placement.width / p.w / SIZE;
  const middle = h => toImagePixel({ x: HEX_CENTERS[h].cx, y: HEX_CENTERS[h].cy }, p.placement, p.w), k = SIZE * p.w / p.placement.width;
  const click = (x, y, u, v) => alignFromHexes({ x: middle(0).x + x * k, y: middle(0).y + y * k }, { x: middle(18).x + u * k, y: middle(18).y + v * k }, p.w);
  const stays = out(lineUp(p.getPixel, click(0, 0, 0, 0), p.w)), beside = [[0.1, 0.1, 0.1, 0], [0, -0.12, 0.1, 0.05]].map(c => out(lineUp(p.getPixel, click(...c), p.w)));
  const r = read(boards[0], { ...options, art: true }), bad = r.numbers.flatMap((n, h) => (n !== boards[0].numbers[h] ? [`${h}: ${boards[0].numbers[h]} as ${n}`] : []));
  check(`tiles with art ${name}: every number is read (${bad.join(', ') || 'all right'})`, bad.length === 0);
  check(`tiles with art ${name}: a board clicked right stays (${stays.toFixed(2)} of a hex out)`, stays < 0.06);
  check(`and clicks a little beside don't get worse (${beside.map(b => b.toFixed(2)).join(', ')})`, beside.every(b => b < 0.17));
}

// The robber's tile is greyed in some looks. If that makes another land of it, it is asked about.
{
  const LANDS = { hills: [200, 154, 139], forest: [100, 135, 112], pasture: [188, 196, 174], fields: [207, 179, 130], mountains: [148, 158, 176], desert: [201, 186, 170] };
  let silent = 0, tries = 0;
  for (const board of boards) for (let robbed = 0; robbed < 19; robbed++) {
    const colours = board.tiles.map((t, h) => LANDS[t].map((v, i) => (h === robbed ? 0.5 * v + 0.5 * [92, 86, 78][i] : v) + ((h * 7 + i * 5) % 5) - 2));
    const { tiles, unsure } = readLands(colours, board.numbers.map(n => n !== null));
    tries++;
    if (tiles.some((t, h) => t !== board.tiles[h] && !unsure.includes(h))) silent++;
  }
  check(`a greyed tile read as another land is always asked about (${silent} of ${tries} were not)`, silent === 0);
}

// A crop often cuts off a harbour or two: the others are kept, and the ones made up are said to be.
for (const board of boards) {
  for (const lost of [[0], [2, 3], [0, 4, 8], [1, 2, 3, 4, 5]]) {
    const seen = board.ports.filter((_, i) => !lost.includes(i)), { ports, guessed } = fillPorts(seen);
    check(`${seen.length} harbours seen: they stay, the other ${lost.length} are guesses, and the board is a real one`,
      seen.every((p, i) => ports[i].type === p.type && ports[i].vertices.join() === p.vertices.join())
      && guessed.join() === ports.map((_, i) => i).slice(seen.length).join() && ports.length === 9 && validateBoard({ ...board, ports }).length === 0);
  }
}
// Two of every number, one 2 and one 12: a number there is too much of was read wrong somewhere.
{
  const { numbers } = boards[0], twelve = numbers.indexOf(12), elevens = numbers.flatMap((n, h) => (n === 11 ? [h] : []));
  check('a right board has no number too much of', overCounted(numbers).length === 0);
  check('three elevens are all to be checked', overCounted(numbers.map((n, h) => (h === twelve ? 11 : n))).join() === [...elevens, twelve].sort((a, b) => a - b).join());
  check('and numbers that were not read are none', overCounted(numbers.map(() => null)).length === 0);
}

check('two harbours of one kind are kept as they were seen', (() => { const seen = boards[0].ports.slice(0, 7).map(p => ({ ...p, type: 'wheat' })); const { ports } = fillPorts(seen); return ports.length === 9 && ports.slice(0, 7).every(p => p.type === 'wheat'); })());

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
