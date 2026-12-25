// Board geometry: the single source of hex, vertex, edge and port-slot
// positions. HexBoard renders from these; the per-game layout (which terrain,
// number and port type sits where) lives in gameState.board.

export const SIZE = 50;
const H_SPACING = SIZE * Math.sqrt(3);
const V_SPACING = SIZE * 1.5;
const ROWS = [3, 4, 5, 4, 3];

function round(n) { return Math.round(n * 1000) / 1000; }

// --- Build vertex registry ---
const _keyToIdx = {};
export const VERTICES = [];
export const HEX_CENTERS = [];

ROWS.forEach((count, row) => {
  const cy = row * V_SPACING;
  for (let i = 0; i < count; i++) {
    const cx = (i - (count - 1) / 2) * H_SPACING;
    HEX_CENTERS.push({ cx, cy });
    for (let k = 0; k < 6; k++) {
      const angle = Math.PI / 6 + (k * Math.PI) / 3;
      const key = `${round(cx + SIZE * Math.cos(angle))},${round(cy + SIZE * Math.sin(angle))}`;
      if (!(key in _keyToIdx)) {
        _keyToIdx[key] = VERTICES.length;
        VERTICES.push({ x: round(cx + SIZE * Math.cos(angle)), y: round(cy + SIZE * Math.sin(angle)) });
      }
    }
  }
});

function hexVertexIndices(hexIdx) {
  const { cx, cy } = HEX_CENTERS[hexIdx];
  return Array.from({ length: 6 }, (_, k) => {
    const angle = Math.PI / 6 + (k * Math.PI) / 3;
    return _keyToIdx[`${round(cx + SIZE * Math.cos(angle))},${round(cy + SIZE * Math.sin(angle))}`];
  });
}

// HEX_TO_VERTICES[h] — the 6 vertex indices at the corners of hex h
export const HEX_TO_VERTICES = HEX_CENTERS.map((_, hexIdx) => hexVertexIndices(hexIdx));

// VERTEX_TO_HEXES[v] — hex indices whose corner is vertex v (1–3 entries)
export const VERTEX_TO_HEXES = Array.from({ length: VERTICES.length }, () => []);
HEX_CENTERS.forEach((_, hexIdx) => {
  hexVertexIndices(hexIdx).forEach(v => VERTEX_TO_HEXES[v].push(hexIdx));
});

// VERTEX_ADJACENCY[v] — vertices sharing a hex edge with v (distance rule)
export const VERTEX_ADJACENCY = Array.from({ length: VERTICES.length }, () => []);

// EDGES — 72 unique [v1, v2] pairs; index = edgeIndex used in road placement
const _edgeSet = new Set();
export const EDGES = [];

HEX_CENTERS.forEach((_, hexIdx) => {
  const verts = hexVertexIndices(hexIdx);
  for (let k = 0; k < 6; k++) {
    const a = verts[k];
    const b = verts[(k + 1) % 6];
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    if (!_edgeSet.has(key)) {
      _edgeSet.add(key);
      EDGES.push([a, b]);
      VERTEX_ADJACENCY[a].push(b);
      VERTEX_ADJACENCY[b].push(a);
    }
  }
});

// Where a port lies, from the two corners it serves: straight out to sea from its coast.
// Off the far east and west points it lies closer in, so that the board stays as narrow as the island allows, but not so close that a city hides its rate.
export function dock([a, b]) {
  const { mx, my, nx, ny } = outward(a, b);
  return { x: Math.round(Math.max(-240, Math.min(240, mx + nx * SIZE))), y: Math.round(my + ny * SIZE) };
}
function outward(a, b) {
  const hex = HEX_CENTERS[VERTEX_TO_HEXES[a].find(h => VERTEX_TO_HEXES[b].includes(h))];
  const mx = (VERTICES[a].x + VERTICES[b].x) / 2, my = (VERTICES[a].y + VERTICES[b].y) / 2;
  const nx = mx - hex.cx, ny = my - hex.cy, nl = Math.hypot(nx, ny);
  return { mx, my, nx: nx / nl, ny: ny / nl };
}

