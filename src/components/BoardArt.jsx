// The board's pictures as SVG: tiles, the sea and beach, harbours, playing pieces, and the
// small icons. All shapes are drawn around (0, 0) in board units and placed with a transform,
// so they stay sharp at every zoom. The light always comes from the top left.
import { memo } from 'react';
import { landscape, shadows, tone, ICON, LAND, SUN, laid, beside } from './land.js';
import { canvasOf, roadName, ROAD } from './pictures.js';
import { pictured, riseOf } from './artFiles.js';

const INK = '#1b2129';
const HEX = '0,-50 43.3,-25 43.3,25 0,50 -43.3,25 -43.3,-25';

// A picture in place of a drawing, with its middle at (x, y).
function Picture({ name, colour, x = 0, y = 0, scale = 1 }) {
  const [w, h] = canvasOf(name).map(n => n * scale);
  return <image href={pictured(name, colour)} x={x - w / 2} y={y - h / 2} width={w} height={h} pointerEvents="none" />;
}

const Shapes = ({ list }) => list.map(([d, fill, more], i) => <path key={i} d={d} fill={fill} {...more} />);

// One flat tile, 50 from the middle to a corner. `clip`: the id of a <TileClip> in the same svg.
export const Tile = memo(function Tile({ terrain, seed = 0, kind = 0, bare = false, clip, opacity = 1, plain = false }) {
  const { ground, things } = landscape(terrain, seed, bare, kind);
  return (
    <>
      <polygon points={HEX} fill={LAND[terrain].base} fillOpacity={opacity} />
      {opacity === 1 && (
        <g pointerEvents="none">
          {!plain && <g clipPath={`url(#${clip})`}><Shapes list={ground} /><Shapes list={things} /></g>}
          {/* A raised edge: lit towards the light, dark away from it. */}
          <path d="M-41.8,23.6V-24.1L0,-48.2L41.8,-24.1" fill="none" stroke="#fff" strokeOpacity={0.42} strokeWidth={2.4} strokeLinejoin="round" />
          <path d="M41.8,-24.1V24.1L0,48.2L-41.8,24.1" fill="none" stroke="#0a1420" strokeOpacity={0.3} strokeWidth={3} strokeLinejoin="round" />
        </g>
      )}
      <polygon points={HEX} fill="none" stroke={opacity === 1 ? '#17242c' : '#fff'} strokeOpacity={opacity === 1 ? 0.55 : 1} strokeWidth={opacity === 1 ? 1.4 : 2} pointerEvents="none" />
    </>
  );
});
export const TileClip = ({ id }) => <clipPath id={id}><polygon points={HEX} /></clipPath>;

