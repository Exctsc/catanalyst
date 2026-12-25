// Reading pieces off a screenshot. The pictures here are drawn by this file, in
// several styles, from positions out of real games.
import { COLOURS } from '../src/game/gameState.js';
import { lineUp } from '../src/game/lineUp.js';
import { readPieces, piecesFor, pieceEdits, shortOfHouses } from '../src/game/pieceImage.js';
import { HEX_CENTERS, SIZE, VERTICES, EDGES } from '../src/game/gameRules.js';
import { replay, newGame, applyAction } from '../src/game/engine.js';
import { toLab, toImagePixel, alignFromHexes } from '../src/game/boardImage.js';
import { playGame } from './bot.mjs';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const LAND = { hills: '#C8642C', forest: '#2E7D32', pasture: '#9CCC65', fields: '#F1C232', mountains: '#9AA3AD', desert: '#E3CF9A' };
const STYLES = {
  'white rims, small houses': { colours: ['#d6382c', '#2d6fc4', '#ee8a1d', '#2fa35a'], rim: '#ffffff', rimW: 0.03, road: 0.07, house: 0.17, city: 0.26, border: 0.05, sand: '#e1b469' },
  'dark rims, big houses': { colours: ['#c62f2f', '#2255aa', '#e67e22', '#1b1b1b'], rim: '#222222', rimW: 0.025, road: 0.06, house: 0.2, city: 0.3, border: 0.045, sand: '#ecd3a0' },
  'no rims, thin roads': { colours: ['#e04040', '#3a8fe0', '#8e44ad', '#17a589'], rim: null, rimW: 0, road: 0.05, house: 0.18, city: 0.28, border: 0.03, sand: '#f0dfb5' },
  // No border of its own colour: a thin line in a dark shade of the land, a dot on empty corners.
  'thin lines, dark rims': { colours: ['#e84a3c', '#3498db', '#2ecc71', '#f39c12'], rim: '#222222', rimW: 0.03, road: 0.07, house: 0.18, city: 0.27, border: 0.02, sand: null, beach: '#e5cb8f', dot: 0.06 },
};

