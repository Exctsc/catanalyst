import { memo, useEffect, useMemo, useState } from 'react';
import { boardTarget } from '../game/targets';
import {
  EDGES, VERTICES, HEX_CENTERS, VERTEX_TO_HEXES, BOARD_WIDTH, BOARD_HEIGHT, BOARD_MIN_X, BOARD_MIN_Y, dock,
} from '../game/gameRules.js';
import { HIDDEN_TILE } from '../game/twist.js';
import { COUNT, inARow } from '../game/events.js';
import { vertexPips } from '../game/analysis.js';
import { nearest, closest, sayPlace } from '../game/cursor.js';
import { PIECE, TOKEN_Y, paint, portScale } from './pictures.js';
import { Tile, TileShadow, Pane, Disc, ResourceTile, Settlement, City, RoadPiece, Robber, PortArt, Pier } from './BoardArt.jsx';
import { INK, MARK, GOLD, PAPER, FACE_PATH, NUMBER_FONT } from './land.js';

const HEX_PATH = 'M0,-50L43.3,-25V25L0,50L-43.3,25V-25Z';

const ROBBER_Y = -15; // the robber behind it and clear of it, or in the middle of a tile without one

// A number on its white plate, with its pips. `number` null: one still face down.
export const Token = memo(function Token({ cx, cy, number }) {
  const pips = number === null ? 0 : 6 - Math.abs(7 - number), colour = number === 6 || number === 8 ? '#c8472f' : INK;
  const dots = Array.from({ length: pips }, (_, i) => `M${((1 - pips) / 2 + i) * 4.7 - 1.85},9.3a1.85,1.85 0 1 0 3.7,0a1.85,1.85 0 1 0 -3.7,0Z`).join('');
  return (
    <g transform={`translate(${cx},${cy})`} pointerEvents="none">
      <Disc />
      <text y={number === null ? 0 : -2.4} textAnchor="middle" dominantBaseline="central" fontFamily={NUMBER_FONT} fontSize={19} fontWeight={700} letterSpacing={-0.4} fill={number === null ? '#8a8376' : colour}>{number ?? '?'}</text>
      {pips > 0 && <path d={dots} fill={colour} />}
    </g>
  );
});

// Land still face down (Flip the hexes).
const Unknown = ({ y = -14 }) => <text y={y} textAnchor="middle" dominantBaseline="central" fontFamily={NUMBER_FONT} fontSize={30} fontWeight={800} fill={INK} fillOpacity={0.55} pointerEvents="none">?</text>;

// One hex on its own at any size, for the small pictures on buttons.
export function Hex({ x, y, size, terrain, number = null, numberHidden = false }) {
  return (
    <g transform={`translate(${x},${y}) scale(${size / 50})`}>
      <Tile ground terrain={terrain} />
      {terrain === HIDDEN_TILE && <Unknown />}
      {(number !== null || numberHidden) && <Token cx={0} cy={TOKEN_Y} number={numberHidden ? null : number} />}
    </g>
  );
}

