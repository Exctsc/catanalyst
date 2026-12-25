// The one thing said first about a lost game, and the part of the board beside it.
import { headline, closestLoser } from '../src/game/headline.js';
import { replay } from '../src/game/engine.js';
import { verdict } from '../src/game/verdict.js';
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
check('then their best chance', big(end, robber([4]), chance, searched) === 'Turn 18: a 1 in 3 chance missed');
check('then the robber that would have stopped it', big(end, robber([4, 5]), searched, short) === 'The robber could have stopped it');
check('but not one that only a lucky card needed', big(end, robber([]), searched, short) === '2 cards short');
check('a chance they took and lost was not missed', big(end, { ...chance, taken: true }, searched) === 'Turn 18: a 1 in 3 chance did not come');
check('a chance better than even has its percentage', big(end, { ...chance, odds: 0.62 }) === 'Turn 18: a 62% chance missed' && big(end, { ...chance, odds: 0.8 }) === 'Turn 18: an 80% chance missed');
// No win to be had in any turn: what cost them most cards, against the winner.
const thief = (...all) => ({ kind: 'robber', all, stolen: 2, blocked: all[0] - 2 }), dice = (...off) => ({ kind: 'dice', all: off.map(n => ({ got: 50 + n, expected: 50 })) });
const ore = (paid, got, until = 5) => ({ kind: 'missing', resources: ['ore'], until, free: [{ pips: 8 }], yours: 7, bank: { paid, got } });
check('then what cost the most cards, against the winner', big(end, thief(21, 9, 9, 6), dice(-8, 0, 0, 3), searched) === '21 cards lost to the robber');
check('their dice, if those cost more', big(end, thief(21, 9, 9, 16), dice(-8, 0, 0, 3), searched) === '11 cards behind on the dice');
check('or what the bank took for a resource they had no settlement on', big(end, thief(21, 9, 9, 16), dice(-2, 0, 0, 3), ore(16, 4), searched) === 'No ore until turn 5' && big(end, ore(16, 4, null)) === 'No ore all game' && big(end, { ...ore(16, 4, null), resources: ['ore', 'wood', 'brick'] }) === 'No ore, wood or brick all game');
check('less than a city in cards is no headline', big(end, thief(10, 9, 9, 6), dice(-1, 0, 0, 3), ore(4, 1), searched) === 'Behind since turn 10');
check('nor are better dice than average, however good the winner had it', big(end, dice(2, 0, 0, 30)) === 'Behind since turn 10');
const slow = (...all) => ({ kind: 'slow', all, turn: all[0], best: { player: 3, turn: all[3] } });
check('then that they never grew, or much later than the winner', big(end, slow(null, 9, 9, 6), searched) === 'No new settlement or city all game' && big(end, slow(12, 9, 9, 6), searched) === 'Nothing new built until turn 12');
check('a turn or two later is no headline', big(end, slow(8, 9, 9, 6), searched) === 'Behind since turn 10');
check('what cost more than a city in cards comes first', big(end, slow(null, 9, 9, 6), thief(21, 9, 9, 6)) === '21 cards lost to the robber');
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

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
