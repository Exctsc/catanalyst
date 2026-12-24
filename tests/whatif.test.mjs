// "What if?": branch from any move of a finished game, keep its exact dice,
// and compare the two lines at the same roll.
import { isDeepStrictEqual } from 'node:util';
import { replay, newGame, applyAction, dispatch, branchGame, legalSpots } from '../src/game/engine.js';
import { whatIf, freshBranch, rollsAfter, compareLines, piecesOnlyIn, moveText, playReal, playRound, leftOut, tradedFor } from '../src/game/whatif.js';
import { serializeLibrary, parseLibrary, exportGame, importGame } from '../src/game/saveFile.js';
import { actorOf } from '../src/game/online.js';
import { DEFAULT_BOARD, VERTEX_TO_HEXES } from '../src/game/gameRules.js';
import { playGame, chooseAction } from './bot.mjs';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}

const diceOf = (states, actions) => actions.flatMap((a, i) => (a.type === 'roll' ? [[states[i + 1].dice.die1, states[i + 1].dice.die2]] : []));
const run = (game, actions) => actions.reduce((g, a) => (typeof g === 'string' ? g : applyAction(g, a)), game);
const sameLuckState = s => { const { diceLine, ...rest } = s; void diceLine; return rest; };

// Roll, resolve a 7 without stealing from anyone, end the turn.
function quietTurn(game) {
  let g = applyAction(game, { type: 'roll' });
  const dice = [g.state.dice.die1, g.state.dice.die2];
  while (g.state.robber?.stage === 'discard') {
    const p = g.state.robber.pending[0];
    let left = g.state.robber.required[p];
    const cards = Object.fromEntries(Object.entries(g.state.players[p].resources).map(([r, c]) => { const k = Math.min(c, left); left -= k; return [r, k]; }));
    g = applyAction(g, { type: 'discard', player: p, cards });
  }
  if (g.state.robber?.stage === 'move') {
    g = [...Array(19).keys()].map(hex => applyAction(g, { type: 'moveRobber', player: g.state.currentPlayerIndex, hex }))
      .find(x => typeof x !== 'string' && x.state.robber === null);
  }
  return [applyAction(g, { type: 'endTurn' }), dice];
}

// One step of clearing a 7 or a knight, as quietly as it goes.
function quietRobber(g) {
  const me = g.state.currentPlayerIndex, { stage, pending, required } = g.state.robber;
  if (stage === 'discard') {
    let left = required[pending[0]];
    const cards = Object.fromEntries(Object.entries(g.state.players[pending[0]].resources).map(([r, c]) => { const k = Math.min(c, left); left -= k; return [r, k]; }));
    return applyAction(g, { type: 'discard', player: pending[0], cards });
  }
  if (stage === 'steal') return [0, 1, 2, 3].map(victim => applyAction(g, { type: 'steal', player: me, victim })).find(x => typeof x !== 'string');
  return [...Array(19).keys()].map(hex => applyAction(g, { type: 'moveRobber', player: me, hex })).find(x => typeof x !== 'string');
}

for (const diceMode of ['random', 'balanced']) {
  const real = playGame({ seed: 7, diceMode });
  const { states } = replay(real.options, real.actions);
  const allRolls = diceOf(states, real.actions);
  const mid = real.actions.findIndex((a, i) => a.type === 'roll' && states[i].turn === 5);
  const before = real.actions.slice(0, mid).filter(a => a.type === 'roll').length;

  check(`${diceMode}: rollsAfter lists every later roll of the real game`,
    isDeepStrictEqual(rollsAfter(states, real.actions, mid).map(r => [r.die1, r.die2]), allRolls.slice(before)));

  const line = whatIf(real, mid);
  check(`${diceMode}: the line starts from the chosen move`, isDeepStrictEqual(sameLuckState(line.state), sameLuckState(states[mid])));
  check(`${diceMode}: the real game is untouched`, real.actions.length === states.length - 1);

  const same = run(line, real.actions.slice(mid));
  check(`${diceMode}: repeating the real moves gives the real game, steals and cards included`,
    isDeepStrictEqual(sameLuckState(same.state), sameLuckState(real.state)));

  // A line where nobody ever steals: every 7 moves the robber to a hex with no
  // one on it, which skips the random card draw the real game made.
  let g = line;
  const rolled = [];
  for (let n = 0; n < 14 && g.state.winner === null; n++) {
    const [after, dice] = quietTurn(g);
    g = after;
    rolled.push(dice);
  }
  check(`${diceMode}: different moves still get the real game's dice, roll for roll`,
    rolled.length === 14 && isDeepStrictEqual(rolled, allRolls.slice(before, before + 14)));
}

const real = playGame({ seed: 7, board: DEFAULT_BOARD, diceMode: 'balanced', diceQueue: [] });
const { states } = replay(real.options, real.actions);
const mid = real.actions.findIndex((a, i) => a.type === 'roll' && states[i].turn === 5);
const line = whatIf(real, mid);

