// The 1v1 ranked format: two players, 15 points, a hand of 9 is safe, no trades between players,
// and the robber leaves alone whoever still has only their starting points.
import { newGame, dispatch, applyAction, replay } from '../src/game/engine.js';
import { FORMATS, formatOf } from '../src/game/format.js';
import { robberHexes, withPublicVP } from '../src/game/gameActions.js';
import { HEX_TO_VERTICES, DEFAULT_BOARD } from '../src/game/gameRules.js';
import { exportGame, importGame, rebuildGame } from '../src/game/saveFile.js';
import { encodeShare, decodeShare } from '../src/game/shareLink.js';
import { bestWin, missedWins } from '../src/game/winline.js';
import { keyMoments, worthALook, canGetUnder } from '../src/game/moments.js';
import { logRow } from '../src/game/logWords.js';
import { createRoom, hostReceive, guestReceive, emptyView } from '../src/game/online.js';
import { pieceEdits } from '../src/game/pieceImage.js';
import { COLOURS } from '../src/game/gameState.js';
import { oracle } from './win-oracle.mjs';
import { playGame } from './bot.mjs';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  if (!cond) console.log(`FAIL: ${name}`);
}

const EMPTY = { brick: 0, wood: 0, ore: 0, wheat: 0, sheep: 0 };
const at = intersectionIndex => ({ intersectionIndex }), road = edgeIndex => ({ edgeIndex });
const duel = newGame({ seed: 5, format: 'duel' }).state, four = newGame({ seed: 5 }).state;
// The play phase of a format, with these changes to its players.
const play = (state, ...changes) => withPublicVP({ ...state, phase: 'play', setup: null, dice: { die1: 3, die2: 5, total: 8, isRobber: false }, players: state.players.map((p, i) => ({ ...p, ...changes[i] })) });
const run = (state, ...actions) => actions.reduce((s, a) => (typeof s === 'string' ? s : dispatch(s, a)), state);

// --- the format itself
check('two players, with names and colours of their own', duel.players.length === 2 && duel.players[0].colour !== duel.players[1].colour);
check('a game without a format is the four player game it always was', four.players.length === 4 && formatOf(four) === FORMATS.four && !('format' in newGame({ seed: 5 }).options));
check('15 points, 9 cards, no trades between players', formatOf(duel).points === 15 && formatOf(duel).hand === 9 && !formatOf(duel).trades);

// --- setting up: first, second, second, first
{
  const order = [];
  let s = duel;
  for (const [vertex, edge] of [[0, null], [20, null], [40, null], [50, null]]) {
    order.push(s.currentPlayerIndex);
    s = dispatch(s, { type: 'placeSettlement', player: s.currentPlayerIndex, vertex });
    if (typeof s === 'string') { console.log(s); break; }
    const next = Array.from({ length: 72 }, (_, e) => dispatch(s, { type: 'placeRoad', player: s.currentPlayerIndex, edge: e })).find(r => typeof r !== 'string');
    s = next; void edge;
  }
  check('they settle first, second, second, first', order.join() === '0,1,1,0');
  check('then the first player rolls', s.phase === 'play' && s.currentPlayerIndex === 0 && s.players.every(p => p.settlements.length === 2 && p.roads.length === 2));
  check('and the turn goes back and forth', run(s, { type: 'roll' }).dice !== null && [0, 1, 0].join() === (() => { const seen = []; let x = { ...s }; for (let i = 0; i < 3; i++) { seen.push(x.currentPlayerIndex); x = dispatch({ ...x, dice: { die1: 1, die2: 1, total: 2 }, robber: null }, { type: 'endTurn' }); } return seen; })().join());
}

