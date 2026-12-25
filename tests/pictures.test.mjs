// Pictures in place of the drawn board art: which file goes where.
import { readFileSync, readdirSync } from 'node:fs';
import { EDGES, VERTICES, COASTAL_EDGES, dock, HEX_CENTERS, VERTEX_TO_HEXES } from '../src/game/gameRules.js';
import { PORT_TYPES } from '../src/game/boardGen.js';
import { COLOURS } from '../src/game/gameState.js';
import { HIDDEN_TILE } from '../src/game/twist.js';
import { CANVAS, NAMES, TILE, SHADES, NIGHT_SHADES, PIECE, RISE, TOKEN_Y, PIPS_END, shade, fileOf, shadowOf, canvasOf, roadName, chooseLook, portName, portScale, pierTo, PLATFORM, RATE, SIDES } from '../src/components/pictures.js';

let passed = 0, failed = 0;
const check = (name, ok, got) => { if (ok) { passed++; console.log(`PASS ${name}`); } else { failed++; console.log(`FAIL ${name}${got === undefined ? '' : `: ${JSON.stringify(got)}`}`); } };

check('a tile is one file, whoever plays', fileOf('tile-wood') === 'tile-wood');
check('a piece is a file for each colour', fileOf('city', '#E74C3C') === 'city-e74c3c', fileOf('city', '#E74C3C'));
check('a road that goes up', roadName({ x1: 0, y1: 0, x2: 0, y2: 50 }) === 'road-up');
check('a road that rises to the right', roadName({ x1: 0, y1: 25, x2: 43.3, y2: 0 }) === 'road-right');
check('a road that falls to the right', roadName({ x1: 0, y1: 0, x2: 43.3, y2: 25 }) === 'road-left');

const count = {}, ends = EDGES.map(([a, b]) => ({ x1: VERTICES[a].x, y1: VERTICES[a].y, x2: VERTICES[b].x, y2: VERTICES[b].y }));
for (const e of ends) count[roadName(e)] = (count[roadName(e)] ?? 0) + 1;
check('every edge of the board is one of the three, and none is left over', Object.keys(count).length === 3 && Object.values(count).reduce((a, b) => a + b) === 72, count);
check('laid from its other end a road is the same picture', ends.every(e => roadName(e) === roadName({ x1: e.x2, y1: e.y2, x2: e.x1, y2: e.y1 })));

const all = NAMES.flatMap(({ name, coloured }) => (coloured ? COLOURS.map(c => fileOf(name, c)) : [fileOf(name)]));
check('the whole set is 7 tiles, a robber, a disc, 5 pieces in 4 colours, 6 harbours, 8 jetties and 17 shadows, no two alike', all.length === 60 && new Set(all).size === 60, all.length);
check('all tiles share one shadow, and so do all harbours, and the four colours of a piece', shadowOf('port-any') === 'port-shadow' && shadowOf('tile-wood') === 'tile-shadow' && shadowOf('tile-back') === 'tile-shadow' && shadowOf('road-left') === 'road-left-shadow' && shadowOf('robber') === 'robber-shadow');
check('every picture has its shadow in the set', NAMES.filter(n => !n.shadow).every(({ name }) => NAMES.some(n => n.shadow && n.name === shadowOf(name))));
check('every picture has a canvas', NAMES.every(({ name }) => canvasOf(name)?.length === 2));
// Every look's files: the shape of their canvas, so that nothing is stretched, and sharp enough (4 px to a unit; a shadow is soft anyway).
const art = new URL('../src/art/', import.meta.url);
function sizeOf(file) { // a WebP's own width and height
  const b = readFileSync(file), kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if (kind === 'VP8L') return [(b.readUInt32LE(21) & 0x3fff) + 1, ((b.readUInt32LE(21) >> 14) & 0x3fff) + 1];
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}
for (const look of readdirSync(art)) {
  const files = readdirSync(new URL(`${look}/`, art)).filter(f => f.endsWith('.webp'));
  const known = new Map(NAMES.flatMap(({ name, coloured }) => (coloured ? COLOURS : [undefined]).map(c => [`${fileOf(name, c)}.webp`, name])));
  check(`${look}: only pictures the board knows`, files.every(f => known.has(f)));
  check(`${look}: each has the shape of its canvas and is sharp`, files.every(f => {
    const [w, h] = canvasOf(known.get(f)), [pw, ph] = sizeOf(new URL(`${look}/${f}`, art));
    return pw * h === ph * w && pw >= w * (f.includes('shadow') ? 2 : 4);
  }));
  if (look === 'soft-glass') check('the usual look has every picture', files.length === known.size);
}