// When the real game's dice run out the game's own dice carry on.
const last = whatIf(real, real.actions.map(a => a.type).lastIndexOf('roll'));
check('the last real roll is the only one queued', last.state.diceLine.length === 1);
const over = whatIf(playUntilRoll(3), 0);
function playUntilRoll(n) {
  const cut = real.actions.map((a, i) => [a, i]).filter(([a]) => a.type === 'roll')[n - 1][1] + 1;
  return { options: real.options, actions: real.actions.slice(0, cut), state: states[cut] };
}
check('three rolls played, three rolls queued', over.state.diceLine.length === 3);
let tail = { ...line.state, diceLine: [] };
tail = dispatch(tail, { type: 'roll' });
check('with no queued rolls left the game still rolls', tail.dice.total >= 2 && tail.dice.total <= 12);

check('bad positions are refused', typeof whatIf(real, real.actions.length + 5) === 'string' && typeof whatIf(real, -1) === 'string');
check('setDiceLine refuses nonsense', [null, 'x', [{ die1: 0, die2: 3 }], [{ total: 6 }], [null]].every(rolls => typeof dispatch(line.state, { type: 'setDiceLine', rolls }) === 'string'));

// --- fresh dice from the same position
const f1 = freshBranch(real, mid, 111), f2 = freshBranch(real, mid, 222);
const firstTen = game => {
  let s = game.state;
  const out = [];
  for (let i = 0; i < 10; i++) { s = dispatch({ ...s, dice: null, robber: null, winner: null }, { type: 'roll' }); out.push(s.dice.total); }
  return out;
};
check('fresh dice: same position on the board', isDeepStrictEqual(f1.state.players, states[mid].players) && isDeepStrictEqual(f1.state.board, states[mid].board));
check('fresh dice: two tries differ', !isDeepStrictEqual(firstTen(f1), firstTen(f2)));
check('fresh dice: the same seed repeats exactly', isDeepStrictEqual(firstTen(f1), firstTen(freshBranch(real, mid, 111))));
check('fresh dice: the unseen dev cards are the same cards in a new order',
  isDeepStrictEqual([...f1.state.devCardDeck].sort(), [...states[mid].devCardDeck].sort()) && !isDeepStrictEqual(f1.state.devCardDeck, states[mid].devCardDeck));
check('fresh dice: a balanced deck keeps the cards it has left',
  isDeepStrictEqual([...f1.state.diceDeck].map(String).sort(), [...states[mid].diceDeck].map(String).sort()));
check('fresh dice: bad seeds are refused', typeof dispatch(line.state, { type: 'freshLuck', seed: 'abc' }) === 'string' && typeof dispatch(line.state, { type: 'freshLuck' }) === 'string');
const script = newGame({ seed: 3, diceMode: 'scripted', diceQueue: [{ total: 6 }, { total: 8 }] });
check('fresh dice: a script is dropped', freshBranch(script, 0, 9).state.diceQueue.length === 0);
const scripted = playGame({ seed: 5, diceMode: 'scripted', diceQueue: [{ total: 6 }, { total: 8 }, { total: 5 }] });
const sline = run(whatIf(scripted, 16), scripted.actions.slice(16));
check('scripted games repeat their script too', isDeepStrictEqual(sameLuckState(sline.state), sameLuckState(scripted.state)));

// --- comparing the two lines
const start = compareLines(real, mid, line);
check('compare: nothing rolled yet', start.rolled === 0 && start.dice.length === real.actions.slice(mid).filter(a => a.type === 'roll').length);
check('compare: no split before a move is made', start.split === null);

let alt = applyAction(line, { type: 'roll' });
alt = alt.state.robber ? alt : applyAction(alt, { type: 'endTurn' });
alt = applyAction(alt, { type: 'roll' });
const cmp = compareLines(real, mid, alt);
check('compare: the shared past ends where the lines part', cmp.past.length > 1 && isDeepStrictEqual(cmp.past.at(-1), states[mid].players.map(p => p.victoryPoints + p.devCards.filter(c => c.type === 'victoryPoint').length)) && cmp.past[0].every(vp => vp <= 1));
check('compare: counts the rolls made on this line', cmp.rolled === 2);
// Only once the line has done something the real game didn't; see the level checks below.
let strayed = null; // the same rolls, then a turn ended where the real game went on
for (let at = mid; !strayed && at < real.actions.length - 40; at++) {
  if (real.actions[at].type !== 'roll' || real.actions[at + 1].type === 'endTurn' || states[at + 1].robber) continue;
  const done = applyAction(applyAction(whatIf(real, at), { type: 'roll' }), { type: 'endTurn' });
  strayed = { at, line: done, next: real.actions.findIndex((a, i) => i > at && a.type === 'roll') };
}
check('compare: the real side stops just before its next roll', isDeepStrictEqual(compareLines(real, strayed.at, strayed.line).realState, states[strayed.next]));
check('compare: a line that only repeats is put against the same moment', isDeepStrictEqual(cmp.realState, states[mid + alt.actions.length - line.actions.length]));
check('compare: the line side is where the line is now', cmp.lineState === alt.state);
check('compare: dice shown are the real dice', isDeepStrictEqual(cmp.dice.map(d => d.total), rollsAfter(states, real.actions, mid).map(d => d.die1 + d.die2)));
check('compare: rows cover every player on both sides', cmp.rows.length === 4 && cmp.rows.every(r => r.real && r.line));
check('compare: a row counts hidden victory point cards', cmp.rows.every((r, i) => r.line.vp === alt.state.players[i].victoryPoints + alt.state.players[i].devCards.filter(c => c.type === 'victoryPoint').length));
check('compare: a row counts the hand', cmp.rows.every((r, i) => r.real.cards === Object.values(cmp.realState.players[i].resources).reduce((a, b) => a + b, 0)));

