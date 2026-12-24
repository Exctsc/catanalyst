// Every win a player had in their hands in one turn, however many builds it takes.
// Checked against a slow search that knows nothing but the rules: it presses every button.
import { newGame, applyAction, dispatch, replay } from '../src/game/engine.js';
import { bestWin, missedWins, lastCall } from '../src/game/winline.js';
import { vpCardCount } from '../src/game/gameActions.js';
import { EDGES, VERTICES, VERTEX_ADJACENCY } from '../src/game/gameRules.js';
import { playGame, chooseAction } from './bot.mjs';
import { oracle } from './win-oracle.mjs';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}
const run = (game, actions) => actions.reduce((g, a) => { const n = applyAction(g, a); if (typeof n === 'string') throw new Error(`${a.type}: ${n}`); return n; }, game);
const edit = e => ({ type: 'sandbox', edit: e });
const hand = (n = {}) => ({ brick: 0, wood: 0, ore: 0, wheat: 0, sheep: 0, ...n });
const place = (player, vertex, kind = 'settlement') => edit({ op: 'setBuilding', player, vertex, kind });
const road = (player, a, b) => edit({ op: 'setRoad', player, edge: EDGES.findIndex(e => e.includes(a) && e.includes(b)) });
const give = (player, resources) => edit({ op: 'setHand', player, resources: hand(resources) });
const dev = (player, counts) => edit({ op: 'setDevCards', player, counts });
const position = (rolled, ...edits) => run(newGame({ seed: 4 }), [...edits, edit({ op: 'setTurn', player: 0, rolled }), edit({ op: 'resume' })]).state;
const kinds = win => win.line.map(a => a.type).join();
const wins = (state, line) => { const end = line.reduce((s, a) => (typeof s === 'string' ? s : dispatch(s, a)), state); return typeof end !== 'string' && end.winner === state.currentPlayerIndex; };

// Four spots along the left of the board that keep their distance, and a road to a fifth.
const far = []; // corners no two of which are neighbours
for (let v = 0; v < VERTICES.length; v++) if (!far.some(f => VERTEX_ADJACENCY[f].includes(v))) far.push(v);
const eight = [place(0, far[0], 'city'), place(0, far[1], 'city'), place(0, far[2], 'city'), place(0, far[3]), place(0, far[4])]; // 6 + 2
const next = VERTEX_ADJACENCY[far[5]][0];
const spot = road(0, far[5], next); // a road that ends on a free corner

