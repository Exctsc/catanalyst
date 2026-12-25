import { isDeepStrictEqual } from 'node:util';
// A line of moves in words and pictures.
import { newGame, applyAction, replay } from '../src/game/engine.js';
import { bestWin } from '../src/game/winline.js';
import { lineSteps, lineText, lineMarks, oddsText, lineSaid, playOut, gained, cardMoves, justDrawn } from '../src/game/lineWords.js';
import { EDGES, VERTICES, VERTEX_ADJACENCY } from '../src/game/gameRules.js';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}
const edit = e => ({ type: 'sandbox', edit: e });
const hand = n => ({ brick: 0, wood: 0, ore: 0, wheat: 0, sheep: 0, ...n });
const far = [];
for (let v = 0; v < VERTICES.length; v++) if (!far.some(f => VERTEX_ADJACENCY[f].includes(v))) far.push(v);
const next = VERTEX_ADJACENCY[far[5]][0];
const place = (vertex, kind) => edit({ op: 'setBuilding', player: 0, vertex, kind });
const position = (...edits) => [place(far[0], 'city'), place(far[1], 'city'), place(far[2], 'city'), place(far[3], 'settlement'), place(far[4], 'settlement'),
  edit({ op: 'setRoad', player: 0, edge: EDGES.findIndex(e => e.includes(far[5]) && e.includes(next)) }), ...edits, edit({ op: 'setTurn', player: 0, rolled: true }), edit({ op: 'resume' })].reduce(applyAction, newGame({ seed: 4 })).state;

const s = position(edit({ op: 'setHand', player: 0, resources: hand({ ore: 11, wheat: 3, sheep: 1 }) })), win = bestWin(s), steps = lineSteps(s, win.line);
// They hold a 3:1 port.
check('two trades, a city and a settlement: each a step', steps.filter(x => x.kind === 'trade').length === 2 && steps.some(x => x.kind === 'city') && steps.some(x => x.kind === 'settlement'));
check('in words, with the corner by its numbers', /^(Trade|City)/.test(lineText(s, win.line)) && /trade 3 ore for 1 (brick|wood)/i.test(lineText(s, win.line)) && /city on \d+(-\d+)*/i.test(lineText(s, win.line)) && /settlement on \d+/i.test(lineText(s, win.line)));
check('the spots to ring', lineMarks(win.line).length === 2 && lineMarks(win.line).every(m => Number.isInteger(m.vertex)));
const y = position(edit({ op: 'setHand', player: 0, resources: hand({ ore: 3, wheat: 3, sheep: 1 }) }), edit({ op: 'setDevCards', player: 0, counts: { yearOfPlenty: 1 } }));
check('Year of Plenty says what for', /^Year of Plenty for 1 brick and 1 wood/.test(lineText(y, bestWin(y).line)));
const p = 0;
check('the same trade twice is one', lineText(s, [{ type: 'bankTrade', player: p, give: 'ore', receive: 'wood' }, { type: 'bankTrade', player: p, give: 'ore', receive: 'wood' }]) === 'Trade 6 ore for 2 wood');
check('dev cards are counted', lineText(position(edit({ op: 'setHand', player: 0, resources: hand({ ore: 2, wheat: 2, sheep: 2 }) })), [{ type: 'buyDevCard', player: 0 }, { type: 'buyDevCard', player: 0 }]) === '2 dev cards');
check('odds the way players say them', oddsText(0.2) === 'about 1 in 5' && oddsText(0.75) === '75%');
check('nothing to do, nothing to say', lineText(s, []) === '');

// As a sentence, for what to do and for what was done.
const twoCards = position(edit({ op: 'setHand', player: 0, resources: hand({ ore: 2, wheat: 2, sheep: 2 }) }));
check('one thing to do', lineSaid(twoCards, [{ type: 'buyDevCard', player: 0 }]).now === 'Buy a dev card');
check('and done', lineSaid(twoCards, [{ type: 'buyDevCard', player: 0 }, { type: 'buyDevCard', player: 0 }]).then === 'Bought 2 dev cards');
check('one after the other, the last after "then"', /^Trade 3 ore for 1 (brick|wood), .+, then (build|trade) .+$/.test(lineSaid(s, win.line).now) && /build a city on \d/.test(lineSaid(s, win.line).now));
check('two things have no comma', lineSaid(s, [{ type: 'bankTrade', player: p, give: 'ore', receive: 'wood' }, win.line.find(a => a.type === 'upgradeToCity')]).then.replace(/ on [\d-]+$/, '') === 'Traded 3 ore for 1 wood, then built a city');
check('nothing done says nothing', lineSaid(s, []).now === '' && lineSaid(s, []).then === '');

