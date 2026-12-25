// Reading roads, settlements and cities off an aligned screenshot, knowing nothing
// about the site's drawings. Empty edges and corners show the plain border between
// the hexes; where it is covered there is a piece. The colours of the covered edges
// are the players, and a building is that colour spread out from a corner.
import { HEX_CENTERS, SIZE, VERTICES, EDGES, VERTEX_TO_HEXES, VERTEX_ADJACENCY, COASTAL_EDGES, coastalNormal } from './gameRules.js';
import { toLab, samplePoints } from './boardImage.js';
import { COLOURS } from './gameState.js';
import { PIECE_LIMITS } from './gameActions.js';

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const median = list => [...list].sort((x, y) => x - y)[list.length >> 1];
const middle = list => [0, 1, 2].map(i => median(list.map(c => c[i])));
// How far a colour is from the blends of two others: soft edges make those.
function farFromBlend(c, a, b) {
  const d = [0, 1, 2].map(i => b[i] - a[i]), n = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  const t = n === 0 ? 0 : Math.max(0, Math.min(1, [0, 1, 2].reduce((sum, i) => sum + (c[i] - a[i]) * d[i], 0) / n));
  return far(c, [0, 1, 2].map(i => a[i] + t * d[i]));
}
const range = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);
const STEP = 0.03, REACH = 0.42; // round a corner, in hex sizes: how finely and how far
const SAME = 0.075; // colours this close (OKLab) are one colour

// The largest groups of like colours: [{ lab, items }], most first.
function groups(items, same = SAME) {
  const found = [];
  for (const it of items) {
    const g = found.filter(x => far(x.lab, it.lab) < same).sort((x, y) => far(x.lab, it.lab) - far(y.lab, it.lab))[0];
    if (g) { g.items.push(it); g.lab = middle(g.items.map(x => x.lab)); } else found.push({ lab: it.lab, items: [it] });
  }
  return found.sort((a, b) => b.items.length - a.items.length);
}

// getPixel(px, py) → [r, g, b] or null. Returns { colours: [lab], roads: [{ edge,
// colour }], buildings: [{ vertex, colour, city }], doubt: [{ edge } | { vertex }] }.
// `colour` counts into `colours`; at most four, the ones seen most.
export const readPieces = (getPixel, placement, naturalWidth) => pieces(look(getPixel, settle(getPixel, placement, naturalWidth), naturalWidth, 0.03));

// The border lines show how far two clicks by hand were off: the placement with that put right.
export function settle(getPixel, placement, naturalWidth) {
  let settled = placement;
  for (const slack of [0.08, 0.08, 0.05]) settled = nudged(settled, look(getPixel, settled, naturalWidth, slack));
  return settled;
}

// The placement moved and scaled so the bare borders run down the middle of their edges.
function nudged(placement, { bare }) {
  const lines = bare.filter(e => !e.coast).map(e => ({ ...e.normal, off: e.off * SIZE }));
  if (lines.length < 8) return placement;
  // A shift (x, y) and a stretch about the middle of the board, by least squares, over
  // and over, letting go of the lines that don't agree: those are outlines of roads.
  let fit = [0, 0, 0];
  const rows = lines.map(({ mx, my, nx, ny, off }) => [nx, ny, nx * mx + ny * (my - MID), off]);
  const left = r => r[3] - r[0] * fit[0] - r[1] * fit[1] - r[2] * fit[2];
  for (let n = 0; n < 14; n++) {
    const sum = Array.from({ length: 3 }, () => [0, 0, 0, 0]), allowed = Math.max(0.015, 0.06 - 0.005 * n) * SIZE;
    for (const r of rows) {
      const weight = 1 / (allowed ** 2 + left(r) ** 2) ** 2;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) sum[i][j] += weight * r[i] * r[j];
    }
    for (let i = 0; i < 3; i++) for (let r = 0; r < 3; r++) {
      if (r === i) continue;
      const f = sum[r][i] / sum[i][i];
      for (let c = i; c < 4; c++) sum[r][c] -= f * sum[i][c];
    }
    fit = sum.map((row, i) => row[3] / row[i]);
  }
  const [x, y, stretch] = fit;
  if (![x, y, stretch].every(Number.isFinite) || Math.hypot(x, y) > 0.15 * SIZE || Math.abs(stretch) > 0.05) return placement;
  const g = 1 / (1 + stretch);
  return { ...placement, x: (placement.x - x) * g, y: (placement.y - MID - y) * g + MID, width: placement.width * g };
}
const MID = HEX_CENTERS[9].cy;