// A picture of `state` as getPixel. `off`: how far the lining up is out, in pixels.
function picture(state, style, { px = 1100, noise = 8, off = [0, 0], shrunk = null } = {}) {
  const width = 760, k = px / width, placement = { x: -width / 2 + off[0] / k, y: -150 + off[1] / k, width };
  let seed = 11;
  const jitter = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647 - 0.5) * 2 * noise; };
  const roads = state.players.flatMap((p, i) => p.roads.map(r => ({ i, a: VERTICES[EDGES[r.edgeIndex][0]], b: VERTICES[EDGES[r.edgeIndex][1]] })));
  const houses = state.players.flatMap((p, i) => [...p.settlements.map(s => ({ i, v: VERTICES[s.intersectionIndex], r: style.house * (s.intersectionIndex === shrunk ? 0.75 : 1) })), ...p.cities.map(s => ({ i, v: VERTICES[s.intersectionIndex], r: style.city }))]);
  const toSegment = (x, y, a, b) => { const t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2))); return Math.hypot(x - a.x - t * (b.x - a.x), y - a.y - t * (b.y - a.y)); };
  const colourAt = (x, y) => {
    for (const { i, v, r } of houses) {
      const dx = Math.abs(x - v.x) / SIZE, dy = (y - v.y) / SIZE, roof = -r * 1.2 + dx; // a gable house
      const inside = grow => dx <= r + grow && dy <= r + grow && dy >= roof - grow;
      if (inside(0)) return rgb(style.colours[i]);
      if (style.rim && inside(style.rimW)) return rgb(style.rim);
    }
    for (const { i, a, b } of roads) {
      const d = toSegment(x, y, a, b) / SIZE;
      if (d <= style.road) return rgb(style.colours[i]);
      if (style.rim && d <= style.road + style.rimW) return rgb(style.rim);
    }
    if (style.dot && VERTICES.some(v => Math.hypot(v.x - x, v.y - y) < style.dot * SIZE)) return [255, 255, 255];
    let h = -1, near = Infinity, second = Infinity;
    HEX_CENTERS.forEach((c, n) => { const d = Math.hypot(c.cx - x, c.cy - y); if (d < near) { second = near; near = d; h = n; } else if (d < second) second = d; });
    const c = HEX_CENTERS[h], edge = Math.max(...[0, 1, 2].map(n => Math.abs((x - c.cx) * Math.cos((n * Math.PI) / 3) + (y - c.cy) * Math.sin((n * Math.PI) / 3)))) / SIZE;
    if (edge > 0.866 + 0.12) return [60, 143, 209]; // sea
    if (style.beach && edge > 0.866 + 0.02) return rgb(style.beach);
    if (edge > 0.866 - style.border) return style.sand ? rgb(style.sand) : rgb(LAND[state.board.tiles[h]]).map(c => c * 0.4);
    if (near < 0.3 * SIZE) return [250, 245, 230];
    return rgb(LAND[state.board.tiles[h]]);
  };
  const real = { x: -width / 2, y: -150 };
  return {
    placement, px,
    getPixel: (x, y) => (x < 0 || y < 0 || x >= px || y >= px ? null : colourAt(x / k + real.x, y / k + real.y).map(c => Math.max(0, Math.min(255, c + jitter())))),
  };
}
// What is on the board, with the colours numbered as the reading numbers them.
function truth(state, found) {
  const own = found.colours.map((_, c) => {
    const votes = state.players.map(p => found.roads.filter(r => r.colour === c && p.roads.some(x => x.edgeIndex === r.edge)).length);
    return votes.indexOf(Math.max(...votes));
  });
  const key = (list, f) => new Set(list.map(f));
  const got = { roads: key(found.roads, r => `${own[r.colour]}:${r.edge}`), houses: key(found.buildings, b => `${own[b.colour]}:${b.vertex}:${b.city}`) };
  const want = {
    roads: key(state.players.flatMap((p, i) => p.roads.map(r => `${i}:${r.edgeIndex}`)), x => x),
    houses: key(state.players.flatMap((p, i) => [...p.settlements.map(s => `${i}:${s.intersectionIndex}:false`), ...p.cities.map(s => `${i}:${s.intersectionIndex}:true`)]), x => x),
  };
  const wrong = kind => [...want[kind]].filter(x => !got[kind].has(x)).length + [...got[kind]].filter(x => !want[kind].has(x)).length;
  return { roads: want.roads.size, houses: want.houses.size, wrongRoads: wrong('roads'), wrongHouses: wrong('houses') };
}

for (const [name, style] of Object.entries(STYLES)) {
  for (const [how, options] of [['well lined up', {}], ['clicked a little off', { off: [3, -2] }], ['a small picture', { px: 700, off: [1, 1] }]]) {
    const sum = { roads: 0, houses: 0, wrongRoads: 0, wrongHouses: 0 };
    for (let seed = 1; seed <= 6; seed++) {
      const game = playGame({ seed }), { states } = replay(game.options, game.actions), state = states[Math.floor(states.length * (0.15 + 0.12 * seed))];
      const p = picture(state, style, options), t = truth(state, readPieces(p.getPixel, p.placement, p.px));
      for (const key in sum) sum[key] += t[key];
    }
    check(`${name}, ${how}: ${sum.wrongRoads} of ${sum.roads} roads and ${sum.wrongHouses} of ${sum.houses} buildings wrong`, sum.wrongRoads <= 0.03 * sum.roads && sum.wrongHouses <= 0.05 * sum.houses);
  }
}
// Everyone has two buildings from setup on, so a colour with fewer has one we missed.
{
  const roads = [{ player: 0, edge: 1 }, { player: 1, edge: 9 }, { player: 2, edge: 20 }], b = (player, vertex) => ({ player, vertex, city: false });
  check('two houses each: none missed', shortOfHouses({ roads: roads.slice(0, 2), buildings: [b(0, 1), b(0, 9), b(1, 20), b(1, 30)] }).length === 0);
  check('a colour with one house, and one with only a road, are short', shortOfHouses({ roads, buildings: [b(0, 1), b(0, 9), b(1, 20)] }).join() === '1,2');
  check('an empty board is not', shortOfHouses({ roads: [], buildings: [] }).length === 0);
}

