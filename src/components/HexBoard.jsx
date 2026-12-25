import { memo, useEffect, useId, useMemo, useState } from 'react';
import { boardTarget } from '../game/targets';
import {
  EDGES, VERTICES, HEX_CENTERS, HEX_TO_VERTICES, VERTEX_TO_HEXES, BOARD_WIDTH, BOARD_HEIGHT, BOARD_MIN_X, BOARD_MIN_Y, COAST_RING, dock,
} from '../game/gameRules.js';
import { HIDDEN_TILE } from '../game/twist.js';
import { COUNT, inARow } from '../game/events.js';
import { vertexPips } from '../game/analysis.js';
import { nearest, closest, sayPlace } from '../game/cursor.js';
import { scenes, beside, LAND, SUN } from './land.js';
import { riseOf } from './artFiles.js';
import { Tile, TileClip, Slab, SLAB, SLAB_PATH, TerrainArt, SeaBed, Beach, Settlement, City, RoadPiece, RoadRim, Rim, Robber, PortArt, Pier } from './BoardArt.jsx';

// HEX_TO_VERTICES lists each hex's corners in angle order, so they trace the outline.
const OUTLINE = HEX_TO_VERTICES.map(corners => `M${corners.map(v => `${VERTICES[v].x},${VERTICES[v].y}`).join('L')}Z`);
const ISLAND = OUTLINE.join('');
// The shore alone: from each coastal edge to the corner it shares with the next.
const COAST = `M${COAST_RING.map((e, i) => EDGES[e].find(v => EDGES[COAST_RING[(i + 1) % COAST_RING.length]].includes(v))).map(v => `${VERTICES[v].x},${VERTICES[v].y}`).join('L')}Z`;
const HEX_PATH = 'M0,-50L43.3,-25V25L0,50L-43.3,25V-25Z';

// Every tile's slab, at sand level.
const SLABS = HEX_CENTERS.map(({ cx, cy }) => `M${cx},${cy - 50 * SLAB}l${43.3 * SLAB},${25 * SLAB}v${50 * SLAB}l${-43.3 * SLAB},${25 * SLAB}l${-43.3 * SLAB},${-25 * SLAB}v${-50 * SLAB}Z`).join('');

const TOKEN_Y = 9; // the number sits just under the middle of its tile
const ROBBER_Y = -21; // the robber behind it and clear of it, or in the middle of a tile without one
const NUMBER_FONT = "'Alegreya Sans', system-ui, sans-serif";

// A round wooden token with its number and pips. `number` null draws one still face down.
export const Token = memo(function Token({ cx, cy, number }) {
  const pips = number === null ? 0 : 6 - Math.abs(7 - number), hot = number === 6 || number === 8, colour = hot ? '#c22a17' : '#2a211a';
  const dots = Array.from({ length: pips }, (_, i) => `M${cx - ((pips - 1) * 5) / 2 + i * 5 - 2.05},${cy + 9.8}a2.05,2.05 0 1 0 4.1,0a2.05,2.05 0 1 0 -4.1,0Z`).join('');
  return (
    <g pointerEvents="none">
      <circle cx={cx} cy={cy + 0.6} r={17.4} fill="#0a1720" opacity={0.36} style={beside(6)} />
      <circle cx={cx} cy={cy + 1.7} r={17.2} fill="#8d6b41" />
      <circle cx={cx} cy={cy - 0.7} r={17.2} fill="#fbf2dd" />
      <circle cx={cx} cy={cy - 0.7} r={15.4} fill="none" stroke={hot ? '#c22a17' : '#d8c39a'} strokeOpacity={hot ? 0.55 : 1} strokeWidth={1} />
      <text x={cx} y={number === null ? cy : cy - 3.6} textAnchor="middle" dominantBaseline="central" fontFamily={NUMBER_FONT} fontSize={number === null ? 25 : 22} fontWeight={900} fill={number === null ? '#8b7355' : colour} style={{ fontVariantNumeric: 'lining-nums' }}>{number ?? '?'}</text>
      {pips > 0 && <path d={dots} fill={colour} />}
    </g>
  );
});

// Land still face down (Flip the hexes).
const Unknown = ({ y = -24 }) => <text y={y} textAnchor="middle" dominantBaseline="central" fontFamily={NUMBER_FONT} fontSize={27} fontWeight={900} fill="#cfe0ec" pointerEvents="none">?</text>;

// One hex on its own at any size, for the small pictures on buttons.
export function Hex({ x, y, size, terrain, number = null, numberHidden = false, seed = 3 }) {
  const bare = number === null && !numberHidden, clip = useId();
  return (
    <g transform={`translate(${x},${y}) scale(${size / 50})`}>
      <defs><TileClip id={clip} /></defs>
      {/* Without a number the terrain's own picture says more than a small landscape. */}
      <Tile terrain={terrain} seed={seed} bare={bare} clip={clip} plain={bare} />
      {terrain === HIDDEN_TILE ? <Unknown y={bare ? 0 : -24} /> : bare && <TerrainArt terrain={terrain} x={0} y={0} scale={1.75} />}
      {!bare && <Token cx={0} cy={TOKEN_Y} number={numberHidden ? null : number} />}
    </g>
  );
}

const Port = memo(function Port({ port, selected, onClick }) {
  const [A, B] = port.vertices.map(v => VERTICES[v]);
  const name = port.type === 'generic' ? '3:1 harbour (any resource)' : `2:1 ${port.type} harbour`;
  return (
    <g onClick={onClick} style={onClick ? { cursor: 'pointer' } : undefined} data-port={port.type}>
      <title>{name}</title>
      <Pier x1={port.x} y1={port.y + 12} x2={A.x} y2={A.y} />
      <Pier x1={port.x} y1={port.y + 12} x2={B.x} y2={B.y} />
      <PortArt x={port.x} y={port.y} type={port.type} selected={selected} />
    </g>
  );
});

// Click-target sizes. The drawn corner is small, which at fit-to-frame zoom is far smaller
// than a mouse can reliably hit, so the thing the browser hit-tests is decoupled from the
// thing it draws. Vertices sit ~50 units apart, so r=16 targets stay well clear of each other.
// On touch screens (a fingertip, not a cursor) the targets grow; r=22 is still clear.
const COARSE = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
const HIT_RADIUS = COARSE ? 22 : 16;
const HIT_STROKE = COARSE ? 26 : 18;