// What the picture shows along every edge, and which edges are bare: the border is
// looked for up to `slack` (in hex sizes) beside where it should be.
function look(getPixel, placement, naturalWidth, slack) {
  const k = naturalWidth / placement.width;
  const at = (x, y) => { const c = getPixel(Math.round((x - placement.x) * k), Math.round((y - placement.y) * k)); return c && toLab(c); };
  const land = HEX_CENTERS.map((_, h) => { const all = samplePoints(h, 24).map(p => at(p.x, p.y)).filter(Boolean); return all.length ? middle(all) : null; });
  const off = COASTAL_EDGES.map(e => { const { mx, my, nx, ny } = coastalNormal(e); return at(mx + nx * 0.5 * SIZE, my + ny * 0.5 * SIZE); }).filter(Boolean);
  const sea = off.length ? middle(off) : null;

  // The colours in lines along each edge, from one side of it to the other.
  // On the coast the far side is the sea's, where the beach looks like the border.
  const edges = EDGES.map(([a, b], edge) => {
    const A = VERTICES[a], B = VERTICES[b], dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy), coast = COASTAL_EDGES.includes(edge);
    const { nx, ny } = coast ? coastalNormal(edge) : { nx: -dy / len, ny: dx / len };
    const lines = range(-0.12, 0.12, 0.02).map(step => {
      const dots = range(0.3, 0.7, 0.04).map(t => at(A.x + dx * t + nx * step * SIZE, A.y + dy * t + ny * step * SIZE)).filter(Boolean);
      return { step, dots, lab: dots.length > 7 ? middle(dots) : null };
    }).filter(l => l.lab);
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, sides = VERTEX_TO_HEXES[a].filter(h => VERTEX_TO_HEXES[b].includes(h));
    const beside = sides.map(h => land[h]).concat(coast ? [sea] : []).filter(Boolean);
    const over = sign => land[sides.find(h => sign * ((HEX_CENTERS[h].cx - mx) * nx + (HEX_CENTERS[h].cy - my) * ny) > 0)] ?? null;
    return { edge, lines, beside, coast, over: [over(-1), over(1)], normal: { mx, my, nx, ny } };
  }).filter(e => e.lines.length > 8);
  // A thin line: the land of each side comes right up to it, and off the coast whatever
  // lies there at most edges. In a small picture a line is never sharp.
  const reach = 2 * Math.round(100 * Math.max(0.04, Math.min(0.06, 1.7 / (SIZE * k))) / 2) / 100;
  const beach = groups(edges.filter(e => e.coast).flatMap(e => e.lines.filter(l => l.step > 0.05)))[0]?.lab;
  for (const e of edges) {
    const near = (step, lab) => { const l = e.lines.find(x => Math.abs(x.step - step) < 0.001); return !!l && !!lab && far(l.lab, lab) < SAME; };
    const at = e.lines.map(l => l.step).filter(s => Math.abs(s) < slack + 0.001 && near(s - reach, e.over[0]) && near(s + reach, e.over[1] ?? beach));
    e.thin = at.length ? (at[0] + at.at(-1)) / 2 : null;
  }
  // Else the border has a colour: what most edges have down the middle that is not the
  // land beside them. A bare edge shows it all along, if softened by the land; a road
  // covers it. Of the two ways of drawing borders, the one that finds more bare edges.
  const thin = edges.filter(e => e.thin !== null), clear = e => l => !e.beside.some(b => far(b, l.lab) < SAME);
  const reading = (from, offOf) => {
    const border = groups(from)[0]?.lab;
    // How alike the borders are in this picture: a gold player can be close to sand.
    const spread = border && median(from.map(l => far(l.lab, border)).filter(d => d < SAME));
    const same = Math.min(SAME, 0.03 + 3 * spread);
    const shows = (e, d) => far(d, border) < same || e.beside.some(b => far(b, d) > 0.1 && far(d, border) < 0.6 * far(b, border) && farFromBlend(d, border, b) < 0.03);
    const bare = [], roads = [];
    for (const e of border ? edges : []) {
      const like = e.lines.map(l => l.dots.filter(d => shows(e, d)).length > 0.6 * l.dots.length);
      // Beside a border lies the land; beside the outline of a road, the road.
      const open = (i, way) => {
        while (like[i]) i += way;
        const lab = e.over[way > 0 ? 1 : 0], next = [e.lines[i], e.lines[i + way], e.lines[i + 2 * way]];
        return !lab || !next[2] || next.some(l => far(l.lab, lab) < 0.1);
      };
      const at = e.lines.filter((l, i) => Math.abs(l.step) < (e.coast ? 0.03 : slack) + 0.001 && like[i] && open(i, -1) && open(i, 1)).map(l => l.step);
      const off = at.length ? (at[0] + at.at(-1)) / 2 : offOf(e);
      if (off === null) roads.push(e); else bare.push({ ...e, off });
    }
    return { at, land, sea, border, bare, roads };
  };
  const coloured = reading(edges.flatMap(e => e.lines.filter(l => Math.abs(l.step) < 0.03).filter(clear(e))), () => null);
  const lined = reading(thin.flatMap(e => e.lines.filter(l => Math.abs(l.step - e.thin) < 0.015).filter(clear(e))), e => e.thin);
  return lined.bare.length > coloured.bare.length ? lined : coloured;
}

