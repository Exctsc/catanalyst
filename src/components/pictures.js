// The board's pictures: one folder a look in src/art, the same file names in each (made by tools/pictures.py).
// Every picture has its middle on its place on the board. Sizes are in board units (a hex is 100 from top to bottom).
export const CANVAS = { tile: [126, 147], settlement: [70, 70], city: [90, 90], robber: [90, 90], road: [70, 70], disc: [48, 48] };
// How the pieces and the numbers share a tile: a building on its lower corner must not reach the pips (tested).
export const PIECE = 0.9; // buildings and the robber, beside how big they are rendered
export const RISE = { settlement: 18.8, city: 23.6 }; // how far a roof rises over its corner, as rendered (tools/pictures.py says so when a look is higher)
export const TOKEN_Y = 17.5; // the middle of a number, under the middle of its tile
export const PIPS_END = 11.2; // and from there down to the end of its pips
export const ROAD = 37; // how long a road is on its canvas

// Land by what it gives. A tile still face down shows its back.
export const TILE = { forest: 'tile-wood', hills: 'tile-brick', pasture: 'tile-sheep', fields: 'tile-wheat', mountains: 'tile-ore', desert: 'tile-desert', hidden: 'tile-back' };
export const NAMES = [
  ...[...Object.values(TILE), 'robber', 'disc'].map(name => ({ name })),
  ...['settlement', 'city', 'road-up', 'road-right', 'road-left'].map(name => ({ name, coloured: true })),
  ...['tile', 'robber', 'disc', 'settlement', 'city', 'road-up', 'road-right', 'road-left'].map(name => ({ name: `${name}-shadow`, shadow: true })),
];
export const canvasOf = name => CANVAS[name.split('-')[0]];
export const shadowOf = name => `${name.startsWith('tile') ? 'tile' : name}-shadow`; // what a picture casts on the table, a picture of its own
// Players' colours are stored in saved games and links, so they stay as they are. This is how they are shown: calmer, to go with the tiles.
// tools/pictures.py paints the pieces in the same shades (tested).
export const SHADES = { '#e74c3c': '#cb4b45', '#3498db': '#3f82c6', '#2ecc71': '#37a56b', '#f39c12': '#e59a34' };
export const shade = colour => SHADES[colour?.toLowerCase()] ?? colour;
// On dark blue they are a little lighter. The page paints with paint(): a name from the stylesheet that follows day and night.
export const NIGHT_SHADES = { '#e74c3c': '#ee6362', '#3498db': '#63a2e8', '#2ecc71': '#4fc488', '#f39c12': '#f2b24c' };
export const paint = colour => (SHADES[colour?.toLowerCase()] ? `var(--g-p-${colour.slice(1).toLowerCase()})` : colour);
export const fileOf = (name, colour) => (colour ? `${name}-${colour.slice(1).toLowerCase()}` : name);

// A road lies one of three ways: up, rising to the right, or falling to the right (rising to the left).
// Each has a picture of its own, so that the light always falls from the same side.
export function roadName({ x1, y1, x2, y2 }) {
  const across = Math.abs(x2 - x1), down = (y2 - y1) * Math.sign(x2 - x1);
  return across < Math.abs(y2 - y1) / 2 ? 'road-up' : down < 0 ? 'road-right' : 'road-left';
}

// The look to show: the one the address asks for ("?look=frost"), if there is a folder for it.
export function chooseLook(search, looks, usual) {
  const asked = new URLSearchParams(search).get('look');
  return looks.includes(asked) ? asked : usual;
}

// Where its pictures come from, the later over the earlier: a look may bring only some, and its night is a folder of its own ("frost-night").
export const foldersOf = (look, usual, theme) => [...new Set([usual, look])].flatMap(name => (theme === 'night' ? [name, `${name}-night`] : [name]));
