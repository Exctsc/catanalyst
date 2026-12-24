import { memo, useId, useState } from 'react';
import { boardTarget } from '../game/targets';
import {
  EDGES, VERTICES, HEX_CENTERS, HEX_TO_VERTICES, BOARD_WIDTH, BOARD_HEIGHT, BOARD_MIN_X, BOARD_MIN_Y,
} from '../game/gameRules.js';
import { HIDDEN_TILE } from '../game/twist.js';
import { Tile, TileClip, TerrainArt, SeaAndBeach, Settlement, City, RoadPiece, Robber, PortArt, Pier } from './BoardArt.jsx';

// HEX_TO_VERTICES lists each hex's corners in angle order, so they trace the outline.
const OUTLINE = HEX_TO_VERTICES.map(corners => `M${corners.map(v => `${VERTICES[v].x},${VERTICES[v].y}`).join('L')}Z`);
const ISLAND = OUTLINE.join('');

const TOKEN_Y = 9; // the number sits just under the middle of its tile
const ROBBER_Y = -17; // the robber behind it, or in the middle of a tile without one
const NUMBER_FONT = "'Alegreya Sans', system-ui, sans-serif";

// A round wooden token with its number and pips. `number` null draws one still face down.
export const Token = memo(function Token({ cx, cy, number }) {
  const pips = number === null ? 0 : 6 - Math.abs(7 - number), hot = number === 6 || number === 8, colour = hot ? '#c22a17' : '#2a211a';
  const dots = Array.from({ length: pips }, (_, i) => `M${cx - ((pips - 1) * 4.6) / 2 + i * 4.6 - 1.75},${cy + 10}a1.75,1.75 0 1 0 3.5,0a1.75,1.75 0 1 0 -3.5,0Z`).join('');
  return (
    <g pointerEvents="none">
      <ellipse cx={cx + 1.8} cy={cy + 3.4} rx={18.6} ry={18} fill="#0a1720" opacity={0.38} />
      <circle cx={cx} cy={cy} r={18.4} fill="#b8935c" />
      <circle cx={cx} cy={cy - 0.9} r={17.6} fill="#fbf2dd" />
      <circle cx={cx} cy={cy - 0.9} r={15.7} fill="none" stroke={hot ? '#c22a17' : '#d8c39a'} strokeOpacity={hot ? 0.55 : 1} strokeWidth={1} />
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

const Road = memo(function Road({ edgeIndex, colour, clickable, fresh }) {
  const line = edgeEndpoints(edgeIndex, 0.74);
  return (
    <g data-edge={edgeIndex} style={clickable ? { cursor: 'pointer' } : undefined}>
      <g className={fresh ? 'g-laid' : undefined}><RoadPiece {...line} colour={colour} /></g>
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
const Land = memo(function Land({ board, hidden, dealt, clip, opacity, selectedHex, onHexClick }) {
  const covered = new Set(hidden?.kind === 'pips' ? hidden.hexes : []);
  const flip = (layer, i) => (dealt === layer ? { className: 'g-dealt', style: { animationDelay: `${i * 45}ms` } } : {});
  return HEX_CENTERS.map(({ cx, cy }, i) => {
    const terrain = board.tiles[i], number = board.numbers[i];
    return (
      <g key={i} data-hex={i} transform={`translate(${cx},${cy})`} onClick={onHexClick ? () => onHexClick(i) : undefined} style={onHexClick ? { cursor: 'pointer' } : undefined}>
        <g {...flip('hexes', i)}><Tile terrain={terrain} seed={i} bare={number === null && !covered.has(i)} clip={clip} opacity={opacity} /></g>
        {opacity === 1 && terrain === HIDDEN_TILE && <Unknown />}
        {opacity === 1 && covered.has(i) && <Token cx={0} cy={TOKEN_Y} number={null} />}
        {opacity === 1 && number !== null && <g {...flip('pips', i)}><Token cx={0} cy={TOKEN_Y} number={number} /></g>}
        {selectedHex === i && <path d="M0,-50L43.3,-25V25L0,50L-43.3,25V-25Z" fill="none" stroke="#fff" strokeWidth={4.5} strokeLinejoin="round" />}
      </g>
    );
  });
});

// What a roll brings: its tiles light up, and a card rises from every building on them.
function Yield({ board, total, robberHex, buildings }) {
  const hexes = board.numbers.flatMap((n, i) => (n === total && i !== robberHex ? [i] : []));
  return (
    <g pointerEvents="none">
      {hexes.map(i => <path key={i} className="g-glow" d={OUTLINE[i]} fill="#ffe9a8" fillOpacity={0.3} stroke="#ffe9a8" strokeWidth={4} strokeLinejoin="round" />)}
      {hexes.flatMap(i => HEX_TO_VERTICES[i].filter(v => buildings.has(v)).map((v, k) => {
        const { x, y } = VERTICES[v];
        return (
          <g key={`${i} ${v}`} transform={`translate(${x},${y - 22})`}>
            <g className="g-rise" style={{ animationDelay: `${120 + k * 60}ms` }}>
              <rect x={-12} y={-11} width={24} height={21} rx={4} fill="#fbf2dd" stroke="#1b2129" strokeWidth={1.4} />
              <TerrainArt terrain={board.tiles[i]} x={0} y={0} scale={0.54} />
            </g>
          </g>
        );
      }))}
    </g>
  );
}

// Viewbox extents come from gameRules so the board's pixel size has a single
// definition shared with BoardViewport's pan/zoom limits and the tests.
const VB_W = BOARD_WIDTH;
const VB_H = BOARD_HEIGHT;
const VB_MIN_X = BOARD_MIN_X;
const VB_MIN_Y = BOARD_MIN_Y;

// `live`: pieces are set down, and the robber jumps, as the moves come in. `roll`: { total, key }
// for the roll that just fell, to show what it brought. `halos`: pieces to set in gold, as `marks`; `ghosts`: places to mark as empty.
// Every corner, as one shape: a building stands over its own.
const Corners = memo(function Corners() {
  return <path d={VERTICES.map(({ x, y }) => `M${x - 3.1},${y}a3.1,3.1 0 1 0 6.2,0a3.1,3.1 0 1 0 -6.2,0`).join('')} fill="#fbf2dd" stroke="#17242c" strokeWidth={1.2} strokeOpacity={0.7} pointerEvents="none" />;
});

export default function HexBoard({ board, underlay = null, hexOpacity = 1, pipLabels = null, hidden = null, dealt = null, placements = [], roads = [], cities = [], robberHex = null, highlightVertices, highlightEdges, onIntersectionClick, onEdgeClick, onHexClick, onPortClick, marks = [], selectedHex = null, selectedPort = null, live = false, roll = null, halos = [], ghosts = [], view = null, children = null }) {
  const clip = useId();
  const settlementMap = new Map(placements.map(({ intersectionIndex, colour }) => [intersectionIndex, colour]));
  const roadMap = new Map(roads.map(({ edgeIndex, colour }) => [edgeIndex, colour]));
  const cityMap = new Map(cities.map(({ intersectionIndex, colour }) => [intersectionIndex, colour]));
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
  const pieces = [...placements.map(p => `s${p.intersectionIndex}`), ...cities.map(c => `c${c.intersectionIndex}`), ...roads.map(r => `r${r.edgeIndex}`)].join(' ');
  const { fresh, from } = useFresh(pieces, robberHex, live);
  const robberAt = hex => ({ x: HEX_CENTERS[hex].cx, y: HEX_CENTERS[hex].cy + (board.numbers[hex] !== null || hidden?.hexes?.includes(hex) ? ROBBER_Y : 4) });
  const robber = robberHex !== null ? robberAt(robberHex) : null, jump = from !== null && from !== robberHex ? robberAt(from) : null;
  const art = hexOpacity === 1; // while a screenshot is traced, its own art and numbers show through

  // Rendered at its natural size with no max-width fitting: scaling is the
  // job of the enclosing BoardViewport's transform, and letting CSS shrink the
  // SVG as well would fight the zoom level the user picked.
  return (
    <svg
      width={VB_W}
      height={VB_H}
      viewBox={view ?? `${VB_MIN_X} ${VB_MIN_Y} ${VB_W} ${VB_H}`}
      preserveAspectRatio={view ? 'xMidYMid slice' : undefined}
      onClick={corners || edges ? handlePress : undefined}
      style={{ display: 'block', overflow: view ? 'hidden' : 'visible', userSelect: 'none', WebkitUserSelect: 'none' }}
    >
      <defs><TileClip id={clip} /></defs>
      {art && <SeaAndBeach d={ISLAND} />}
      {/* Board editor tracing: a screenshot drawn under the hexes, in board units. */}
      {underlay && (
        <image href={underlay.href} x={underlay.x} y={underlay.y} width={underlay.width} height={underlay.height} preserveAspectRatio="none" pointerEvents="none" />
      )}
      <Land board={board} hidden={hidden} dealt={dealt} clip={clip} opacity={hexOpacity} selectedHex={selectedHex} onHexClick={onHexClick} />
      {board.ports.map((port, i) => (
        <Port key={i} port={port} selected={selectedPort === i} onClick={onPortClick ? () => onPortClick(i) : undefined} />
      ))}
      {/* The robber's tile lies in the dark. */}
      {robber && art && <path key={`dark ${robberHex}`} className={jump ? 'g-darken' : undefined} d={OUTLINE[robberHex]} fill="#0a141d" fillOpacity={0.46} pointerEvents="none" />}
      {roll && <Yield key={roll.key} board={board} total={roll.total} robberHex={robberHex} buildings={new Map([...settlementMap, ...cityMap])} />}
      {/* Gold under a piece: only this game has it. The land they share steps back for it. */}
      {halos.length + ghosts.length > 0 && <path d={ISLAND} fill="#0b1c28" fillOpacity={0.42} pointerEvents="none" />}
      {[[14, '#ffb52e', 0.5], [6, '#ffe08a', 1]].map(([out, colour, opacity]) => (
        <g key={out} className="g-halos" fill={colour} stroke={colour} strokeLinecap="round" opacity={opacity} pointerEvents="none">
          {halos.map(({ vertex, edge, hex }) => {
            if (edge !== undefined) return <line key={`e${edge}`} {...edgeEndpoints(edge, 0.8)} strokeWidth={13 + 2 * out} />;
            const { x, y } = vertex !== undefined ? VERTICES[vertex] : robberAt(hex);
            return <circle key={`${vertex} ${hex}`} cx={x} cy={y} r={(vertex !== undefined ? 16 : 19) + out} stroke="none" />;
          })}
        </g>
      ))}
      {/* And an empty place where only the other game has something. */}
      {ghosts.map(({ vertex, edge, hex }) => {
        const dashed = { stroke: '#ffe08a', strokeWidth: 3.4, strokeDasharray: '6 5', fill: 'none', pointerEvents: 'none' };
        const { x, y } = edge !== undefined ? { x: 0, y: 0 } : vertex !== undefined ? VERTICES[vertex] : robberAt(hex);
        if (edge === undefined) return <circle key={`g${vertex} ${hex}`} cx={x} cy={y} r={vertex !== undefined ? 18 : 21} {...dashed} />;
        const e = edgeEndpoints(edge, 0.8), length = Math.hypot(e.x2 - e.x1, e.y2 - e.y1), turn = Math.atan2(e.y2 - e.y1, e.x2 - e.x1) * 180 / Math.PI;
        return <rect key={`g${edge}`} x={-9} y={-9} width={length + 18} height={18} rx={9} transform={`translate(${e.x1},${e.y1}) rotate(${turn})`} {...dashed} />;
      })}
      {EDGES.map((_, edgeIndex) => {
        const colour = roadMap.get(edgeIndex);
        // Without a list of legal edges (the position editor) placed roads can be clicked too.
        if (colour) return <Road key={`${edgeIndex} ${colour}`} edgeIndex={edgeIndex} colour={colour} clickable={edges && !glowEdges} fresh={fresh.has(`r${edgeIndex}`)} />;
        if (!edges || (glowEdges && !glowEdges.has(edgeIndex))) return null;
        return <RoadSlot key={edgeIndex} edgeIndex={edgeIndex} glow={!!glowEdges} />;
      })}
      <Corners />
      {VERTICES.map(({ x, y }, i) => {
        const cityColour = cityMap.get(i), colour = cityColour ?? settlementMap.get(i);
        if (!colour) return null;
        const set = fresh.has(`${cityColour ? 'c' : 's'}${i}`), Building = cityColour ? City : Settlement;
        return (
          <g key={`${i} ${cityColour ? 'city' : 'house'} ${colour}`} transform={`translate(${x},${y})`}>
            {set && <circle className="g-ripple" r={24} fill="none" stroke="#fff" strokeWidth={3} pointerEvents="none" />}
            <g className={set ? 'g-set' : undefined}><Building x={0} y={0} colour={colour} /></g>
          </g>
        );
      })}
      {robber && (
        <g key={`robber ${robberHex}`} transform={`translate(${robber.x},${robber.y})`}>
          <g className={jump ? 'g-jump' : undefined} style={jump ? { '--dx': `${jump.x - robber.x}px`, '--dy': `${jump.y - robber.y}px` } : undefined}><Robber x={0} y={0} /></g>
        </g>
      )}
      {highlightVertices && highlightVertices.map(v => (
        <circle
          key={`spot-${v}`}
          className="g-spot"
          cx={VERTICES[v].x} cy={VERTICES[v].y}
          r={settlementMap.has(v) ? 18 : 9}
          fill={settlementMap.has(v) ? 'none' : 'rgba(255,255,255,0.55)'}
          stroke="#fff" strokeWidth={2.5}
          pointerEvents="none"
        />
      ))}
      {/* Rings round what to notice: { vertex }, { edge }, { hex } (the robber), { number: hex } or { port: index }. */}
      {marks.map(({ vertex, edge, hex, number, port }, i) => {
        const r = number !== undefined ? 23 : port !== undefined ? 34 : hex !== undefined ? 24 : vertex !== undefined ? 21 : 17;
        const [a, b] = edge !== undefined ? EDGES[edge].map(v => VERTICES[v]) : [];
        const { x, y } = vertex !== undefined ? VERTICES[vertex]
          : a ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
            : port !== undefined ? board.ports[port]
            : number !== undefined ? { x: HEX_CENTERS[number].cx, y: HEX_CENTERS[number].cy + TOKEN_Y }
            : robberAt(hex);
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
      {/* No fill: they show where a press counts. What it means is up to handlePress. */}
      {corners && VERTICES.map(({ x, y }, i) => (
        <circle
          key={`hit-${i}`}
          data-vertex={i}
          cx={x} cy={y}
          r={HIT_RADIUS}
          fill="transparent"
          style={{ cursor: 'pointer' }}
        />
      ))}
      {children}
    </svg>
  );
}
