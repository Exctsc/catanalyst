// Bugs found by playtesting the live site on 2026-12-24.
import { isDeepStrictEqual } from 'node:util';
import { createGame, RULES, COLOURS } from '../src/game/gameState.js';
import { dispatch, newGame, applyAction, undo, replayStops, leftEditing } from '../src/game/engine.js';
import { collectResources } from '../src/game/gameActions.js';
import { sandboxEdit, handProblem, devProblem, editProblem, draftEdits, clickEdit, positionWarnings } from '../src/game/sandbox.js';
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
// A game saved before this rule ended when anyone reached 10, and must keep its winner.
t = dispatch({ ...waiting, rules: 1 }, { type: 'upgradeToCity', player: 0, vertex: spots[0] });
check('an old game still ends the moment anyone has 10', t.winner === 2 && t.log.at(-1).text.includes('Player 3 wins'));
const both = { ...waiting, rules: 1, players: waiting.players.map((p, i) => (i === 0 || i === 2 ? { ...p, devCards: vpCards(8), cities: [] } : p)) };
t = dispatch({ ...both, players: both.players.map((p, i) => (i === 2 ? { ...p, devCards: vpCards(10) } : p)) }, { type: 'upgradeToCity', player: 0, vertex: spots[0] });
check('in an old game the player to move comes first', t.winner === 0);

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
check('new games use the current rules', fresh.state.rules === RULES && fresh.options.rules === RULES);
const file = JSON.parse(exportGame(fresh, 'x'));
check('the file records the rules', file.options.rules === RULES && importGame(JSON.stringify(file)).game.state.rules === RULES);
delete file.options.rules;
check('a file without them is an old game', importGame(JSON.stringify(file)).game.state.rules === 1);
file.options.rules = 'x';
check('nonsense rules are refused', typeof importGame(JSON.stringify(file)) === 'string');
check('the library keeps them too', parseLibrary(serializeLibrary([{ id: 'a', name: 'n', game: fresh }], 'a')).games[0].game.state.rules === RULES);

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
// Taking back "Done" has to put you back in the editor: the edits are still there but not settled.
const editing = [{ op: 'setHand', player: 0, resources: { brick: 0, wood: 0, ore: 12, wheat: 0, sheep: 0 } }, { op: 'resume' }]
  .reduce((g, edit) => applyAction(g, { type: 'sandbox', edit }), playGame({ seed: 12 }, 40));
check('a finished edit is not editing', !leftEditing(editing.actions) && !leftEditing([]) && !leftEditing([{ type: 'roll' }]));
check('undoing Done is editing again, with the edits kept', leftEditing(undo(editing).actions) && undo(editing).state.players[0].resources.ore === 12);
check('undoing the edit too is not editing', !leftEditing(undo(undo(editing)).actions));
const rolledBack = undo(applyAction(real.actions.slice(0, 16).reduce(applyAction, newGame(real.options)), { type: 'roll' }));
check('rolling again after undo gives the same roll', isDeepStrictEqual(applyAction(rolledBack, { type: 'roll' }).state.dice, applyAction(real.actions.slice(0, 16).reduce(applyAction, newGame(real.options)), { type: 'roll' }).state.dice));

// --- replay treats one visit to the editor as one step
{
  const edit = op => ({ type: 'sandbox', edit: { op } });
  const moves = [{ type: 'roll' }, edit('setRoad'), edit('setHand'), edit('resume'), { type: 'endTurn' }, edit('setHand'), edit('resume'), edit('setTurn'), edit('resume'), { type: 'roll' }, edit('setRoad')];
  check('replay stops: an edit is one step', isDeepStrictEqual(replayStops(moves), [0, 1, 4, 5, 7, 9, 10, 11]));
  check('replay stops: no edits, every action', isDeepStrictEqual(replayStops([{ type: 'roll' }, { type: 'endTurn' }]), [0, 1, 2]));
  check('replay stops: an empty game has one', isDeepStrictEqual(replayStops([]), [0]));
}

// --- players can be named, and the name is part of the game
{
  const setName = (g, name) => applyAction(g, { type: 'sandbox', edit: { op: 'setName', player: 0, name } });
  const g = setName(newGame({ seed: 1 }), '  Table four  ');
  check('a player can be named', g.state.players[0].name === 'Table four');
  check('the log uses the name', applyAction(g, { type: 'placeSettlement', player: 0, vertex: 20 }).state.log.at(-1).text.startsWith('Table four built'));
  const bad = name => typeof setName(g, name) === 'string';
  check('no name, a very long one or a non-text one is refused', bad('   ') && bad('x'.repeat(21)) && bad(7));
  check('two players cannot share a name', bad('Player 2'));
}