// --- winning at 15
{
  const cities = [0, 2, 4, 20].map(at), spots = [40, 42, 44, 46].map(at); // 12 points
  const rich = { ...EMPTY, ore: 3, wheat: 2 };
  const twelve = play(duel, { cities, settlements: spots, resources: rich, roads: [] });
  check('ten points do not win', run({ ...twelve, players: twelve.players.map((p, i) => (i ? p : { ...p, cities: cities.slice(0, 3) })) }, { type: 'bankTrade', player: 0, give: 'ore', receive: 'wood' })?.winner !== 0
    && dispatch({ ...twelve, players: twelve.players.map((p, i) => (i ? p : { ...p, cities: cities.slice(0, 2) })) }, { type: 'upgradeToCity', player: 0, vertex: 40 }).winner === null);
  const fourteen = play(duel, { cities: [0, 2, 4].map(at), settlements: [40, 42, 44, 46].map(at), resources: rich, roads: [], devCards: [...Array(4)].map(() => ({ type: 'victoryPoint', newlyBought: false })) }); // 6 + 4 + 4
  const won = dispatch(fourteen, { type: 'upgradeToCity', player: 0, vertex: 40 });
  check('fifteen points do, hidden cards counted', won.winner === 0);
  check('and the log says how many it took', won.log.at(-1).text.includes('wins with 15 victory points') && logRow(won.log.at(-1).text)?.kind === logRow('🏆 Player 1 wins with 10 victory points!').kind);
  check('the win search looks for fifteen', bestWin(fourteen)?.odds === 1 && bestWin(fourteen).line.some(a => a.type === 'upgradeToCity') && oracle(fourteen) === true);
  const nine = play(duel, { cities: [0, 2].map(at), settlements: [40, 42, 44, 46].map(at), resources: rich, roads: [], devCards: [{ type: 'victoryPoint', newlyBought: false }] });
  check('and calls no tenth point a win', bestWin(nine) === null && oracle(nine) === false);
  check('which it is with four players', bestWin({ ...nine, format: undefined })?.odds === 1);
}

// --- a seven: ten cards are too many, nine are not
{
  const hands = n => ({ settlements: [at(0), at(2), at(4)], resources: { ...EMPTY, brick: n } });
  const seven = state => dispatch({ ...state, dice: null, diceMode: 'scripted', diceQueue: [{ total: 7 }] }, { type: 'roll' });
  check('nine cards are safe', seven(play(duel, hands(9), hands(8))).robber.stage === 'move');
  const ten = seven(play(duel, hands(10), hands(11)));
  check('ten or more lose half, rounded down', ten.robber.stage === 'discard' && ten.robber.required[0] === 5 && ten.robber.required[1] === 5);
  check('with four players eight still do', seven(play(four, hands(8))).robber.stage === 'discard');
  const s = play(duel, { ...hands(9) });
  check('nine cards need no getting under', canGetUnder(s, 0));
  check('nor does a hand of nine count as a moment', worthALook([{ index: 0, player: 0, kinds: [{ kind: 'discard', held: 9 }] }], [s]).length === 0 && worthALook([{ index: 0, player: 0, kinds: [{ kind: 'discard', held: 8 }] }], [play(four, { settlements: [at(0)], resources: { ...EMPTY, brick: 4, wood: 4 } })]).length === 1);
}