// A victory point card that came out of the pile that same turn: before it, nobody could know.
{
  const game = seed => { const g = newGame({ seed }); return [edit({ op: 'setHand', player: 0, resources: hand({ ore: 3, wheat: 3, sheep: 3 }) }), edit({ op: 'setTurn', player: 0, rolled: true }), edit({ op: 'resume' }), { type: 'buyDevCard', player: 0 }, { type: 'buyDevCard', player: 0 }, { type: 'endTurn' }, { type: 'roll' }].reduce(applyAction, g); };
  const drew = (g, n) => g.state.players[0].devCards.slice(0, n).filter(c => c.type === 'victoryPoint').length;
  let one = 0, right = true;
  for (let seed = 1; seed <= 60; seed++) {
    const g = game(seed), { states } = replay(g.options, g.actions), at = g.actions.findIndex(a => a.type === 'buyDevCard');
    if (g.actions.length !== 7) { right = false; break; }
    right &&= justDrawn(states, g.actions, at, 0) === 0 && justDrawn(states, g.actions, at + 1, 0) === drew(g, 1) && justDrawn(states, g.actions, at + 2, 0) === drew(g, 2);
    right &&= justDrawn(states, g.actions, at + 2, 1) === 0 && justDrawn(states, g.actions, at + 3, 0) === 0; // someone else's turn, or a later one
    one += drew(g, 2);
  }
  check(`victory points drawn earlier that turn (${one})`, right && one > 5);
}

const none = { longestRoad: null, largestArmy: 1 };
check('what the last points were for', gained(none, { ...none, longestRoad: 0 }, 0) === 'Longest Road' && gained(none, { ...none, largestArmy: 0 }, 0) === 'Largest Army' && gained(none, none, 1) === null);

// The board after every move, and which of the pictures under it each move belongs to.
const frames = playOut(s, win.line);
check('it starts where they stood and ends won', frames[0].state === s && frames[0].step === -1 && frames.at(-1).state.winner === 0);
check('a frame a move, the pictures in order', frames.length === win.line.length + 1 && frames.every((f, i) => i === 0 || f.step === frames[i - 1].step || f.step === frames[i - 1].step + 1) && frames.at(-1).step === steps.length - 1);
check('a move that cannot be made ends it there', playOut(s, [{ type: 'placeCity' }]).length === 1);

// What it does to the hand, move by move, and a word for every new thing on the board.
const cardsAt = frames.map((f, i) => (i ? cardMoves(frames[i - 1].state, f.state, 0) : null)).slice(1), trade = win.line.findIndex(a => a.type === 'bankTrade'), town = win.line.findIndex(a => a.type === 'upgradeToCity');
check('a trade takes three cards and brings one', cardsAt[trade].ore === -3 && Object.values(cardsAt[trade]).filter(n => n > 0).join() === '1');
check('a city takes its price and nothing else', isDeepStrictEqual(cardsAt[town], { ore: -3, wheat: -2 }));
const bought = playOut(twoCards, [{ type: 'buyDevCard', player: 0 }]);
check('a dev card goes in for three cards', isDeepStrictEqual(cardMoves(bought[0].state, bought[1].state, 0), { ore: -1, wheat: -1, sheep: -1, dev: 1 }));
check('nothing moved, nothing to show', isDeepStrictEqual(cardMoves(s, s, 0), {}));
check('one new piece is named', lineMarks([{ type: 'placeRoad', edge: 3 }], 'blue')[0].tag === 'new road' && lineMarks([{ type: 'upgradeToCity', vertex: 3 }], 'blue')[0].tag === 'new city');
check('several are numbered in their order', isDeepStrictEqual(lineMarks([{ type: 'placeRoad', edge: 3 }, { type: 'buyDevCard' }, { type: 'placeSettlement', vertex: 4 }], 'blue').map(m => m.tag), ['1', '2']));
check('the robber has a place too', isDeepStrictEqual(lineMarks([{ type: 'moveRobber', hex: 7 }], 'blue'), [{ hex: 7, tag: 'robber here' }]));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