// Nothing on the board, and things it can't be sure of.
{
  const start = replay(playGame({ seed: 1 }).options, []).states[0], p = picture(start, STYLES['white rims, small houses']);
  const f = readPieces(p.getPixel, p.placement, p.px);
  check('an empty board has no pieces', f.roads.length === 0 && f.buildings.length === 0 && f.doubt.length === 0);
  const game = playGame({ seed: 3 }), mid = replay(game.options, game.actions).states[Math.floor(game.actions.length / 2)];
  const gone = { ...mid, players: mid.players.map((q, i) => (i === 0 ? { ...q, roads: q.roads.filter(r => !EDGES[r.edgeIndex].includes(q.settlements[0].intersectionIndex)) } : q)) };
  const seen = picture(gone, STYLES['dark rims, big houses']), g = readPieces(seen.getPixel, seen.placement, seen.px);
  check('a settlement with no road of its own is one to check', g.doubt.some(d => d.vertex === mid.players[0].settlements[0].intersectionIndex));
}

// A player whose colour lies between the border's and a land's: a road of theirs can look like a
// softened border. Every one has to be read or ringed, and no bare edge ringed for it.
for (const colour of ['#e39b3c', '#d9a441']) {
  const style = { ...STYLES['white rims, small houses'], colours: ['#d6382c', '#2d6fc4', colour, '#2fa35a'] };
  let missed = 0, fuss = 0, all = 0;
  for (const seed of [1, 3]) {
    const game = playGame({ seed }), { states } = replay(game.options, game.actions), state = states[Math.floor(states.length * (0.2 + 0.1 * seed))];
    const p = picture(state, style, { px: 700, off: [1, 1] }), f = readPieces(p.getPixel, p.placement, p.px), real = state.players.flatMap(q => q.roads.map(r => r.edgeIndex));
    const said = new Set(f.doubt.map(d => d.edge)), read = new Set(f.roads.map(r => r.edge));
    all += real.length;
    missed += real.filter(e => !read.has(e) && !said.has(e)).length;
    fuss += f.roads.filter(r => !real.includes(r.edge) && !said.has(r.edge)).length + (f.doubt.filter(d => d.edge !== undefined && !real.includes(d.edge)).length > 1);
  }
  check(`no road of a ${colour} player is missed without a word (${missed} of ${all}, ${fuss} rings too many)`, missed === 0 && fuss === 0);
}

// All of one size: nothing to compare with, so big ones are for the player to look at.
{
  const game = playGame({ seed: 4 }), mid = replay(game.options, game.actions).states[Math.floor(game.actions.length * 0.6)];
  const all = (from, to) => ({ ...mid, players: mid.players.map(q => ({ ...q, [to]: [...q.cities, ...q.settlements], [from]: [] })) });
  const look = (state, style) => { const p = picture(state, style), f = readPieces(p.getPixel, p.placement, p.px); return f.buildings.filter(b => f.doubt.some(d => d.vertex === b.vertex)).length / f.buildings.length; };
  check('a board of only cities is ringed', Object.values(STYLES).every(style => look(all('settlements', 'cities'), style) === 1));
  // Heavy compression can eat the edge of one house, which must not make cities of the others.
  const few = all('cities', 'settlements'), one = few.players[1].settlements[0].intersectionIndex;
  for (const name of ['white rims, small houses', 'thin lines, dark rims']) {
    const p = picture(few, STYLES[name], { shrunk: one }), f = readPieces(p.getPixel, p.placement, p.px);
    check(`${name}: one house too small does not make a city of any other (${f.buildings.filter(b => b.city).length} of ${f.buildings.length})`, f.buildings.every(b => !b.city));
  }
  check('a board of only settlements is not', Object.values(STYLES).every(style => look(all('cities', 'settlements'), style) === 0));
}

