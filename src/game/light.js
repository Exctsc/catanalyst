// The light a picture was taken in: dimmed, warm, or a site's night look. The number
// tokens say it: whatever their paper looks like in the picture, it is white or cream.
// The lands are then told apart by comparing them with each other, not with fixed colours.
import { HEX_CENTERS, SIZE } from './gameRules.js';
import { REFERENCE, toLab, samplePoints } from './boardImage.js';

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const median = list => [...list].sort((a, b) => a - b)[list.length >> 1];
const middle = list => [0, 1, 2].map(i => median(list.map(c => c[i])));
const luma = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;
const chroma = c => Math.max(...c) - Math.min(...c);
const SAME = 0.075; // colours this close (OKLab) are one colour

// Points on a grid over the middle of a hex, where its token lies.
const MIDDLE = Array.from({ length: 169 }, (_, i) => [((i % 13) - 6) * 0.05, (Math.floor(i / 13) - 6) * 0.05]).filter(([x, y]) => Math.hypot(x, y) < 0.31);
const ENOUGH = 0.2; // of those points: a token has at least this much bare paper

// The paper of the tokens as { paper: [r, g, b], dark, seen: for each hex whether it has a token },
// or null if no colour lies in the middle of most hexes.
export function findPaper(getPixel, placement, naturalWidth) {
  const k = naturalWidth / placement.width, at = (x, y) => getPixel(Math.round((x - placement.x) * k), Math.round((y - placement.y) * k));
  const hexes = HEX_CENTERS.map(({ cx, cy }) => {
    const points = MIDDLE.flatMap(([x, y]) => { const c = at(cx + x * SIZE, cy + y * SIZE); return c ? [{ c, lab: toLab(c), near: Math.hypot(x, y) < 0.22 }] : []; });
    const groups = [];
    for (const p of points) {
      const g = groups.find(q => far(q.lab, p.lab) < SAME);
      if (g) g.items.push(p); else groups.push({ lab: p.lab, items: [p] });
    }
    return { points, groups: groups.filter(g => g.items.length >= ENOUGH * points.length).map(g => ({ ...g, lab: middle(g.items.map(p => p.lab)) })) };
  });
  const has = (h, lab) => h.points.filter(p => far(p.lab, lab) < SAME).length >= ENOUGH * h.points.length;
  let best = null;
  for (const { groups } of hexes) for (const { lab } of groups) {
    const n = hexes.filter(h => h.points.length && has(h, lab)).length;
    if (!best || n > best.n) best = { lab, n };
  }
  if (!best || best.n < 9) return null; // no land lies on more than a few hexes
  const seen = hexes.map(h => h.points.length > 0 && has(h, best.lab));
  const on = hexes.filter((_, i) => seen[i]).flatMap(h => h.points), own = on.filter(p => far(p.lab, best.lab) < SAME);
  const ink = on.filter(p => p.near && far(p.lab, best.lab) > 2 * SAME);
  return { paper: middle(own.map(p => p.c)), dark: ink.length > 0 && median(ink.map(p => p.lab[0])) > best.lab[0], seen };
}

const WHITE = 245, GRASS = [70, 140, 60];
const within = v => Math.max(0, Math.min(255, v));
// The picture as it would look by daylight, for the land and the harbours; and for the
// tokens, where light ink on a dark disc becomes dark ink on a light one.
export function byDaylight(getPixel, found) {
  if (!found) return { daylight: getPixel, tokens: getPixel };
  const { paper, dark } = found;
  if (dark) {
    const span = 235 - luma(paper);
    return {
      daylight: getPixel,
      tokens: (x, y) => {
        const c = getPixel(x, y);
        if (!c) return c;
        // How far from paper to ink, smoothly: squeezed pictures are grainy.
        const more = c.map((v, i) => v - paper[i]), grey = (more[0] + more[1] + more[2]) / 3, part = v => Math.max(0, Math.min(1, v));
        if (more[0] > 1.2 * Math.max(more[1], more[2], 0)) { const t = part((1.3 * more[0]) / span), rest = WHITE * (1 - t); return [WHITE - 40 * t, rest, rest]; } // red ink
        const t = part((1.5 * grey) / span), rest = WHITE * (1 - t), land = part((Math.hypot(...more.map(v => v - grey)) - 18) / 14); // no blend of paper and ink: the land beside it
        return GRASS.map(v => rest * (1 - land) + v * land);
      },
    };
  }
  if (luma(paper) >= 205 && chroma(paper) <= 60) return { daylight: getPixel, tokens: getPixel }; // white or cream as it is
  const gain = paper.map(v => WHITE / Math.max(v, 20));
  const lit = (x, y) => { const c = getPixel(x, y); return c && c.map((v, i) => within(v * gain[i])); };
  return { daylight: lit, tokens: lit };
}