// Shrink an edge's endpoints toward its midpoint so roads don't cover the corners.
function edgeEndpoints(edgeIndex, shrink) {
  const [v1, v2] = EDGES[edgeIndex];
  const a = VERTICES[v1];
  const b = VERTICES[v2];
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  return {
    x1: mx + (a.x - mx) * shrink, y1: my + (a.y - my) * shrink,
    x2: mx + (b.x - mx) * shrink, y2: my + (b.y - my) * shrink,
  };
}

function RoadSlot({ edgeIndex, glow = false }) {
  const [hovered, setHovered] = useState(false);
  const { x1, y1, x2, y2 } = edgeEndpoints(edgeIndex, 0.62);
  return (
    <g
      data-edge={edgeIndex}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ cursor: 'pointer' }}
    >
      <line
        x1={x1} y1={y1} x2={x2} y2={y2}
        className={glow && !hovered ? 'g-spot' : undefined}
        stroke={hovered ? '#ffe9a8' : glow ? '#fff' : 'rgba(255,255,255,0.35)'}
        strokeWidth={hovered ? 10 : glow ? 8 : 6}
        strokeLinecap="round"
      />
      {/* Hit target only: a 6px line is thin to hit once fitZoom shrinks the
          board, so widen what the browser hit-tests without redrawing it. */}
      <line
        x1={x1} y1={y1} x2={x2} y2={y2}
        stroke="transparent"
        strokeWidth={HIT_STROKE}
        strokeLinecap="round"
      />
    </g>
  );
}

// `fresh`: the corner it is laid from.
const Road = memo(function Road({ edgeIndex, colour, faded, clickable, fresh }) {
  const ends = edgeEndpoints(edgeIndex, 0.74), line = fresh === EDGES[edgeIndex][1] ? { x1: ends.x2, y1: ends.y2, x2: ends.x1, y2: ends.y1 } : ends;
  return (
    <g data-edge={edgeIndex} opacity={faded ? 0.7 : undefined} style={clickable ? { cursor: 'pointer' } : undefined}>
      <g className={fresh === null ? undefined : 'g-laid'}><RoadRim {...line} colour={colour} pathLength={1} /><RoadPiece {...line} colour={colour} /></g>
      {clickable && <line {...line} stroke="transparent" strokeWidth={HIT_STROKE} strokeLinecap="round" />}
    </g>
  );
});

// The pieces that came with the last move, to set them down with a little motion: one or two
// at most, so that jumping through a replay or loading a position moves nothing.
function useFresh(pieces, robber, live) {
  const [seen, setSeen] = useState({ pieces, robber, fresh: new Set(), from: null });
  if (seen.pieces !== pieces || seen.robber !== robber) {
    const before = new Set(seen.pieces.split(' ')), added = pieces.split(' ').filter(p => !before.has(p));
    setSeen({ pieces, robber, fresh: new Set(live && added.length <= 2 ? added : []), from: live && seen.robber !== robber ? seen.robber : null });
  }
  return seen;
}

// The island as it lies there: it only changes when the board itself does, and when the sun has moved on.
const Tiles = memo(function Tiles({ board, hidden, dealt, clip, opacity, hour, selectedHex }) {
  const covered = new Set(hidden?.kind === 'pips' ? hidden.hexes : []), scene = scenes(board.tiles), flat = opacity !== 1;
  return (
    <>
      {!flat && <path d={SLABS} fill="#3b2a18" opacity={0.42} style={beside(9)} pointerEvents="none" />}
      {HEX_CENTERS.map(({ cx, cy }, i) => {
        const terrain = board.tiles[i], tile = { terrain, seed: i, kind: scene[i], bare: board.numbers[i] === null && !covered.has(i), clip };
        return (
          <g key={i} transform={`translate(${cx},${cy})`}>
            <g {...(dealt === 'hexes' ? deal(i) : {})}>{flat ? <Tile {...tile} opacity={opacity} /> : <Slab {...tile} hour={hour} />}</g>
            {!flat && terrain === HIDDEN_TILE && <Unknown y={-24 - riseOf(terrain)} />}
            {selectedHex === i && <path d={HEX_PATH} fill="none" stroke="#fff" strokeWidth={4.5} strokeLinejoin="round" />}
          </g>
        );
      })}
    </>
  );
});
const deal = i => ({ className: 'g-dealt', style: { animationDelay: `${i * 45}ms` } });

// Where a tile's number stands: on top of its slab.
const tokenAt = (tiles, hex) => ({ x: HEX_CENTERS[hex].cx, y: HEX_CENTERS[hex].cy + TOKEN_Y * SLAB - riseOf(tiles[hex]) });

const middleOf = ({ vertex, edge, hex }, robberAt) => {
  if (vertex !== undefined) return VERTICES[vertex];
  if (hex !== undefined) return robberAt(hex);
  const [a, b] = EDGES[edge].map(v => VERTICES[v]);
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
};
// Where a word this wide goes beside `at`: over as little of `avoid` (pieces that differ, numbers) as can be.
const wide = text => Math.max(30, 16 + text.length * 7.9);
function roomFor(at, avoid, width) {
  const half = width / 2, over = ({ x, y }) => avoid.reduce((sum, o) => sum + Math.max(0, half + 18 - Math.abs(o.x - x)) * Math.max(0, 31 - Math.abs(o.y - y)), 0);
  return [[0, -42], [0, 42], [half + 22, 0], [-half - 22, 0], [half + 18, -30], [-half - 18, -30], [half + 18, 30], [-half - 18, 30], [0, -58], [0, 58]].map(([dx, dy], i) => ({ x: at.x + dx, y: at.y + dy, i }))
    .reduce((best, to) => (over(to) < over(best) ? to : best));
}

// The number tokens, over the light, so that they read the same at every hour.
const Numbers = memo(function Numbers({ tiles, numbers, hidden, dealt }) {
  const covered = new Set(hidden?.kind === 'pips' ? hidden.hexes : []);
  return HEX_CENTERS.map((_, i) => {
    if (numbers[i] === null && !covered.has(i)) return null;
    const { x, y } = tokenAt(tiles, i);
    return (
      <g key={i} transform={`translate(${x},${y})`}>
        <g {...(dealt === 'pips' ? deal(i) : {})}><Token cx={0} cy={0} number={covered.has(i) ? null : numbers[i]} /></g>
      </g>
    );
  });
});