function pieces({ at, land, sea, border, bare, roads: edges }) {
  const covered = edges.map(e => {
    const lab = middle(e.lines.filter(l => Math.abs(l.step) < 0.03).flatMap(l => l.dots));
    return { edge: e.edge, lab, lines: e.lines };
  });
  const players = groups(covered, 0.1).slice(0, 4);
  if (players.length === 0) return { colours: [], roads: [], buildings: [], doubt: [] };
  // A colour between the border's and the land's can pass for a softened border. An edge taken for bare
  // that is a player's all along its middle is that player's road, and one to check.
  const taken = new Set();
  for (const e of bare) {
    const dots = e.lines.filter(l => Math.abs(l.step - e.off) < 0.025).flatMap(l => l.dots), lab = dots.length ? middle(dots) : null;
    const g = lab && players.filter(p => far(p.lab, lab) < 0.05).sort((a, b) => far(a.lab, lab) - far(b.lab, lab))[0];
    if (!g || dots.filter(d => far(d, g.lab) < far(d, border)).length < 0.8 * dots.length) continue;
    g.items.push({ edge: e.edge, lab, lines: e.lines });
    taken.add(e.edge);
  }
  // How far each player's roads reach to the side, for leaving them out below.
  const wides = players.map(g => median(g.items.map(({ lab, lines }) => lines.filter(l => far(l.lab, lab) < 0.1).length * 0.01)) + 0.02);
  // A black or white player looks like the outlines of all.
  const grey = players.map(p => Math.hypot(p.lab[1], p.lab[2]) < 0.05);
  // Roads and houses can be lighter down the middle: all the shades across a road.
  const shades = players.map(g => [g.lab, ...[-0.05, -0.03, 0.03, 0.05].map(side => {
    const labs = g.items.flatMap(e => e.lines.filter(l => Math.abs(l.step - side) < 0.011).map(l => l.lab)).filter(lab => far(lab, g.lab) < Math.min(0.12, far(border, lab)));
    return labs.length > g.items.length / 2 ? middle(labs) : g.lab;
  })]);
  const roads = players.flatMap((g, colour) => g.items.map(({ edge }) => ({ edge, colour })));

  // From each corner outwards: how much of a player's colour hangs together there,
  // leaving out the strips where roads lie.
  const others = [border, sea, [1, 0, 0], ...land].filter(Boolean);
  const corners = VERTICES.flatMap((v, vertex) => {
    const seen = new Map(), own = players.map((_, colour) => ways(vertex, roads.filter(r => r.colour === colour)));
    const any = ways(vertex, roads); // where outlines meet
    const whose = (i, j) => {
      const key = i * 100 + j;
      if (!seen.has(key)) {
        const c = at(v.x + i * STEP * SIZE, v.y + j * STEP * SIZE), d = c ? shades.map(list => Math.min(...list.map(lab => far(lab, c)))) : [Infinity], best = Math.min(...d);
        seen.set(key, best < 0.12 && !others.some(o => far(o, c) < best) ? d.indexOf(best) : -1);
      }
      return seen.get(key);
    };
    let most = null;
    for (const colour of players.keys()) {
      const queue = [], strips = own[colour].length && !grey[colour] ? own[colour] : any;
      let middle = 0, all = 0, size = 0;
      for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (Math.hypot(i, j) <= 4) {
        all++;
        if (whose(i, j) === colour) { middle++; queue.push([i, j]); }
      }
      // A building lies all over the corner; the pier of a port only comes up to it.
      if (middle < 0.43 * all) continue;
      const been = new Set(queue.map(String));
      while (queue.length) {
        const [i, j] = queue.pop();
        if (!onRoad(strips, i * STEP, j * STEP, wides[colour])) size += STEP * STEP;
        for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
          const out = Math.hypot(a, b) * STEP;
          if (out > REACH || been.has(`${a},${b}`) || whose(a, b) !== colour || (out > 0.2 && onRoad(strips, a * STEP, b * STEP, wides[colour]))) continue;
          been.add(`${a},${b}`);
          queue.push([a, b]);
        }
      }
      if (!most || size > most.size) most = { vertex, colour, size, ways: strips };
    }
    return most && most.size > 0.0008 ? [most] : [];
  });
  // Where roads meet the leftovers can look like a tiny house, and dark outlines like
  // a small black one, but without a road.
  const touches = (r, v) => EDGES[r.edge].includes(v), hasRoad = b => roads.some(r => r.colour === b.colour && touches(r, b.vertex));
  // Outlines in a player's own colour make their roads and houses wider by as much.
  const extra = wides.map((w, c) => (grey[c] ? Math.max(0, w - median(wides)) : 0));
  const sized = corners.map(b => ({ ...b, size: houseSize(b.ways, b.size, wides[b.colour]) - extra[b.colour] })), usual = median(sized.map(b => b.size));
  const buildings = sized.filter(b => b.size > (hasRoad(b) ? 0.6 : 0.85) * usual);
  const line = between(buildings.map(b => b.size)), plain = median(buildings.map(b => b.size));
  // A few houses the compression ate into make the others look big. Real cities are bigger than that.
  const tooSmall = line < Infinity && median(buildings.filter(b => b.size > line).map(b => b.size)) < SMALLEST_CITY;
  for (const b of buildings) {
    b.city = b.size > line && !tooSmall;
    b.unsure = line < Infinity ? (tooSmall && b.size > line) || Math.abs(b.size - line) < 0.05 * line : plain > ONE_KIND || b.size > 1.12 * plain; // neither small nor big, or all big
  }

  // What can't be: a building without a road of its own or with a neighbour, a road
  // that joins nothing of its own.
  const doubt = [
    ...[...taken].map(edge => ({ edge })),
    ...buildings.filter(b => b.unsure || buildings.some(o => VERTEX_ADJACENCY[b.vertex].includes(o.vertex)) || !hasRoad(b)).map(({ vertex }) => ({ vertex })),
    ...roads.filter(r => !taken.has(r.edge) && !EDGES[r.edge].some(v => roads.some(o => o !== r && o.colour === r.colour && touches(o, v)) || buildings.some(b => b.vertex === v && b.colour === r.colour))).map(({ edge }) => ({ edge })),
  ];
  return { colours: players.map(p => p.lab), roads, buildings: buildings.map(({ vertex, colour, city }) => ({ vertex, colour, city })), doubt };
}