// --- one tool builds everything: a corner goes settlement, city, clear; an edge goes road, clear
{
  let g = newGame({ seed: 1 });
  const click = (spot, tool = 'build', player = 1) => {
    const edit = clickEdit(g.state, { player, tool }, spot);
    if (edit) g = applyAction(g, { type: 'sandbox', edit });
    const p = g.state.players[player];
    return `${p.settlements.length} ${p.cities.length} ${p.roads.length}`;
  };
  check('build tool: settlement, city, clear', isDeepStrictEqual([1, 2, 3, 4].map(() => click({ vertex: 9 })), ['1 0 0', '0 1 0', '0 0 0', '1 0 0']));
  check('build tool: road, clear, road', isDeepStrictEqual([1, 2, 3].map(() => click({ edge: 4 })), ['1 0 1', '1 0 0', '1 0 1']));
  click({ vertex: 9 }, 'build', 2);
  check('build tool: taking over another player\'s corner starts at a settlement', g.state.players[2].settlements.length === 1 && g.state.players[1].settlements.length === 0);
  check('remove tool clears any player\'s piece', click({ edge: 4 }, 'remove', 3) && g.state.players[1].roads.length === 0);
  check('robber tool moves the robber and ignores corners', clickEdit(g.state, { player: 0, tool: 'robber' }, { hex: 3 }).op === 'setRobber' && clickEdit(g.state, { player: 0, tool: 'robber' }, { vertex: 3 }) === null);
  check('build tool leaves the robber alone', clickEdit(g.state, { player: 0, tool: 'build' }, { hex: 3 }) === null);
}

// --- the dev cards add up to the 25 in the box
{
  const edit = (g, e) => applyAction(g, { type: 'sandbox', edit: e });
  const fresh = newGame({ seed: 1 }), knights = g => g.state.devCardDeck.filter(c => c === 'knight').length;
  let g = edit(fresh, { op: 'setKnights', player: 0, count: 3 });
  check('played knights leave the pile', g.state.devCardDeck.length === 22 && knights(g) === 11);
  g = edit(g, { op: 'setDevCards', player: 1, counts: { knight: 2, monopoly: 1 } });
  check('so do cards in a hand', g.state.devCardDeck.length === 19 && knights(g) === 9);
  g = edit(edit(g, { op: 'setKnights', player: 0, count: 1 }), { op: 'setDevCards', player: 1, counts: {} });
  check('taking them away puts them back', g.state.devCardDeck.length === 24 && knights(g) === 13);
  g = edit(edit(fresh, { op: 'setDevCards', player: 0, counts: { knight: 30 } }), { op: 'setDevCards', player: 0, counts: {} });
  check('the pile never grows past the 25', g.state.devCardDeck.length === 25 && knights(g) === 14);
  const old = edit(newGame({ seed: 1, rules: 1 }), { op: 'setKnights', player: 0, count: 3 });
  check('an old game keeps the pile it was played with', old.state.devCardDeck.length === 25);
  const s = edit(edit(fresh, { op: 'setKnights', player: 1, count: 5 }), { op: 'setDevCards', player: 2, counts: { knight: 4, monopoly: 2 } }).state;
  check('the editor refuses more knights than are left', /^Only 5 /.test(devProblem(s, 0, { knight: 4 }, 2)) && devProblem(s, 0, { knight: 3 }, 2) === null);
  check('and more of any other card', /^Only 0 /.test(devProblem(s, 0, { monopoly: 1 }, 0)) && devProblem(s, 2, { knight: 4, monopoly: 2 }, 0) === null);
}

{
  const g = applyAction(newGame({ seed: 1 }), { type: 'sandbox', edit: { op: 'setKnights', player: 0, count: 10 } }).state;
  const none = { brick: 0, wood: 0, ore: 0, wheat: 0, sheep: 0 };
  check('refused: a hand, a dev card or played knights the box does not have', [
    [{ op: 'setHand', player: 1, resources: { ...none, ore: 20 } }], [{ op: 'setDevCards', player: 1, counts: { knight: 5 } }],
    [{ op: 'setKnights', player: 1, count: 5 }], [{ op: 'setDevCards', player: 0, counts: { knight: 5 } }],
    [{ op: 'setName', player: 1, name: 'A' }, { op: 'setDevCards', player: 1, counts: { knight: 2 } }, { op: 'setKnights', player: 1, count: 3 }],
  ].every(edits => typeof editProblem(g, edits) === 'string'));
  check('fine: what is left of them, and edits with no cards in them', [
    [{ op: 'setHand', player: 1, resources: { ...none, ore: 19 } }, { op: 'setDevCards', player: 1, counts: { knight: 4 } }],
    [{ op: 'setKnights', player: 0, count: 14 }], [{ op: 'setBuilding', vertex: 3, player: 0, kind: 'city' }, { op: 'resume' }],
  ].every(edits => editProblem(g, edits) === null));
}

