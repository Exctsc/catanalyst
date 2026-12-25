// The pictures of the look on show, from src/art/<look>. A look may bring only some of them: the rest are the usual ones.
import { chooseLook, fileOf } from './pictures.js';

const USUAL = 'soft-glass';
const LOOKS = {};
for (const [path, url] of Object.entries(import.meta.glob('../art/*/*.webp', { eager: true, query: '?url&no-inline', import: 'default' }))) {
  const [look, file] = path.split('/').slice(-2);
  (LOOKS[look] ??= {})[file.slice(0, -5)] = url;
}
const FILES = { ...LOOKS[USUAL], ...LOOKS[chooseLook(window.location.search, Object.keys(LOOKS), USUAL)] };
export const pictured = (name, colour) => FILES[fileOf(name, colour)];

// The pieces come into a game one by one: fetched ahead, none of them is late.
export const fetchAhead = () => Object.values(FILES).forEach(url => { new Image().src = url; });