// Half the width of the house that shows this much of itself between the roads. The
// same house shows more at one corner than at the next, where the roads run otherwise.
function houseSize(ways, area, wide) {
  const FINE = 0.012, reach = Math.round(REACH / FINE), free = [];
  for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) {
    const x = i * FINE, y = j * FINE;
    // The smallest gable house that covers this spot.
    if (!onRoad(ways, x, y, wide)) free.push(Math.max(Math.abs(x), y, (Math.abs(x) - y) / 1.2));
  }
  return Math.min(REACH, free.sort((a, b) => a - b)[Math.min(free.length - 1, Math.round(area / FINE ** 2))]);
}

// If all are alike there is nothing to compare: above this they may well be cities.
const ONE_KIND = 0.23, SMALLEST_CITY = 0.21;

// Where to split sizes into small and big; beyond them all if they are of one kind.
function between(all) {
  // One that ran into something else of its colour must not make the rest look small.
  const most = 1.6 * [...all].sort((a, b) => a - b)[all.length >> 2], sizes = all.map(x => Math.min(x, most));
  let small = Math.min(...sizes), big = Math.max(...sizes);
  for (let n = 0; n < 6; n++) {
    const line = (small + big) / 2, mean = list => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : line);
    [small, big] = [mean(sizes.filter(x => x <= line)), mean(sizes.filter(x => x > line))];
  }
  return big > 1.22 * small ? (small + big) / 2 : Infinity;
}

// Which way these roads leave a corner, and whether a point near it (in hex sizes)
// lies on one of them or on the round end they have there.
function ways(vertex, roads) {
  const v = VERTICES[vertex];
  return roads.filter(r => EDGES[r.edge].includes(vertex)).map(r => { const n = VERTICES[EDGES[r.edge].find(i => i !== vertex)]; return [(n.x - v.x) / SIZE, (n.y - v.y) / SIZE]; });
}
const onRoad = (ways, x, y, wide) => ways.length > 0 && (Math.hypot(x, y) < wide || ways.some(([dx, dy]) => x * dx + y * dy > 0 && Math.abs(x * dy - y * dx) < wide));

