// What the board shows of a move: who gets which card from where, and how a winner's points add up.
import { replay } from '../src/game/engine.js';
import { cardMoves, countPoints, hour } from '../src/game/events.js';
import { RESOURCES } from '../src/game/analysis.js';
import { HEX_TO_VERTICES, TILE_TO_RESOURCE } from '../src/game/gameRules.js';
import { vpCardCount, longestRoadLength } from '../src/game/gameActions.js';
import { playGame } from './bot.mjs';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}

const leader = s => Math.max(...s.players.map(p => p.victoryPoints));
let exact = true, sources = true, steals = 0, stealsRight = true, rolls = 0, quiet = true, points = true, where = true, hours = true, nights = true;
for (let seed = 1; seed <= 25; seed++) {
  const g = playGame({ seed }), { states } = replay(g.options, g.actions);
  g.actions.forEach((action, i) => {
    const [before, after] = [states[i], states[i + 1]], cards = cardMoves(before, after);
    if (action.type === 'roll') {
      rolls++;
      // Every card that arrives is shown, and no other.
      after.players.forEach((p, n) => RESOURCES.forEach(r => {
        const shown = cards.filter(c => c.to === n && c.resource === r).reduce((sum, c) => sum + c.n, 0);
        exact &&= shown === p.resources[r] - before.players[n].resources[r];
      }));
      sources &&= cards.every(c => after.board.numbers[c.hex] === after.dice.total && c.hex !== after.robberHex && TILE_TO_RESOURCE[after.board.tiles[c.hex]] === c.resource && HEX_TO_VERTICES[c.hex].includes(c.vertex)
        && [...after.players[c.to].settlements, ...after.players[c.to].cities].some(b => b.intersectionIndex === c.vertex));
    } else if (action.type === 'steal') {
      const total = s => s.players.map(p => RESOURCES.reduce((sum, r) => sum + p.resources[r], 0)), [was, now] = [total(before), total(after)];
      const from = was.findIndex((n, k) => now[k] < n), to = was.findIndex((n, k) => now[k] > n);
      steals++;
      stealsRight &&= from === -1 ? cards.length === 0 : cards.length === 1 && cards[0].from === from && cards[0].to === to && cards[0].n === 1 && after.players[to].resources[cards[0].resource] === before.players[to].resources[cards[0].resource] + 1;
    } else if (['placeRoad', 'endTurn', 'upgradeToCity', 'buyDevCard', 'bankTrade'].includes(action.type)) quiet &&= cards.length === 0;
  });
  for (const s of states.filter((_, i) => i % 7 === 0).concat(states.at(-1))) {
    s.players.forEach((p, n) => {
      const steps = countPoints(s, n);
      points &&= steps.reduce((sum, step) => sum + step.points, 0) === p.victoryPoints + vpCardCount(p);
      where &&= steps.filter(step => step.vertex !== undefined).length === p.settlements.length + p.cities.length && steps.every(step => step.edges === undefined || (step.edges.length >= 5 && step.edges.length === longestRoadLength(s, n) && step.edges.every(e => p.roads.some(r => r.edgeIndex === e))));
    });
  }
  const day = states.map(hour);
  hours &&= day[0] === 0 && day.slice(0, -1).every(h => h >= 0 && h <= 4) && states.every((s, i) => i === 0 || s.winner !== null || leader(s) < leader(states[i - 1]) || day[i] >= day[i - 1]);
  nights &&= day.at(-1) === 5 && states.every((s, i) => (day[i] === 5) === (s.winner !== null));
}
check(`every card a roll brings is shown, and no other (${rolls} rolls)`, exact);
check('each from a hex that paid, over a building that stands on it', sources);
check(`a stolen card goes from one hand to the other (${steals} steals)`, stealsRight && steals > 50);
check('building, buying and trading with the bank send no cards across the board', quiet);
check('a player\'s points are counted piece by piece, to the full score', points);
check('one step for each building, and the longest road as it lies', where);
check('the day starts in the morning, and it only gets later while the leader gains', hours);
check('night falls when someone has won, and only then', nights);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
