// Bugs found by playtesting the live site on 2026-12-24.
import { isDeepStrictEqual } from 'node:util';
import { createGame } from '../src/game/gameState.js';
import { dispatch, newGame, applyAction, undo } from '../src/game/engine.js';
import { collectResources } from '../src/game/gameActions.js';
import { handProblem, draftEdits } from '../src/game/sandbox.js';
import { exportGame, importGame, parseLibrary, serializeLibrary } from '../src/game/saveFile.js';
import { VERTICES, VERTEX_ADJACENCY, VERTEX_TO_HEXES, EDGES, HEX_TO_VERTICES, DEFAULT_BOARD, TILE_TO_RESOURCE } from '../src/game/gameRules.js';
import { whatIf } from '../src/game/whatif.js';
import { playGame } from './bot.mjs';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}
const at = vs => vs.map(v => ({ intersectionIndex: v }));
const spots = [];
for (let v = 0; v < VERTICES.length; v++) if (!VERTEX_ADJACENCY[v].some(a => spots.includes(a))) spots.push(v);
function position(perPlayer, extra = {}) {
  const base = createGame({ seed: 1 });
  return { ...base, phase: 'play', setup: null, ...extra, players: base.players.map((p, i) => ({ ...p, ...perPlayer[i] })) };
}

// --- You can only win on your own turn.
const vpCards = n => Array(n).fill({ type: 'victoryPoint', newlyBought: false });
const rich = { brick: 5, wood: 5, ore: 5, wheat: 5, sheep: 5 };
// Player 3 sits on 2 cities (4) + 6 VP cards = 10 while player 1 is to act.
const waiting = position({ 0: { settlements: at([spots[0]]), resources: rich }, 2: { cities: at(spots.slice(5, 7)), devCards: vpCards(6) } },
  { dice: { die1: 3, die2: 2, total: 5, isRobber: false } });
let t = dispatch(waiting, { type: 'upgradeToCity', player: 0, vertex: spots[0] });
check("reaching 10 on someone else's turn does not win yet", typeof t !== 'string' && t.winner === null);
t = dispatch(t, { type: 'endTurn' });
check('still no winner on the turn in between', t.currentPlayerIndex === 1 && t.winner === null);
t = dispatch({ ...t, dice: { die1: 3, die2: 2, total: 5, isRobber: false } }, { type: 'endTurn' });
check('they win the moment their turn starts', t.currentPlayerIndex === 2 && t.winner === 2);
check('the win is logged once', t.log.filter(l => l.text.includes('wins')).length === 1);

// --- Bank short of a card.
const hex = DEFAULT_BOARD.tiles.findIndex((terrain, h) => TILE_TO_RESOURCE[terrain] === 'brick' && DEFAULT_BOARD.numbers[h] !== null);
const number = DEFAULT_BOARD.numbers[hex];
const [a, , c] = HEX_TO_VERTICES[hex];
const only = v => VERTEX_TO_HEXES[v].filter(h => TILE_TO_RESOURCE[DEFAULT_BOARD.tiles[h]] === 'brick' && DEFAULT_BOARD.numbers[h] === number).length;
const short = left => collectResources({ ...position({ 0: { settlements: at([a]) }, 1: { settlements: at([c]) } }), bank: { brick: left, wood: 19, ore: 19, wheat: 19, sheep: 19 } }, number);
check('fixture: one brick each', only(a) === 1 && only(c) === 1);
const none = short(1);
check('two players owed, one card left: nobody gets it', none.players[0].resources.brick === 0 && none.players[1].resources.brick === 0 && none.bank.brick === 1);
check('the log says why', none.log.at(-1).text.includes('brick') && none.log.at(-1).text.includes('bank'));
const enough = short(2);
check('enough for everyone: everyone is paid', enough.players[0].resources.brick === 1 && enough.players[1].resources.brick === 1 && enough.bank.brick === 0);
const lone = collectResources({ ...position({ 0: { cities: at([a]) } }), bank: { brick: 1, wood: 19, ore: 19, wheat: 19, sheep: 19 } }, number);
check('only one player owed: they take what is left', lone.players[0].resources.brick === 1 && lone.bank.brick === 0);
check('other cards are still paid out', (() => {
  const s = collectResources({ ...position({ 0: { settlements: at([a]) }, 1: { settlements: at([c]) } }), robberHex: null, bank: { brick: 0, wood: 19, ore: 19, wheat: 19, sheep: 19 } }, number);
  const owed = [a, c].flatMap(v => VERTEX_TO_HEXES[v]).filter(h => DEFAULT_BOARD.numbers[h] === number && !['brick', undefined].includes(TILE_TO_RESOURCE[DEFAULT_BOARD.tiles[h]])).length;
  return s.players.reduce((n, p) => n + Object.values(p.resources).reduce((x, y) => x + y, 0), 0) === owed;
})());

