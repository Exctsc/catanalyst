// The pictures there are, from src/art (made by tools/pictures.py). None: the whole board is drawn.
import { fileOf } from './pictures.js';
import { RISE } from './land.js';

const FILES = Object.fromEntries(Object.entries(import.meta.glob('../art/*.webp', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [path.split('/').pop().slice(0, -5), url]));
export const pictured = (name, colour) => FILES[fileOf(name, colour)];
// A drawn tile stands up out of the sand. A picture has its own height in it.
export const riseOf = terrain => (pictured(`tile-${terrain}`) ? 0 : RISE[terrain]);