// ---------------------------------------------------------------------------
// Which land each hex is. A normal board has a known number of each, so the 19 colours
// are shared out over the six lands and the colours of the lands moved until they fit:
// brighter or darker, and shifted, for red, green and blue apart.
// ---------------------------------------------------------------------------

const SHARE = { forest: 4, pasture: 4, fields: 4, hills: 3, mountains: 3, desert: 1 };
const LANDS = Object.keys(SHARE);
const PLACES = LANDS.flatMap(t => Array(SHARE[t]).fill(t));
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const TYPICAL = Object.fromEntries(LANDS.map(t => [t, [0, 1, 2].map(i => REFERENCE[t].reduce((sum, h) => sum + rgb(h)[i], 0) / REFERENCE[t].length)]));
// Where to start from: [brightness, shift] for red, green and blue. Daylight, dimmer, and night looks.
const STARTS = [[1, 1, 1, 0, 0, 0], [0.6, 0.6, 0.6, 0, 0, 0], [0.7, 0.7, 0.7, 5, 7, 14], [0.45, 0.45, 0.5, 5, 8, 20], [1.05, 0.85, 0.65, 0, 0, 0], [0.8, 0.8, 0.8, 40, 40, 40]];
const seenAs = (fit, t) => toLab([0, 1, 2].map(i => within(fit[i] * TYPICAL[t][i] + fit[i + 3])));

// The cheapest way to give each row a column of its own (Hungarian method), rows ≤ columns.
export function cheapest(cost) {
  const n = cost.length, m = cost[0].length, u = Array(n + 1).fill(0), v = Array(m + 1).fill(0), row = Array(m + 1).fill(0), way = Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    row[0] = i;
    let j0 = 0;
    const least = Array(m + 1).fill(Infinity), used = Array(m + 1).fill(false);
    do {
      used[j0] = true;
      let delta = Infinity, j1 = 0;
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue;
        const d = cost[row[j0] - 1][j - 1] - u[row[j0]] - v[j];
        if (d < least[j]) { least[j] = d; way[j] = j0; }
        if (least[j] < delta) { delta = least[j]; j1 = j; }
      }
      for (let j = 0; j <= m; j++) if (used[j]) { u[row[j]] += delta; v[j] -= delta; } else least[j] -= delta;
      j0 = j1;
    } while (row[j0] !== 0);
    while (j0) { row[j0] = row[way[j0]]; j0 = way[j0]; }
  }
  const picks = Array(n);
  for (let j = 1; j <= m; j++) if (row[j]) picks[row[j] - 1] = j - 1;
  return picks;
}

