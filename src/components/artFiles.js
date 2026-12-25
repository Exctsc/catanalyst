// The pictures of the look on show, from src/art/<look>. A look may bring only some of them: the rest are the usual ones.
import { chooseLook, fileOf, foldersOf } from './pictures.js';

const USUAL = 'soft-glass';
const LOOKS = {};
for (const [path, url] of Object.entries(import.meta.glob('../art/*/*.webp', { eager: true, query: '?url&no-inline', import: 'default' }))) {
  const [look, file] = path.split('/').slice(-2);
  (LOOKS[look] ??= {})[file.slice(0, -5)] = url;
}
const look = chooseLook(window.location.search, Object.keys(LOOKS), USUAL);
const FILES = Object.fromEntries(['day', 'night'].map(theme => [theme, Object.assign({}, ...foldersOf(look, USUAL, theme).map(name => LOOKS[name]))]));
export const pictured = (theme, name, colour) => FILES[theme][fileOf(name, colour)];

// The pieces come into a game one by one: fetched ahead, none of them is late.
export const fetchAhead = theme => Promise.all(Object.values(FILES[theme]).map(url => { const image = new Image(); image.src = url; return image.decode().catch(() => {}); }));