// --- the friendly robber
{
  const settled = [{ settlements: [at(0), at(20)] }, { settlements: [at(40), at(50)] }];
  const moving = { ...play(duel, ...settled), robber: { stage: 'move' }, robberHex: 9 };
  const touching = v => HEX_TO_VERTICES.flatMap((around, h) => (around.includes(v) ? [h] : []));
  const guarded = [...new Set([0, 20, 40, 50].flatMap(touching))];
  check('it cannot go beside a player with two points', guarded.length > 4 && guarded.filter(h => h !== 9).every(hex => /friendly robber/i.test(dispatch(moving, { type: 'moveRobber', player: 0, hex }))));
  check('and can go everywhere else', robberHexes(moving).join() === HEX_TO_VERTICES.map((_, h) => h).filter(h => h !== 9 && !guarded.includes(h)).join() && robberHexes(moving).every(hex => typeof dispatch(moving, { type: 'moveRobber', player: 0, hex }) !== 'string'));
  const third = { ...moving, players: moving.players.map((p, i) => (i ? { ...p, settlements: [at(40), at(50), at(44)], resources: { ...EMPTY, ore: 1 } } : p)) };
  const hex = touching(40).find(h => h !== 9 && !touching(0).includes(h) && !touching(20).includes(h));
  check('with a third settlement it can', dispatch(third, { type: 'moveRobber', player: 0, hex }).robber.stage === 'steal');
  const withCard = { ...moving, players: moving.players.map((p, i) => (i ? { ...p, resources: { ...EMPTY, ore: 1 }, devCards: [{ type: 'victoryPoint', newlyBought: false }] } : p)) };
  check('a hidden victory point card gives nobody away', /friendly robber/i.test(dispatch(withCard, { type: 'moveRobber', player: 0, hex })));
  const road2 = { ...third, longestRoad: 1, players: third.players.map((p, i) => (i ? { ...p, settlements: [at(40), at(50)] } : p)) };
  check('Longest Road counts: its two points can be seen', typeof dispatch(road2, { type: 'moveRobber', player: 0, hex }) !== 'string');
  check('with four players nobody is spared', robberHexes({ ...play(four, ...settled), robber: { stage: 'move' }, robberHex: 9 }).length === 18);
  const knight = dispatch({ ...moving, robber: null, players: moving.players.map((p, i) => (i ? p : { ...p, devCards: [{ type: 'knight', newlyBought: false }] })) }, { type: 'playKnight', player: 0 });
  check('a knight goes by the same rule', knight.robber.stage === 'move' && /friendly robber/i.test(dispatch(knight, { type: 'moveRobber', player: 0, hex })));
}

// --- no trades between players
check('an offer to the other player is refused', /no trad/i.test(dispatch(play(duel, { resources: { ...EMPTY, brick: 1 } }), { type: 'proposeTrade', player: 0, to: 1, give: { brick: 1 }, get: { ore: 1 } })));
check('with four players it is not', typeof dispatch(play(four, { resources: { ...EMPTY, brick: 1 } }, { resources: { ...EMPTY, ore: 1 } }), { type: 'proposeTrade', player: 0, to: 1, give: { brick: 1 }, get: { ore: 1 } }) !== 'string');

// --- whole games: played, saved, sent as a link, played online
let games = 0, sevens = 0;
const slips = [];
for (let seed = 1; seed <= 12; seed++) {
  const game = playGame({ seed, board: DEFAULT_BOARD, format: 'duel', diceMode: 'balanced' }), { states } = replay(game.options, game.actions);
  const s = game.state;
  if (s.winner !== null) games++;
  const points = p => p.victoryPoints + p.devCards.filter(c => c.type === 'victoryPoint').length;
  check(`game ${seed}: nobody has 15 before the end, and the winner has it on their own turn`, states.slice(0, -1).every(x => points(x.players[x.currentPlayerIndex]) < 15) && (s.winner === null || (points(s.players[s.winner]) >= 15 && s.winner === s.currentPlayerIndex)));
  states.forEach((x, i) => {
    if (x.robber?.stage === 'discard' && states[i - 1].dice === null) { sevens++; if (x.robber.pending.some(p => Object.values(x.players[p].resources).reduce((a, b) => a + b, 0) < 10)) slips.push(`${seed}/${i}`); }
    if (game.actions[i - 1]?.type === 'moveRobber' && states[i - 1].players.some(p => p.victoryPoints <= 2 && [...p.settlements, ...p.cities].some(b => HEX_TO_VERTICES[x.robberHex].includes(b.intersectionIndex)))) slips.push(`${seed}/${i} robber`);
  });
  const file = importGame(exportGame(game));
  check(`game ${seed} comes out of a file the same`, JSON.stringify(file.game?.state) === JSON.stringify(s) && file.game.options.format === 'duel');
  const link = await decodeShare(await encodeShare({ name: 'Duel', game }));
  check(`game ${seed} comes out of a link the same`, JSON.stringify(link.game?.state) === JSON.stringify(s));
  // Every win the search calls sure is one by the rules, and none says yes to ten points.
  if (seed <= 4) for (const player of [0, 1]) {
    const missed = missedWins(states, game.actions, player);
    for (const w of missed.wins) {
      const end = w.line.reduce((x, a) => (typeof x === 'string' || x.winner !== null ? x : dispatch(x, a)), states[w.index]);
      if (end.winner !== player || points(end.players[player]) < 15) slips.push(`${seed}: a win on turn ${w.turn} that is none`);
    }
    const lost = worthALook(keyMoments(states, game.actions), states).filter(m => m.kinds.some(k => k.kind === 'discard'));
    if (lost.some(m => m.kinds.some(k => k.kind === 'discard' && k.held <= 9))) slips.push(`${seed}: blamed for nine cards`);
  }
}
check('the bots finish most of these games', games >= 9);
check('sevens came, and no rule was broken', sevens > 0 && slips.length === 0);
if (slips.length) console.log(slips.slice(0, 8).join('\n'));

