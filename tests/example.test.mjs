// The moment on the start page: one tap opens it, and what the page says about it is true.
import { decodeShare } from '../src/game/shareLink.js';
import { applyAction } from '../src/game/engine.js';
import { compareLines } from '../src/game/whatif.js';
import { EXAMPLE } from '../src/game/example.js';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}

const { game, at, real, note } = await decodeShare(EXAMPLE), { state } = game;
const green = state.players[2];
check('It opens at turn 75, with Green to move and the dice rolled', state.turn === 75 && state.currentPlayerIndex === 2 && state.dice?.total === 5);
check('Green has 8 points and the cards for one road', green.colour === '#2ECC71' && green.victoryPoints === 8 && green.resources.brick === 1 && green.resources.wood >= 1);
check('In the real game Green ended the turn, and Red won', real.game.actions[real.at].type === 'endTurn' && real.game.state.players[real.game.state.winner].colour === '#E74C3C');
check('No move of its own is in it yet', at === game.actions.length && at === real.at + 1);
check('The note says who to be', /You are Green, with 8 points/.test(note));

const won = applyAction(game, { type: 'placeRoad', player: 2, edge: 38 });
check('The road on the start page wins, with the longest road for two points', won.state.winner === 2 && won.state.longestRoad === 2 && won.state.players[2].victoryPoints === 10);
const wrong = applyAction(game, { type: 'placeRoad', player: 2, edge: 58 });
check('Not every road does', wrong.state.winner === null);
check('Both boards can be put side by side', compareLines(real.game, real.at, won)?.rows.length === 4);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