const Port = memo(function Port({ port, selected, onClick }) {
  const name = port.type === 'generic' ? '3:1 harbour (any resource)' : `2:1 ${port.type} harbour`;
  return (
    <g onClick={onClick} style={onClick ? { cursor: 'pointer' } : undefined} data-port={port.type}>
      <title>{name}</title>
      <PortArt x={port.x} y={port.y} scale={portScale(port)} type={port.type} selected={selected} />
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
        stroke={hovered || glow ? GOLD : MARK}
        strokeOpacity={hovered || glow ? 1 : 0.14}
        strokeWidth={hovered ? 11 : glow ? 7.5 : 6}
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
  const ends = edgeEndpoints(edgeIndex, 0.68), line = fresh === EDGES[edgeIndex][1] ? { x1: ends.x2, y1: ends.y2, x2: ends.x1, y2: ends.y1 } : ends;
  return (
    <g data-edge={edgeIndex} opacity={faded ? 0.82 : undefined} style={clickable ? { cursor: 'pointer' } : undefined}>
      <g className={fresh === null ? undefined : 'g-laid'}><RoadPiece ground {...line} colour={colour} /></g>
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

// The island as it lies there: it only changes when the board itself does.
// The jetties of its harbours end under the tiles.
const Tiles = memo(function Tiles({ board, ports, dealt, opacity, selectedHex }) {
  const dealing = dealt === 'hexes', at = ({ cx, cy }) => `translate(${cx},${cy})`;
  const tiles = HEX_CENTERS.map((middle, i) => {
    const terrain = board.tiles[i];
    return (
      <g key={i} transform={at(middle)}>
        <g {...(dealing ? deal(i) : {})}>{opacity === 1 ? <Tile terrain={terrain} ground={dealing} /> : <Pane terrain={terrain} opacity={opacity} />}</g>
        {opacity === 1 && terrain === HIDDEN_TILE && <Unknown />}
        {selectedHex === i && <path d={FACE_PATH} fill="none" stroke={GOLD} strokeWidth={5} strokeLinejoin="round" />}
      </g>
    );
  });
  return (<>
    {opacity === 1 && !dealing && HEX_CENTERS.map((middle, i) => <g key={i} transform={at(middle)}><TileShadow /></g>)}
    <g className="g-ports">{ports.flatMap((port, i) => port.vertices.map(v => <Pier key={`${i} ${v}`} from={port} to={VERTICES[v]} tiles={VERTEX_TO_HEXES[v].map(h => HEX_CENTERS[h])} />))}</g>
    {tiles}
  </>);
});
const deal = i => ({ className: 'g-dealt', style: { animationDelay: `${i * 45}ms` } });

// Where a tile's number stands.
const tokenAt = hex => ({ x: HEX_CENTERS[hex].cx, y: HEX_CENTERS[hex].cy + TOKEN_Y });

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

const Numbers = memo(function Numbers({ numbers, hidden, dealt }) {
  const covered = new Set(hidden?.kind === 'pips' ? hidden.hexes : []);
  return HEX_CENTERS.map((_, i) => {
    if (numbers[i] === null && !covered.has(i)) return null;
    const { x, y } = tokenAt(i);
    return (
      <g key={i} transform={`translate(${x},${y})`}>
        <g {...(dealt === 'pips' ? deal(i) : {})}><Token cx={0} cy={0} number={covered.has(i) ? null : numbers[i]} /></g>
      </g>
    );
  });
});

// A game that did not happen lies on another floor.
const OtherFloor = () => <path className="g-other-floor" d="M-3000,-3000H3000V3000H-3000Z" fill="#dcd6ea" pointerEvents="none" />;

// The tiles a roll pays from rise out of the island for a moment.
const Lift = memo(function Lift({ board, total, robberHex, edge = GOLD }) {
  return board.numbers.flatMap((n, i) => (n !== total || i === robberHex ? [] : [(
    <g key={i} transform={`translate(${HEX_CENTERS[i].cx},${HEX_CENTERS[i].cy})`} pointerEvents="none">
      <path className="g-lift-hole" d={FACE_PATH} fill="#b8ab98" />
      <g className="g-lift">
        <g transform="translate(0,-7)">
          <Tile ground terrain={board.tiles[i]} />
          <path d={FACE_PATH} fill="none" stroke={edge} strokeWidth={4} strokeLinejoin="round" />
          <Token cx={0} cy={TOKEN_Y} number={n} />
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
const Pays = memo(function Pays({ list }) {
  return list.map(({ hex, vertex, resource, n, only }) => (
    <g key={`${hex} ${vertex}`} transform={`translate(${VERTICES[vertex].x + overRoof(vertex, hex)[0]},${VERTICES[vertex].y + overRoof(vertex, hex)[1]})`} pointerEvents="none">
      <g className={`g-pay${only ? ' g-pay-only' : ''}`}>
        {only && <circle r={30} fill={GOLD} />}
        <ResourceTile ground resource={resource} scale={0.5} />
        {n > 1 && <><circle cx={19} cy={-15} r={10.5} fill={INK} /><text x={19} y={-14.6} textAnchor="middle" dominantBaseline="central" fontFamily={NUMBER_FONT} fontSize={15} fontWeight={800} fill="#fff">{n}</text></>}
      </g>
    </g>
  ));
});

// Dust thrown up where something heavy comes down.
const PUFFS = Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (i / 9) * 2 + 0.3; return [Math.cos(a) * (30 + (i % 3) * 7), Math.sin(a) * (15 + (i % 3) * 3) + 4, 4.4 + (i % 3) * 1.6]; });
const Dust = ({ y = 8, late = '' }) => (
  <g transform={`translate(0,${y})`} pointerEvents="none">
    {PUFFS.map(([dx, dy, size], i) => <circle key={i} className={`g-puff${late}`} r={size} fill="#fff" style={{ '--dx': `${dx}px`, '--dy': `${dy}px` }} />)}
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
      {[['#fff', 7.5], [paint(colour), 4]].map(([line, width]) => [...lands].map(([h, i]) => <path key={`${line} ${h}`} className="g-count-land" d={FACE_PATH} transform={slabAt(h)} fill="none" stroke={line} strokeWidth={width} strokeLinejoin="round" style={late(i)} />))}
      {/* The road first, then the houses over its ends, then what each is worth. */}
      {spots.toSorted((a, b) => (a.edges ? 0 : 1) - (b.edges ? 0 : 1)).map(({ i, x, y, edges, kind }) => (
        <g key={i} className="g-count" style={late(i)}>
          {edges
            ? <>{edges.map(e => <line key={e} {...edgeEndpoints(e, 0.8)} stroke={GOLD} strokeWidth={17} strokeLinecap="round" opacity={0.85} />)}{edges.map(e => <RoadPiece ground key={e} {...edgeEndpoints(e, 0.68)} colour={colour} />)}</>
            : <><circle cx={x} cy={y} r={22} fill={GOLD} opacity={0.85} /><g transform={`translate(${x},${y - 3}) scale(1.2)`}>{kind === 'city' ? <City ground colour={colour} /> : <Settlement ground colour={colour} />}</g></>}
        </g>
      ))}
      {spots.map(({ i, x, y, edges, vertex }) => (
        <g key={i} transform={edges ? `translate(${x},${y})` : `translate(${x + byRoof(vertex)[0]},${y + byRoof(vertex)[1]})`}>
          <g className="g-count-sum" style={late(i)}>
            <circle r={15} fill="#fff" /><circle r={13} fill={INK} />
            <text textAnchor="middle" dominantBaseline="central" fontFamily={NUMBER_FONT} fontSize={17} fontWeight={800} fill="#fff">+{steps[i].points}</text>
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

// And a light goes along the winner's roads.
const Trail = ({ roads, after }) => (
  <svg className="g-trail" viewBox={`${VB_MIN_X} ${VB_MIN_Y} ${VB_W} ${VB_H}`} aria-hidden="true">
    {roads.map((e, i) => <line key={e} {...edgeEndpoints(e, 0.78)} stroke="#fff" strokeWidth={5} strokeLinecap="round" style={{ animationDelay: `${after + i * 85}ms` }} />)}
  </svg>
);

// `live`: pieces are set down, and the robber jumps, as the moves come in. `roll`: { total, key } for the
// roll that just fell, to lift the tiles that pay. `count`: { steps, colour } to count a winner's points on the
// board (countPoints). `halos`: pieces to set in gold, as `marks`; `ghosts`: places to mark as empty; `labels`: say so in words too.
// Every corner, as one shape: a building stands over its own. While nothing is placed there they only hint at the grid.
const dots = (list, r) => list.map(v => { const { x, y } = VERTICES[v]; return `M${x - r},${y}a${r},${r} 0 1 0 ${2 * r},0a${r},${r} 0 1 0 ${-2 * r},0`; }).join('');
const ALL = VERTICES.map((_, v) => v);
const Corners = memo(function Corners() {
  return <path d={dots(ALL, 2.2)} fill={MARK} fillOpacity={0.16} pointerEvents="none" />;
});

// Where a building may go: a lit corner each. The light round them comes and goes on a sheet of its own.
const Spots = memo(function Spots({ free, own }) {
  return (
    <g pointerEvents="none">
      <path d={dots(free, 4.9)} fill={GOLD} stroke="#fff" strokeWidth={2} />
      <path d={dots(own, 20)} fill="none" stroke={GOLD} strokeWidth={4} />
    </g>
  );
});
const Beckon = memo(function Beckon({ free }) {
  return <svg className="g-beckon" viewBox={`${VB_MIN_X} ${VB_MIN_Y} ${VB_W} ${VB_H}`} aria-hidden="true"><path d={dots(free, 7.8)} fill="none" stroke={GOLD} strokeWidth={1.8} /></svg>;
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
        {VERTEX_TO_HEXES[vertex].map(h => <path key={h} d={FACE_PATH} transform={slabAt(h)} fill="none" stroke={GOLD} strokeWidth={4.4} strokeLinejoin="round" />)}
        {worth > 0 && (
          <g transform={`translate(${VERTICES[vertex].x},${VERTICES[vertex].y})`}>
            <circle r={18} fill={INK} stroke="#fff" strokeWidth={2.6} />
            <text textAnchor="middle" dominantBaseline="central" y={-2.5} fontFamily={NUMBER_FONT} fontSize={19} fontWeight={800} fill="#fff">{worth}</text>
            <path d="M-6,9.6h0.01M0,10.4h0.01M6,9.6h0.01" stroke="#fff" strokeWidth={3.2} strokeLinecap="round" />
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

export default function HexBoard({ board, underlay = null, hexOpacity = 1, pipLabels = null, hidden = null, dealt = null, placements = [], roads = [], cities = [], robberHex = null, highlightVertices, highlightEdges, onIntersectionClick, onEdgeClick, onHexClick, onPortClick, marks = [], selectedHex = null, selectedPort = null, live = false, apart = live, roll = null, count = null, halos = [], ghosts = [], labels = false, quiet = false, other = false, targets = [], pays = null, view = null, children = null, onCorner = null }) {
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
  const slabAt = hex => `translate(${HEX_CENTERS[hex].cx},${HEX_CENTERS[hex].cy})`;
  const pieces = [...placements.map(p => `s${p.intersectionIndex}`), ...cities.map(c => `c${c.intersectionIndex}`), ...roads.map(r => `r${r.edgeIndex}`)].join(' ');
  const { fresh, from } = useFresh(pieces, robberHex, live);
  const robberAt = hex => ({ x: HEX_CENTERS[hex].cx, y: HEX_CENTERS[hex].cy + (board.numbers[hex] !== null || hidden?.hexes?.includes(hex) ? ROBBER_Y : -4) });
  const robber = robberHex !== null ? robberAt(robberHex) : null, jump = from !== null && from !== robberHex ? robberAt(from) : null;
  // A new road grows out of what its owner already has there.
  const laidFrom = edge => {
    const [a, b] = EDGES[edge], colour = roadMap.get(edge), own = v => (cityMap.get(v) ?? settlementMap.get(v)) === colour || roads.some(r => r.edgeIndex !== edge && r.colour === colour && EDGES[r.edgeIndex].includes(v));
    return own(a) || !own(b) ? a : b;
  };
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
    {/* Board editor tracing: a screenshot drawn under the hexes, in board units. */}
    {underlay && (
      <image href={underlay.href} x={underlay.x} y={underlay.y} width={underlay.width} height={underlay.height} preserveAspectRatio="none" pointerEvents="none" />
    )}
    <Tiles board={board} ports={ports} dealt={dealt} opacity={hexOpacity} selectedHex={selectedHex} />
    <g className="g-ports">
      {ports.map((port, i) => (
        <Port key={i} port={port} selected={selectedPort === i} onClick={onPortClick ? () => onPortClick(i) : undefined} />
      ))}
    </g>
    {art && <Numbers numbers={board.numbers} hidden={hidden} dealt={dealt} />}
    {/* In the position editor ours cover the picture's, in the middle of its tiles: a misread one must not look right. */}
    {!art && underlay?.numbered && <g transform={`translate(0,${-TOKEN_Y})`}><Numbers numbers={board.numbers} /></g>}
  </>);
  const split = apart && art && !view; // the land on a sheet of its own: moves only draw the pieces again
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
    {edges && !glowEdges && <Corners />}
    {VERTICES.map(({ x, y }, i) => {
      const cityColour = cityMap.get(i), colour = cityColour ?? settlementMap.get(i);
      if (!colour) return null;
      const set = fresh.has(`${cityColour ? 'c' : 's'}${i}`), Building = cityColour ? City : Settlement;
      return (
        <g key={`${i} ${cityColour ? 'city' : 'house'} ${colour}`} transform={`translate(${x},${y})`} opacity={stepsBack(colour) ? 0.82 : undefined}>
          {set && VERTEX_TO_HEXES[i].map(h => <path key={h} className="g-bump" d={HEX_PATH} transform={`translate(${HEX_CENTERS[h].cx - x},${HEX_CENTERS[h].cy - y})`} fill="#fff" pointerEvents="none" />)}
          {set && <><ellipse className="g-set-shadow" cx={3} cy={9} rx={17} ry={6} fill="#4a3c24" pointerEvents="none" /><Dust /></>}
          <g transform={`scale(${PIECE})`}><g className={set ? 'g-set' : undefined}><Building ground colour={colour} /></g></g>
          {set && <text className="g-plus" y={-26} textAnchor="middle" fontFamily={NUMBER_FONT} fontSize={24} fontWeight={800} fill={INK} stroke="#fff" strokeWidth={6} paintOrder="stroke" strokeLinejoin="round" pointerEvents="none">+1</text>}
        </g>
      );
    })}
  </>);
  return (<>
    {split && <svg className="g-land" viewBox={`${VB_MIN_X} ${VB_MIN_Y} ${VB_W} ${VB_H}`} aria-hidden="true">{other && <OtherFloor />}{land}</svg>}
    <svg
      className="g-island"
      width={VB_W}
      height={VB_H}
      viewBox={view ?? `${VB_MIN_X} ${VB_MIN_Y} ${VB_W} ${VB_H}`}
      preserveAspectRatio={view ? 'xMidYMid slice' : undefined}
      onClick={corners || edges ? handlePress : undefined}
      {...(places.length ? { tabIndex: 0, role: 'application', 'aria-label': 'The board: arrow keys choose a place, Enter presses it', onKeyDown: handleKey, onFocus: () => !now && setCursor(places[0]) } : {})}
      style={{ display: 'block', overflow: view ? 'hidden' : 'visible', userSelect: 'none', WebkitUserSelect: 'none' }}
    >
      {!split && <>{other && <OtherFloor />}{land}</>}
      {onHexClick && HEX_CENTERS.map(({ cx, cy }, i) => <path key={`hex ${i}`} data-hex={i} d={HEX_PATH} transform={`translate(${cx},${cy})`} fill="transparent" onClick={() => onHexClick(i)} style={{ cursor: 'pointer' }} />)}
      {/* The ports drawn on the sheet below cannot be pressed; these can. */}
      {split && onPortClick && <g opacity={0}>{ports.map((port, i) => <Port key={i} port={port} onClick={() => onPortClick(i)} />)}</g>}
      {/* The robber's tile loses its shine. Its number stays as clear as the others: it counts again the moment the robber leaves. */}
      {robber && art && <path key={`dark ${robberHex}`} className={jump ? 'g-darken' : undefined} d={FACE_PATH} transform={slabAt(robberHex)} fill="#5c564e" fillOpacity={0.5} pointerEvents="none" />}
      {robber && art && !dealt && !hidden && board.numbers[robberHex] !== null && <Token cx={tokenAt(robberHex).x} cy={tokenAt(robberHex).y} number={board.numbers[robberHex]} />}
      {roll && <Lift key={`lift ${roll.key}`} board={board} total={roll.total} robberHex={robberHex} edge={plain ? '#fff' : GOLD} />} {/* beside another game gold means "only here" */}
      {/* A whole tile to notice gets its edge drawn, under the pieces, so that its number stays free. */}
      {[['#fff', 9], [INK, 4.6]].map(([colour, width]) => marks.map(({ hex }) => hex !== undefined && <path key={`${colour} ${hex}`} d={FACE_PATH} transform={slabAt(hex)} fill="none" stroke={colour} strokeWidth={width} strokeLinejoin="round" pointerEvents="none" />))}
      {/* Gold under a piece: only this game has it. */}
      {[[8, '#fff', 1], [5.5, GOLD, 1]].map(([out, colour, opacity]) => (
        <g key={out} className="g-halos" fill={colour} stroke={colour} strokeLinecap="round" opacity={opacity} pointerEvents="none">
          {halos.map(({ vertex, edge, hex }) => {
            // The robber's gold runs along the edge of its tile: a ring round it would lie over the number.
            if (hex !== undefined) return <path key={`h${hex}`} className={jump ? 'g-late' : undefined} d={FACE_PATH} transform={slabAt(hex)} fill="none" strokeWidth={1.1 * out} strokeLinejoin="round" />;
            if (edge !== undefined) return <line key={`e${edge}`} {...edgeEndpoints(edge, 0.8)} strokeWidth={13 + 2 * out} />;
            return <circle key={`v${vertex}`} cx={VERTICES[vertex].x} cy={VERTICES[vertex].y} r={16 + out} stroke="none" />;
          })}
        </g>
      ))}
      {/* And what only the other game has, to see through, in a dashed line. */}
      {ghosts.map(({ vertex, edge, hex, piece, colour }) => {
        const dashed = { stroke: MARK, strokeWidth: 2.6, strokeDasharray: '5 4.5', fill: 'none' };
        if (hex !== undefined) return <g key={`h${hex}`} pointerEvents="none"><path d={FACE_PATH} transform={slabAt(hex)} {...dashed} strokeWidth={3.6} /><g opacity={0.45} transform={`translate(${robberAt(hex).x},${robberAt(hex).y}) scale(0.9)`}><Robber ground x={0} y={0} /></g></g>;
        if (vertex !== undefined) return <g key={`v${vertex}`} pointerEvents="none"><g opacity={0.62}>{piece === 'city' ? <City ground {...VERTICES[vertex]} scale={PIECE} colour={colour} /> : <Settlement ground {...VERTICES[vertex]} scale={PIECE} colour={colour} />}</g><circle cx={VERTICES[vertex].x} cy={VERTICES[vertex].y - 2} r={20} {...dashed} /></g>;
        const e = edgeEndpoints(edge, 0.8), length = Math.hypot(e.x2 - e.x1, e.y2 - e.y1), turn = Math.atan2(e.y2 - e.y1, e.x2 - e.x1) * 180 / Math.PI;
        return <g key={`e${edge}`} pointerEvents="none"><g opacity={0.62}><RoadPiece ground {...edgeEndpoints(edge, 0.68)} colour={colour} /></g><rect x={-9} y={-9} width={length + 18} height={18} rx={9} transform={`translate(${e.x1},${e.y1}) rotate(${turn})`} {...dashed} /></g>;
      })}
      {pieceArt()}
      {robber && (
        <g key={`robber ${robberHex}`} transform={`translate(${robber.x},${robber.y})`}>
          {jump && <Dust y={13} late=" g-puff-late" />}
          <g className={jump ? 'g-jump' : undefined} style={jump ? { '--dx': `${jump.x - robber.x}px`, '--dy': `${jump.y - robber.y}px` } : undefined}><g transform={`scale(${PIECE})`}><Robber ground x={0} y={0} /></g></g>
        </g>
      )}
      {highlightVertices && <Spots free={free} own={own} />}
      {/* Rings round what to notice: { vertex }, { edge }, { hex } (its edge), { number: hex } or { port: index }.
          With `piece` and `colour`: what could be built there, as a faint piece. */}
      {marks.map(({ vertex, edge, hex, number, port, piece, colour }, i) => {
        if (piece) return (
          <g key={i} className="g-ghost" pointerEvents="none">
            {piece === 'road'
              ? <><line {...edgeEndpoints(edge, 0.8)} stroke={GOLD} strokeWidth={20} strokeLinecap="round" opacity={0.6} /><RoadPiece ground {...edgeEndpoints(edge, 0.68)} colour={colour} /></>
              : <><circle cx={VERTICES[vertex].x} cy={VERTICES[vertex].y} r={24} fill={GOLD} opacity={0.6} />{piece === 'city' ? <City ground {...VERTICES[vertex]} scale={PIECE} colour={colour} /> : <Settlement ground {...VERTICES[vertex]} scale={PIECE} colour={colour} />}</>}
          </g>
        );
        if (hex !== undefined) return null; // its edge is drawn under the pieces
        // A free corner gets a bead of its own size: a ring would lie over the numbers beside it.
        if (vertex !== undefined && ![...placements, ...cities].some(p => p.intersectionIndex === vertex)) return (
          <g key={i} pointerEvents="none">
            <circle cx={VERTICES[vertex].x} cy={VERTICES[vertex].y + 2.5} r={11.5} fill="#4a3d28" opacity={0.22} />
            <circle cx={VERTICES[vertex].x} cy={VERTICES[vertex].y} r={9.5} fill="#fff" stroke={INK} strokeWidth={4} />
          </g>
        );
        const r = number !== undefined ? 23 : port !== undefined ? 34 : vertex !== undefined ? 21 : 17;
        const [a, b] = edge !== undefined ? EDGES[edge].map(v => VERTICES[v]) : [];
        const { x, y } = vertex !== undefined ? VERTICES[vertex]
          : a ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
            : port !== undefined ? ports[port]
            : tokenAt(number);
        return (
          <g key={i} fill="none" pointerEvents="none">
            <circle cx={x} cy={y} r={r} stroke="#fff" strokeWidth={8} />
            <circle cx={x} cy={y} r={r} stroke={INK} strokeWidth={4} />
          </g>
        );
      })}
      {/* Analysis overlay: pip value at each open intersection. Never clickable. */}
      {pipLabels && pipLabels.map(({ vertex, pips }) => (
        <g key={`pip-${vertex}`} pointerEvents="none">
          <circle cx={VERTICES[vertex].x} cy={VERTICES[vertex].y} r={10.5} fill="#fff" stroke={INK} strokeOpacity={0.3} strokeWidth={1} />
          <text x={VERTICES[vertex].x} y={VERTICES[vertex].y} textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={800} fill={INK}>
            {pips}
          </text>
        </g>
      ))}
      {corners && <CornerHits board={board} legal={highlightVertices} at={now?.vertex} slabAt={slabAt} onCorner={onCorner} />}
      {/* A word beside every difference, where it covers no number: `tag`, or which game has it. */}
      {labels && [...halos.map(h => [h, true]), ...ghosts.map(g => [g, false])].map(([place, here]) => {
        const text = place.tag ?? (here ? 'only here' : 'not here'), width = wide(text);
        const at = middleOf(place, robberAt), spot = roomFor(at, [...[...halos, ...ghosts].map(o => middleOf(o, robberAt)), ...board.numbers.flatMap((n, i) => (n === null ? [] : [tokenAt(i)])), ...[...placements, ...cities].map(p => VERTICES[p.intersectionIndex]), ...ports], width);
        return (
          <g key={`${place.vertex} ${place.edge} ${place.hex}`} className="g-tag" transform={`translate(${spot.x},${spot.y})`} pointerEvents="none">
            <path d={`M0,0L${at.x - spot.x},${at.y - spot.y}`} stroke={here ? GOLD : MARK} strokeWidth={3} strokeDasharray={`${Math.max(0, Math.hypot(at.x - spot.x, at.y - spot.y) - 20)} 99`} />
            <rect x={-width / 2} y={-13.5} width={width} height={27} rx={13.5} fill={here ? GOLD : INK} stroke="#fff" strokeWidth={2.2} />
            <text y={-1} textAnchor="middle" dominantBaseline="central" fontFamily={NUMBER_FONT} fontSize={16} fontWeight={700} fill={here ? '#2b2314' : '#fff'}>{text}</text>
          </g>
        );
      })}
      {pays && <Pays key={`pays ${pays.key}`} list={pays.list} />}
      {/* Whom the robber may take a card from: a press on their house. */}
      {targets.map(({ vertex, label, colour, onPick }) => (
        <g key={vertex} className="g-target" role="button" aria-label={label} transform={`translate(${VERTICES[vertex].x},${VERTICES[vertex].y})`} onClick={e => { e.stopPropagation(); onPick(); }}>
          <title>{label}</title>
          <circle r={24} fill="none" stroke="#fff" strokeWidth={8} /><circle className="g-target-ring" r={24} fill="none" stroke={INK} strokeWidth={4} />
          <g className="g-target-card" transform="translate(0,-37)">
            <path d="M-6,12L0,22L6,12Z" fill={PAPER} /><rect x={-22} y={-16} width={44} height={31} rx={11} fill={PAPER} />
            <rect x={-13} y={-9} width={12} height={17} rx={3} fill={colour} transform="rotate(-9)" /><path d="M5,0H14M10,-4.6L14.6,0L10,4.6" fill="none" stroke={INK} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <circle r={26} fill="transparent" />
        </g>
      ))}
      {now && (() => {
        const { x, y } = now.vertex !== undefined ? VERTICES[now.vertex] : now.hex !== undefined ? { x: HEX_CENTERS[now.hex].cx, y: HEX_CENTERS[now.hex].cy } : (([a, b]) => ({ x: (VERTICES[a].x + VERTICES[b].x) / 2, y: (VERTICES[a].y + VERTICES[b].y) / 2 }))(EDGES[now.edge]), r = now.hex !== undefined ? 40 : 23;
        return <g className="g-cursor" transform={`translate(${x},${y})`} pointerEvents="none"><circle r={r} fill="none" stroke="#fff" strokeWidth={9} /><circle r={r} fill="none" stroke={INK} strokeWidth={4.6} /></g>;
      })()}
      {count && <Count {...count} slabAt={slabAt} />}
      {children}
    </svg>
    {places.length > 0 && <p className="g-spoken" aria-live="polite">{now ? sayPlace(now, board) : ''}</p>}
    {free.length > 0 && <Beckon free={free} />}
    {count && <Trail after={COUNT.start + count.steps.length * COUNT.step} roads={inARow(roads.filter(road => road.colour === count.colour).map(road => road.edgeIndex))} />}
  </>);
}