// The win search against the slow way, late in these games.
{
  let looked = 0, told = 0;
  const wrong = [];
  for (let seed = 21; seed <= 36; seed++) {
    const game = playGame({ seed, board: DEFAULT_BOARD, format: 'duel', diceMode: 'balanced' }), { states } = replay(game.options, game.actions);
    for (const s of states.filter(x => x.phase === 'play' && x.winner === null && !x.robber && x.dice !== null && x.players[x.currentPlayerIndex].victoryPoints >= 11).slice(-10)) {
      const slow = oracle(s, 1500);
      if (slow === null) continue;
      looked++;
      const quick = bestWin(s)?.odds === 1;
      if (slow) told++;
      if (quick !== slow) wrong.push(`${seed} turn ${s.turn}: ${quick} for ${slow}`);
    }
  }
  check(`the win search agrees with every way tried by hand (${looked} positions, ${told} wins)`, looked >= 30 && told >= 5 && wrong.length === 0);
  if (wrong.length) console.log(wrong.slice(0, 5).join('\n'));
}

// A picture of a 1v1 game: any two of the four colours, whoever goes first.
{
  const pieces = { roads: [{ edge: 0, player: 3 }], buildings: [{ vertex: 0, player: 3, city: false }, { vertex: 20, player: 0, city: true }] };
  for (const order of [[3, 0], [0, 3], [3, 1], [0, 1]]) {
    const edits = pieceEdits({ roads: pieces.roads.filter(r => order.includes(r.player)), buildings: pieces.buildings.filter(b => order.includes(b.player)) }, order);
    const game = edits.reduce((g, edit) => (typeof g === 'string' ? g : applyAction(g, { type: 'sandbox', edit })), newGame({ seed: 1, format: 'duel' }));
    const colours = order.map(c => COLOURS[c]);
    check(`the colours ${order} sit down in that order, with their own pieces`, typeof game !== 'string' && game.state.players.map(p => p.colour).join() === colours.join()
      && (!order.includes(3) || game.state.players[order.indexOf(3)].settlements[0]?.intersectionIndex === 0) && (!order.includes(0) || game.state.players[order.indexOf(0)].cities[0]?.intersectionIndex === 20));
  }
  check('but no colour that is not one of the four', typeof applyAction(newGame({ seed: 1, format: 'duel' }), { type: 'sandbox', edit: { op: 'setColour', player: 0, colour: '#fff' } }) === 'string');
}

// Another version of the site may know formats this one does not.
check('an unknown format is refused, not played by other rules', /format/i.test(rebuildGame({ seed: 1, board: duel.board, format: 'chess' }, [])) && /format/i.test(rebuildGame({ seed: 1, board: duel.board, format: 'constructor' }, [])));
{
  const room = createRoom(applyAction(newGame({ seed: 3, format: 'duel' }), { type: 'placeSettlement', player: 0, vertex: 0 }));
  const { out } = hostReceive(room, 'g1', { t: 'hello', name: 'A' });
  const view = guestReceive(emptyView(), out[0].msg);
  check('a guest online plays by the same format', room.seats.length === 2 && view.game?.state.players.length === 2 && formatOf(view.game.state).points === 15);
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
