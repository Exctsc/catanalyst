// A line of moves as steps to show and to read: [{ kind, n, words, ... }]. The same move
// several times over is one step, and so are the robber's move and its theft.
import { dispatch } from './engine.js';
import { portRate, vpCardCount } from './gameActions.js';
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

// The same as a sentence: { now: 'Trade 4 wood for 1 sheep, then buy a dev card', then: 'Traded … bought …' }.
const SAID = {
  trade: s => [`trade ${s.n} ${s.give} for ${s.gets} ${s.get}`, `traded ${s.n} ${s.give} for ${s.gets} ${s.get}`],
  road: s => [`build ${s.n > 1 ? `${s.n} roads` : 'a road'}`, `built ${s.n > 1 ? `${s.n} roads` : 'a road'}`],
  settlement: s => [`build a ${s.words}`, `built a ${s.words}`],
  city: s => [`build a ${s.words}`, `built a ${s.words}`],
  card: s => [`buy ${s.n > 1 ? `${s.n} dev cards` : 'a dev card'}`, `bought ${s.n > 1 ? `${s.n} dev cards` : 'a dev card'}`],
  knight: () => ['play a knight', 'played a knight'],
  rob: s => [s.words, s.words.replace(/^rob/, 'robbed')],
  deal: () => ['trade with another player', 'traded with another player'],
  discard: s => [s.words, s.words.replace(/^throw/, 'threw')],
};
export function lineSaid(state, line) {
  const said = lineSteps(state, line).map(s => (SAID[s.kind] ? SAID[s.kind](s) : [`play ${s.words}`, `played ${s.words}`]));
  const join = parts => { const text = parts.length > 1 ? `${parts.slice(0, -1).join(', ')}, then ${parts.at(-1)}` : parts[0] ?? ''; return text && text[0].toUpperCase() + text.slice(1); };
  return { now: join(said.map(x => x[0])), then: join(said.map(x => x[1])) };
}

// The position before the first move and after each: [{ state, step }], `step`: which of lineSteps the move belongs to.
export function playOut(state, line) {
  const frames = [{ state, step: -1 }];
  for (const [i, action] of line.entries()) {
    const next = dispatch(frames.at(-1).state, action);
    if (typeof next === 'string') break;
    frames.push({ state: next, step: lineSteps(state, line.slice(0, i + 1)).length - 1 });
  }
  return frames;
}

// What a line changes on the board, to show there: { vertex }, { edge } or the robber's { hex }, with a word for it
// (`tag`: its number when there are several), and with a colour the piece itself.
const PIECES = { placeSettlement: ['house', 'new settlement'], upgradeToCity: ['city', 'new city'], placeRoad: ['road', 'new road'], moveRobber: [null, 'robber here'] };
export function lineMarks(line, colour = null) {
  const placed = line.filter(a => PIECES[a.type]);
  return placed.map((a, i) => {
    const [piece, word] = PIECES[a.type], where = Number.isInteger(a.vertex) ? { vertex: a.vertex } : Number.isInteger(a.edge) ? { edge: a.edge } : { hex: a.hex };
    return { ...where, tag: placed.length > 1 ? `${i + 1}` : word, ...(colour && piece ? { piece, colour } : {}) };
  });
}

// What came into a hand and left it between two positions: { ore: -3, wheat: 1, dev: 1 }, only what moved.
export function cardMoves(before, after, who) {
  const [a, b] = [before, after].map(s => s.players[who]), moved = {};
  for (const r of Object.keys(b.resources)) if (b.resources[r] !== a.resources[r]) moved[r] = b.resources[r] - a.resources[r];
  if (b.devCards.length !== a.devCards.length) moved.dev = b.devCards.length - a.devCards.length;
  return moved;
}

// How many victory points a player had drawn that same turn before this point: until then nobody could know of them.
export function justDrawn(states, actions, index, player) {
  let n = 0;
  if (states[index].currentPlayerIndex !== player) return 0;
  for (let i = index - 1; i >= 0 && actions[i].type !== 'endTurn'; i--) {
    if (actions[i].type === 'buyDevCard' && actions[i].player === player) n += vpCardCount(states[i + 1].players[player]) - vpCardCount(states[i].players[player]);
  }
  return n;
}

// 0.2 → "1 in 5". A strong player reads odds, not percentages of percentages.
export function oddsText(odds) {
  if (odds > 0.5) return `${Math.round(odds * 100)}%`;
  return `about 1 in ${Math.round(1 / odds)}`;
}

// The two points a player has after a line and did not have before it, if they are for a title.
export const gained = (before, after, who) => (after.longestRoad === who && before.longestRoad !== who ? 'Longest Road' : after.largestArmy === who && before.largestArmy !== who ? 'Largest Army' : null);
