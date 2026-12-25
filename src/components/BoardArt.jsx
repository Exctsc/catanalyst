// The board's pieces: pictures of glossy 3D models (src/art, see pictures.js), and what is drawn round them.
// All are placed round (0, 0) in board units. The light always comes from the top left.
import { memo } from 'react';
import { canvasOf, shadowOf, roadName, ROAD, TILE } from './pictures.js';
import { pictured } from './artFiles.js';
import { useTheme } from '../theme.js';
import { INK, GOLD, LAND, LAND_OF, NUMBER_FONT } from './land.js';

// A picture with its middle at (x, y). `ground`: it stands on something, and casts its shadow there.
function Picture({ name, colour, x = 0, y = 0, scale = 1, ground = false }) {
  const [w, h] = canvasOf(name).map(n => n * scale), at = { x: x - w / 2, y: y - h / 2, width: w, height: h, pointerEvents: 'none' };
  const theme = useTheme();
  return <>{ground && <image href={pictured(theme, shadowOf(name))} {...at} />}<image href={pictured(theme, name, colour)} {...at} /></>;
}

// --- land

const HEX = '0,-50 43.3,-25 43.3,25 0,50 -43.3,25 -43.3,-25';

export const Tile = ({ terrain, ...at }) => <Picture name={TILE[terrain]} {...at} />;
export const TileShadow = () => <Picture name={shadowOf('tile')} />; // of a whole island at once: under all of its tiles
// A tile to see through, over a photo that is traced.
export const Pane = ({ terrain, opacity }) => <polygon points={HEX} fill={LAND[terrain]} fillOpacity={opacity} stroke="#fff" strokeWidth={2} />;

// The white plate under a number.
export const Disc = at => <Picture name="disc" ground {...at} />;

// A resource, as its tile: on the board, and as a picture of its own. One nobody has seen shows the back.
export const ResourceTile = ({ resource, ...at }) => <Tile terrain={LAND_OF[resource]} {...at} />;
export function ResourceIcon({ resource, size = 28 }) {
  return <svg className="g-tile-icon" width={size} height={size * 1.16} viewBox="-46 -54 92 107" aria-hidden="true"><Tile terrain={LAND_OF[resource] ?? 'hidden'} ground={size >= 60} /></svg>;
}

// --- playing pieces

// A road from (x1, y1) to (x2, y2).
export function RoadPiece({ x1, y1, x2, y2, colour, ground }) {
  return <Picture name={roadName({ x1, y1, x2, y2 })} colour={colour} x={(x1 + x2) / 2} y={(y1 + y2) / 2} scale={Math.hypot(x2 - x1, y2 - y1) / ROAD} ground={ground} />;
}
export const Settlement = memo(function Settlement(at) { return <Picture name="settlement" {...at} />; });
export const City = memo(function City(at) { return <Picture name="city" {...at} />; });
export const Robber = memo(function Robber(at) { return <Picture name="robber" {...at} />; });

// --- action bar icons, in a 40×40 box round (0, 0)

export function TradeIcon() {
  return (
    <g>
      <Tile terrain="pasture" x={-9} y={-6} scale={0.24} /><Tile terrain="hills" x={9} y={8} scale={0.24} />
      <path d="M2,-13H9Q13,-13 13,-9V-6M9.4,-8.4L13,-4.6L16.6,-8.4M-2,15H-9Q-13,15 -13,11V9M-9.4,11.4L-13,7.6L-16.6,11.4" fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

export function DevCardIcon() {
  return (
    <g>
      <rect x={-10.5} y={-14} width={22} height={30} rx={5} fill="#22303a" opacity={0.25} />
      <rect x={-11} y={-15} width={22} height={30} rx={5} fill="#8573c5" /><rect x={-9.4} y={-13.4} width={18.8} height={13} rx={3.6} fill="#fff" opacity={0.16} />
      <path d="M-7.6,-3V-8.4Q-7.6,-11.8 -4.2,-11.8H4" fill="none" stroke="#fff" strokeOpacity={0.75} strokeWidth={2} strokeLinecap="round" />
      <text y={1.4} textAnchor="middle" dominantBaseline="central" fontSize={17} fontWeight={800} fill="#fff">?</text>
    </g>
  );
}

export const RoadIcon = ({ colour }) => <Picture name="road-right" colour={colour} scale={0.94} />;
export const SettlementIcon = ({ colour }) => <Settlement colour={colour} y={4.7} scale={1.22} />;
export const CityIcon = ({ colour }) => <City colour={colour} x={-1} y={6.9} scale={1.06} />;
export const RobberIcon = () => <Robber y={1.6} scale={0.93} />;

const PIPS = {
  1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

// One die face, 2·r wide, centred on (x, y).
export function Die({ value, x = 0, y = 0, r = 10, rotate = 0 }) {
  return (
    <g transform={`translate(${x},${y}) rotate(${rotate})`}>
      <rect x={-r} y={-r * 0.86} width={2 * r} height={2 * r} rx={r * 0.36} fill="#b9b0a2" /><rect x={-r} y={-r} width={2 * r} height={2 * r} rx={r * 0.36} fill="#fff" stroke="#d9d1c4" strokeWidth={r * 0.06} />
      {(PIPS[value] ?? []).map(([px, py], i) => (
        <circle key={i} cx={px * r * 0.5} cy={py * r * 0.5} r={r * 0.17} fill={value === 1 ? '#d0563f' : INK} />
      ))}
    </g>
  );
}

export function DiceIcon() {
  return <g><Die value={5} x={-6} y={-5} r={9} rotate={-10} /><Die value={3} x={7} y={6} r={9} rotate={12} /></g>;
}

export function EndTurnIcon() {
  return (
    <g>
      <path d="M-15,0H11M3,-9L12,0L3,9" fill="none" stroke="currentColor" strokeWidth={4.4} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

// --- harbours

// From a harbour to one of the corners it serves: a row of pebbles.
export const Pier = ({ x1, y1, x2, y2 }) => (
  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--g-pier)" strokeWidth={3.4} strokeLinecap="round" pointerEvents="none" />
);

// A harbour: what it trades as a small tile with its rate on it, like the number on a tile of the board. Any resource: a plate.
const ANY = ['hills', 'pasture', 'fields', 'mountains', 'forest'];
export function PortArt({ x, y, type, selected = false }) {
  return (
    <g transform={`translate(${x},${y})`} textAnchor="middle" fill={INK} fontFamily={NUMBER_FONT} fontWeight={700}>
      <circle r={27} fill={selected ? GOLD : 'transparent'} />
      {type === 'generic' ? <>
        <Disc scale={1.2} />
        <text y={-2} dominantBaseline="central" fontSize={16.5}>3:1</text>
        {ANY.map((t, i) => <circle key={t} cx={(i - 2) * 5.4} cy={9.8} r={2.2} fill={LAND[t]} />)}
      </> : <>
        <Tile ground terrain={LAND_OF[type]} y={-6} scale={0.42} />
        <rect x={-15.5} y={3} width={31} height={18.5} rx={9.25} fill="#5c4a30" opacity={0.2} transform="translate(0.6,1.6)" />
        <rect x={-15.5} y={3} width={31} height={18.5} rx={9.25} fill="#fff" />
        <text y={12.4} dominantBaseline="central" fontSize={16}>2:1</text>
      </>}
    </g>
  );
}
