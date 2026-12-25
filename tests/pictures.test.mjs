// Pictures in place of the drawn board art: which file goes where.
import { EDGES, VERTICES } from '../src/game/gameRules.js';
import { COLOURS } from '../src/game/gameState.js';
import { CANVAS, NAMES, fileOf, canvasOf, roadName } from '../src/components/pictures.js';

let passed = 0, failed = 0;
const check = (name, ok, got) => { if (ok) { passed++; console.log(`PASS ${name}`); } else { failed++; console.log(`FAIL ${name}${got === undefined ? '' : `: ${JSON.stringify(got)}`}`); } };

check('a tile is one file, whoever plays', fileOf('tile-forest') === 'tile-forest');
check('a piece is a file for each colour', fileOf('city', '#E74C3C') === 'city-e74c3c', fileOf('city', '#E74C3C'));
check('a road that goes up', roadName({ x1: 0, y1: 0, x2: 0, y2: 50 }) === 'road-up');
check('a road that rises to the right', roadName({ x1: 0, y1: 25, x2: 43.3, y2: 0 }) === 'road-rise');
check('a road that falls to the right', roadName({ x1: 0, y1: 0, x2: 43.3, y2: 25 }) === 'road-fall');

const count = {}, ends = EDGES.map(([a, b]) => ({ x1: VERTICES[a].x, y1: VERTICES[a].y, x2: VERTICES[b].x, y2: VERTICES[b].y }));
for (const e of ends) count[roadName(e)] = (count[roadName(e)] ?? 0) + 1;
check('every edge of the board is one of the three, and none is left over', Object.keys(count).length === 3 && Object.values(count).reduce((a, b) => a + b) === 72, count);
check('laid from its other end a road is the same picture', ends.every(e => roadName(e) === roadName({ x1: e.x2, y1: e.y2, x2: e.x1, y2: e.y1 })));

const all = NAMES.flatMap(({ name, coloured }) => (coloured ? COLOURS.map(c => fileOf(name, c)) : [fileOf(name)]));
check('the whole set is 7 tiles, a robber and 5 pieces in 4 colours, no two alike', all.length === 28 && new Set(all).size === 28, all.length);
check('every picture has a canvas', NAMES.every(({ name }) => canvasOf(name)?.length === 2));
check('a tile fits its canvas with room above', CANVAS.tile[0] >= 86.6 && CANVAS.tile[1] >= 100 + 2 * 20);

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