{
  const s = position(true, ...eight, spot, give(0, { ore: 3, wheat: 3, brick: 1, wood: 1, sheep: 1 }));
  const win = bestWin(s);
  check('eight points, a city and a settlement in hand: both together win', win?.odds === 1 && win.line.length === 2 && wins(s, win.line));
  check('one of the two is not enough', bestWin(position(true, ...eight, spot, give(0, { ore: 3, wheat: 2, brick: 1, wood: 1, sheep: 1 }))) === null);
}
{
  const s = position(true, ...eight, spot, give(0, { ore: 7, wheat: 3, sheep: 1 }));
  check('an ore too few for the trades: a city, and then only the luck of a dev card', bestWin(s).odds < 0.5 && kinds(bestWin(s)) === 'upgradeToCity,buyDevCard');
  const t = position(true, ...eight, spot, give(0, { ore: 11, wheat: 3, sheep: 1 })), win = bestWin(t);
  check('two trades, then a city and a settlement', win?.odds === 1 && win.line.filter(a => a.type === 'bankTrade').length === 2 && win.line.length === 4 && wins(t, win.line));
}
{
  const s = position(true, ...eight, spot, give(0, { ore: 3, wheat: 3, sheep: 1 }), dev(0, { yearOfPlenty: 1 })), win = bestWin(s);
  check('Year of Plenty brings the last two', win?.odds === 1 && kinds(win).startsWith('playYearOfPlenty') && wins(s, win.line));
  const m = position(true, ...eight, spot, give(0, { ore: 3, wheat: 3, sheep: 1, wood: 1 }), give(1, { brick: 1 }), dev(0, { monopoly: 1 })), w = bestWin(m);
  check('Monopoly does too, but only for a player who counted the cards', w?.odds === 1 && w.counted?.resource === 'brick' && w.counted.n === 1 && wins(m, w.line));
  check('no Monopoly line is called a counted one if it is not needed', bestWin(position(true, ...eight, spot, give(0, { ore: 3, wheat: 3, sheep: 1, wood: 1, brick: 1 }), dev(0, { monopoly: 1 }))).counted === undefined);
}
{
  const knights = [edit({ op: 'setKnights', player: 0, count: 2 }), dev(0, { knight: 1 })];
  const before = position(false, ...eight, ...knights), win = bestWin(before);
  check('a knight for Largest Army wins before the roll', win?.odds === 1 && kinds(win) === 'playKnight');
  const seven = [place(0, far[0], 'city'), place(0, far[1], 'city'), place(0, far[2], 'city'), place(0, far[3])];
  const s = position(true, ...seven, ...knights, give(0, { ore: 3, wheat: 2 })), w = bestWin(s);
  check('a knight and then a city', w?.odds === 1 && kinds(w).startsWith('playKnight,moveRobber') && kinds(w).endsWith('upgradeToCity') && wins(s, w.line));
  check('before the roll there is no city to build yet', bestWin(position(false, ...seven, ...knights, give(0, { ore: 3, wheat: 2 }))) === null);
  // One ore short: the robbed player holds an ore and three sheep.
  const luck = position(true, ...seven, ...knights, give(0, { ore: 2, wheat: 2 }), place(1, far[8]), give(1, { ore: 1, sheep: 3 })), l = bestWin(luck);
  check('a card that must be the right one is no sure win: one in four', l?.odds === 0.25 && l.gamble.kind === 'steal' && l.gamble.victim === 1 && l.gamble.cards.join() === 'ore' && l.gamble.good / l.gamble.of === 0.25);
  check('unless it is all they hold', bestWin(position(true, ...seven, ...knights, give(0, { ore: 2, wheat: 2 }), place(1, far[8]), give(1, { ore: 4 })))?.odds === 1);
}
{
  const nine = [...eight, place(0, far[6])];
  const s = position(true, ...nine, give(0, { ore: 1, wheat: 1, sheep: 1 })), win = bestWin(s);
  const left = [...s.devCardDeck, ...s.players.slice(1).flatMap(p => p.devCards.map(c => c.type))], points = left.filter(t => t === 'victoryPoint').length;
  check(`a dev card is a chance, not a win: ${points} in ${left.length}`, win?.gamble.kind === 'card' && win.gamble.n === 1 && Math.abs(win.odds - points / left.length) < 1e-9);
  check('and it says what that card was', win.was === (s.devCardDeck.at(-1) === 'victoryPoint'));
  const two = bestWin(position(true, ...nine, give(0, { ore: 2, wheat: 2, sheep: 2 })));
  const none = (left.length - points) / left.length * (left.length - points - 1) / (left.length - 1);
  check('two cards, two chances', two.gamble.n === 2 && Math.abs(two.odds - (1 - none)) < 1e-9);
  // Everyone can count: when the only cards not seen yet are victory points, there is no luck in buying one.
  const counted = position(true, ...nine, give(0, { ore: 1, wheat: 1, sheep: 1 })), known = { ...counted, devCardDeck: ['victoryPoint', 'victoryPoint'], players: counted.players.map(p => ({ ...p, devCards: [] })) };
  check('a dev card that can only be a victory point is a sure win', bestWin(known)?.odds === 1 && wins(known, bestWin(known).line) && oracle(known) === true);
  const rich = { ...known, players: known.players.map((p, i) => (i ? p : { ...p, resources: { ...p.resources, ore: 2, wheat: 2, sheep: 2 } })) };
  check('and with cards for two, it buys the one it takes', kinds(bestWin(rich)) === 'buyDevCard');
  const held = { ...known, players: known.players.map((p, i) => (i === 2 ? { ...p, devCards: [{ type: 'knight', newlyBought: false }] } : p)) };
  check('but not while someone else holds a card nobody has seen', bestWin(held)?.odds < 1 && oracle(held) === false);
  check('nothing in hand, nothing to say', bestWin(position(true, ...nine)) === null);
}
{
  // A seven with ten cards in hand: keep the five a city takes, and it is the tenth point.
  const nine = [...eight, place(0, far[6])], seven = run(newGame({ seed: 4, diceMode: 'scripted', diceQueue: [{ total: 7 }] }), [...nine, give(0, { ore: 4, wheat: 3, sheep: 3 }), edit({ op: 'setTurn', player: 0, rolled: false }), edit({ op: 'resume' }), { type: 'roll' }]).state;
  const win = bestWin(seven);
  check('a win that depends on what to throw away', win?.odds === 1 && win.line[0].type === 'discard' && win.line[0].cards.sheep === 3 && wins(seven, win.line));
}
{
  const s = position(true, ...eight, spot, give(0, { ore: 9, wheat: 9, sheep: 9, brick: 9, wood: 9 }));
  const s2 = { ...s, players: s.players.map((p, i) => (i ? p : { ...p, settlements: [], cities: p.cities })) };
  check('too much to look through: it says it is not sure', bestWin(s2, { limit: 3 })?.odds === null);
}