// The reading with a player for each colour, the one it looks most like: { roads:
// [{ edge, player }], buildings: [{ vertex, player, city }], doubt }. Null when there is
// nothing, or more of a piece than a box holds, which means it was not pieces.
export function piecesFor({ colours, roads, buildings, doubt }) {
  if (roads.length === 0 && buildings.length === 0) return null;
  const over = colours.some((_, c) => {
    const mine = buildings.filter(b => b.colour === c), cities = mine.filter(b => b.city).length;
    return roads.filter(r => r.colour === c).length > PIECE_LIMITS.roads || cities > PIECE_LIMITS.cities || mine.length - cities > PIECE_LIMITS.settlements;
  });
  // Every road leads back to a building of its colour, every building has a road, and
  // no two are neighbours. A picture not lined up, or of something else, breaks that a lot.
  const ends = r => EDGES[r.edge], home = new Set(buildings.map(b => `${b.colour}:${b.vertex}`));
  for (let more = true; more;) {
    more = false;
    for (const r of roads) {
      const [a, b] = ends(r).map(v => `${r.colour}:${v}`);
      if (home.has(a) !== home.has(b)) { home.add(a).add(b); more = true; }
    }
  }
  const odd = roads.filter(r => !home.has(`${r.colour}:${ends(r)[0]}`)).length
    + buildings.filter(b => !roads.some(r => r.colour === b.colour && ends(r).includes(b.vertex)) || buildings.some(o => VERTEX_ADJACENCY[b.vertex].includes(o.vertex))).length;
  if (over || odd > 0.25 * (roads.length + buildings.length)) return null;
  const players = COLOURS.map(hex => toLab([1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))));
  // Mostly the hue: sites draw the same colour lighter or darker.
  const unlike = (a, b) => Math.hypot(a[1] - b[1], a[2] - b[2]) + 0.2 * Math.abs(a[0] - b[0]);
  let best = null;
  (function pick(chosen, sum) {
    if (chosen.length === colours.length) { if (!best || sum < best.sum) best = { chosen, sum }; return; }
    players.forEach((p, i) => { if (!chosen.includes(i)) pick([...chosen, i], sum + unlike(p, colours[chosen.length])); });
  })([], 0);
  return {
    roads: roads.map(({ edge, colour }) => ({ edge, player: best.chosen[colour] })),
    buildings: buildings.map(({ vertex, colour, city }) => ({ vertex, player: best.chosen[colour], city })),
    doubt,
  };
}

// The same pieces the way the board draws them.
export const drawnPieces = ({ roads, buildings }) => ({
  roads: roads.map(({ edge, player }) => ({ edgeIndex: edge, colour: COLOURS[player] })),
  placements: buildings.filter(b => !b.city).map(({ vertex, player }) => ({ intersectionIndex: vertex, colour: COLOURS[player] })),
  cities: buildings.filter(b => b.city).map(({ vertex, player }) => ({ intersectionIndex: vertex, colour: COLOURS[player] })),
});

// The position editor's edits that put the pieces on the board. `order`: the colours
// (as numbers in COLOURS) in the order they play, which no picture shows for sure.
export function pieceEdits({ roads, buildings }, order = COLOURS.map((_, c) => c)) {
  const now = order.map((_, c) => c), seats = [];
  order.forEach((c, player) => {
    if (now[player] === c) return;
    // In 1v1 only two of the colours are in the game: one that is not takes the place.
    if (now.includes(c)) now[now.indexOf(c)] = now[player];
    now[player] = c;
    seats.push({ op: 'setColour', player, colour: COLOURS[c] });
  });
  return [
    ...seats,
    ...roads.map(({ edge, player }) => ({ op: 'setRoad', edge, player: order.indexOf(player) })),
    ...buildings.map(({ vertex, player, city }) => ({ op: 'setBuilding', vertex, player: order.indexOf(player), kind: city ? 'city' : 'settlement' })),
  ];
}

// The players with fewer than two buildings: everyone has two from setup on, so one was missed (or setup isn't over).
export const shortOfHouses = ({ roads, buildings }) => [...new Set([...roads, ...buildings].map(p => p.player))].sort((a, b) => a - b).filter(p => buildings.filter(b => b.player === p).length < 2);