// Games saved before this rule was fixed must still open exactly as played.
const oldState = collectResources({ ...position({ 0: { settlements: at([a]) }, 1: { settlements: at([c]) } }), rules: 1, bank: { brick: 1, wood: 19, ore: 19, wheat: 19, sheep: 19 } }, number);
check('a game from before keeps the old payout', oldState.players[0].resources.brick === 1 && oldState.players[1].resources.brick === 0);
const fresh = newGame({ seed: 4, board: DEFAULT_BOARD });
check('new games use the current rules', fresh.state.rules === 2 && fresh.options.rules === 2);
const file = JSON.parse(exportGame(fresh, 'x'));
check('the file records the rules', file.options.rules === 2 && importGame(JSON.stringify(file)).game.state.rules === 2);
delete file.options.rules;
check('a file without them is an old game', importGame(JSON.stringify(file)).game.state.rules === 1);
file.options.rules = 'x';
check('nonsense rules are refused', typeof importGame(JSON.stringify(file)) === 'string');
check('the library keeps them too', parseLibrary(serializeLibrary([{ id: 'a', name: 'n', game: fresh }], 'a')).games[0].game.state.rules === 2);

// --- Position editor.
const hand = (s, player, resources) => handProblem(s, player, { brick: 0, wood: 0, ore: 0, wheat: 0, sheep: 0, ...resources });
const some = position({ 1: { resources: { brick: 12, wood: 0, ore: 0, wheat: 0, sheep: 0 } } });
check('a hand the cards allow is fine', hand(some, 0, { brick: 7 }) === null);
check('more cards than exist is refused, with the number left', /brick/.test(hand(some, 0, { brick: 8 })) && /7/.test(hand(some, 0, { brick: 8 })));
check("the player's own old hand does not count against them", hand(some, 1, { brick: 19 }) === null);
let ed = createGame({ seed: 1 });
ed = dispatch(ed, { type: 'sandbox', edit: { op: 'setBuilding', vertex: spots[0], player: 2, kind: 'city' } });
check('points show while editing, before resuming', ed.players[2].victoryPoints === 2 && ed.winner === null);
ed = dispatch(ed, { type: 'sandbox', edit: { op: 'setBuilding', vertex: spots[0], player: null, kind: null } });
check('and go away with the piece', ed.players[2].victoryPoints === 0);

// Typed hands are kept without an Apply press: only what changed is recorded.
const hand1 = { brick: 12, wood: 0, ore: 0, wheat: 0, sheep: 0 };
check('no typing, nothing to record', isDeepStrictEqual(draftEdits(some, 1, {}), []));
check('typing the same numbers records nothing', isDeepStrictEqual(draftEdits(some, 1, { hand: hand1, knights: 0, dev: { knight: 0 } }), []));
check('a changed hand, cards and knights are each recorded once', isDeepStrictEqual(
  draftEdits(some, 1, { hand: { ...hand1, ore: 2 }, dev: { knight: 2 }, knights: 3 }),
  [{ op: 'setHand', player: 1, resources: { ...hand1, ore: 2 } }, { op: 'setDevCards', player: 1, counts: { knight: 2 } }, { op: 'setKnights', player: 1, count: 3 }]));

// --- Undo.
let g = newGame({ seed: 9, board: DEFAULT_BOARD });
check('nothing to undo in a fresh game', undo(g) === null);
const g1 = applyAction(g, { type: 'placeSettlement', player: 0, vertex: spots[0] });
const g2 = applyAction(g1, { type: 'placeRoad', player: 0, edge: EDGES.findIndex(e => e.includes(spots[0])) });
check('undo takes back the last move only', isDeepStrictEqual(undo(g2), g1));
check('undo twice', isDeepStrictEqual(undo(undo(g2)), g));
const real = playGame({ seed: 7, board: DEFAULT_BOARD });
check('undo a win: the game is on again', real.state.winner !== null && undo(real).state.winner === null);
const line = whatIf(real, 40);
check('undo stops where a what-if line begins', undo(line, 41) === null);
const rolledBack = undo(applyAction(real.actions.slice(0, 16).reduce(applyAction, newGame(real.options)), { type: 'roll' }));
check('rolling again after undo gives the same roll', isDeepStrictEqual(applyAction(rolledBack, { type: 'roll' }).state.dice, applyAction(real.actions.slice(0, 16).reduce(applyAction, newGame(real.options)), { type: 'roll' }).state.dice));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