// Two a longer sweep once found: a card played after the robber of a seven has moved.
{
  const at = (seed, diceMode, i) => { const g = playGame({ seed, diceMode }); return replay(g.options, g.actions).states[i]; };
  const seven = at(1001, 'random', 387), win = bestWin(seven);
  check('robber first, then Road Building', win.odds === 1 && wins(seven, win.line) && kinds(win).includes('playRoadBuilding'));
  const eight = at(1038, 'balanced', 766);
  check('a discard, and only real luck after it', bestWin(eight) === null && bestWin(eight, { real: true })?.odds === 1);
  // Every dev card nobody has seen is a victory point: some stolen cards build the last house, the others buy the last card.
  const counted = at(6675, 'random', 1045), sureOne = bestWin(counted);
  check('the robber, when the dev cards left are all victory points', oracle(counted) === true && sureOne?.odds === 1 && wins(counted, sureOne.line) && sureOne.counted.cards === 5);
}

// Whole games and random hands, against the slow search.
const points = s => { const p = s.players[s.currentPlayerIndex]; return p.victoryPoints + vpCardCount(p); };
let looked = 0, skipped = 0, found = 0, two = 0, most = 0;
const wrong = [];
const compare = (s, name) => {
  const slow = oracle(s, 2500);
  if (slow === null) { skipped++; return; }
  looked++;
  const win = bestWin(s);
  if (win?.odds === 1) {
    found++;
    const builds = win.line.filter(a => ['placeRoad', 'placeSettlement', 'upgradeToCity', 'playKnight'].includes(a.type)).length;
    if (builds > 1) two++;
    most = Math.max(most, builds);
    if (win.gamble === undefined && !wins(s, win.line)) wrong.push(`${name}: the line ${kinds(win)} does not win`);
  }
  if ((win?.odds === 1) !== slow) wrong.push(`${name}: says ${JSON.stringify(win)}, slow search ${slow}`);
};
let seed = 12345;
const random = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 2147483648 * n); };
for (let g = 1; g <= 24; g++) {
  const game = playGame({ seed: g, diceMode: 'random' }), { states } = replay(game.options, game.actions);
  const open = states.filter((s, i) => i < game.actions.length && s.phase === 'play' && (s.robber?.stage !== 'discard' || s.robber.pending.join() === String(s.currentPlayerIndex)) && points(s) >= 6 + g % 3);
  for (let k = 0; k < 14 && open.length; k++) {
    const s = open[random(open.length)], me = s.currentPlayerIndex;
    compare(s, `game ${g}`);
    if (s.roadBuilding || (s.robber && s.robber.stage !== 'move')) continue;
    // The same position with other cards.
    const cards = hand(), n = 2 + random(8);
    for (let c = 0; c < n; c++) cards[Object.keys(cards)[random(5)]]++;
    const devCards = [['knight', 'roadBuilding', 'yearOfPlenty', 'monopoly', 'victoryPoint'][random(5)]].map(type => ({ type, newlyBought: false }));
    const other = { ...s, dice: s.robber ? s.dice : { die1: 1, die2: 2, total: 3, isRobber: false }, devCardPlayedThisTurn: false, players: s.players.map((p, i) => (i === me ? { ...p, resources: cards, devCards, knightsPlayed: s.largestArmy === me ? p.knightsPlayed : random(4) } : p)) };
    if (points(other) < 10) compare(other, `game ${g} with ${JSON.stringify(cards)} and ${devCards[0].type}`); // ten already: over
  }
}
if (wrong.length) console.log(wrong.slice(0, 10).join('\n'));
check(`the same answer as the slow search (${looked} positions, ${skipped} too big for it)`, wrong.length === 0 && looked > 150);
check(`${found} sure wins, ${two} of them with two builds or more, up to ${most}`, found > 20 && two > 5);

