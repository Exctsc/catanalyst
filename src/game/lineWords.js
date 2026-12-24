// A line of moves as steps to show and to read: [{ kind, n, words, ... }]. The same move
// several times over is one step, and so are the robber's move and its theft.
import { dispatch } from './engine.js';
import { portRate } from './gameActions.js';
import { spotName } from './whatif.js';

const list = cards => Object.entries(cards).filter(([, n]) => n).map(([r, n]) => `${n} ${r}`).join(' and ');

export function lineSteps(state, line) {
  const steps = [];
  let s = state;
  for (const a of line) {
    const { board, players } = s, last = steps.at(-1), at = Number.isInteger(a.vertex) ? spotName(board, a.vertex) : '';
    const more = kind => { if (last?.kind !== kind) return false; last.n++; return true; };
    if (a.type === 'bankTrade') {
      const n = portRate(s, a.player, a.give);
      if (last?.kind === 'trade' && last.get === a.receive && last.give === a.give) { last.n += n; last.gets++; last.words = `trade ${last.n} ${a.give} for ${last.gets} ${a.receive}`; }
      else steps.push({ kind: 'trade', give: a.give, n, get: a.receive, gets: 1, words: `trade ${n} ${a.give} for 1 ${a.receive}` });
    } else if (a.type === 'placeRoad') {
      if (more('road')) last.words = `${last.n} roads`; else steps.push({ kind: 'road', n: 1, words: 'road' });
    } else if (a.type === 'placeSettlement') steps.push({ kind: 'settlement', words: `settlement${at}` });
    else if (a.type === 'upgradeToCity') steps.push({ kind: 'city', words: `city${at}` });
    else if (a.type === 'buyDevCard') { if (more('card')) last.words = `${last.n} dev cards`; else steps.push({ kind: 'card', n: 1, words: 'dev card' }); }
    else if (a.type === 'playKnight') steps.push({ kind: 'knight', words: 'knight' });
    else if (a.type === 'steal') steps.push({ kind: 'rob', victim: a.victim, words: `rob ${players[a.victim].name}` });
    else if (a.type === 'playRoadBuilding') steps.push({ kind: 'roadBuilding', words: 'Road Building' });
    else if (a.type === 'playYearOfPlenty') { const cards = {}; for (const r of a.picks) cards[r] = (cards[r] ?? 0) + 1; steps.push({ kind: 'yearOfPlenty', cards, words: `Year of Plenty for ${list(cards)}` }); }
    else if (a.type === 'playMonopoly') { const n = players.reduce((sum, p, i) => sum + (i === a.player ? 0 : p.resources[a.resource]), 0); steps.push({ kind: 'monopoly', cards: { [a.resource]: n }, words: `Monopoly on ${a.resource}, ${n} of them` }); }
    else if (a.type === 'acceptTrade') steps.push({ kind: 'deal', words: 'trade with another player' });
    else if (a.type === 'discard' && a.player === s.currentPlayerIndex) steps.push({ kind: 'discard', cards: a.cards, words: `throw away ${list(a.cards)}` });
    const next = dispatch(s, a);
    if (typeof next === 'string') break;
    s = next;
  }
  return steps;
}

// "Trade 3 brick for 1 wood, road, city on 5-9-10"
export function lineText(state, line) {
  const text = lineSteps(state, line).map(s => s.words).join(', ');
  return text && text[0].toUpperCase() + text.slice(1);
}

// What a line builds, to show on the board: { vertex } or { edge }, and with a colour the piece itself.
const PIECES = { placeSettlement: 'house', upgradeToCity: 'city', placeRoad: 'road' };
export const lineMarks = (line, colour = null) => line.flatMap(a => {
  const more = colour && PIECES[a.type] ? { piece: PIECES[a.type], colour } : {};
  return Number.isInteger(a.vertex) ? [{ vertex: a.vertex, ...more }] : Number.isInteger(a.edge) ? [{ edge: a.edge, ...more }] : [];
});

// 0.2 → "1 in 5". A strong player reads odds, not percentages of percentages.
export function oddsText(odds) {
  if (odds > 0.5) return `${Math.round(odds * 100)}%`;
  return `about 1 in ${Math.round(1 / odds)}`;
}
