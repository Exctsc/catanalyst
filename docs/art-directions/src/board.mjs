// A piece of board in any mix of directions. `look`: { hexes, pieces, robber, ports }, each one of the directions.
import { HEX_CENTERS, VERTICES, EDGES } from '../../../src/game/gameRules.js';
const f = n => Math.round(n * 100) / 100;
const hexPoints = (r, x, y) => [[0, -r], [r * 0.866, -r / 2], [r * 0.866, r / 2], [0, r], [-r * 0.866, r / 2], [-r * 0.866, -r / 2]].map(([a, b]) => `${f(a + x)},${f(b + y)}`).join(' ');
export function boardArt({ hexes, pieces, robber, ports }, game, inks) {
  const { tiles, numbers, robber: thief } = game, corner = v => [VERTICES[v].x, VERTICES[v].y], put = (x, y, s) => `<g transform="translate(${f(x)},${f(y)})">${s}</g>`;
  const land = HEX_CENTERS.map(({ cx, cy }) => [cx, cy]);
  return [
    ...game.ports.map(p => ports.port({ type: p.type, a: corner(p.vertices[0]), b: corner(p.vertices[1]), x: p.x, y: p.y })),
    ...(hexes.plate ? land.map(([x, y]) => `<polygon points="${hexPoints(50 + hexes.coast, x, y)}" fill="${hexes.plate}"/>`) : []),
    ...land.map(([x, y], h) => put(x, y, hexes.hex(tiles[h], numbers[h], h === thief))),
    ...(pieces.roadUnder ? game.roads.map(([e]) => pieces.roadUnder(...EDGES[e].map(corner))) : []),
    ...game.roads.map(([e, who]) => pieces.road(...EDGES[e].map(corner), inks[who])),
    put(land[thief][0] + robber.robberAt[0], land[thief][1] + robber.robberAt[1], robber.robber()),
    ...game.towns.map(([v, who, city]) => put(...corner(v), pieces[city ? 'city' : 'house'](inks[who]))),
  ].join('');
}