check('compare: one step per roll so far, plus the start', cmp.steps.length === 3);
check('compare: the first step is both games before their next roll', isDeepStrictEqual(cmp.steps[0].real, states[mid]) && isDeepStrictEqual(sameLuckState(cmp.steps[0].line), sameLuckState(states[mid])));
check('compare: every step shows the same dice on both sides', cmp.steps.slice(1).every(s => s.dice.total === s.line.dice?.total || s.line.dice === null));
check('compare: the last step is what the rows describe', cmp.steps.at(-1).line === alt.state && cmp.steps.at(-1).real === cmp.realState && isDeepStrictEqual(cmp.steps.at(-1).rows, cmp.rows));

// Where the two games split: the first move that differs, in words.
const settle = real.actions.findIndex(a => a.type === 'placeSettlement');
const other = whatIf(real, settle);
const vertex = [...Array(54).keys()].find(v => v !== real.actions[settle].vertex);
const moved = applyAction(other, { type: 'placeSettlement', player: 0, vertex });
const split = compareLines(real, settle, moved).split;
check('compare: names the move that changed on both sides', split && split.real.includes('built a settlement') && split.line.includes('built a settlement'));
check('compare: points at the changed corner on both boards', split.realAction.vertex === real.actions[settle].vertex && split.lineAction.vertex === vertex);

// The headline: everything both sides did for the rest of that turn.
{
  const at = real.actions.findIndex((a, i) => states[i].phase === 'play' && states[i].dice && a.type !== 'endTurn' && real.actions[i + 1].type !== 'endTurn' && !states[i].robber && !['discard', 'steal', 'moveRobber'].includes(real.actions[i + 1].type));
  const name = states[at].players[states[at].currentPlayerIndex].name, c = compareLines(real, at, applyAction(whatIf(real, at), { type: 'endTurn' })).split;
  let stop = at; while (real.actions[stop].type !== 'endTurn') stop++;
  check(`compare: the headline has the whole turn (${c.realTurn})`, c.turn === states[at].turn && c.realTurn.startsWith(`${name} `) && c.realTurn.split(name).length === 2 && c.realTurn.split(', ').length === stop - at);
  check(`compare: and what the line did instead (${c.lineTurn})`, c.lineTurn === `${name} ended the turn`);
}

check('compare: past the end of the real game it holds the final position', (() => {
  const short = playUntilRoll(2);
  let g = whatIf(short, 16);
  for (let i = 0; i < 4; i++) [g] = quietTurn(g);
  const c = compareLines(short, 16, g);
  return c.rolled === 4 && c.dice.length === 2 && isDeepStrictEqual(c.realState, short.state);
})());
check('compare: refuses a parent that is not the parent', compareLines(playGame({ seed: 99 }), mid, line) === null);
check('compare: a fresh dice branch still compares, with no shared dice', (() => {
  const c = compareLines(real, mid, f1);
  return c !== null && c.sameDice === false && start.sameDice === true;
})());

check('moves read in plain words', moveText(states, real.actions, real.actions.findIndex(a => a.type === 'endTurn')) === 'Player 1 ended the turn'
  && /^Player 1 built a settlement on \d+(-\d+)*$/.test(moveText(states, real.actions, 0)));
check('a spot is named by its numbers, low to high, and hidden numbers are not given away', (() => {
  const [action] = real.actions, around = VERTEX_TO_HEXES[action.vertex].map(h => DEFAULT_BOARD.numbers[h]).filter(Boolean).sort((a, b) => a - b).join('-');
  const pips = applyAction(newGame({ seed: 1, twist: 'pips' }), action);
  return moveText(states, real.actions, 0).endsWith(` on ${around}`) && moveText(replay(pips.options, pips.actions).states, pips.actions, 0) === 'Player 1 built a settlement';
})());
check('no move before the start or after the end', moveText(states, real.actions, -1) === null && moveText(states, real.actions, real.actions.length) === null);

// --- saving
const lib = [{ id: 'b', name: 'line', game: line, parent: { id: 'a', at: mid } }, { id: 'a', name: 'real', game: real }];
const back = parseLibrary(serializeLibrary(lib, 'b'));
check('library keeps which game a line came from', isDeepStrictEqual(back.games[0].parent, { id: 'a', at: mid }) && back.games[1].parent === undefined);
check('library keeps the queued dice', isDeepStrictEqual(back.games[0].game.state, line.state));
const broken = JSON.parse(serializeLibrary(lib, 'b'));
broken.games[0].parent = { id: 5, at: 'x' };
check('library drops a malformed parent and keeps the game', (() => { const g = parseLibrary(JSON.stringify(broken)).games; return g.length === 2 && g[0].parent === undefined; })());
const file = importGame(exportGame(alt, 'line'));
check('a line exports and imports', typeof file !== 'string' && isDeepStrictEqual(file.game.state, alt.state));