// From colours in a picture to players, and on to a position that can be played.
{
  const lab = hex => toLab(rgb(hex)), fit = hexes => piecesFor({ colours: hexes.map(lab), roads: hexes.map((_, colour) => ({ edge: colour * 20, colour })), buildings: hexes.map((_, colour) => ({ vertex: EDGES[colour * 20][0], colour, city: false })), doubt: [] });
  check('each colour goes to the player it looks like', fit(['#e67e22', '#2255aa', '#2fa35a', '#c62f2f']).roads.map(r => r.player).join() === '3,1,2,0');
  check('two colours never share a player', new Set(fit(['#c62f2f', '#e04040', '#1b1b1b', '#ffffff']).roads.map(r => r.player)).size === 4);

  const game = playGame({ seed: 4 }), state = replay(game.options, game.actions).states[Math.floor(game.actions.length * 0.6)];
  const p = picture(state, STYLES['white rims, small houses']), pieces = piecesFor(readPieces(p.getPixel, p.placement, p.px));
  let made = newGame({ seed: 1, board: state.board });
  for (const edit of [...pieceEdits(pieces), { op: 'resume' }]) made = applyAction(made, { type: 'sandbox', edit });
  const spots = s => s.players.map(q => [q.roads.map(r => r.edgeIndex), q.settlements.map(b => b.intersectionIndex), q.cities.map(b => b.intersectionIndex)].map(l => l.sort((x, y) => x - y).join()).join('|')).sort().join(' / ');
  check('a picture of a position becomes that position', typeof made !== 'string' && spots(made.state) === spots(state));

  // Who plays first is not in the colours, so the seats can be put in another order.
  const order = [2, 0, 3, 1], byColour = s => s.players.map(q => `${q.colour} ${spots({ players: [q] })}`).sort().join(' / ');
  let seated = newGame({ seed: 1, board: state.board });
  for (const edit of pieceEdits(pieces, order)) seated = applyAction(seated, { type: 'sandbox', edit });
  check('the seats take the colours in the order given', seated.state?.players.map(q => q.colour).join() === order.map(c => COLOURS[c]).join());
  check('and each colour keeps its pieces', byColour(seated.state) === byColour(made.state) && seated.state.players[0].roads.length !== made.state.players[0].roads.length);

  const many = { colours: [lab('#c62f2f')], roads: EDGES.slice(0, 16).map((_, edge) => ({ edge, colour: 0 })), buildings: [], doubt: [] };
  check('more pieces than the box holds is no reading', piecesFor(many) === null);
  // Two clicks that miss the middle of their hexes, each its own way, up to almost half a hex.
  for (const [name, style] of Object.entries(STYLES)) {
    const right = picture(state, style), real = v => toImagePixel(v, right.placement, right.px);
    let worst = 0, read = true;
    [[0, 0, 0, 0], [0.4, 0, 0.4, 0], [-0.15, 0.4, 0, 0.15], [0.3, 0.3, -0.3, -0.2], [0, -0.4, 0.3, 0.1]].forEach(([ax, ay, bx, by]) => {
      const click = (h, x, y) => { const c = HEX_CENTERS[h]; return real({ x: c.cx + x * SIZE, y: c.cy + y * SIZE }); };
      const line = lineUp(right.getPixel, alignFromHexes(click(0, ax, ay), click(18, bx, by), right.px), right.px);
      worst = Math.max(worst, ...VERTICES.map(v => { const q = toImagePixel(v, line, right.px), w = real(v); return Math.hypot(q.x - w.x, q.y - w.y) / (right.px / right.placement.width) / SIZE; }));
      read &&= Math.abs((piecesFor(readPieces(right.getPixel, line, right.px))?.roads.length ?? 99) - state.players.reduce((n, q) => n + q.roads.length, 0)) <= 1;
    });
    check(`${name}: clicks beside the middle are put right (at most ${worst.toFixed(2)} of a hex left)`, worst < 0.08 && read);
  }
  check('a picture of something else is still no reading after it', (() => { const wave = (x, y) => (x < 0 || y < 0 || x >= 900 || y >= 900 ? null : [128 + 90 * Math.sin(x / 23), 128 + 90 * Math.sin(y / 31), 128 + 90 * Math.sin((x + y) / 41)]); return piecesFor(readPieces(wave, lineUp(wave, p.placement, 900), 900)) === null; })());
  // Lined up half a hex away, or on something else altogether: better nothing than nonsense.
  for (const [name, style] of Object.entries(STYLES)) {
    const wrong = picture(state, style, { off: [70, 40] });
    check(`${name}: badly lined up is no reading`, piecesFor(readPieces(wrong.getPixel, wrong.placement, wrong.px)) === null);
  }
  check('nor is a picture of something else', piecesFor(readPieces((x, y) => (x < 0 || y < 0 || x >= 900 || y >= 900 ? null : [128 + 90 * Math.sin(x / 23), 128 + 90 * Math.sin(y / 31), 128 + 90 * Math.sin((x + y) / 41)]), p.placement, 900)) === null);
  check('no pieces is no reading either', piecesFor({ colours: [], roads: [], buildings: [], doubt: [] }) === null);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
