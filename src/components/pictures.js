// Pictures in place of the drawn board art. One file for each name; what has no file stays drawn.
// Every picture has its middle on its place on the board. Sizes are in board units (a hex is 100 from top to bottom).
export const CANVAS = { tile: [120, 140], settlement: [40, 40], city: [50, 50], robber: [50, 50], road: [60, 60] };
export const ROAD = 37; // how long a road is on its canvas

export const NAMES = [
  ...['forest', 'hills', 'pasture', 'fields', 'mountains', 'desert', 'hidden'].map(t => ({ name: `tile-${t}` })), { name: 'robber' },
  ...['settlement', 'city', 'road-up', 'road-rise', 'road-fall'].map(name => ({ name, coloured: true })),
];
export const canvasOf = name => CANVAS[name.split('-')[0]];
export const fileOf = (name, colour) => (colour ? `${name}-${colour.slice(1).toLowerCase()}` : name);

// A road lies one of three ways. Each has a picture of its own, so that the light always falls from the same side.
export function roadName({ x1, y1, x2, y2 }) {
  const across = Math.abs(x2 - x1), down = (y2 - y1) * Math.sign(x2 - x1);
  return across < Math.abs(y2 - y1) / 2 ? 'road-up' : down < 0 ? 'road-rise' : 'road-fall';
}
