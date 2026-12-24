// The one thing said first about a lost game, and the part of the board beside it.
import { headline, closestLoser } from '../src/game/headline.js';
import { viewOf, flight } from '../src/game/viewOf.js';
import { replay } from '../src/game/engine.js';
import { verdict } from '../src/game/verdict.js';
import { VERTICES, BOARD_MIN_X, BOARD_MIN_Y, BOARD_WIDTH, BOARD_HEIGHT } from '../src/game/gameRules.js';
import { playGame } from './bot.mjs';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}

const over = { winner: 3 }, end = { kind: 'end', winner: 3, turn: 10, index: 200 }, short = { kind: 'short', missing: { ore: 1, wheat: 1 }, index: 300 };
const robber = hexes => ({ kind: 'finish', robber: { hexes, draw: [], lucky: [] } });
const chance = { kind: 'chance', odds: 1 / 3, turn: 18, index: 290 }, missed = { kind: 'missed', turn: 21, index: 310, line: [] }, searched = { kind: 'searched', turns: 21, unsure: [] };
const big = (...why) => headline(why, 0, over).big;
check('a win they let go comes before everything', big(end, missed, robber([4]), short) === 'Turn 21 was a win');
check('then their best chance', big(end, robber([4]), chance, searched) === 'Turn 18: about 1 in 3 to win');
check('then the robber that would have stopped it', big(end, robber([4, 5]), searched, short) === 'The robber could have stopped it');
check('but not one that only a lucky card needed', big(end, robber([]), searched, short) === '2 cards short');
check('then when they fell behind', big(end, robber([]), searched) === 'Behind since turn 10');
check('or that they always were', big({ ...end, turn: null, index: null }) === 'Behind from the start');
check('the winner won', headline([], 3, over).big === 'Won the game');
check('a game still going on says so', headline([{ kind: 'dice' }], 0, { winner: null }).big === 'Still being played');
check('it comes with what it is about', headline([end, missed], 0, over).about === missed && headline([], 3, over).about === null);

const four = (points, winner) => ({ winner, players: points.map(([victoryPoints, hidden]) => ({ victoryPoints, devCards: Array.from({ length: hidden }, () => ({ type: 'victoryPoint' })) })) });
check('it opens on the loser who came closest, their hidden points and all', closestLoser(four([[7, 0], [6, 2], [10, 0], [5, 0]], 2)) === 1 && closestLoser(four([[10, 0], [3, 0], [3, 0]], 0)) === 1);

// Whole games: there is always something to say, and it is one of the facts found.
let said = true;
for (let seed = 1; seed <= 6; seed++) {
  const g = playGame({ seed }), { states } = replay(g.options, g.actions);
  states.at(-1).players.forEach((_, who) => { const why = verdict(g, states, who), h = headline(why, who, states.at(-1)); said &&= who === states.at(-1).winner ? h.about === null : why.includes(h.about) && h.big.length < 40; });
}
check('every loser of a whole game hears one of the facts found', said);

// A wider or a narrower look, and the way there from the whole island.
const [x, y, w, h] = viewOf([{ vertex: 20 }], { shape: 1.5, least: 420 }).split(' ').map(Number);
check('one corner, in a frame of another shape', w === 420 && h === 280 && Math.abs(x + w / 2 - VERTICES[20].x) < 1e-6 && Math.abs(y + h / 2 - VERTICES[20].y) < 1e-6);
const f = flight([{ vertex: 20 }], { shape: 1.5, least: 420 });
// The island fills the frame's height, in its middle. Where the flight puts a point of the board, from the frame's top left, in frame heights.
const put = (px, py) => { const iw = BOARD_WIDTH / BOARD_HEIGHT; return [(1.5 - iw) / 2 + (f.x / 100) * iw + f.scale * ((px - BOARD_MIN_X) / BOARD_WIDTH) * iw, f.y / 100 + f.scale * ((py - BOARD_MIN_Y) / BOARD_HEIGHT)]; };
const [cx, cy] = put(VERTICES[20].x, VERTICES[20].y), [ex] = put(x + w, y);
check('the camera ends with that corner in the middle of the frame', Math.abs(cx - 0.75) < 1e-6 && Math.abs(cy - 0.5) < 1e-6 && Math.abs(ex - 1.5) < 1e-6);
check('and stays where it is with nothing to look at', flight([], { shape: 1.5 }) === null);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
