// A line of moves in words and pictures.
import { newGame, applyAction } from '../src/game/engine.js';
import { bestWin } from '../src/game/winline.js';
import { lineSteps, lineText, lineMarks, oddsText } from '../src/game/lineWords.js';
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

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
