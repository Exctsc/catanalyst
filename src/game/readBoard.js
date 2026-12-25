// Everything that can be read off a screenshot of a board, once two of its hexes were pressed.
import { readNumbers, readPorts, hexesOutside, edgesOutside, overCounted } from './boardImage.js';
import { findPaper, byDaylight, landColours, readLands } from './light.js';
import { lineUp } from './lineUp.js';
import { readPieces, piecesFor } from './pieceImage.js';

// getPixel(x, y) → [r, g, b] or null outside the picture, which is `naturalWidth` wide.
// `clicked`: the placement by the two presses. `now`: the lands on the board, kept where the picture shows none.
export function readBoard(getPixel, clicked, naturalWidth, now = []) {
  const placement = lineUp(getPixel, clicked, naturalWidth);
  const paper = findPaper(getPixel, placement, naturalWidth), { daylight, tokens } = byDaylight(getPixel, paper);
  const read = readNumbers(tokens, placement, naturalWidth);
  const land = readLands(landColours(daylight, placement, naturalWidth), read.numbers.map((n, h) => (n !== null || (paper?.seen[h] ?? null))));
  const tiles = land.tiles.map((t, h) => t ?? now[h] ?? 'desert');
  const ports = readPorts(daylight, placement, naturalWidth);
  const numbers = tiles.map((t, i) => (t === 'desert' ? null : read.numbers[i])), many = overCounted(numbers);
  return {
    placement, tiles, numbers,
    ports: ports?.ports ?? null,
    pieces: piecesFor(readPieces(getPixel, placement, naturalWidth)),
    outside: hexesOutside(getPixel, placement, naturalWidth),
    edgesCut: edgesOutside(getPixel, placement, naturalWidth), // no road there can be read
    // What a player should look at.
    check: tiles.flatMap((t, i) => (t !== 'desert' && (numbers[i] === null || read.unsure.includes(i) || many.includes(i)) ? [i] : [])),
    checkLand: land.unsure,
    checkPorts: ports?.unsure ?? [],
    guessedPorts: ports?.guessed ?? [], // not in the picture
  };
}