// `colours`: [r, g, b] of each hex, null where the picture shows none. `token`: whether a number
// was seen on it, null if that is not known; the desert has none.
// Returns { tiles, unsure }, tiles null where there is no colour.
export function readLands(colours, token = []) {
  const known = colours.flatMap((c, h) => (c ? [h] : []));
  const labs = colours.map(c => c && toLab(c));
  if (known.length < 12) return { tiles: colours.map(() => null), unsure: colours.map((_, h) => h) };
  const no = (h, t) => (token[h] == null ? 0 : t === 'desert' ? (token[h] ? 0.12 : 0) : token[h] ? 0 : 0.04);
  const share = fit => {
    const as = Object.fromEntries(LANDS.map(t => [t, seenAs(fit, t)]));
    const cost = known.map(h => PLACES.map(t => far(labs[h], as[t]) ** 2 + no(h, t) ** 2)), picks = cheapest(cost);
    return { lands: picks.map(j => PLACES[j]), cost: picks.reduce((sum, j, i) => sum + cost[i][j], 0) };
  };
  // Brightness and shift of each channel that take the usual colours nearest to these.
  const refit = (lands, start) => {
    const next = [];
    for (let i = 0; i < 3; i++) {
      const HOLD_B = 4e3, HOLD_S = 2; // how firmly it stays near where it started
      let xx = HOLD_B, x = 0, n = HOLD_S, xy = HOLD_B * start[i], y = HOLD_S * start[i + 3];
      lands.forEach((t, j) => { const a = TYPICAL[t][i], b = colours[known[j]][i]; xx += a * a; x += a; n++; xy += a * b; y += b; });
      const det = xx * n - x * x;
      next[i] = (xy * n - x * y) / det;
      next[i + 3] = (xx * y - x * xy) / det;
    }
    return next;
  };
  const strange = f => { const g = f.slice(0, 3), mean = (g[0] + g[1] + g[2]) / 3; return g.some(v => v < 0.2) ? Infinity : 0.02 * g.reduce((s, v) => s + (v / mean - 1) ** 2, 0); };
  const settle = start => {
    let fit = start, now = share(fit), before = '';
    for (let n = 0; n < 12 && now.lands.join() !== before; n++) { before = now.lands.join(); fit = refit(now.lands, start); now = share(fit); }
    return { ...now, cost: now.cost + strange(fit) };
  };
  const tries = STARTS.map(settle).sort((a, b) => a.cost - b.cost), best = tries[0];
  const other = tries.find(t => t.lands.join() !== best.lands.join());

  const tiles = colours.map(() => null);
  best.lands.forEach((t, i) => { tiles[known[i]] = t; });
  const unsure = new Set();
  // Another way to share them out that fits almost as well: whatever differs is a guess.
  if (other && other.cost < 1.6 * best.cost + 0.004) other.lands.forEach((t, i) => { if (t !== best.lands[i]) unsure.add(known[i]); });
  // Hexes of one land look alike. One that looks more like the hexes of another land is that land
  // (a board need not be a normal one); one that lies between two is for the player.
  const nearest = (h, t) => Math.min(Infinity, ...known.filter(o => o !== h && tiles[o] === t).map(o => far(labs[o], labs[h])));
  const moves = [];
  for (const h of known) {
    const others = LANDS.filter(t => t !== tiles[h]).map(t => ({ t, d: nearest(h, t) })).sort((a, b) => a.d - b.d)[0];
    const own = tiles[h] === 'desert' ? 0.03 : nearest(h, tiles[h]);
    if (others.d < 0.5 * own && others.d < 0.03) moves.push([h, others.t]);
    if (others.d < 1.4 * own) unsure.add(h);
  }
  for (const [h, t] of moves) tiles[h] = t;
  colours.forEach((c, h) => { if (!c) unsure.add(h); });
  // A number on the desert, or none on another land, does not go together.
  known.forEach(h => { if (token[h] != null && token[h] === (tiles[h] === 'desert')) unsure.add(h); });
  return { tiles, unsure: [...unsure].sort((a, b) => a - b) };
}

// The colour of each hex on a ring clear of its token, null where too little of it is in the picture.
export function landColours(getPixel, placement, naturalWidth) {
  const k = naturalWidth / placement.width;
  return HEX_CENTERS.map((_, h) => {
    const all = samplePoints(h, 24).map(p => getPixel(Math.round((p.x - placement.x) * k), Math.round((p.y - placement.y) * k))).filter(Boolean);
    if (all.length < 8) return null;
    // Drawings on a tile are often near white or near black: the land is whatever remains.
    const usual = median(all.map(luma)), plain = all.filter(c => !(c[0] > 215 && c[1] > 215 && c[2] > 215) && luma(c) > Math.min(50, 0.5 * usual));
    return middle(plain.length >= 6 ? plain : all);
  });
}
