// A whole board off a picture, in the light people really play in.
import { readBoard } from '../src/game/readBoard.js';
import { readingProblem, fillPorts, overCounted, edgesOutside, toImagePixel } from '../src/game/boardImage.js';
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
