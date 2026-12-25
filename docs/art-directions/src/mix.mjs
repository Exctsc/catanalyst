// "Mix your own" on the page: the same board, each part drawn from the direction of your choice.
import { directions, startClipsAt, PLAYERS } from './directions.mjs';
import { boardArt } from './board.mjs';
import { numbersFrom } from './numbers.mjs';
/* global GLYPHS, GAME */
startClipsAt(1e6);
const list = directions(numbersFrom(GLYPHS)), inks = Object.values(PLAYERS[0]), chosen = { hexes: 4, pieces: 4, robber: 4, ports: 4 };
const words = { hexes: 'hexes', pieces: 'roads and buildings', robber: 'robber', ports: 'ports' };
const draw = () => {
  const look = Object.fromEntries(Object.entries(chosen).map(([k, i]) => [k, list[i]])), art = document.querySelector('#mix svg');
  // Where the robber stands depends on the hex, so that he never covers a number.
  look.robber = { robber: look.robber.robber, robberAt: look.hexes.robberAt };
  art.innerHTML = `<rect x="-300" y="-200" width="700" height="700" fill="${look.hexes.sea}"/>${boardArt(look, GAME, inks)}`;
  document.querySelectorAll('#mix button').forEach(b => b.setAttribute('aria-pressed', String(chosen[b.dataset.part] === +b.dataset.to)));
  document.querySelector('#mix output').textContent = `${Object.entries(chosen).map(([k, i]) => `${words[k]} from ${i + 1}`).join(', ').replace(/^h/, 'H')}`;
};
document.querySelector('#mix').hidden = false;
document.querySelector('#mix').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { chosen[b.dataset.part] = +b.dataset.to; draw(); } });
draw();
