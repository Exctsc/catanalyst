// The one thing to say first about how a player lost, in a few words, from the facts found (verdict.js):
// { big, about }. `about`: the fact it says, null for the winner or a game still going on.
import { oddsText } from './lineWords.js';
import { vpCardCount } from './gameActions.js';

const total = o => Object.values(o).reduce((a, b) => a + b, 0);

export function headline(why, who, { winner }) {
  if (winner === who) return { big: 'Won the game', about: null };
  const of = kind => why.find(r => r.kind === kind), missed = of('missed'), chance = of('chance'), finish = of('finish'), short = of('short'), end = of('end');
  if (missed) return { big: `Turn ${missed.turn} was a win`, about: missed };
  if (chance) return { big: `Turn ${chance.turn}: ${oddsText(chance.odds)} to win`, about: chance };
  if (finish?.robber?.hexes.length) return { big: 'The robber could have stopped it', about: finish };
  if (short) return { big: total(short.missing) === 1 ? 'One card short' : `${total(short.missing)} cards short`, about: short };
  if (end) return { big: end.turn === null ? 'Behind from the start' : `Behind since turn ${end.turn}`, about: end };
  return { big: 'Still being played', about: null };
}

// Whose game to look at first: the loser who had the most points, hidden ones as well.
export function closestLoser({ players, winner }) {
  const points = players.map((p, i) => (i === winner ? -1 : p.victoryPoints + vpCardCount(p)));
  return points.indexOf(Math.max(...points));
}