check('a tile fits its canvas with room above', CANVAS.tile[0] >= 86.6 && CANVAS.tile[1] >= 100 + 2 * 20);

// Every land has a tile of its own, named after what it gives.
check('each kind of land has its tile', ['forest', 'hills', 'pasture', 'fields', 'mountains', 'desert', HIDDEN_TILE].every(t => NAMES.some(({ name }) => name === TILE[t])) && new Set(Object.values(TILE)).size === 7, TILE);
check('named after what it gives', TILE.forest === 'tile-wood' && TILE.hills === 'tile-brick' && TILE.pasture === 'tile-sheep' && TILE.fields === 'tile-wheat' && TILE.mountains === 'tile-ore');

// A player's colour is stored in saved games and links, so it stays; what is shown is a calmer shade of it.
const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), vivid = hex => Math.max(...channels(hex)) - Math.min(...channels(hex));
const apart = (a, b) => Math.hypot(...channels(a).map((v, i) => v - channels(b)[i]));
check('every player colour has a shade, calmer than itself', COLOURS.every(c => /^#[0-9a-f]{6}$/.test(shade(c)) && vivid(shade(c)) < vivid(c)), COLOURS.map(shade));
check('written either way it is the same colour', shade('#e74c3c') === shade('#E74C3C'));
check('the shades are easy to tell apart', COLOURS.every((a, i) => COLOURS.every((b, j) => i === j || apart(shade(a), shade(b)) > 80)));
check('anything else is shown as it is', shade('#b9b2a6') === '#b9b2a6' && shade(undefined) === undefined);
const tool = readFileSync(new URL('../tools/pictures.py', import.meta.url), 'utf8');
check('the tool that makes the pictures paints in the same shades', Object.entries(SHADES).every(([c, to]) => tool.includes(`'${c.slice(1)}': '${to.slice(1)}'`)));
check('and a night set in the shades of the night', Object.entries(NIGHT_SHADES).every(([c, to]) => tool.includes(`'${c.slice(1)}': '${to.slice(1)}'`)));
check('those are easy to tell apart too', COLOURS.every((a, i) => COLOURS.every((b, j) => i === j || apart(NIGHT_SHADES[a.toLowerCase()], NIGHT_SHADES[b.toLowerCase()]) > 80)));

// A building stands on the lower corner of a tile, 50 under its middle. Its roof must not reach the pips.
check('no roof reaches the pips of the number behind it', ['settlement', 'city'].every(p => 50 - RISE[p] * PIECE >= TOKEN_Y + PIPS_END), RISE);
check('a number stays on its tile', TOKEN_Y + 17 <= 36);

// Harbours. Every place on the coast, not only the nine usual ones.
const coast = COASTAL_EDGES.map(e => ({ at: dock(EDGES[e]), corners: EDGES[e].map(v => VERTICES[v]) }));
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const jetties = COASTAL_EDGES.flatMap(e => EDGES[e].map(v => { const at = dock(EDGES[e]), tiles = VERTEX_TO_HEXES[v].map(h => HEX_CENTERS[h]); return { at, corner: VERTICES[v], tiles, pier: pierTo(at, VERTICES[v], tiles) }; }));
check('each kind of harbour has its picture', PORT_TYPES.every(t => NAMES.some(({ name }) => name === portName(t))) && portName('generic') === 'port-any' && new Set(PORT_TYPES.map(portName)).size === 6);
check('there are 30 places for one, and two jetties to each', jetties.length === 60);
check('every jetty is a picture of the set', jetties.every(({ pier }) => NAMES.some(({ name }) => name === pier.name)), jetties.map(j => j.pier.name));
// The four short ones, at the far east and west points, are turned more: two pictures stand for four ways there.
check('a picture is turned and stretched only a little, so that its light and its planks stay right', jetties.every(({ at, pier }) => { const short = portScale(at) < 1; return pier.turn === Number(pier.name.split('-')[1]) && Math.abs(pier.way - pier.turn) <= (short ? 27 : 12) && pier.long >= 1 && pier.long <= (short ? 1.55 : 1.4); }), [...new Set(jetties.map(({ pier }) => `${pier.name} to ${pier.way.toFixed(0)}, ${pier.long.toFixed(2)}`))]);
check('it starts under the platform, and not at its other side', jetties.every(({ at, pier }) => far(at, pier.from) <= PLATFORM * portScale(at) - 0.99 && far(at, pier.from) > 10));
check('its picture lies in the middle between its two ends', jetties.every(({ pier }) => far(pier, { x: (pier.from.x + pier.to.x) / 2, y: (pier.from.y + pier.to.y) / 2 }) < 0.01));
// A tile as it is drawn, from the middle of its hex (measured in the renders, day and night): its corners lie inside those of the hex, and its front edge shows below.
const OUTLINE = [[0, -45], [4, -44], [35.4, -26], [40.6, -20], [41, 28], [38, 34], [7.2, 52], [0, 55], [-7.3, 52], [-38.1, 34], [-41, 28], [-40.8, -20], [-35.5, -26], [-4, -44]];
const under = (x, y, { cx, cy }) => OUTLINE.reduce((odd, [x1, y1], i) => { const [x2, y2] = OUTLINE.at(i - 1); return (y1 > y - cy) !== (y2 > y - cy) && x - cx < ((x2 - x1) * (y - cy - y1)) / (y2 - y1) + x1 ? !odd : odd; }, false);
const HALF = 6.4; // the wood is this wide, from its middle line, legs and all
const covered = ({ at, tiles, pier: { to } }) => { const k = far(at, to), ux = (to.x - at.x) / k, uy = (to.y - at.y) / k; return [-HALF, 0, HALF].map(w => tiles.some(t => under(to.x - uy * w, to.y + ux * w, t))); };
check('at a corner with one tile the whole end of it lies under that tile, not beside it', jetties.filter(j => j.tiles.length === 1).every(j => covered(j).every(Boolean)), jetties.filter(j => j.tiles.length === 1 && !covered(j).every(Boolean)).map(j => [j.pier.name, covered(j)]));
check('between two tiles both sides of it do', jetties.filter(j => j.tiles.length === 2).every(j => { const [a, , b] = covered(j); return a && b; }), jetties.filter(j => j.tiles.length === 2 && !(covered(j)[0] && covered(j)[2])).map(j => [j.pier.name, covered(j)]));
check('and it ends close to the corner it serves', jetties.every(({ corner, pier }) => far(pier.to, corner) <= 14), Math.max(...jetties.map(({ corner, pier }) => far(pier.to, corner))));
check('platforms never touch: two harbours cannot share a corner', coast.every((a, i) => coast.every((b, j) => i === j || a.corners.some(c => b.corners.includes(c)) || far(a.at, b.at) > 2 * PLATFORM + 8)));
// The rate is what a player looks for: no house or city on one of its corners may lie over it.
const over = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
check('no building on a harbour corner hides the rate', coast.every(({ at, corners }) => corners.every(c => ['settlement', 'city'].every(p => !over(
  [at.x - RATE.w / 2 * portScale(at), at.y + (RATE.y - RATE.h / 2) * portScale(at), at.x + RATE.w / 2 * portScale(at), at.y + (RATE.y + RATE.h / 2) * portScale(at)],
  [c.x - SIDES[p][0] * PIECE, c.y - RISE[p] * PIECE, c.x + SIDES[p][1] * PIECE, c.y + 11 * PIECE])))));
check('only the two harbours close to the far points are a little smaller', coast.filter(({ at }) => portScale(at) !== 1).length === 2 && coast.every(({ at }) => portScale(at) >= 0.9));

// One folder a look. The address may ask for another one; what there is no folder for changes nothing.
const looks = ['frost', 'soft-glass'];
check('the usual look', chooseLook('', looks, 'soft-glass') === 'soft-glass');
check('another one, asked for in the address', chooseLook('?look=frost', looks, 'soft-glass') === 'frost');
check('beside whatever else is in the address', chooseLook('?room=7&look=frost', looks, 'soft-glass') === 'frost');
check('one there is no folder for', chooseLook('?look=nope', looks, 'soft-glass') === 'soft-glass' && chooseLook('?look=__proto__', looks, 'soft-glass') === 'soft-glass');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
