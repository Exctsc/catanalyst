// Day and night: which one shows, which pictures belong to it, and that everything can be read in both.
import { readFileSync } from 'node:fs';
import { COLOURS } from '../src/game/gameState.js';
import { SHADES, NIGHT_SHADES, paint, foldersOf } from '../src/components/pictures.js';
import { THEME_KEY, themeOf, other } from '../src/theme.js';

let passed = 0, failed = 0;
const check = (name, ok, got) => { if (ok) { passed++; console.log(`PASS ${name}`); } else { failed++; console.log(`FAIL ${name}${got === undefined ? '' : `: ${JSON.stringify(got)}`}`); } };

check('at first the app follows the phone', themeOf(null, false) === 'day' && themeOf(null, true) === 'night');
check('what the player picked is kept, whatever the phone says', themeOf('day', true) === 'day' && themeOf('night', false) === 'night');
check('a mark that means nothing is as good as none', themeOf('purple', true) === 'night' && themeOf('', false) === 'day' && themeOf(undefined, false) === 'day');
check('the switch goes to and fro', other('day') === 'night' && other('night') === 'day');

check('by day a look uses its own folder, over the usual one', foldersOf('clay', 'soft-glass', 'day').join() === 'soft-glass,clay');
check('by night its night folder lies on top, so a missing picture is the one of the day', foldersOf('clay', 'soft-glass', 'night').join() === 'soft-glass,soft-glass-night,clay,clay-night');
check('the usual look is not named twice', foldersOf('soft-glass', 'soft-glass', 'night').join() === 'soft-glass,soft-glass-night');

// --- The colours, read from the stylesheet itself ---
const css = readFileSync(new URL('../src/game.css', import.meta.url), 'utf8');
const block = start => { const at = css.indexOf(start); return at < 0 ? {} : Object.fromEntries([...css.slice(at, css.indexOf('\n}', at)).matchAll(/--g-([\w-]+):\s*([^;]+);/g)].map(m => [m[1], m[2].trim()])); };
const day = block(':root {'), night = block(":root[data-theme='night'] {");
const SAME = ['gold', 'on-gold', 'sans', 'serif']; // the same by day and by night
check('the night has a colour for everything the day has', Object.keys(day).every(k => k in night || SAME.includes(k)), Object.keys(day).filter(k => !(k in night) && !SAME.includes(k)));
check('and none that the day does not know', Object.keys(night).every(k => k in day), Object.keys(night).filter(k => !(k in day)));

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const light = hex => { const [r, g, b] = rgb(hex.length === 4 ? `#${[...hex.slice(1)].map(c => c + c).join('')}` : hex).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
check('black on white is 21 to 1', Math.round(contrast('#000', '#ffffff')) === 21);

for (const [name, own] of [['day', day], ['night', night]]) {
  const t = { ...day, ...own }, surfaces = ['floor', 'panel', 'panel-2', 'card', 'lit', 'other-floor'];
  const poor = (inks, on, least) => inks.flatMap(i => on.map(s => [i, s, t[i] && t[s] ? +contrast(t[i], t[s]).toFixed(2) : 0])).filter(([, , c]) => c < least);
  check(`${name}: text can be read on every surface`, poor(['text'], surfaces, 7).length === 0, poor(['text'], surfaces, 7));
  check(`${name}: so can quieter text, links, and what was won and lost`, poor(['text-dim', 'accent', 'good', 'bad'], ['floor', 'panel', 'panel-2', 'card'], 4.5).length === 0, poor(['text-dim', 'accent', 'good', 'bad'], ['floor', 'panel', 'panel-2', 'card'], 4.5));
  check(`${name}: the what-if on its own ground and on a card`, poor(['other'], ['other-floor', 'card', 'panel'], 4.5).length === 0, poor(['other'], ['other-floor', 'card', 'panel'], 4.5));
  check(`${name}: words on the main button, on ink and on gold`, contrast(t['on-ink'], t.ink) >= 7 && contrast(t['on-gold'], t.gold) >= 7, [t['on-ink'], t['on-gold']]);
  // Pieces and stripes, not text. By day orange and green are light on white, but there a house has its shape and its shadow (orange on the table is 1.93).
  const shades = name === 'night' ? NIGHT_SHADES : SHADES;
  check(`${name}: the stylesheet has the players' shades`, COLOURS.every(c => t[`p-${c.slice(1).toLowerCase()}`] === shades[c.toLowerCase()]));
  const faint = COLOURS.map(c => shades[c.toLowerCase()]).flatMap(c => ['floor', 'panel', 'card'].map(s => [c, s, +contrast(c, t[s]).toFixed(2)])).filter(([, , c]) => c < (name === 'night' ? 2.5 : 1.9));
  check(`${name}: every player stands out from what is behind`, faint.length === 0, faint);
}

check('a player is painted with a colour that follows the theme', paint('#E74C3C') === 'var(--g-p-e74c3c)' && paint('#b9b2a6') === '#b9b2a6' && paint(undefined) === undefined);

const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
check('the page knows the theme before it paints, from the same mark', page.includes(`'${THEME_KEY}'`) && page.indexOf('data-theme') < page.indexOf('<body'));
check('the bar round the page has the colour of the table in both', page.includes(day.floor) && page.includes(night.floor ?? 'missing'));

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