// The hour's light, [colour, how much of it], on the land and on the sea, and the glow of a low sun from the
// top left over the land. See `hour` in game/events.js.
const ON_LAND = [['#e9f4ff', 0.05], ['#fff6dc', 0], ['#ffc14d', 0.05], ['#ff9a4a', 0.07], ['#43307a', 0.2], ['#43307a', 0.07]];
const ON_SEA = [['#4fd2d6', 0.12], ['#2a86a8', 0], ['#1c5f94', 0.16], ['#2a4488', 0.32], ['#2c2a6e', 0.46], ['#191a52', 0.5]];
// A game that did not happen lies in another sea.
const OtherSea = () => <path className="g-other-sea" d="M-3000,-3000H3000V3000H-3000Z" fill="#7d2f86" fillOpacity={0.42} pointerEvents="none" />;
const LOW_SUN = [0.05, 0, 0.2, 0.38, 0.46, 0.4];
const Light = ({ d, light: [colour, much], sun, glow }) => (
  <g pointerEvents="none">
    <path className="g-light" d={d} fill={colour} fillOpacity={much} />
    {glow && <path className="g-light" d={d} fill={`url(#${glow})`} fillOpacity={sun} />}
  </g>
);
const LowSun = ({ id }) => (
  <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={-330} y1={-120} x2={230} y2={470}>
    <stop offset={0} stopColor="#ffc45e" stopOpacity={0.95} /><stop offset={0.34} stopColor="#ff9a45" stopOpacity={0.55} /><stop offset={0.62} stopColor="#d9546a" stopOpacity={0.2} /><stop offset={1} stopColor="#2a1a66" stopOpacity={0.3} />
  </linearGradient>
);

// The tiles a roll pays from rise out of the island for a moment.
const Lift = memo(function Lift({ board, total, robberHex, clip, hour }) {
  const scene = scenes(board.tiles);
  return board.numbers.flatMap((n, i) => (n !== total || i === robberHex ? [] : [(
    <g key={i} transform={`translate(${HEX_CENTERS[i].cx},${HEX_CENTERS[i].cy})`} pointerEvents="none">
      <path className="g-lift-hole" d={SLAB_PATH} fill="#1d120a" />
      <g className="g-lift">
        <Slab terrain={board.tiles[i]} seed={i} kind={scene[i]} clip={clip} hour={hour} rise={riseOf(board.tiles[i]) + 9} />
        <g transform={`translate(0,${-riseOf(board.tiles[i]) - 9})`}>
          <path d={SLAB_PATH} fill="none" stroke="#ffe08a" strokeWidth={4} strokeLinejoin="round" />
          <Token cx={0} cy={TOKEN_Y * SLAB} number={n} />
        </g>
      </g>
    </g>
  )]));
});

// Whether a road leaves this corner upwards. If not, a tile stands right above it, with its number.
const roadUp = vertex => VERTEX_TO_HEXES[vertex].some(h => (Math.abs(HEX_CENTERS[h].cx - VERTICES[vertex].x) < 1 ? HEX_CENTERS[h].cy > VERTICES[vertex].y : HEX_CENTERS[h].cy < VERTICES[vertex].y));
// Where a sum hangs by a house: over that road, else beside the roof. Never over a number.
const byRoof = vertex => (roadUp(vertex) ? [0, -37] : [32, -18]);
// And the cards a roll brings: away from the tile that pays, for that one rises with its number.
const overRoof = (vertex, hex) => { const from = HEX_CENTERS[hex].cx - VERTICES[vertex].x; return roadUp(vertex) || Math.abs(from) < 1 ? [0, -40] : [from > 0 ? -35 : 35, -14]; };

// What a roll brings, as cards over the houses it goes to; in gold what the other game was not paid.
const CARD_LAND = { brick: 'hills', wood: 'forest', ore: 'mountains', wheat: 'fields', sheep: 'pasture' };
const Pays = memo(function Pays({ list }) {
  return list.map(({ hex, vertex, resource, n, only }) => (
    <g key={`${hex} ${vertex}`} transform={`translate(${VERTICES[vertex].x + overRoof(vertex, hex)[0]},${VERTICES[vertex].y + overRoof(vertex, hex)[1]})`} pointerEvents="none">
      <g className={`g-pay${only ? ' g-pay-only' : ''}`}>
        {only && <circle r={33} fill="#ffb52e" opacity={0.5} />}
        <rect x={-19} y={-17} width={38} height={34} rx={7} fill={LAND[CARD_LAND[resource]].base} stroke={only ? '#ffe08a' : '#fff7e2'} strokeWidth={only ? 4.5 : 2.5} />
        <TerrainArt terrain={CARD_LAND[resource]} x={0} y={1} scale={0.82} />
        {n > 1 && <><circle cx={19} cy={-15} r={10} fill="#fff7e2" stroke="#1b2129" strokeWidth={1.5} /><text x={19} y={-14.6} textAnchor="middle" dominantBaseline="central" fontFamily={NUMBER_FONT} fontSize={15} fontWeight={900} fill="#1b2129">{n}</text></>}
      </g>
    </g>
  ));
});

// Dust thrown up where something heavy comes down.
const PUFFS = Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (i / 9) * 2 + 0.3; return [Math.cos(a) * (30 + (i % 3) * 7), Math.sin(a) * (15 + (i % 3) * 3) + 4, 4.4 + (i % 3) * 1.6]; });
const Dust = ({ y = 8, late = '' }) => (
  <g transform={`translate(0,${y})`} pointerEvents="none">
    {PUFFS.map(([dx, dy, size], i) => <circle key={i} className={`g-puff${late}`} r={size} fill="#fbf0d6" style={{ '--dx': `${dx}px`, '--dy': `${dy}px` }} />)}
  </g>
);

