// The one thing to say first about how a player lost, in a few words, from the facts found (verdict.js):
// { big, about }. `about`: the fact it says, null for the winner or a game still going on.
import { oddsText } from './lineWords.js';
import { vpCardCount } from './gameActions.js';
import { cardCost, setBack } from './reasons.js';

const total = o => Object.values(o).reduce((a, b) => a + b, 0);

const CITY = 5; // cards: what costs less than a city in cards is no headline
const LATE = 5; // turns later than the winner with a first new settlement or city
export const either = list => (list.length > 1 ? `${list.slice(0, -1).join(', ')} or ${list.at(-1)}` : list[0]);
const cards = n => `${n} card${n === 1 ? '' : 's'}`;
const COST = {
  robber: (r, who) => `${cards(r.all[who])} lost to the robber`,
  dice: (r, who, winner) => `${cards(cardCost(r, who, winner))} behind on the dice`,
  missing: r => `No ${either(r.resources)} ${r.until === null ? 'all game' : `until turn ${r.until}`}`,
};
// The fact that cost them the most cards against the winner, if that was a city or more.
function worst(why, who, winner) {
  const best = why.filter(r => COST[r.kind]).sort((a, b) => cardCost(b, who, winner) - cardCost(a, who, winner))[0];
  return best && cardCost(best, who, winner) >= CITY ? best : null;
}
// "a 1 in 3 chance", "an 80% chance"
const chanceOf = odds => { const text = oddsText(odds).replace('about ', ''); return `${/^8/.test(text) ? 'an' : 'a'} ${text} chance`; };

export function headline(why, who, { winner }) {
  if (winner === who) return { big: 'Won the game', about: null };
  const of = kind => why.find(r => r.kind === kind), missed = of('missed'), chance = of('chance'), finish = of('finish'), short = of('short'), end = of('end');
  if (missed) return { big: `Turn ${missed.turn} was a win`, about: missed };
  if (chance) return { big: `Turn ${chance.turn}: ${chanceOf(chance.odds)} ${chance.taken ? 'did not come' : 'missed'}`, about: chance };
  if (finish?.robber?.hexes.length) return { big: 'The robber could have stopped it', about: finish };
  if (short) return { big: total(short.missing) === 1 ? 'One card short' : `${total(short.missing)} cards short`, about: short };
  const cost = worst(why, who, winner), slow = of('slow');
  if (cost) return { big: COST[cost.kind](cost, who, winner), about: cost };
  if (slow && setBack(slow, who, winner) && (slow.turn === null || slow.turn - slow.all[winner] >= LATE)) return { big: slow.turn === null ? 'No new settlement or city all game' : `Nothing new built until turn ${slow.turn}`, about: slow };
  if (end) return { big: end.turn === null ? 'Behind from the start' : `Behind since turn ${end.turn}`, about: end };
  return { big: 'Still being played', about: null };
}

// Whose game to look at first: the loser who had the most points, hidden ones as well.
export function closestLoser({ players, winner }) {
  const points = players.map((p, i) => (i === winner ? -1 : p.victoryPoints + vpCardCount(p)));
  return points.indexOf(Math.max(...points));
}