// --- online: only the host may touch the dice
check('guests cannot set the dice', actorOf(line.state, { type: 'setDiceLine', rolls: [] }) === null && actorOf(line.state, { type: 'freshLuck', seed: 1 }) === null);

// A line that has only repeated the real moves is level with the real game, mid-turn or not.
{
  const real = playGame({ seed: 12, diceMode: 'balanced' });
  const cut = 60;
  let g = whatIf(real, cut), level = true, marked = false;
  for (const action of real.actions.slice(cut, cut + 40)) {
    g = applyAction(g, action);
    const c = compareLines(real, cut, g);
    if (c.rows.some(r => !isDeepStrictEqual(r.real, r.line)) || c.split !== null) level = false;
    const { real: a, line: b } = c.steps.at(-1);
    if (piecesOnlyIn(a, b).length || piecesOnlyIn(b, a).length) marked = true;
  }
  check('repeating the real moves is level at every step', level);
  check('and no piece is marked as different', !marked);
}
// Pieces on one board and not on the other, for the rings.
{
  const g = playGame({ seed: 12 });
  const a = g.state;
  const mover = a.players.findIndex(p => p.roads.length > 0 && p.settlements.length > 0);
  const p = a.players[mover];
  const b = { ...a, robberHex: (a.robberHex + 1) % 19, players: a.players.map((q, i) => (i !== mover ? q : {
    ...q, roads: q.roads.slice(1), settlements: q.settlements.slice(1), cities: [...q.cities, q.settlements[0]],
  })) };
  check('a missing road, a settlement and the robber are found', isDeepStrictEqual(piecesOnlyIn(a, b), [
    { vertex: p.settlements[0].intersectionIndex, piece: 'house', colour: p.colour }, { edge: p.roads[0].edgeIndex, piece: 'road', colour: p.colour }, { hex: a.robberHex }]));
  check('a city on the other side counts as different', isDeepStrictEqual(piecesOnlyIn(b, a), [{ vertex: p.settlements[0].intersectionIndex, piece: 'city', colour: p.colour }, { hex: b.robberHex }]));
  const swapped = { ...a, players: a.players.map((q, i) => (i === mover ? { ...q, roads: a.players[(mover + 1) % 4].roads } : i === (mover + 1) % 4 ? { ...q, roads: p.roads } : q)) };
  check('the same road in another colour is different', piecesOnlyIn(a, swapped).length === p.roads.length + a.players[(mover + 1) % 4].roads.length);
}

// --- hands: the same number of cards can be a very different hand
{
  const real = playGame({ seed: 7, diceMode: 'balanced' });
  const at = Math.floor(real.actions.length / 2);
  const line = applyAction(whatIf(real, at), { type: 'sandbox', edit: { op: 'setHand', player: 1, resources: { brick: 9, wood: 0, ore: 0, wheat: 0, sheep: 0 } } });
  const [, r] = compareLines(real, at, line).rows, mine = r.real.hand;
  check('compare: a row holds the hand and dev cards by kind', isDeepStrictEqual(r.line.hand, line.state.players[1].resources)
    && Object.values(r.line.dev).reduce((a, b) => a + b, 0) === line.state.players[1].devCards.length);
  check('compare: changes say what the line has more or less of', isDeepStrictEqual(r.changes, Object.entries({ brick: 9 - mine.brick, wood: -mine.wood, ore: -mine.ore, wheat: -mine.wheat, sheep: -mine.sheep })
    .filter(([, d]) => d !== 0).map(([card, d]) => ({ card, d }))));
  check('compare: an equal hand has no changes', compareLines(real, at, line).rows[2].changes.length === 0);
}