// --- a position nobody could reach is pointed out, not refused
{
  const e = 0, [a, b] = EDGES[e];
  const put = (...edits) => edits.reduce((g, edit) => applyAction(g, { type: 'sandbox', edit }), newGame({ seed: 1 })).state;
  const house = (vertex, player = 0, kind = 'settlement') => ({ op: 'setBuilding', vertex, player, kind }), road = (edge, player = 0) => ({ op: 'setRoad', edge, player });
  const marks = s => positionWarnings(s).flatMap(w => w.marks);
  check('nothing to say about an empty board', positionWarnings(put()).length === 0);
  check('or a settlement with its road', positionWarnings(put(house(a), road(e))).length === 0);
  let s = put(house(a), house(b, 1, 'city'));
  check('two buildings next to each other, whoever owns them', positionWarnings(s).length === 1 && isDeepStrictEqual(marks(s).map(m => m.vertex).sort((x, y) => x - y), [a, b].sort((x, y) => x - y)));
  s = put(road(e));
  check('a road on its own', positionWarnings(s).length === 1 && isDeepStrictEqual(marks(s), [{ edge: e }]));
  check("another player's settlement does not hold it up", positionWarnings(put(road(e), house(a, 1))).length === 1);
  const next = EDGES.findIndex((ends, i) => i !== e && ends.includes(b));
  check('a road reached through another road is fine', positionWarnings(put(house(a), road(e), road(next))).length === 0);
  s = put(...spots.slice(0, 6).map(v => house(v)));
  check('more settlements than there are', positionWarnings(s).length === 1 && positionWarnings(s)[0].text.includes('5'));
  check('real games never set it off', [1, 2, 3].every(seed => positionWarnings(playGame({ seed }).state).length === 0));
}

// Colours are swapped, never shared.
{
  const g = applyAction(newGame({ seed: 1 }), { type: 'sandbox', edit: { op: 'setColour', player: 0, colour: COLOURS[2] } });
  check('a player takes a colour and its owner gets the old one', g.state?.players.map(p => COLOURS.indexOf(p.colour)).join() === '2,1,0,3');
  check('only the four colours', typeof applyAction(newGame({ seed: 1 }), { type: 'sandbox', edit: { op: 'setColour', player: 0, colour: 'url(x)' } }) === 'string');
}

// A position can be put at the turn it was.
{
  const set = extra => applyAction(newGame({ seed: 1 }), { type: 'sandbox', edit: { op: 'setTurn', player: 1, rolled: false, ...extra } });
  check('the turn number can be set', set({ turn: 35 }).state?.turn === 35 && set({ turn: 35 }).state.currentPlayerIndex === 1);
  check('and stays as it was if it is not', set({}).state?.turn === newGame({ seed: 1 }).state.turn);
  check('only a sensible one', [0, -3, 2.5, 1000, '7'].every(turn => typeof set({ turn }) === 'string'));
}

// A position set up from nothing does not start its log by asking for a settlement.
{
  const edit = (g, op) => applyAction(g, { type: 'sandbox', edit: op });
  const set = edit(edit(newGame({ seed: 1 }), { op: 'setTurn', player: 2, rolled: true, turn: 15 }), { op: 'resume' });
  check('a position set up by hand says so in the log', set.state.log[0].text === 'Position set up by hand' && set.state.log.length === 2 && set.state.log.every((l, i) => l.id === i));
  check('and which turn it is', set.state.log[1].text === 'Position edited: Player 3 to act on turn 15');
  check('a game under way keeps the start of its log', edit(set, { op: 'resume' }).state.log[0].text === 'Position set up by hand' && newGame({ seed: 1 }).state.log[0].text.startsWith('Setup:'));
}

// Setting only the turn number does not hand back the turn's one dev card.
{
  const g = newGame({ seed: 1 }), used = { ...g.state, phase: 'play', setup: null, devCardPlayedThisTurn: true, dice: { die1: 3, die2: 4, total: 7 } };
  const set = edit => sandboxEdit(used, { op: 'setTurn', ...edit });
  check('another turn number: the dev card stays played', set({ player: 0, rolled: true, turn: 9 }).devCardPlayedThisTurn === true);
  check('another player, or before the roll: a fresh turn', !set({ player: 1, rolled: true, turn: 9 }).devCardPlayedThisTurn && !set({ player: 0, rolled: false, turn: 9 }).devCardPlayedThisTurn && !set({ player: 0, rolled: true }).devCardPlayedThisTurn);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