// The same land as it lies on the board: a slab standing up out of the sand, with roads in the
// grooves round it. What grows on it may reach over its far edge. `hour`: where the sun is.
export const SLAB = 0.905; // its size, against the whole hex
export const SLAB_PATH = `M0,${-50 * SLAB}L${43.3 * SLAB},${-25 * SLAB}V${25 * SLAB}L0,${50 * SLAB}L${-43.3 * SLAB},${25 * SLAB}V${-25 * SLAB}Z`;
const CLIFF = { forest: '#5d4a34', pasture: '#7d6240', fields: '#96702f', hills: '#7c3a1e', mountains: '#565f6e', desert: '#ab8a52', hidden: '#2c4052' };
export const Slab = memo(function Slab({ terrain, seed = 0, kind = 0, bare = false, clip, hour = 1, rise = riseOf(terrain) }) {
  if (pictured(`tile-${terrain}`)) return <Picture name={`tile-${terrain}`} y={-rise} />;
  const { ground, things, casts } = landscape(terrain, seed, bare, kind), w = 43.3 * SLAB, side = CLIFF[terrain];
  return (
    <g pointerEvents="none" strokeLinejoin="round">
      {/* Its two faces towards you, under a line of turf. */}
      <path d={`M${-w},${25 * SLAB - rise}V${25 * SLAB}L0,${50 * SLAB}V${50 * SLAB - rise}Z`} fill={side} stroke={side} strokeWidth={0.8} />
      <path d={`M${w},${25 * SLAB - rise}V${25 * SLAB}L0,${50 * SLAB}V${50 * SLAB - rise}Z`} fill={tone(side, -0.34)} stroke={tone(side, -0.34)} strokeWidth={0.8} />
      <g transform={`translate(0,${-rise})`}>
        <path d={SLAB_PATH} fill={LAND[terrain].base} />
        <g transform={`scale(${SLAB})`}>
          <g clipPath={`url(#${clip})`}>
            <Shapes list={ground} />
            {casts.length > 0 && <path d={shadows(casts, hour)} fill="#0b2233" opacity={SUN[hour][2]} />}
          </g>
          <Shapes list={things} />
        </g>
        <path d={`M${-w + 0.9},${25 * SLAB - 0.6}V${-25 * SLAB + 0.5}L0,${-50 * SLAB + 1}L${w - 0.9},${-25 * SLAB + 0.5}`} fill="none" stroke="#fff" strokeOpacity={0.5} strokeWidth={1.9} />
        <path d={`M${w - 0.7},${-25 * SLAB}V${25 * SLAB - 0.4}L0,${50 * SLAB - 0.8}L${-w + 0.7},${25 * SLAB - 0.4}`} fill="none" stroke={tone(LAND[terrain].dark, -0.22)} strokeOpacity={0.75} strokeWidth={1.7} />
      </g>
    </g>
  );
});

// A terrain's own picture, centred at (x, y).
export function TerrainArt({ terrain, x, y, scale = 1 }) {
  return ICON[terrain] ? <g transform={`translate(${x},${y}) scale(${scale})`} pointerEvents="none"><Shapes list={ICON[terrain]} /></g> : null;
}