// PORTS — the 9 harbour slots with the standard type assignment: 4 generic 3:1 + one 2:1 per resource type.
// `vertices` are the two coastal intersection indices the port serves; `type`
// is 'generic' (3:1) or a resource name (2:1). `x`/`y`: its ship.
export const PORTS = [
  { type: 'generic', vertices: [4, 5] },
  { type: 'ore',     vertices: [9, 12] },
  { type: 'generic', vertices: [22, 24] },
  { type: 'wheat',   vertices: [35, 36] },
  { type: 'brick',   vertices: [52, 53] },
  { type: 'generic', vertices: [50, 51] },
  { type: 'sheep',   vertices: [48, 49] },
  { type: 'wood',    vertices: [26, 27] },
  { type: 'generic', vertices: [16, 17] },
].map(port => ({ ...port, ...dock(port.vertices) }));

// --- Board extents ---
// The SVG viewBox and the board's unscaled pixel size, derived from the same
// SIZE/spacing constants as the geometry above. Exported from this pure module
// (rather than computed in HexBoard.jsx) so BoardViewport's zoom/pan limits and
// the Node tests can use them without importing JSX.
// Room for the harbours: they need more above and below than beside, and the mast of a boat a little more above.
const PADDING_X = 44, PADDING_Y = 60, MAST = 5;
export const BOARD_WIDTH = 5 * H_SPACING + 2 * PADDING_X;
export const BOARD_HEIGHT = 4 * V_SPACING + 2 * SIZE + 2 * PADDING_Y + MAST;
export const BOARD_MIN_X = -2.5 * H_SPACING - PADDING_X;
export const BOARD_MIN_Y = -SIZE - PADDING_Y - MAST;

export const TILE_TO_RESOURCE = {
  mountains: 'ore', fields: 'wheat', forest: 'wood',
  hills: 'brick', pasture: 'sheep', desert: null,
};

// The fixed starting layout, used only to seed a new game's state. Everything
// at runtime reads gameState.board, never this constant.
export const DEFAULT_BOARD = {
  // 19 tiles in 3-4-5-4-3 reading order; desert at index 9
  tiles: [
    'mountains', 'fields',  'forest',
    'fields',    'hills',   'pasture',  'mountains',
    'fields',    'forest',  'desert',   'forest',   'mountains',
    'hills',     'pasture', 'pasture',  'fields',
    'forest',    'hills',   'pasture',
  ],
  numbers: [2, 3, 3, 4, 4, 5, 5, 6, 6, null, 8, 8, 9, 9, 10, 10, 11, 11, 12],
  ports: PORTS,
};

// HEX_ADJACENCY[h] — hexes sharing an edge (two corners) with hex h.
export const HEX_ADJACENCY = HEX_TO_VERTICES.map((verts, h) =>
  HEX_TO_VERTICES.map((_, o) => o).filter(o =>
    o !== h && HEX_TO_VERTICES[o].filter(v => verts.includes(v)).length === 2));

// Standard piece counts for a 19-hex board.
export const STANDARD_TILE_COUNTS = { forest: 4, pasture: 4, fields: 4, hills: 3, mountains: 3, desert: 1 };
export const STANDARD_NUMBERS = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];
export const STANDARD_PORT_COUNTS = { generic: 4, brick: 1, wood: 1, ore: 1, wheat: 1, sheep: 1 };

// COASTAL_EDGES — edge indices on the board's rim (edges of exactly one hex),
// the only places a harbour can sit.
export const COASTAL_EDGES = EDGES.map((_, i) => i).filter(i => {
  const [a, b] = EDGES[i];
  return VERTEX_TO_HEXES[a].filter(h => VERTEX_TO_HEXES[b].includes(h)).length === 1;
});

// Outward unit normal of a coastal edge and its midpoint.
export function coastalNormal(edgeIndex) {
  return outward(...EDGES[edgeIndex]);
}

// A port slot on any coastal edge: its two vertices and where its ship lies.
export function portSlot(edgeIndex) {
  return { vertices: [...EDGES[edgeIndex]], ...dock(EDGES[edgeIndex]) };
}

// Coastal edges in order around the board (clockwise from the left), for
// moving a port along the coast.
export const COAST_RING = [...COASTAL_EDGES].sort((a, b) => {
  const angle = e => { const { mx, my } = coastalNormal(e); return Math.atan2(my - 150, mx); };
  return angle(a) - angle(b);
});