// A winner's points, counted on the board: every piece is lifted up in its turn with what it is worth, and the tiles round it
// take the winner's colour along their edge.
function Count({ steps, colour, slabAt }) {
  const middle = edges => { const [a, b] = EDGES[edges[Math.floor(edges.length / 2)]].map(v => VERTICES[v]); return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  const spots = steps.flatMap((s, i) => (s.edges || s.vertex !== undefined ? [{ ...s, i, ...(s.edges ? middle(s.edges) : VERTICES[s.vertex]) }] : []));
  const late = i => ({ animationDelay: `${COUNT.start + i * COUNT.step}ms` });
  const lands = new Map(); // tile -> the step that lights it first
  spots.forEach(({ i, vertex }) => vertex !== undefined && VERTEX_TO_HEXES[vertex].forEach(h => lands.has(h) || lands.set(h, i)));
  return (
    <g pointerEvents="none">
      {[['#10202b', 11], ['#fff8e0', 8.5], [colour, 5]].map(([line, width]) => [...lands].map(([h, i]) => <path key={`${line} ${h}`} className="g-count-land" d={SLAB_PATH} transform={slabAt(h)} fill="none" stroke={line} strokeWidth={width} strokeLinejoin="round" style={late(i)} />))}
      {/* The road first, then the houses over its ends, then what each is worth. */}
      {spots.toSorted((a, b) => (a.edges ? 0 : 1) - (b.edges ? 0 : 1)).map(({ i, x, y, edges, kind }) => (
        <g key={i} className="g-count" style={late(i)}>
          {edges
            ? <>{edges.map(e => <line key={e} {...edgeEndpoints(e, 0.8)} stroke="#fff8e0" strokeWidth={17} strokeLinecap="round" opacity={0.85} />)}{edges.map(e => <RoadPiece key={e} {...edgeEndpoints(e, 0.74)} colour={colour} />)}</>
            : <><ellipse cx={x} cy={y + 13} rx={21} ry={8} fill="#07151f" opacity={0.5} /><g transform={`translate(${x},${y - 3}) scale(1.36)`}>{kind === 'city' ? <City x={0} y={0} colour={colour} lit /> : <Settlement x={0} y={0} colour={colour} lit />}</g></>}
        </g>
      ))}
      {spots.map(({ i, x, y, edges, vertex }) => (
        <g key={i} transform={edges ? `translate(${x},${y})` : `translate(${x + byRoof(vertex)[0]},${y + byRoof(vertex)[1]})`}>
          <g className="g-count-sum" style={late(i)}>
            <circle r={14.5} fill="#1b2129" /><circle r={12.6} fill="#ffd873" />
            <text textAnchor="middle" dominantBaseline="central" fontFamily={NUMBER_FONT} fontSize={19} fontWeight={900} fill="#1c1606" style={{ fontVariantNumeric: 'lining-nums' }}>+{steps[i].points}</text>
          </g>
        </g>
      ))}
    </g>
  );
}

// Viewbox extents come from gameRules so the board's pixel size has a single
// definition shared with BoardViewport's pan/zoom limits and the tests.
const VB_W = BOARD_WIDTH;
const VB_H = BOARD_HEIGHT;
const VB_MIN_X = BOARD_MIN_X;
const VB_MIN_Y = BOARD_MIN_Y;

// The sea moves: surf runs in to the beach, and light catches the swell between the harbours. Each on a
// sheet of its own that only slides and fades, so the island is never drawn again for it.
const SWELL = [[-262, -150], [-190, -232], [6, -252], [204, -232], [272, -146], [292, 40], [262, 160], [190, 236], [60, 262], [-76, 268], [-206, 232], [-296, 44]]; // from the middle
const Sea = memo(function Sea() {
  return (
    <div className="g-sea" aria-hidden="true">
      <svg className="g-surf" viewBox={`${VB_MIN_X} ${VB_MIN_Y} ${VB_W} ${VB_H}`}><path d={COAST} fill="none" stroke="#f2fbf6" strokeWidth={2.4} strokeLinejoin="round" /></svg>
      {SWELL.map(([x, y], i) => (
        <svg key={i} className="g-swell" viewBox="-20 -7 40 14" style={{ left: `${50 + (x / VB_W) * 100}%`, top: `${50 + (y / VB_H) * 100}%`, animationDelay: `${((i * 5) % 12) * -0.9}s` }}>
          <path d="M-17,1Q-10,-5 -3,0T11,0M-5,5Q0,1.6 5,4.6T15,4.4" fill="none" stroke="#e6f7f4" strokeWidth={2} strokeLinecap="round" />
        </svg>
      ))}
    </div>
  );
});

// Then the ships of the winner's own harbours run up their flag, one after the other, and a light goes along
// the winner's roads. Each flag is a sheet of its own that only slides and leans.
const Fleet = ({ ports, colour, after }) => ports.map(({ x, y }, i) => (
  <svg key={i} className="g-flag" viewBox="-6 -34 52 40" aria-hidden="true" style={{ left: `${((x - 4.5 - VB_MIN_X) / VB_W) * 100}%`, top: `${((y - 50 - VB_MIN_Y) / VB_H) * 100}%`, width: `${(39 / VB_W) * 100}%`, animationDelay: `${after + i * 130}ms` }}>
    <path d="M0,6V-31" stroke="#1c2a33" strokeWidth={5} strokeLinecap="round" /><path d="M0,6V-31" stroke="#c8965a" strokeWidth={2.4} strokeLinecap="round" />
    <g className="g-flag-cloth">
      <path d="M1.5,-31Q14,-35.5 25,-31T43,-31L36,-20.5L43,-10Q34,-6 25,-10T1.5,-10Z" fill={colour} stroke="#1c2a33" strokeWidth={2.6} strokeLinejoin="round" />
      <path d="M2.8,-25Q14,-29.5 25,-25T38.6,-24.6" fill="none" stroke="#fff" strokeOpacity={0.45} strokeWidth={3} strokeLinecap="round" />
    </g>
  </svg>
));
const Trail = ({ roads, after }) => (
  <svg className="g-trail" viewBox={`${VB_MIN_X} ${VB_MIN_Y} ${VB_W} ${VB_H}`} aria-hidden="true">
    {roads.map((e, i) => <line key={e} {...edgeEndpoints(e, 0.78)} stroke="#fff6d0" strokeWidth={5} strokeLinecap="round" style={{ animationDelay: `${after + i * 85}ms` }} />)}
  </svg>
);

// `live`: pieces are set down, and the robber jumps, as the moves come in. `roll`: { total, key }
// for the roll that just fell, to lift the tiles that pay. `hour`: the light, 0 to 5. `count`: { steps, colour }
// to count a winner's points on the board (countPoints). `halos`: pieces to set in gold, as `marks`; `ghosts`: places to mark as empty; `labels`: say so in words too.
// Every corner, as one shape: a building stands over its own. While nothing is placed there they only hint at the grid.
const dots = (list, r) => list.map(v => { const { x, y } = VERTICES[v]; return `M${x - r},${y}a${r},${r} 0 1 0 ${2 * r},0a${r},${r} 0 1 0 ${-2 * r},0`; }).join('');
const ALL = VERTICES.map((_, v) => v);
const Corners = memo(function Corners() {
  return <path d={dots(ALL, 2.5)} fill="#fbf2dd" fillOpacity={0.62} stroke="#17242c" strokeWidth={1} strokeOpacity={0.4} pointerEvents="none" />;
});

// Where a building may go: a lit corner each. The light round them comes and goes on a sheet of its own.
const Spots = memo(function Spots({ free, own }) {
  return (
    <g pointerEvents="none">
      <path d={dots(free, 5.2)} fill="#ffe29a" stroke="#6b3d05" strokeWidth={1.8} />
      <path d={dots(own, 20)} fill="none" stroke="#ffd873" strokeWidth={4} />
    </g>
  );
});
const Beckon = memo(function Beckon({ free }) {
  return <svg className="g-beckon" viewBox={`${VB_MIN_X} ${VB_MIN_Y} ${VB_W} ${VB_H}`} aria-hidden="true"><path d={dots(free, 8.6)} fill="none" stroke="#ffe29a" strokeWidth={2} /></svg>;
});

// What a corner is worth, said by the board itself: its tiles in gold and their pips together, while a mouse
// or the arrow keys are on it. It holds the places to press, so that a passing mouse draws nothing else again.
function CornerHits({ board, legal, at, slabAt, onCorner }) {
  const [over, setOver] = useState(null), vertex = legal ? over ?? at ?? null : null;
  const seen = vertex !== null && legal.includes(vertex), worth = seen ? vertexPips(board, vertex) : 0;
  useEffect(() => { onCorner?.(seen ? vertex : null); return () => onCorner?.(null); }, [onCorner, seen, vertex]);
  return (<>
    {seen && (
      <g pointerEvents="none">
        {VERTEX_TO_HEXES[vertex].map(h => <path key={h} d={SLAB_PATH} transform={slabAt(h)} fill="none" stroke="#ffd873" strokeWidth={4} strokeLinejoin="round" />)}
        {worth > 0 && (
          <g transform={`translate(${VERTICES[vertex].x},${VERTICES[vertex].y})`}>
            <circle r={17.5} fill="#ffd873" stroke="#0b1c28" strokeWidth={2.4} />
            <text textAnchor="middle" dominantBaseline="central" y={-2.5} fontFamily={NUMBER_FONT} fontSize={21} fontWeight={900} fill="#1c1606" style={{ fontVariantNumeric: 'lining-nums' }}>{worth}</text>
            <path d="M-6,9.6h0.01M0,10.4h0.01M6,9.6h0.01" stroke="#1c1606" strokeWidth={3.4} strokeLinecap="round" />
          </g>
        )}
      </g>
    )}
    {/* No fill: they show where a press counts. What it means is up to handlePress. */}
    {VERTICES.map(({ x, y }, i) => (
      <circle
        key={`hit-${i}`} className={legal?.includes(i) ? 'g-hit' : undefined} data-vertex={i} cx={x} cy={y} r={HIT_RADIUS} fill="transparent" style={{ cursor: 'pointer' }}
        onPointerEnter={legal ? e => { if (e.pointerType === 'mouse') setOver(i); } : undefined} onPointerLeave={legal ? () => setOver(null) : undefined}
      />
    ))}
  </>);
}

export default function HexBoard({ board, underlay = null, hexOpacity = 1, pipLabels = null, hidden = null, dealt = null, placements = [], roads = [], cities = [], robberHex = null, highlightVertices, highlightEdges, onIntersectionClick, onEdgeClick, onHexClick, onPortClick, marks = [], selectedHex = null, selectedPort = null, live = false, water = live, roll = null, hour = 1, count = null, halos = [], ghosts = [], labels = false, quiet = false, other = false, targets = [], pays = null, view = null, children = null, onCorner = null }) {
  const clip = useId(), glow = useId();
  const [cursor, setCursor] = useState(null); // where the arrow keys are
  const ports = useMemo(() => board.ports.map(p => ({ ...p, ...dock(p.vertices) })), [board.ports]); // a game saved before the ships moved has them elsewhere
  const settlementMap = new Map(placements.map(({ intersectionIndex, colour }) => [intersectionIndex, colour]));
  const roadMap = new Map(roads.map(({ edgeIndex, colour }) => [edgeIndex, colour]));
  const cityMap = new Map(cities.map(({ intersectionIndex, colour }) => [intersectionIndex, colour]));
  const [free, own] = useMemo(() => [false, true].map(built => (highlightVertices ?? []).filter(v => placements.some(p => p.intersectionIndex === v) === built)), [highlightVertices, placements]);
  // Legal spots to glow. Given an edge list, only those edges get road slots.
  const glowEdges = highlightEdges ? new Set(highlightEdges) : null;
  // What a press on the board can mean: only edges while a road is placed, only corners
  // while a building is, either in the position editor, neither while hexes are picked.
  const placingRoad = glowEdges !== null && glowEdges.size > 0;
  const corners = Boolean(onIntersectionClick) && !onHexClick && !placingRoad;
  const edges = Boolean(onEdgeClick) && !onHexClick && (glowEdges === null || placingRoad);
  function handlePress(e) {
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM().inverse());
    const spot = boardTarget({ x, y }, { corners, edges, legal: placingRoad ? highlightEdges : highlightVertices });
    if (spot?.vertex !== undefined) onIntersectionClick(spot.vertex);
    if (spot?.edge !== undefined) onEdgeClick(spot.edge);
  }
  const art = hexOpacity === 1; // while a screenshot is traced, its own art and numbers show through
  const slabAt = hex => `translate(${HEX_CENTERS[hex].cx},${HEX_CENTERS[hex].cy - (art ? riseOf(board.tiles[hex]) : 0)})`;
  const pieces = [...placements.map(p => `s${p.intersectionIndex}`), ...cities.map(c => `c${c.intersectionIndex}`), ...roads.map(r => `r${r.edgeIndex}`)].join(' ');
  const { fresh, from } = useFresh(pieces, robberHex, live);
  const robberAt = hex => ({ x: HEX_CENTERS[hex].cx, y: HEX_CENTERS[hex].cy - (art ? riseOf(board.tiles[hex]) : 0) + (board.numbers[hex] !== null || hidden?.hexes?.includes(hex) ? ROBBER_Y : 4) });
  const robber = robberHex !== null ? robberAt(robberHex) : null, jump = from !== null && from !== robberHex ? robberAt(from) : null;
  // A new road grows out of what its owner already has there.
  const laidFrom = edge => {
    const [a, b] = EDGES[edge], colour = roadMap.get(edge), own = v => (cityMap.get(v) ?? settlementMap.get(v)) === colour || roads.some(r => r.edgeIndex !== edge && r.colour === colour && EDGES[r.edgeIndex].includes(v));
    return own(a) || !own(b) ? a : b;
  };
  const dark = hour >= 4, sun = { '--right': SUN[hour][0], '--down': SUN[hour][1] };
  // `quiet`, in a comparison: only what differs is marked, so the free corners show no dots.
  const plain = quiet && halos.length + ghosts.length > 0;
  // The same places by keyboard: arrows go to the nearest one that way, Enter presses it.
  const places = targets.length ? targets.map(t => ({ vertex: t.vertex, press: t.onPick }))
    : onHexClick ? HEX_CENTERS.map((_, hex) => ({ hex, press: () => onHexClick(hex) }))
      : [...(corners ? highlightVertices ?? VERTICES.map((_, v) => v) : []).map(vertex => ({ vertex, press: () => onIntersectionClick(vertex) })),
        ...(edges ? highlightEdges ?? EDGES.map((_, e) => e) : []).map(edge => ({ edge, press: () => onEdgeClick(edge) }))];
  const now = closest(places, cursor);
  function handleKey(e) {
    if (e.target !== e.currentTarget || e.altKey || e.ctrlKey || e.metaKey) return;
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!way && e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault(); e.stopPropagation();
    if (way) setCursor(nearest(places, now, way));
    else now?.press();
  }

  // Rendered at its natural size with no max-width fitting: scaling is the
  // job of the enclosing BoardViewport's transform, and letting CSS shrink the
  // SVG as well would fight the zoom level the user picked.
  const land = (<>
    {art && <Beach d={COAST} />}
    {/* Board editor tracing: a screenshot drawn under the hexes, in board units. */}
    {underlay && (
      <image href={underlay.href} x={underlay.x} y={underlay.y} width={underlay.width} height={underlay.height} preserveAspectRatio="none" pointerEvents="none" />
    )}
    <Tiles board={board} hidden={hidden} dealt={dealt} clip={clip} opacity={hexOpacity} hour={hour} selectedHex={selectedHex} />
    <g className="g-ports">
      {ports.map((port, i) => (
        <Port key={i} port={port} selected={selectedPort === i} onClick={onPortClick ? () => onPortClick(i) : undefined} />
      ))}
    </g>
    {art && <Light d={ISLAND} light={ON_LAND[hour]} sun={LOW_SUN[hour]} glow={glow} />}
    {/* In a comparison the land steps back; the numbers and everyone's pieces do not. */}
    {art && <Numbers tiles={board.tiles} numbers={board.numbers} hidden={hidden} dealt={dealt} />}
  </>);
  const moving = water && art && !view; // the water lies between the sea bed and the island
  const stepsBack = colour => Boolean(count) && colour !== count.colour; // while a win is counted, the others
  // Roads and houses.
  const pieceArt = () => (<>
    {EDGES.map((_, edgeIndex) => {
      const colour = roadMap.get(edgeIndex);
      // Without a list of legal edges (the position editor) placed roads can be clicked too.
      if (colour) return <Road key={`${edgeIndex} ${colour}`} edgeIndex={edgeIndex} colour={colour} faded={stepsBack(colour)} clickable={edges && !glowEdges} fresh={fresh.has(`r${edgeIndex}`) ? laidFrom(edgeIndex) : null} />;
      if (plain || !edges || (glowEdges && !glowEdges.has(edgeIndex))) return null;
      return <RoadSlot key={edgeIndex} edgeIndex={edgeIndex} glow={!!glowEdges} />;
    })}
    <Corners />
    {VERTICES.map(({ x, y }, i) => {
      const cityColour = cityMap.get(i), colour = cityColour ?? settlementMap.get(i);
      if (!colour) return null;
      const set = fresh.has(`${cityColour ? 'c' : 's'}${i}`), Building = cityColour ? City : Settlement;
      return (
        <g key={`${i} ${cityColour ? 'city' : 'house'} ${colour}`} transform={`translate(${x},${y})`} opacity={stepsBack(colour) ? 0.7 : undefined}>
          {set && VERTEX_TO_HEXES[i].map(h => <path key={h} className="g-bump" d={HEX_PATH} transform={`translate(${HEX_CENTERS[h].cx - x},${HEX_CENTERS[h].cy - y})`} fill="#fff" pointerEvents="none" />)}
          {set && <><ellipse className="g-set-shadow" cx={3} cy={9} rx={17} ry={6} fill="#07141d" pointerEvents="none" /><Dust /></>}
          <g className="g-piece"><g className={set ? 'g-set' : undefined}><Rim city={Boolean(cityColour)} colour={colour} /><Building x={0} y={0} colour={colour} lit={dark && (!count || count.colour === colour)} /></g></g>
          {set && <text className="g-plus" y={-26} textAnchor="middle" fontFamily={NUMBER_FONT} fontSize={25} fontWeight={900} fill="#ffe08a" stroke="#1b2129" strokeWidth={5} paintOrder="stroke" strokeLinejoin="round" pointerEvents="none">+1</text>}
        </g>
      );
    })}
  </>);
  return (<>
    {moving && <svg className="g-sea-bed" viewBox={`${VB_MIN_X} ${VB_MIN_Y} ${VB_W} ${VB_H}`} aria-hidden="true"><SeaBed d={COAST} /><Light d="M-3000,-3000H3000V3000H-3000Z" light={ON_SEA[hour]} />{other && <OtherSea />}</svg>}
    {moving && <div className="g-water" aria-hidden="true"><i /><i /></div>}
    {/* The land is a sheet of its own as well: moves only draw the pieces again. */}
    {moving && <svg className="g-land" viewBox={`${VB_MIN_X} ${VB_MIN_Y} ${VB_W} ${VB_H}`} style={sun} aria-hidden="true"><defs><TileClip id={clip} /><LowSun id={glow} /></defs>{land}</svg>}
    <svg
      className="g-island"
      width={VB_W}
      height={VB_H}
      viewBox={view ?? `${VB_MIN_X} ${VB_MIN_Y} ${VB_W} ${VB_H}`}
      preserveAspectRatio={view ? 'xMidYMid slice' : undefined}
      onClick={corners || edges ? handlePress : undefined}
      {...(places.length ? { tabIndex: 0, role: 'application', 'aria-label': 'The board: arrow keys choose a place, Enter presses it', onKeyDown: handleKey, onFocus: () => !now && setCursor(places[0]) } : {})}
      style={{ ...sun, display: 'block', overflow: view ? 'hidden' : 'visible', userSelect: 'none', WebkitUserSelect: 'none' }}
    >
      {!moving && <defs><TileClip id={clip} /><LowSun id={glow} /></defs>}
      {!moving && art && <><SeaBed d={COAST} /><Light d="M-3000,-3000H3000V3000H-3000Z" light={ON_SEA[hour]} />{other && <OtherSea />}</>}
      {!moving && land}
      {onHexClick && HEX_CENTERS.map(({ cx, cy }, i) => <path key={`hex ${i}`} data-hex={i} d={HEX_PATH} transform={`translate(${cx},${cy})`} fill="transparent" onClick={() => onHexClick(i)} style={{ cursor: 'pointer' }} />)}
      {/* The ports drawn on the sheet below cannot be pressed; these can. */}
      {moving && onPortClick && <g opacity={0}>{ports.map((port, i) => <Port key={i} port={port} onClick={() => onPortClick(i)} />)}</g>}
      {/* The robber's tile keeps its colour, under dark stripes. */}
      {robber && art && <pattern id={`${clip}-robbed`} width={11} height={11} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width={11} height={11} fill="#0a141d" fillOpacity={0.2} /><rect width={4.6} height={11} fill="#0a141d" fillOpacity={0.5} /></pattern>}
      {robber && art && <path key={`dark ${robberHex}`} className={jump ? 'g-darken' : undefined} d={SLAB_PATH} transform={slabAt(robberHex)} fill={`url(#${clip}-robbed)`} pointerEvents="none" />}
      {/* Its number stays as bright as the others: it counts again the moment the robber leaves. */}
      {robber && art && !dealt && !hidden && board.numbers[robberHex] !== null && <Token cx={tokenAt(board.tiles, robberHex).x} cy={tokenAt(board.tiles, robberHex).y} number={board.numbers[robberHex]} />}
      {roll && <Lift key={`lift ${roll.key}`} board={board} total={roll.total} robberHex={robberHex} clip={clip} hour={hour} />}
      {/* A whole tile to notice gets its edge drawn, under the pieces, so that its number stays free. */}
      {[['#15181f', 9], ['#fff', 4.6]].map(([colour, width]) => marks.map(({ hex }) => hex !== undefined && <path key={`${colour} ${hex}`} d={SLAB_PATH} transform={slabAt(hex)} fill="none" stroke={colour} strokeWidth={width} strokeLinejoin="round" pointerEvents="none" />))}
      {/* Gold in a dark setting under a piece: only this game has it. */}
      {[[11, '#0b1c28', 0.85], [7.5, '#ffb52e', 1], [3, '#fff2c4', 1]].map(([out, colour, opacity]) => (
        <g key={out} className="g-halos" fill={colour} stroke={colour} strokeLinecap="round" opacity={opacity} pointerEvents="none">
          {halos.map(({ vertex, edge, hex }) => {
            // The robber's gold runs along the edge of its tile: a ring round it would lie over the number.
            if (hex !== undefined) return <path key={`h${hex}`} className={jump ? 'g-late' : undefined} d={SLAB_PATH} transform={slabAt(hex)} fill="none" strokeWidth={1.1 * out} strokeLinejoin="round" />;
            if (edge !== undefined) return <line key={`e${edge}`} {...edgeEndpoints(edge, 0.8)} strokeWidth={13 + 2 * out} />;
            return <circle key={`v${vertex}`} cx={VERTICES[vertex].x} cy={VERTICES[vertex].y} r={16 + out} stroke="none" />;
          })}
        </g>
      ))}
      {/* And what only the other game has, to see through, in a dashed line. */}
      {ghosts.map(({ vertex, edge, hex, piece, colour }) => {
        const dashed = { stroke: '#fff2c4', strokeWidth: 2.6, strokeDasharray: '5 4.5', fill: 'none' };
        if (hex !== undefined) return <g key={`h${hex}`} pointerEvents="none"><path d={SLAB_PATH} transform={slabAt(hex)} {...dashed} strokeWidth={3.6} /><g opacity={0.45} transform={`translate(${robberAt(hex).x},${robberAt(hex).y}) scale(0.9)`}><Robber x={0} y={0} /></g></g>;
        if (vertex !== undefined) return <g key={`v${vertex}`} pointerEvents="none"><g opacity={0.62}>{piece === 'city' ? <City {...VERTICES[vertex]} colour={colour} /> : <Settlement {...VERTICES[vertex]} colour={colour} />}</g><circle cx={VERTICES[vertex].x} cy={VERTICES[vertex].y - 2} r={20} {...dashed} /></g>;
        const e = edgeEndpoints(edge, 0.8), length = Math.hypot(e.x2 - e.x1, e.y2 - e.y1), turn = Math.atan2(e.y2 - e.y1, e.x2 - e.x1) * 180 / Math.PI;
        return <g key={`e${edge}`} pointerEvents="none"><g opacity={0.62}><RoadPiece {...edgeEndpoints(edge, 0.74)} colour={colour} /></g><rect x={-9} y={-9} width={length + 18} height={18} rx={9} transform={`translate(${e.x1},${e.y1}) rotate(${turn})`} {...dashed} /></g>;
      })}
      {pieceArt()}
      {robber && (
        <g key={`robber ${robberHex}`} transform={`translate(${robber.x},${robber.y})`}>
          {jump && <Dust y={13} late=" g-puff-late" />}
          <g className={jump ? 'g-jump' : undefined} style={jump ? { '--dx': `${jump.x - robber.x}px`, '--dy': `${jump.y - robber.y}px` } : undefined}><g className="g-piece"><g transform="scale(0.9)"><Robber x={0} y={0} /></g></g></g>
        </g>
      )}
      {highlightVertices && <Spots free={free} own={own} />}
      {/* Rings round what to notice: { vertex }, { edge }, { hex } (its edge), { number: hex } or { port: index }.
          With `piece` and `colour`: what could be built there, as a faint piece. */}
      {marks.map(({ vertex, edge, hex, number, port, piece, colour }, i) => {
        if (piece) return (
          <g key={i} className="g-ghost" pointerEvents="none">
            {piece === 'road'
              ? <><line {...edgeEndpoints(edge, 0.8)} stroke="#fff" strokeWidth={20} strokeLinecap="round" opacity={0.55} /><RoadPiece {...edgeEndpoints(edge, 0.74)} colour={colour} /></>
              : <><circle cx={VERTICES[vertex].x} cy={VERTICES[vertex].y} r={24} fill="#fff" opacity={0.55} />{piece === 'city' ? <City {...VERTICES[vertex]} colour={colour} /> : <Settlement {...VERTICES[vertex]} colour={colour} />}</>}
          </g>
        );
        if (hex !== undefined) return null; // its edge is drawn under the pieces
        const r = number !== undefined ? 23 : port !== undefined ? 34 : vertex !== undefined ? 21 : 17;
        const [a, b] = edge !== undefined ? EDGES[edge].map(v => VERTICES[v]) : [];
        const { x, y } = vertex !== undefined ? VERTICES[vertex]
          : a ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
            : port !== undefined ? ports[port]
            : tokenAt(board.tiles, number);
        return (
          <g key={i} fill="none" pointerEvents="none">
            <circle cx={x} cy={y} r={r} stroke="#15181f" strokeWidth={7} />
            <circle cx={x} cy={y} r={r} stroke="#fff" strokeWidth={4} />
          </g>
        );
      })}
      {/* Analysis overlay: pip value at each open intersection. Never clickable. */}
      {pipLabels && pipLabels.map(({ vertex, pips }) => (
        <g key={`pip-${vertex}`} pointerEvents="none">
          <circle cx={VERTICES[vertex].x} cy={VERTICES[vertex].y} r={10} fill="#15181f" stroke="#e7e9ee" strokeWidth={1} />
          <text x={VERTICES[vertex].x} y={VERTICES[vertex].y} textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight="bold" fill="#e7e9ee">
            {pips}
          </text>
        </g>
      ))}
      {corners && <CornerHits board={board} legal={highlightVertices} at={now?.vertex} slabAt={slabAt} onCorner={onCorner} />}
      {/* A word beside every difference, where it covers no number: `tag`, or which game has it. */}
      {labels && [...halos.map(h => [h, true]), ...ghosts.map(g => [g, false])].map(([place, here]) => {
        const text = place.tag ?? (here ? 'only here' : 'not here'), width = wide(text);
        const at = middleOf(place, robberAt), spot = roomFor(at, [...[...halos, ...ghosts].map(o => middleOf(o, robberAt)), ...board.numbers.flatMap((n, i) => (n === null ? [] : [tokenAt(board.tiles, i)])), ...[...placements, ...cities].map(p => VERTICES[p.intersectionIndex]), ...ports], width);
        return (
          <g key={`${place.vertex} ${place.edge} ${place.hex}`} className="g-tag" transform={`translate(${spot.x},${spot.y})`} pointerEvents="none">
            <path d={`M0,0L${at.x - spot.x},${at.y - spot.y}`} stroke={here ? '#ffd873' : '#dfe9ee'} strokeWidth={3} strokeDasharray={`${Math.max(0, Math.hypot(at.x - spot.x, at.y - spot.y) - 20)} 99`} />
            <rect x={-width / 2} y={-13.5} width={width} height={27} rx={13.5} fill={here ? '#ffd873' : '#0b1c28'} stroke={here ? '#0b1c28' : '#dfe9ee'} strokeWidth={2.2} />
            <text y={-1} textAnchor="middle" dominantBaseline="central" fontFamily={NUMBER_FONT} fontSize={18} fontWeight={900} fill={here ? '#1c1606' : '#dfe9ee'} style={{ fontVariantNumeric: 'lining-nums' }}>{text}</text>
          </g>
        );
      })}
      {pays && <Pays key={`pays ${pays.key}`} list={pays.list} />}
      {/* Whom the robber may take a card from: a press on their house. */}
      {targets.map(({ vertex, label, colour, onPick }) => (
        <g key={vertex} className="g-target" role="button" aria-label={label} transform={`translate(${VERTICES[vertex].x},${VERTICES[vertex].y})`} onClick={e => { e.stopPropagation(); onPick(); }}>
          <title>{label}</title>
          <circle className="g-target-ring" r={24} fill="none" stroke="#fff" strokeWidth={4} />
          <g className="g-target-card" transform="translate(0,-37)">
            <rect x={-21} y={-15} width={42} height={30} rx={10} fill="#fff7e2" stroke="#1b2129" strokeWidth={2} /><path d="M-6,14L0,22L6,14Z" fill="#fff7e2" stroke="#1b2129" strokeWidth={2} /><path d="M-5.4,13H5.4" stroke="#fff7e2" strokeWidth={3} />
            <rect x={-12} y={-9} width={12} height={17} rx={2} fill={colour} stroke="#1b2129" strokeWidth={1.6} transform="rotate(-9)" /><path d="M5,0H14M10,-4.6L14.6,0L10,4.6" fill="none" stroke="#1b2129" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <circle r={26} fill="transparent" />
        </g>
      ))}
      {now && (() => {
        const { x, y } = now.vertex !== undefined ? VERTICES[now.vertex] : now.hex !== undefined ? { x: HEX_CENTERS[now.hex].cx, y: HEX_CENTERS[now.hex].cy } : (([a, b]) => ({ x: (VERTICES[a].x + VERTICES[b].x) / 2, y: (VERTICES[a].y + VERTICES[b].y) / 2 }))(EDGES[now.edge]), r = now.hex !== undefined ? 40 : 23;
        return <g className="g-cursor" transform={`translate(${x},${y})`} pointerEvents="none"><circle r={r} fill="none" stroke="#0b1c28" strokeWidth={9} /><circle r={r} fill="none" stroke="#fff" strokeWidth={4.6} /></g>;
      })()}
      {count && <Count {...count} slabAt={slabAt} />}
      {children}
    </svg>
    {places.length > 0 && <p className="g-spoken" aria-live="polite">{now ? sayPlace(now, board) : ''}</p>}
    {moving && <Sea />}
    {free.length > 0 && <Beckon free={free} />}
    {count && <Trail after={COUNT.start + count.steps.length * COUNT.step} roads={inARow(roads.filter(road => road.colour === count.colour).map(road => road.edgeIndex))} />}
    {count && <Fleet after={COUNT.start} ports={ports.filter(port => port.vertices.some(v => count.steps.some(s => s.vertex === v)))} colour={count.colour} />}
  </>);
}