// --- playing the others' turns the way they really went
{
  let level = true, players = true;
  for (const [seed, diceMode] of [[1, 'random'], [2, 'balanced'], [5, 'balanced']]) {
    const real = playGame({ seed, diceMode });
    for (const at of [0, 3, 16, 17, Math.floor(real.actions.length / 2), real.actions.length - 1]) {
      let line = whatIf(real, at);
      for (let turn = compareLines(real, at, line).turn; turn; turn = compareLines(real, at, line).turn) {
        players &&= turn.player === line.state.currentPlayerIndex;
        const { game, done, skipped, stuck } = playReal(line, turn.actions);
        if (stuck || skipped.length || done.length !== turn.actions.length || !done.length) { level = false; break; }
        line = game;
      }
      level &&= isDeepStrictEqual(sameLuckState(line.state), sameLuckState(real.state));
    }
  }
  check('real turns: played one by one from any moment, they give the real game', level);
  check('real turns: always the turn of the player to move', players);

  // Change one thing, then let everyone else play as they did.
  let counted = true, byHand = 0; // turns since the change, and how many went as they really did
  // A move that no longer fits is left out; a choice nobody made stops it until it is made.
  let fits = 0, partly = 0, stopped = 0, honest = true, sameRolls = true, asked = true, truly = true;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const real = playGame({ seed, diceMode: 'balanced' });
    const { states } = replay(real.options, real.actions);
    const at = real.actions.findIndex((a, i) => i > 60 && ['upgradeToCity', 'placeSettlement', 'buyDevCard'].includes(a.type));
    let line = applyAction(whatIf(real, at), { type: 'endTurn' }); // did not build it
    if (typeof line === 'string') continue;
    let whole = 0, all = 0, clean = true;
    for (let k = 0; k < 60 && line.state.winner === null; k++) {
      const c = compareLines(real, at, line), { turn } = c, ended = line.actions.at(-1).type === 'endTurn';
      if (ended) { counted &&= c.since.same === whole && c.since.all === all; if (whole < all) byHand++; clean = true; }
      if (!turn && line.state.robber) { asked &&= c.turnProblem !== null; line = quietRobber(line); clean = false; continue; }
      if (!turn) { [line] = quietTurn(line.state.dice ? run(line, [{ type: 'endTurn' }]) : line); if (typeof line === 'string') break; all++; continue; }
      const { game, done, skipped, stuck, traded } = playReal(line, turn.actions);
      // Every move is made, left out or still to come, in the order of the real turn.
      const own = done.filter(a => !traded.some(t => t.actions.includes(a)));
      let n = 0; const order = turn.actions.map(a => (isDeepStrictEqual(a, own[n]) ? n++ : -1));
      honest &&= n === own.length && n > 0 && isDeepStrictEqual(game.state, replay(game.options, game.actions).states.at(-1)) && order.filter(x => x < 0).length === (stuck ? turn.actions.length - own.length : skipped.length);
      truly &&= skipped.every(s => typeof s.why === 'string' && turn.actions.some(a => isDeepStrictEqual(a, s.action)));
      asked &&= stuck ? Boolean(game.state.robber || game.state.roadBuilding) : game.state.winner !== null || game.actions.at(-1).type === 'endTurn';
      if (stuck) { stopped++; clean = false; } else { all++; if (skipped.length || traded.length) partly++; else if (clean) { whole++; fits++; } }
      line = game;
    }
    if (typeof line === 'string') continue;
    const cut = rollsAfter(states, real.actions, at), got = rollsAfter(replay(line.options, line.actions).states, line.actions, at);
    sameRolls &&= got.slice(0, cut.length).every((d, i) => isDeepStrictEqual(d, cut[i]));
  }
  check(`real turns: after a change most still fit (${fits} did, ${partly} in part, ${stopped} stopped for a choice)`, fits > 60 && partly > 0 && stopped > 0);
  check(`real turns: how many since the change were real is counted (${byHand} mixed)`, counted && byHand > 0);
  check('real turns: what is played is exactly the real moves, in order, and trades to still build', honest);
  check('real turns: what is left out says why', truly);
  check('real turns: it stops only for a choice, and goes on after it', asked);
  check('real turns: on the real rolls', sameRolls);

  const real = playGame({ seed: 2, diceMode: 'balanced' });
  const at = real.actions.findIndex((a, i) => i > 60 && a.type === 'upgradeToCity');
  const line = whatIf(real, at), other = applyAction(line, { type: 'endTurn' });
  check('real turns: the next player is offered theirs', compareLines(real, at, other).turn.player === other.state.currentPlayerIndex);
  const typed = applyAction(other, { type: 'sandbox', edit: { op: 'setRobber', hex: 2 } });
  check('real turns: not once this turn went another way', compareLines(real, at, typed).turn === null);
  // The real next move is not possible here: say why, instead of nothing.
  const rs = replay(real.options, real.actions).states;
  const buy = real.actions.findIndex((a, i) => {
    const mine = real.actions.lastIndexOf(real.actions.slice(0, i).findLast(x => x.type === 'roll'), i), before = real.actions.slice(0, mine).findLastIndex(x => x.type === 'roll');
    return a.type === 'buyDevCard' && i === mine + 1 && before > 0 && real.actions[mine - 1].type === 'endTurn' && !rs[before + 1].robber && !rs[mine + 1].robber && rs[i].devCardDeck.length > 0;
  });
  const cut = real.actions.slice(0, buy - 1).findLastIndex(x => x.type === 'roll'), buyer = rs[buy].currentPlayerIndex;
  const nothing = { brick: 0, wood: 0, ore: 0, wheat: 0, sheep: 0 };
  let broke = run(whatIf(real, cut), [{ type: 'roll' }, { type: 'sandbox', edit: { op: 'setHand', player: buyer, resources: nothing } }, { type: 'sandbox', edit: { op: 'resume' } }, { type: 'endTurn' }]);
  check('real turns: nothing to explain while the next move fits', compareLines(real, cut, broke).turn !== null && compareLines(real, cut, broke).turnProblem === null);
  const part = playReal(broke, compareLines(real, cut, broke).turn.actions);
  check(`real turns: a card that can't be paid for is left out, the rest goes on (${part.skipped[0]?.why})`, part.skipped[0]?.action.type === 'buyDevCard' && part.stuck === null && part.game.actions.at(-1).type === 'endTurn');
  check('real turns: a turn with something left out is not a real one', compareLines(real, cut, part.game).since.same < compareLines(real, cut, part.game).since.all);

  // One press for everyone's turns up to a player's next one.
  {
    let round = whatIf(real, cut); const who = round.state.currentPlayerIndex, first = round.state.turn;
    const r = playRound(real, cut, round, who);
    check('a round: everyone plays once, up to that player\'s next turn', r.stuck === null && r.skipped.length === 0 && r.game.state.currentPlayerIndex === who && r.game.state.turn === first + 1 && r.game.state.dice === null);
    check('a round: nothing but the real moves', isDeepStrictEqual(r.game.actions.slice(cut + 1), real.actions.slice(cut, r.game.actions.length - 1)) && isDeepStrictEqual(r.done, r.game.actions.slice(cut + 1)));
    let end = whatIf(real, cut), presses = 0;
    for (; presses < 60 && end.state.winner === null; presses++) { const n = playRound(real, cut, end, who); if (!n.done.length) break; end = n.game; }
    check(`a round: again and again it ends as the real game did (${presses} presses)`, isDeepStrictEqual(sameLuckState(end.state), sameLuckState(real.state)));
    round = run(whatIf(real, cut), [{ type: 'roll' }, { type: 'sandbox', edit: { op: 'setHand', player: (who + 1) % 4, resources: { ...nothing, sheep: 12 } } }, { type: 'sandbox', edit: { op: 'resume' } }, { type: 'endTurn' }]);
    let stops = 0, sevens = 0;
    for (let k = 0; k < 30 && round.state.winner === null; k++) {
      const n = playRound(real, cut, round, who); round = n.game;
      if (n.stuck) { stops++; if (round.state.robber) sevens++; while (round.state.robber) round = quietRobber(round); } else if (!n.done.length) break;
    }
    check(`a round: a choice stops it, and the next press goes on from there (${stops})`, stops > 0 && sevens > 0 && round.state.turn > first + 3);
  }
  // A trade between players: both halves or neither.
  {
    const none = { brick: 0, wood: 0, ore: 0, wheat: 0, sheep: 0 }, deal = { type: 'proposeTrade', player: 0, to: 1, give: { ...none, ore: 1 }, get: { ...none, sheep: 1 } }, yes = { type: 'acceptTrade', player: 1 };
    const hands = (a, b) => run(newGame({ seed: 4, board: DEFAULT_BOARD }), [[0, a], [1, b]].map(([player, resources]) => ({ type: 'sandbox', edit: { op: 'setHand', player, resources: { ...none, ...resources } } })).concat({ type: 'sandbox', edit: { op: 'setTurn', player: 0, rolled: true } }, { type: 'sandbox', edit: { op: 'resume' } }));
    const both = playReal(hands({ ore: 1 }, { sheep: 1 }), [deal, yes, { type: 'endTurn' }]), one = playReal(hands({ ore: 1 }, {}), [deal, yes, { type: 'endTurn' }]);
    check('real turns: a trade between players is made', both.skipped.length === 0 && both.game.state.players[0].resources.sheep === 1);
    check('real turns: or left out whole if the other has nothing to give', one.skipped.length === 2 && one.done.length === 1 && one.game.state.players[0].resources.ore === 1 && one.game.state.currentPlayerIndex === 1);
    check('what was left out, in words', leftOut(one.skipped, one.game.state.players) === "Not possible here, so left out: Player 1's trade.");
    check('nothing left out, nothing said', leftOut([], one.game.state.players) === null && leftOut([{ action: { type: 'steal', player: 0, victim: 1 }, why: 'x' }], one.game.state.players) === null);
    check('a long list is cut short', leftOut(['placeRoad', 'upgradeToCity', 'buyDevCard', 'playKnight', 'placeRoad'].map(type => ({ action: { type, player: 2 }, why: 'x' })), one.game.state.players) === "Not possible here, so left out: Player 3's road, Player 3's city, Player 3's dev card and 1 more.");
  }
  // A city one trade away is still built: an opponent would not let it go. The trade is named.
  {
    const none = { brick: 0, wood: 0, ore: 0, wheat: 0, sheep: 0 }, ed = edit => ({ type: 'sandbox', edit });
    const base = playGame({ seed: 5, diceMode: 'balanced' }, 16), vertex = base.state.players[1].settlements[0].intersectionIndex, city = { type: 'upgradeToCity', player: 1, vertex }, end = { type: 'endTurn' };
    const holds = cards => run(base, [ed({ op: 'setHand', player: 1, resources: { ...none, ...cards } }), ed({ op: 'setTurn', player: 1, rolled: true }), ed({ op: 'resume' })]);
    const one = playReal(holds({ ore: 2, wheat: 2, sheep: 4 }), [city, end]);
    check('real turns: a city one trade away is still built', one.skipped.length === 0 && one.game.state.players[1].cities.length === 1 && one.game.state.currentPlayerIndex === 2);
    check('real turns: and the trade is one of the moves', one.done.length === one.game.actions.length - holds({}).actions.length && one.done.some(a => a.type === 'bankTrade'));
    const words = tradedFor(one.traded, one.game.state.players);
    check(`real turns: it says so (${words})`, /^Player 2 traded [234] sheep for 1 ore, to still build the city\.$/.test(words));
    const far = playReal(holds({ ore: 0, wheat: 2, sheep: 4 }), [city, end]);
    check('real turns: one that is too far away is left out', far.skipped.length === 1 && far.traded.length === 0 && far.game.state.players[1].cities.length === 0 && tradedFor(far.traded, far.game.state.players) === null);
    const paid = playReal(holds({ ore: 3, wheat: 2, sheep: 4 }), [city, end]);
    check('real turns: no trade when the hand pays', paid.traded.length === 0 && paid.game.state.players[1].resources.sheep === 4);
    // The rest of that turn is still offered after it, even if the same trade comes later in the real turn.
    const real2 = run(holds({ ore: 3, wheat: 2, sheep: 8 }), [city, { type: 'bankTrade', player: 1, give: 'sheep', receive: 'ore' }, end]), cut2 = holds({}).actions.length;
    const now = run(whatIf(real2, cut2), [ed({ op: 'setHand', player: 1, resources: { ...none, ore: 2, wheat: 2, sheep: 8 } }), ed({ op: 'resume' })]);
    check('real turns: an edited hand is another way', compareLines(real2, cut2, now).turn === null);
    const traded = run(whatIf(real2, cut2), [{ type: 'bankTrade', player: 1, give: 'sheep', receive: 'brick' }, city]);
    check('real turns: a trade of your own is not another way', compareLines(real2, cut2, traded).turn?.actions.length === 2);
    const same = run(whatIf(real2, cut2), [{ type: 'bankTrade', player: 1, give: 'sheep', receive: 'ore' }, city]);
    check('real turns: the same trade made earlier is that trade', compareLines(real2, cut2, same).turn?.actions.length === 1);
  }
  // The real moves in another order: rolling before the knight is still that turn.
  {
    let tried = 0, on = true, once = true;
    for (let seed = 1; seed <= 30 && tried < 6; seed++) {
      const g = playGame({ seed, diceMode: 'random' }), { states } = replay(g.options, g.actions);
      const i = g.actions.findIndex((x, k) => x.type === 'playKnight' && states[k].dice === null && k > 0 && g.actions[k - 1].type === 'endTurn');
      if (i < 0) continue;
      const end = g.actions.findIndex((x, k) => k > i && x.type === 'endTurn'), rollAt = g.actions.findIndex((x, k) => k > i && x.type === 'roll');
      let l = applyAction(whatIf(g, i), { type: 'roll' });
      if (end < 0 || l.state.robber) continue;
      l = applyAction(l, g.actions[i]);
      if (typeof l === 'string') continue;
      while (l.state.robber) l = quietRobber(l);
      tried++;
      const { turn } = compareLines(g, i, l);
      on &&= JSON.stringify(turn?.actions) === JSON.stringify(g.actions.slice(rollAt + 1, end + 1));
      once &&= compareLines(g, i, applyAction(whatIf(g, i), { type: 'roll' })).turn.actions.every(x => x.type !== 'playKnight');
    }
    check(`real turns: rolling before the knight is the same turn (${tried})`, on && tried > 2);
    check('real turns: a move that was passed over is not made after all', once);
  }
  // A free road that is taken: its owner chooses another. The paid road after it stays paid.
  {
    const none = { brick: 0, wood: 0, ore: 0, wheat: 0, sheep: 0 }, ed = edit => ({ type: 'sandbox', edit });
    const base = run(playGame({ seed: 5, diceMode: 'scripted', diceQueue: Array(20).fill({ total: 2 }) }, 16), [
      ed({ op: 'setDevCards', player: 1, counts: { roadBuilding: 1 } }), ed({ op: 'setHand', player: 1, resources: { ...none, brick: 1, wood: 1 } }), ed({ op: 'setHand', player: 0, resources: { ...none, brick: 1, wood: 1 } }),
      ed({ op: 'setTurn', player: 0, rolled: true }), ed({ op: 'resume' }),
    ]);
    const cutAt = base.actions.length, build = (player, edge) => ({ type: 'placeRoad', player, edge });
    const card = run(base, [{ type: 'endTurn' }, { type: 'roll' }, { type: 'playRoadBuilding', player: 1 }]);
    const theirs = legalSpots(card.state, 'road'), a = theirs.find(e => legalSpots(base.state, 'road').includes(e)), b = theirs.find(e => e !== a);
    const free = run(card, [build(1, a), build(1, b)]), c = legalSpots(free.state, 'road')[0];
    const realGame = run(free, [build(1, c), { type: 'endTurn' }]);
    const taken = run(whatIf(realGame, cutAt), [build(0, a), { type: 'endTurn' }]);
    const r = playRound(realGame, cutAt, taken, 0);
    check(`real turns: a free road that is taken is asked for (${r.stuck})`, r.stuck === 'Player 2 places a free road' && r.game.state.roadBuilding.remaining === 2);
    const other = legalSpots(r.game.state, 'road').find(e => e !== b && e !== c);
    const on = playRound(realGame, cutAt, run(r.game, [build(1, other)]), 0), me = on.game.state.players[1];
    check('real turns: then the second free road and the paid one follow', on.stuck === null && on.skipped.length === 0 && me.roads.length === realGame.state.players[1].roads.length && me.resources.brick === 0 && me.resources.wood === 0);
  }
  // The robber already stands there: the real 7 asks for another hex, and a later knight's move is not taken for it.
  {
    let found = 0, right = true;
    for (let seed = 1; seed <= 12; seed++) {
      const g = playGame({ seed, diceMode: 'random' }), { states } = replay(g.options, g.actions);
      g.actions.forEach((m, i) => {
        if (m.type !== 'moveRobber') return;
        const end = g.actions.findIndex((x, k) => k > i && x.type === 'endTurn'), rest = g.actions.slice(i, end < 0 ? undefined : end + 1);
        const there = { ...g, actions: g.actions.slice(0, i), state: { ...states[i], robberHex: m.hex } };
        const r = playReal(there, rest);
        found++; right &&= r.done.length === 0 && r.stuck === `Player ${m.player + 1} moves the robber`;
      });
    }
    check(`real turns: a robber that is there already is moved by hand (${found})`, right && found > 20);
  }
  // Another second settlement: the real road can't follow it, so its owner has to place one.
  {
    const cutAt = real.actions.findIndex((a, i) => a.type === 'placeSettlement' && rs[i].players[a.player].settlements.length === 1);
    const spot = [...Array(54).keys()].findLast(vertex => vertex !== real.actions[cutAt].vertex && typeof dispatch(rs[cutAt], { ...real.actions[cutAt], vertex }) !== 'string');
    let moved = run(whatIf(real, cutAt), [{ ...real.actions[cutAt], vertex: spot }]);
    const c = compareLines(real, cutAt, moved), road = [...Array(72).keys()].find(edge => typeof dispatch(moved.state, { type: 'placeRoad', player: real.actions[cutAt].player, edge }) !== 'string');
    check('real turns: a new settlement needs its own road first', c.turn === null && c.turnProblem === `Player ${real.actions[cutAt].player + 1} places a road`);
    moved = run(moved, [{ type: 'placeRoad', player: real.actions[cutAt].player, edge: road }]);
    let after = 0;
    for (; after < 30 && moved.state.winner === null; after++) { const n = playRound(real, cutAt, moved, moved.state.currentPlayerIndex); moved = n.game; if (n.stuck) while (moved.state.robber) moved = quietRobber(moved); else if (!n.done.length) break; }
    check(`real turns: and then the game plays on (to turn ${moved.state.turn})`, moved.state.turn > 10);
  }
  check('real turns: not with new dice', compareLines(real, at, freshBranch(real, at, 3)).turn === null);

  // With new dice no turn is the real one, whatever is pressed.
  let elsewhere = freshBranch(real, at, 3);
  for (let k = 0; k < 3; k++) for (const n = elsewhere.state.turn; elsewhere.state.turn === n && elsewhere.state.winner === null;) elsewhere = applyAction(elsewhere, chooseAction(elsewhere.state, { traded: true }));
  check('real turns: none are counted with new dice', compareLines(real, at, elsewhere).since === null);

  // A line cut from a "New dice" line, before the point where its luck changed.
  let lucky = freshBranch(real, at, 3);
  for (let k = 0; k < 3; k++) for (const n = lucky.state.turn; lucky.state.turn === n && lucky.state.winner === null;) lucky = applyAction(lucky, chooseAction(lucky.state, { traded: true }));
  let again = whatIf(lucky, at - 4);
  const rolls = again.state.diceLine.length;
  for (let c = compareLines(lucky, at - 4, again), k = 0; c.turn && k < 4; k++, c = compareLines(lucky, at - 4, again)) again = playReal(again, c.turn.actions).game;
  check('real turns: another line\'s new luck is not a move to repeat', again.actions.length > at + 4 && !again.actions.slice(at).some(a => a.type === 'freshLuck') && again.state.diceLine.length > 0 && again.state.diceLine.length < rolls);
  const repeated = compareLines(lucky, at - 4, { ...again, actions: again.actions.slice(0, at + 3), state: replay(again.options, again.actions.slice(0, at + 3)).states.at(-1) });
  check('and repeating the moves around it is no split', repeated.split === null);

  // The real game's editor passed the turn over somebody.
  const start = states => states.findIndex((s, i) => i > 60 && s.phase === 'play' && s.dice === null && !s.robber);
  const from = start(replay(real.options, real.actions).states);
  const turnOf = game => { let g = game; do g = applyAction(g, chooseAction(g.state, { traded: true })); while (g.actions.at(-1).type !== 'endTurn'); return g; };
  let skipped = turnOf(branchGame(real, from));
  const missed = skipped.state.currentPlayerIndex;
  skipped = run(skipped, [{ type: 'sandbox', edit: { op: 'setTurn', player: (missed + 1) % 4, rolled: false } }, { type: 'sandbox', edit: { op: 'resume' } }]);
  skipped = turnOf(turnOf(skipped));
  let mine = whatIf(skipped, from);
  mine = playReal(mine, compareLines(skipped, from, mine).turn.actions).game;
  check('real turns: the player the real game skipped has none', mine.state.currentPlayerIndex === missed && compareLines(skipped, from, mine).turn === null);
  mine = turnOf(mine);
  check('real turns: nobody is given another player\'s turn', compareLines(skipped, from, mine).turn === null);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