// A whole game: the first turn that could have been the last.
{
  // A bot that forgets to count to ten: it never builds a settlement or city from eight points on.
  const forgets = (seed, player) => {
    const memo = {};
    let game = newGame({ seed, diceMode: 'random' });
    const blind = (a, s) => s.phase === 'play' && s.players[player].victoryPoints + vpCardCount(s.players[player]) >= 8 && ['placeSettlement', 'upgradeToCity', 'buyDevCard'].includes(a.type);
    for (let a; game.actions.length < 4000 && (a = chooseAction(game.state, memo));) game = applyAction(game, a.player === player && blind(a, game.state) ? { type: 'endTurn' } : a);
    return game;
  };
  let sure = 0, first = true, none = true, turns = 0, calls = 0, moved = 0, late = true;
  for (let s = 1; s <= 24; s++) {
    const player = s % 4, g = forgets(s, player), { states } = replay(g.options, g.actions);
    if (g.state.winner === null || g.state.winner === player) continue;
    const m = missedWins(states, g.actions, player);
    turns += m.turns;
    const mine = states.map((x, i) => i).filter(i => i < g.actions.length && states[i].phase === 'play' && states[i].currentPlayerIndex === player);
    const slow = mine.find(i => !states[i].robber && !states[i].roadBuilding && oracle(states[i], 1500) === true);
    for (const w of m.wins) {
      const c = lastCall(states, g.actions, player, w), won = c && c.line.reduce((x, a) => dispatch(x, a), states[c.index]).winner === player;
      calls++;
      // Its moves win from there; from no later point of that turn does the slow search still see a win.
      const later = mine.filter(i => states[i].turn === w.turn && i > c?.index);
      late &&= won && c.index >= w.index && c.turn === w.turn && states[c.index].turn === w.turn && later.every(i => states[i].robber || states[i].roadBuilding || oracle(states[i], 1500) !== true)
        && (c.index === w.index || c.line.length <= w.line.length) && c.instead.every(a => a.type !== 'endTurn');
      if (c.index > w.index) moved++;
    }
    if (m.sure) { sure++; first &&= wins(states[m.sure.index], m.sure.line) && states[m.sure.index].turn === m.sure.turn && states[m.sure.index].currentPlayerIndex === player && (slow === undefined || m.sure.index <= slow); }
    else none &&= slow === undefined;
  }
  check(`the first turn that could have been the last (${sure} games, ${turns} turns)`, first && sure > 3);
  check('and where it finds none, the slow search finds none', none);
  check(`each win is shown where it was still there last (${calls}, ${moved} of them later in the turn)`, late && moved > 3);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