// The sea, shallower towards the land in many small steps, then the wet sand, the beach and the
// island's own height. `d`: the shore; `sand`: the ground between the tiles.
const mix = (a, b, t) => `#${[1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;
const DEEP = '#133d57', SHOAL = '#3f9fae', STEPS = 11;
const DEPTHS = Array.from({ length: STEPS }, (_, i) => [230 * (1 - i / STEPS) ** 1.3 + 34, mix(DEEP, SHOAL, ((i + 1) / STEPS) ** 1.8)]);
export const SeaBed = memo(function SeaBed({ d }) {
  return <g pointerEvents="none" strokeLinejoin="round"><path d="M-3000,-3000H3000V3000H-3000Z" fill={DEEP} />{DEPTHS.map(([width, colour]) => <path key={width} d={d} fill={colour} stroke={colour} strokeWidth={width} />)}</g>;
});
export const Beach = memo(function Beach({ d }) {
  return (
    <g pointerEvents="none" strokeLinejoin="round">
      <path d={d} fill="none" stroke="#0a2a3c" strokeOpacity={0.34} strokeWidth={26} transform="translate(5,12)" />
      <path d={d} fill="none" stroke="#e9fbf4" strokeOpacity={0.5} strokeWidth={28} transform="translate(0,3)" />
      <path d={d} fill="none" stroke="#6db6b6" strokeWidth={25.5} transform="translate(0,3)" />
      <path d={d} fill="#8d6b41" stroke="#8d6b41" strokeWidth={20} transform="translate(0,7)" />
      <path d={d} fill="#b8935c" stroke="#b8935c" strokeWidth={20} transform="translate(0,3.6)" />
      <path d={d} fill="#f0dfb2" stroke="#f0dfb2" strokeWidth={20} />
      <path d={d} fill="#d3b67d" stroke="#d3b67d" strokeWidth={3} />
    </g>
  );
});

// --- playing pieces

// A road: a beam lying along its edge, from (x1, y1) to (x2, y2).
export function RoadPiece({ x1, y1, x2, y2, colour }) {
  const name = roadName({ x1, y1, x2, y2 });
  if (pictured(name, colour)) return <Picture name={name} colour={colour} x={(x1 + x2) / 2} y={(y1 + y2) / 2} scale={Math.hypot(x2 - x1, y2 - y1) / ROAD} />;
  const line = { x1, y1, x2, y2, strokeLinecap: 'round', pathLength: 1 }; // drawn from its first end when it is laid
  return (
    <g pointerEvents="none">
      <line {...line} stroke="#08131b" strokeOpacity={0.4} strokeWidth={9.5} style={beside(4)} />
      <line {...line} stroke={INK} strokeWidth={10} />
      <line {...line} stroke={tone(colour, -0.32)} strokeWidth={7.4} />
      <line {...line} stroke={colour} strokeWidth={5.6} transform="translate(-0.4,-0.9)" />
      <line {...line} stroke={tone(colour, 0.5)} strokeWidth={1.5} transform="translate(-0.9,-2)" />
    </g>
  );
}

// A house with its roof towards you: { x, y } the front corner at the bottom, w half its width.
function House({ x, y, w, h, roof, colour }) {
  const lit = tone(colour, 0.42), front = colour, side = tone(colour, -0.4), top = tone(colour, 0.12);
  return (
    <>
      <path d={`M${x - w},${y}V${y - h}L${x - w / 2},${y - h - roof}L${x},${y - h}V${y}Z`} fill={front} />
      <path d={`M${x},${y}V${y - h}H${x + w}V${y}Z`} fill={side} />
      <path d={`M${x - w / 2},${y - h - roof}H${x + w / 2}L${x + w},${y - h}H${x}Z`} fill={top} />
      <path d={`M${x - w / 2},${y - h - roof}H${x + w / 2}L${x + w * 0.62},${y - h - roof * 0.76}H${x - w * 0.38}Z`} fill={lit} />
    </>
  );
}

// A window with a lamp behind it, once it gets dark.
const Lamp = ({ x, y, w, h }) => (
  <>
    <circle cx={x + w / 2} cy={y + h / 2} r={11} fill="#ffc14d" opacity={0.34} />
    <rect x={x} y={y} width={w} height={h} fill="#ffe07a" />
  </>
);

// A settlement: one little house in the owner's colour. `lit`: a lamp is on.
export const Settlement = memo(function Settlement({ x, y, colour, lit = false }) {
  if (pictured('settlement', colour)) return <Picture name="settlement" colour={colour} x={x} y={y} />;
  return (
    <g transform={`translate(${x},${y})`} pointerEvents="none">
      <path d="M-11,8V-1.4L-5.6,-10H5.6L11,-1.4V8Z" fill="#08131b" opacity={0.36} style={laid(8)} />
      <path d="M-10,8V-1.4L-5,-9H5L10,-1.4V8Z" fill={INK} stroke={INK} strokeWidth={3.4} strokeLinejoin="round" />
      <House x={0} y={8} w={10} h={9.4} roof={7.6} colour={colour} />
      {lit ? <Lamp x={-7.2} y={1.2} w={4.4} h={5.6} /> : <rect x={-6.8} y={2} width={3.6} height={6} fill={INK} opacity={0.8} />}
    </g>
  );
});

// A pale rim round a piece on the board: a green house stays a house on a green tile. A picture has its own edge.
const RIM = { fill: '#fff7e2', stroke: '#fff7e2', strokeLinejoin: 'round', strokeLinecap: 'round', strokeOpacity: 0.85, pointerEvents: 'none' };
export const Rim = ({ city, colour }) => pictured(city ? 'city' : 'settlement', colour) ? null : <path d={city ? 'M-15,10V-15.4H-3.4V-5.4L-1,-7H9L15,0.4V10Z' : 'M-10,8V-1.4L-5,-9H5L10,-1.4V8Z'} {...RIM} strokeWidth={6.6} />;
export const RoadRim = ({ colour, ...line }) => pictured(roadName(line), colour) ? null : <line {...line} {...RIM} strokeWidth={12.6} />;

// A city: a tower with a flag over two houses, half as big again.
export const City = memo(function City({ x, y, colour, lit = false }) {
  if (pictured('city', colour)) return <Picture name="city" colour={colour} x={x} y={y} />;
  return (
    <g transform={`translate(${x},${y})`} pointerEvents="none">
      <path d="M-16,10V-17H-2.6V-6L-1,-8H9.4L16,0V10Z" fill="#08131b" opacity={0.36} style={laid(10)} />
      <path d="M-15,10V-15.4H-3.4V-5.4L-1,-7H9L15,0.4V10Z" fill={INK} stroke={INK} strokeWidth={3.6} strokeLinejoin="round" />
      <House x={5} y={10} w={10} h={9.4} roof={7.4} colour={colour} />
      <path d="M-15,10V-11.6H-9V10Z" fill={tone(colour, 0.12)} />
      <path d="M-9,10V-11.6H-3.4V10Z" fill={tone(colour, -0.4)} />
      <path d="M-15.6,-11V-16H-13V-13.6H-10.6V-16H-8V-13.6H-5.6V-16H-2.8V-11Z" fill={tone(colour, 0.42)} />
      {lit ? <><Lamp x={-13.8} y={-6.6} w={3.4} h={5} /><Lamp x={-2.2} y={3} w={4.4} h={5.6} /></> : (
        <>
          <rect x={-13.4} y={-6} width={2.6} height={4.4} fill={INK} opacity={0.8} />
          <rect x={-1.8} y={3.4} width={3.6} height={6.6} fill={INK} opacity={0.8} />
        </>
      )}
    </g>
  );
});

// The robber: a hooded figure with a sack.
export const Robber = memo(function Robber({ x, y }) {
  if (pictured('robber')) return <Picture name="robber" x={x} y={y} />;
  return (
    <g transform={`translate(${x},${y})`} pointerEvents="none">
      <path d="M-12.4,14C-11.8,3 -8.2,-2.4 -5.4,-6.4C-6,-13 -3,-17.6 1.4,-18.6C5,-16.6 7,-12 6.2,-6.4C9.4,-2 12,4 12.4,14Z" fill="#08131b" opacity={0.4} style={laid(14)} />
      <path d="M-12.4,14C-11.8,3 -8.2,-2.4 -5.4,-6.4C-6,-13 -3,-17.6 1.4,-18.6C5,-16.6 7,-12 6.2,-6.4C9.4,-2 12,4 12.4,14Z" fill="#161b24" stroke="#f3ead6" strokeWidth={1.9} strokeLinejoin="round" />
      <path d="M-12.4,14C-11.8,3 -8.2,-2.4 -5.4,-6.4C-6,-13 -3,-17.6 1.4,-18.6C-2.4,-12 -2.6,-6 -4,-1C-5.4,4 -6,9 -6.2,14Z" fill="#3a4555" />
      <path d="M-3.6,-7.6C-3.4,-11.6 -1.2,-13.6 1.2,-13.6S5,-11 5,-7.6C3.4,-5.2 -1.8,-5.2 -3.6,-7.6Z" fill="#05080c" />
      <path d="M-1.9,-9.2l2.2,0.9M4,-9.4l-1.7,1" stroke="#ffcf5a" strokeWidth={1.5} strokeLinecap="round" />
      <path d="M5.4,13.6C4.4,8.6 6.6,5.4 9.6,4.6L10.6,2.6L13,2.8L12.8,5C15.6,6.8 16.6,10 15.6,13.6Z" fill="#a9793f" stroke="#f3ead6" strokeWidth={1.2} strokeLinejoin="round" />
    </g>
  );
});

const RESOURCE_TERRAIN = { brick: 'hills', wood: 'forest', ore: 'mountains', wheat: 'fields', sheep: 'pasture' };

// A resource drawn as its terrain's picture, for cards and buttons.
export function ResourceIcon({ resource, size = 28 }) {
  return (
    <svg width={size} height={size * 0.75} viewBox="-21 -17 42 32" aria-hidden="true">
      <TerrainArt terrain={RESOURCE_TERRAIN[resource]} x={0} y={0} />
    </svg>
  );
}

// --- action bar icons, drawn in a 40×40 box centred on (0, 0)

export function TradeIcon() {
  return (
    <g strokeLinejoin="round">
      <rect x={-16} y={-15} width={14} height={19} rx={2} fill="#9fd08a" stroke={INK} strokeWidth={1.2} transform="rotate(-8 -9 -5)" />
      <rect x={2} y={-4} width={14} height={19} rx={2} fill="#e39b78" stroke={INK} strokeWidth={1.2} transform="rotate(8 9 5)" />
      <g fill="none" stroke="#f3f3f3" strokeWidth={2.2} strokeLinecap="round">
        <path d="M1,-15 Q12,-16 13,-9" />
        <path d="M-1,15 Q-12,16 -13,9" />
      </g>
      <path d="M9.5,-10 L16.5,-10 L13,-5 Z M-16.5,10 L-9.5,10 L-13,5 Z" fill="#f3f3f3" />
    </g>
  );
}

export function DevCardIcon() {
  return (
    <g>
      <rect x={-11} y={-15} width={22} height={30} rx={3} fill="#5b4bb7" stroke={INK} strokeWidth={1.3} />
      <rect x={-8} y={-12} width={16} height={24} rx={2} fill="none" stroke="#d9a441" strokeWidth={1.2} />
      <text x={0} y={1} textAnchor="middle" dominantBaseline="central" fontSize={16} fontWeight={700} fill="#f6e7c1">?</text>
    </g>
  );
}

export function RoadIcon({ colour }) {
  return (
    <g transform="rotate(35)">
      <rect x={-4} y={-17} width={8} height={34} rx={2} fill={colour} stroke={INK} strokeWidth={1.4} />
      <rect x={-2.5} y={-15} width={2} height={30} rx={1} fill="#fff" opacity={0.3} />
    </g>
  );
}

const PIPS = {
  1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

// One die face, 2·r wide, centred on (x, y).
export function Die({ value, x = 0, y = 0, r = 10, rotate = 0 }) {
  return (
    <g transform={`translate(${x},${y}) rotate(${rotate})`}>
      <rect x={-r} y={-r} width={2 * r} height={2 * r} rx={r * 0.28} fill="#fbfaf5" stroke={INK} strokeWidth={r * 0.12} />
      {(PIPS[value] ?? []).map(([px, py], i) => (
        <circle key={i} cx={px * r * 0.5} cy={py * r * 0.5} r={r * 0.17} fill={value === 1 ? '#c0392b' : INK} />
      ))}
    </g>
  );
}

export function DiceIcon() {
  return <g><Die value={5} x={-6} y={-5} r={9} rotate={-10} /><Die value={3} x={7} y={6} r={9} rotate={12} /></g>;
}

export function HourglassIcon() {
  return (
    <g strokeLinejoin="round">
      <rect x={-11} y={-17} width={22} height={4} rx={1.5} fill="#7a5230" stroke={INK} strokeWidth={1.1} />
      <rect x={-11} y={13} width={22} height={4} rx={1.5} fill="#7a5230" stroke={INK} strokeWidth={1.1} />
      <path d="M-8,-13 L8,-13 Q8,-4 1.5,0 Q8,4 8,13 L-8,13 Q-8,4 -1.5,0 Q-8,-4 -8,-13 Z" fill="#dff1fb" stroke={INK} strokeWidth={1.1} />
      <path d="M-5,-8 L5,-8 Q3,-3 0,-1 Q-3,-3 -5,-8 Z M0,3 L5.5,11 L-5.5,11 Z" fill="#e2b85a" />
    </g>
  );
}

// --- harbours

const SAIL = { brick: '#d06a3f', wood: '#3f7f4a', ore: '#9aa6b4', wheat: '#efc552', sheep: '#a5d26c', generic: '#f6ecd4' };

function Anchor() {
  return (
    <g fill="none" stroke="#33475a" strokeWidth={2.4} strokeLinecap="round">
      <circle cx={0} cy={-8} r={2.4} />
      <path d="M0,-5.6V8M-4.8,-2.4H4.8M-8.4,1.6Q-7.4,8.2 0,8.2Q7.4,8.2 8.4,1.6" />
    </g>
  );
}

// From a harbour to one of the corners it serves: a rope on the water and a jetty at the corner.
export function Pier({ x1, y1, x2, y2 }) {
  const far = Math.hypot(x1 - x2, y1 - y2), ux = (x1 - x2) / far, uy = (y1 - y2) / far;
  const jetty = { x1: x2 + ux * 5, y1: y2 + uy * 5, x2: x2 + ux * 27, y2: y2 + uy * 27 };
  return (
    <g pointerEvents="none">
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#0d2c3d" strokeOpacity={0.45} strokeWidth={4.6} strokeLinecap="round" transform="translate(1,2)" />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#f7ecd0" strokeWidth={2.6} strokeDasharray="0.1 5.4" strokeLinecap="round" />
      <line {...jetty} stroke="#3c2614" strokeWidth={9} />
      <line {...jetty} stroke="#c8965a" strokeWidth={6.6} />
      <line {...jetty} stroke="#7a5230" strokeWidth={6.6} strokeDasharray="0.9 3" />
    </g>
  );
}

// A harbour: a moored ship. Its sail shows what it trades, the plate on its side at what rate.
export function PortArt({ x, y, type, selected = false }) {
  const generic = type === 'generic';
  return (
    <g transform={`translate(${x},${y}) scale(0.86)`}>
      <ellipse cx={3} cy={23} rx={27} ry={6} fill="#0b2636" opacity={0.4} />
      <circle r={30} cy={-1} fill={selected ? 'rgba(255,255,255,0.25)' : 'transparent'} stroke={selected ? '#fff' : 'none'} strokeWidth={3} />
      <path d="M0,-27V12" stroke="#4a2f19" strokeWidth={2.6} />
      <path d="M0,-28l11,2.6l-11,2.8Z" fill="#d94f35" />
      <path d="M-20,-21Q0,-25.5 20,-21Q23.6,-7 20.6,7.6Q0,3.4 -20.6,7.6Q-23.6,-7 -20,-21Z" fill={SAIL[type]} stroke="#1c2a33" strokeWidth={1.8} strokeLinejoin="round" />
      <path d="M-20,-21Q-23.6,-7 -20.6,7.6Q-15.6,6.4 -12.4,6Q-15,-8 -12.6,-22.4Z" fill="#fff" opacity={0.28} />
      <path d="M20,-21Q23.6,-7 20.6,7.6Q17,6.6 14,6.1Q17,-7 14.6,-22.1Z" fill="#0b2636" opacity={0.16} />
      <g transform="translate(0,-8)">{generic ? <Anchor /> : <TerrainArt terrain={RESOURCE_TERRAIN[type]} x={0} y={0} scale={0.78} />}</g>
      <path d="M-26,8.4H26Q23,24 13,25H-13Q-23,24 -26,8.4Z" fill="#7a4c28" stroke="#1c2a33" strokeWidth={1.8} strokeLinejoin="round" />
      <path d="M-24.8,9.6H24.8L24,12.8H-24Z" fill="#b57f49" />
      <rect x={-20.5} y={9.4} width={41} height={19.4} rx={9.7} fill="#fdf6e3" stroke="#1c2a33" strokeWidth={1.5} />
      <text y={19.4} textAnchor="middle" dominantBaseline="central" fontSize={19} fontWeight={900} fill="#22303a">{generic ? '3:1' : '2:1'}</text>
    </g>
  );
}
