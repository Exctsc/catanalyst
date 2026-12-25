// What held a player back: facts about a game, each checked against a second way of counting.
import { replay, newGame, applyAction, dispatch, legalSpots, BUILD_COSTS } from '../src/game/engine.js';
import { reasons, countedFrom, setBack, cardCost } from '../src/game/reasons.js';
import { tradesFor } from '../src/game/moments.js';
import { finish } from '../src/game/finish.js';
import { whatIf } from '../src/game/whatif.js';
import { playerPips, vertexPips } from '../src/game/analysis.js';
import { VERTEX_TO_HEXES, TILE_TO_RESOURCE } from '../src/game/gameRules.js';
import { playGame, chooseAction } from './bot.mjs';
import { oracle } from './win-oracle.mjs';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}
const reasonsOf = (game, player) => reasons(replay(game.options, game.actions).states, game.actions, player);
const run = (game, actions) => actions.reduce((g, a) => { const n = applyAction(g, a); if (typeof n === 'string') throw new Error(`${a.type}: ${n}`); return n; }, game);
const edit = e => ({ type: 'sandbox', edit: e });
const kindOf = (list, kind) => list.filter(r => r.kind === kind);

// Whole games, every player.
let games = 0, missing = 0, slow = 0, robbed = 0, dice = 0, true1 = true, true2 = true, true3 = true, true4 = true, free = true, corners = 0, bank = true, paidFor = 0;
for (let seed = 1; seed <= 12; seed++) {
  const g = playGame({ seed, diceMode: 'random' }), { states } = replay(g.options, g.actions);
  const start = states.findIndex(s => s.phase === 'play'), grown = p => p.settlements.length + 2 * p.cities.length;
  const firstGrown = states[0].players.map((_, i) => states.find(s => s.phase === 'play' && grown(s.players[i]) > 2)?.turn ?? null);
  // Cards the robber's hex kept from each player, counted roll by roll.
  const kept = [0, 0, 0, 0], stolen = [0, 0, 0, 0];
  g.actions.forEach((a, i) => {
    if (a.type === 'roll' && states[i].board.numbers[states[i].robberHex] === states[i + 1].dice.total && TILE_TO_RESOURCE[states[i].board.tiles[states[i].robberHex]]) {
      states[i].players.forEach((p, n) => { for (const [list, m] of [[p.settlements, 1], [p.cities, 2]]) for (const b of list) if (VERTEX_TO_HEXES[b.intersectionIndex].includes(states[i].robberHex)) kept[n] += m; });
    }
    if (a.type === 'steal') states[i].players.forEach((p, n) => { const sum = q => Object.values(q.resources).reduce((x, y) => x + y, 0); if (sum(states[i + 1].players[n]) < sum(p)) stolen[n]++; });
  });
  for (let player = 0; player < 4; player++) {
    games++;
    const list = reasons(states, g.actions, player);
    if (kindOf(list, 'missing').length) missing++; // players, since one can wait for two things
    for (const m of kindOf(list, 'missing')) {
      const then = states.find(s => s.phase === 'play' && s.turn === (m.until ?? states.at(-1).turn));
      true1 &&= m.resources.every(r => playerPips(states[start])[player][r] === 0) && (m.until === null
        ? m.resources.every(r => playerPips(states.at(-1))[player][r] === 0)
        : then !== undefined && m.resources.every(r => playerPips(states.findLast(s => s.turn === m.until))[player][r] > 0 && playerPips(states.findLast(s => s.turn === m.until - 1))[player][r] === 0));
      true1 &&= g.actions[m.index].type === 'placeSettlement' && states[m.index].phase === 'setup' && states[m.index].currentPlayerIndex === player && states[m.index].players[player].settlements.length === 1;
    }
    // What the bank was paid for the missing ones until then: hands before and after each trade.
    for (const m of kindOf(list, 'missing')) {
      let paid = 0, got = 0;
      g.actions.forEach((a, i) => {
        if (a.type !== 'bankTrade' || a.player !== player || !m.resources.includes(a.receive) || playerPips(states[i])[player][a.receive] > 0) return;
        paid += states[i].players[player].resources[a.give] - states[i + 1].players[player].resources[a.give]; got++;
      });
      bank &&= m.bank.paid === paid && m.bank.got === got; if (got) paidFor++;
    }
    // The free corners it rings: every one legal then with some of what was missing, best first.
    for (const m of kindOf(list, 'missing')) {
      const then = states[m.index], brings = v => VERTEX_TO_HEXES[v].some(h => m.resources.includes(TILE_TO_RESOURCE[then.board.tiles[h]]));
      const legal = [...Array(54).keys()].filter(vertex => typeof dispatch(then, { type: 'placeSettlement', player, vertex }) !== 'string' && brings(vertex));
      corners += legal.length;
      free &&= JSON.stringify(m.free.map(f => f.vertex).toSorted((x, y) => x - y)) === JSON.stringify(legal) && m.free.every((f, i) => f.pips === vertexPips(then.board, f.vertex) && (i === 0 || f.pips <= m.free[i - 1].pips)) && m.yours === vertexPips(then.board, g.actions[m.index].vertex);
    }
    for (const s of kindOf(list, 'slow')) { slow++; true2 &&= s.turn === firstGrown[player] && s.best.turn === firstGrown[s.best.player] && firstGrown.every(t => t === null || t >= s.best.turn) && (s.turn === null || s.turn > s.best.turn) && JSON.stringify(s.all) === JSON.stringify(firstGrown); }
    for (const d of kindOf(list, 'dice')) {
      dice++;
      const got = g.actions.reduce((n, a, i) => (a.type === 'roll' ? n + Object.keys(states[i].players[player].resources).reduce((x, r) => x + states[i + 1].players[player].resources[r] - states[i].players[player].resources[r], 0) : n), 0);
      true3 &&= d.got === got && d.expected > 0 && d.all.length === states[0].players.length && d.all[player].got === got && d.all[player].expected === d.expected && (!d.winner || d.all[d.winner.player].got === d.winner.got);
    }
    for (const r of kindOf(list, 'robber')) { robbed++; true4 &&= r.stolen === stolen[player] && r.blocked === kept[player] && r.most === (stolen[player] + kept[player] === Math.max(...stolen.map((x, i) => x + kept[i]))) && r.all.every((n, i) => n === stolen[i] + kept[i]); }
  }
}
check(`what the bank was paid for them meanwhile, trade by trade (${paidFor})`, bank && paidFor > 5);
check(`the corners that had them and were still free (${corners})`, free && corners > 50);
check(`missing resources are missing, and for as long as it says (${missing} in ${games})`, true1 && missing > 0);
check(`the first growth is on that turn, and the fastest is the fastest (${slow})`, true2 && slow > 0 && slow < games);
check(`every player with rolls has their dice, counted right (${dice})`, true3 && dice === games);
check(`steals and blocked cards (${robbed})`, true4 && robbed > 0 && robbed < games);

// How it ended: the winner's points against the loser's, and when they went ahead for good.
{
  let ends = 0, sums = true, ahead = true, luck = true, none = true;
  const points = (s, i) => s.players[i].victoryPoints + s.players[i].devCards.filter(c => c.type === 'victoryPoint').length;
  for (let seed = 1; seed <= 12; seed++) {
    const g = playGame({ seed, diceMode: 'random' }), { states } = replay(g.options, g.actions), won = g.state.winner;
    for (let player = 0; player < 4; player++) {
      const list = reasons(states, g.actions, player), [end] = kindOf(list, 'end'), [d] = kindOf(list, 'dice');
      if (won === null || player === won) { none &&= !end && !d.winner; continue; }
      ends++;
      const worth = p => p.settlements + 2 * p.cities + 2 * p.road + 2 * p.army + p.cards;
      sums &&= end.winner === won && worth(end.mine) === points(g.state, player) && worth(end.theirs) === points(g.state, won) && end.mine.vp === worth(end.mine) && end.theirs.vp === worth(end.theirs);
      ahead &&= points(states[end.index], won) <= points(states[end.index], player) && states.slice(end.index + 1).every(s => points(s, won) > points(s, player)) && end.turn === states[end.index].turn;
      const [theirs] = kindOf(reasons(states, g.actions, won), 'dice');
      luck &&= d.winner.player === won && d.winner.got === theirs.got && d.winner.expected === theirs.expected;
    }
  }
  check(`the points of both add up (${ends})`, sums && ends > 20);
  check('the winner went ahead for good with that very move', ahead);
  check('the winner\'s dice stand next to theirs', luck);
  check('the winner has nobody to compare with', none);

  // One point short: with just the cards it names, the last turn would have won it.
  let short = 0, enough = true, needed = true, only9 = true, missed = 0, really = true, plain = true, honestly = true, few = true;
  for (let seed = 1; seed <= 90; seed++) {
    const g = playGame({ seed, diceMode: 'balanced' }), { states } = replay(g.options, g.actions);
    for (let player = 0; player < 4; player++) for (const s of kindOf(reasons(states, g.actions, player), 'missed')) {
      missed++;
      really &&= s.line.length > 0 && s.line.reduce((x, a) => dispatch(x, a), states[s.index]).winner === player && states[s.index].turn === s.turn;
      plain &&= s.again.every(w => w.line.length >= s.line.length && w.turn !== s.turn);
    }
    for (let player = 0; player < 4; player++) for (const s of kindOf(reasons(states, g.actions, player), 'short')) {
      // No trade at the bank would have done it, or it was not short.
      honestly &&= !tradesFor(states[s.index], player, BUILD_COSTS[s.build]);
      short++;
      few &&= Object.values(s.missing).reduce((a, b) => a + b, 0) <= 2;
      only9 &&= points(states[s.index], player) === 9 && g.state.winner !== player;
      const at = states[s.index], cost = BUILD_COSTS[s.build], add = r => at.players[player].resources[r] + (s.missing[r] ?? 0);
      const paid = give => ({ ...at, players: at.players.map((p, i) => (i === player ? { ...p, resources: Object.fromEntries(Object.keys(p.resources).map(r => [r, give(r)])) } : p)) });
      enough &&= g.actions[s.index].type === 'endTurn' && at.currentPlayerIndex === player && Object.entries(cost).every(([r, n]) => add(r) >= n)
        && legalSpots(paid(add), s.build).some(vertex => dispatch(paid(add), { type: s.build === 'city' ? 'upgradeToCity' : 'placeSettlement', player, vertex }).winner === player);
      needed &&= Object.values(s.missing).every(n => n > 0) && Object.entries(s.missing).every(([r, n]) => add(r) === cost[r] && n > 0) && !g.actions.slice(s.index + 1).some((a, i) => a.type === 'endTurn' && states[s.index + 1 + i].currentPlayerIndex === player);
    }
  }
  check(`one point short: those cards would have won it on the last turn (${short})`, short > 1 && enough);
  check('and no trade at the bank would have brought them', honestly);
  check(`a win that was there is named (${missed})`, missed > 1 && really);
  check('and the turn with the fewest moves to it comes first', plain);
  check('and no card it names was there already', needed);
  check('and only when it was close: one or two cards', few);
  check('only for someone on nine points when that turn ended', only9);
}

// The winning move, where its cards came from, and what the robber could have done about it.
// Checked the slow way: every hex, victim and card stolen, everyone's real moves one by one,
// and then anything the winner could still do that turn.
{
  const COST = { city: { ore: 3, wheat: 2 }, settlement: { brick: 1, wood: 1, wheat: 1, sheep: 1 }, road: { brick: 1, wood: 1 }, card: { ore: 1, wheat: 1, sheep: 1 } };
  const RES = ['brick', 'wood', 'ore', 'wheat', 'sheep'], act = (s, a) => { const n = dispatch(s, a); return typeof n === 'string' || n === s ? null : n; };
  const points = (s, i) => s.players[i].victoryPoints + s.players[i].devCards.filter(c => c.type === 'victoryPoint').length;
  // Any number of builds, for certain or (`luck`) with the cards this game really had.
  let unknown = 0;
  const winsWith = (s, player, luck) => {
    if (s.winner !== null) return s.winner === player;
    const answer = oracle(s, 12000, luck);
    if (answer === null) unknown++;
    return answer;
  };
  // 'stopped', 'won', or 'draw': only a lucky card is left to them, and it is the right one.
  // null: a choice came up that the real game has no answer to.
  const played = (s, actions, winner) => {
    let moves = 0, deck = false; // a card somebody else no longer bought: the next one is another
    for (const a of actions) {
      const n = act(s, a);
      if (n) { s = n; moves++; } else if ((s.robber || s.roadBuilding) && !['discard', 'moveRobber', 'steal'].includes(a.type)) return null;
      if (!n && a.type === 'buyDevCard' && a.player !== winner) deck = true;
      if (s.winner !== null) return s.winner === winner ? 'won' : deck ? null : 'stopped';
    }
    if (s.robber || s.roadBuilding || moves < 1) return null;
    return winsWith(s, winner, false) ? 'won' : deck ? null : !winsWith(s, winner, true) ? 'stopped' : actions.at(-1).type === 'buyDevCard' ? 'won' : 'draw';
  };
  // The same bots, but `player` forgets something: that they hold a knight, or to count to ten.
  const forgets = (seed, player, what = a => a.type === 'playKnight') => {
    const memo = {};
    let game = newGame({ seed, diceMode: 'random' });
    for (let a; game.actions.length < 4000 && (a = chooseAction(game.state, memo));) game = applyAction(game, a.player === player && what(a, game.state) ? { type: a.type === 'playKnight' ? 'roll' : 'endTurn' } : a);
    return game;
  };
  let ends = 0, how = true, came = 0, right = true, chances = 0, stops = 0, held = true, nones = 0, none = true, knights = 0, lucks = 0, draws = 0, theirs = 0;
  const wrong = [], t0 = { ms: 0 };
  for (const [seed, forgetful] of [[1], [2], [3], [5], [7], [8], [10], [11], [14], [16], [19], [22], [294], [1, 0], [2, 1], [3, 2], [4, 3], [5, 0], [6, 1], [7, 2], [8, 3], [9, 0]]) {
    const g = forgetful === undefined ? playGame({ seed, diceMode: 'random' }) : forgets(seed, forgetful), { states } = replay(g.options, g.actions), won = g.state.winner;
    if (won === null) continue;
    const last = g.actions.at(-1), lastOwn = g.actions.findLastIndex((a, i) => a.type === 'endTurn' && states[i].currentPlayerIndex === won);
    for (let player = 0; player < 4; player++) {
      const t = Date.now(), f = finish(g, states, player);
      t0.ms += Date.now() - t;
      if (player === won) { how &&= f === null; continue; }
      ends++;
      how &&= f.winner === won && f.how === ({ upgradeToCity: 'city', placeSettlement: 'settlement', placeRoad: 'road', playKnight: 'army', buyDevCard: 'card' })[last.type];
      if (f.came) {
        came++;
        const { index, cards, roller, total } = f.came;
        // Those cards were short before that roll, and never again until the winning move.
        const enough = Object.entries(cards).every(([r, n]) => n > 0 && states[index].players[won].resources[r] + n === COST[f.how][r]
          && states.slice(index + 1, -1).every(s => s.players[won].resources[r] >= COST[f.how][r]));
        right &&= enough && index > lastOwn && g.actions[index].type === 'roll' && states[index].currentPlayerIndex === roller && states[index + 1].dice.total === total && !states.at(-2).roadBuilding;
      }
      if (!f.robber) continue;
      chances++;
      const { index, hexes, draw, lucky, knight } = f.robber;
      stops += hexes.length; draws += draw.length; knights += knight ? 1 : 0; lucks += lucky.length;
      held &&= states[index].currentPlayerIndex === player && index > g.actions.findLastIndex((a, i) => a.type === 'endTurn' && states[i].currentPlayerIndex === player && i < g.actions.findLastIndex((b, j) => b.type === 'endTurn' && states[j].currentPlayerIndex === player));
      let base = whatIf(g, index).state;
      if (knight) base = act(base, { type: 'playKnight', player });
      const rest = g.actions.slice(knight ? index : g.actions[index + 1].type === 'steal' ? index + 2 : index + 1);
      for (let hex = 0; hex < 19; hex++) {
        const there = act(base, { type: 'moveRobber', player, hex });
        if (!there || hex === g.actions[index].hex) { held &&= ![...hexes, ...draw, ...lucky].includes(hex); continue; }
        const lines = there.robber ? [0, 1, 2, 3].flatMap(victim => {
          const s = act(there, { type: 'steal', player, victim });
          if (!s) return [];
          const hand = there.players[victim].resources;
          // Every card it could have been.
          return [RES.filter(r => hand[r] > 0).map(r => ({ ...s, players: s.players.map((p, i) => (i === victim ? { ...p, resources: { ...hand, [r]: hand[r] - 1 } } : i === player ? { ...p, resources: { ...there.players[player].resources, [r]: there.players[player].resources[r] + 1 } } : p)) }))];
        }) : [[there]];
        const results = lines.map(cards => cards.map(s => played(s, rest, won)));
        const not = x => x === 'stopped' || x === 'draw';
        const should = results.some(r => r.every(x => x === 'stopped')) ? 'stops' : results.some(r => r.every(not)) ? 'draw' : results.some(r => r.some(not)) ? 'lucky' : 'nothing';
        const says = hexes.includes(hex) ? 'stops' : draw.includes(hex) ? 'draw' : lucky.includes(hex) ? 'lucky' : 'nothing';
        if (says !== should) wrong.push([seed, player, hex, says, 'but', should, JSON.stringify(results)]);
        if (f.robber.none && (says !== 'nothing' || results.flat().includes(null))) wrong.push([seed, player, hex, 'none, but', JSON.stringify(results)]);
      }
      if (f.robber.none) nones++;
    }
  }
  if (wrong.length) console.log(wrong.slice(0, 12).map(w => w.join(' ')).join('\n'));
  check(`how it was won (${ends})`, how && ends > 20);
  // The first of a loser's own turns that could have been the last.
  const blind = player => (a, s) => s.phase === 'play' && points(s, player) >= 8 && ['placeSettlement', 'upgradeToCity', 'buyDevCard'].includes(a.type);
  for (let seed = 1; seed <= 24; seed++) {
    const g = forgets(seed, seed % 4, blind(seed % 4)), { states } = replay(g.options, g.actions);
    for (let player = 0; player < 4; player++) {
      if (g.state.winner === null || player === g.state.winner) continue;
      const could = states.find((s, i) => i < g.actions.length && s.phase === 'play' && s.currentPlayerIndex === player && points(s, player) >= 6 && winsWith(s, player, false))?.turn;
      const [missed] = kindOf(reasons(states, g.actions, player), 'missed');
      if (could) theirs++;
      const first = missed && Math.min(missed.turn, ...missed.again.map(w => w.turn));
      if (first !== could) wrong.push([seed, player, '-', 'missed win at', first, 'but', could]);
    }
  }
  check(`the first win they let go is found (${theirs})`, theirs > 4 && !wrong.some(w => w[3] === 'missed win at'));
  check(`which roll brought the cards that were short (${came})`, right && came > 3);
  check(`where the robber would have stopped it: ${stops} hexes, ${draws} but for a dev card, ${lucks} with luck, in ${chances} chances, ${knights} with a knight still in hand`, held && wrong.length === 0 && chances > 5 && stops > 0 && knights > 0);
  check(`the slow search could look through nearly all of it (not ${unknown})`, unknown < 5);
  check(`"no other hex" is only said when there is none (${nones})`, nones > 0);
  console.log(`  ${Math.round(t0.ms / Math.max(1, ends))} ms each`);
}

// A set position: one player without brick, wood or sheep.
{
  const scripted = totals => newGame({ seed: 4, diceMode: 'scripted', diceQueue: totals.map(total => ({ total })) });
  const place = (player, vertex) => edit({ op: 'setBuilding', player, vertex, kind: 'settlement' });
  const g = run(scripted([12, 12]), [place(0, 0), place(1, 20), place(2, 40), place(3, 50), edit({ op: 'setTurn', player: 0, rolled: false }), edit({ op: 'resume' }), { type: 'roll' }]);
  const [m] = kindOf(reasonsOf(g, 0), 'missing');
  check('a position set up by hand has no opening to go back to', m !== undefined && m.index === null && m.until === null && m.free === null);
  // The same player with a settlement on each kind of land has nothing missing.
  const spots = ['brick', 'wood', 'ore', 'wheat', 'sheep'].map(r => VERTEX_TO_HEXES.findIndex(hs => hs.some(h => TILE_TO_RESOURCE[g.state.board.tiles[h]] === r)));
  const all = run(g, [...spots.map(v => place(0, v)), edit({ op: 'resume' })]);
  check('a player on every kind of land misses nothing', playerPips(all.state)[0].brick > 0 && kindOf(reasonsOf(all, 0), 'missing').length === 0);
  check('nobody was robbed there', kindOf(reasonsOf(g, 0), 'robber').length === 0);
}
// Edits half way through a game.
{
  const whole = playGame({ seed: 1 }), cut = Math.floor(whole.actions.length * 0.7), { states } = replay(whole.options, whole.actions);
  let at = cut; while (states[at].robber || states[at].phase !== 'play') at--;
  const game = { options: whole.options, actions: whole.actions.slice(0, at), state: states[at] }, before = reasonsOf(game, 0);
  const now = states[at].currentPlayerIndex;
  const renamed = run(game, [edit({ op: 'setName', player: 0, name: 'Ann' }), edit({ op: 'setColour', player: 0, colour: states[at].players[2].colour }), edit({ op: 'setTurn', player: now, rolled: false }), edit({ op: 'resume' })]);
  check('a new name or colour changes none of it', before.length > 2 && JSON.stringify(reasonsOf(renamed, 0)) === JSON.stringify(before));
  check('and it is still counted from the start', countedFrom(replay(renamed.options, renamed.actions).states, renamed.actions) === null);
  const hand = run(game, [edit({ op: 'setHand', player: 0, resources: { brick: 5, wood: 0, ore: 0, wheat: 0, sheep: 0 } }), edit({ op: 'resume' })]);
  check('nor do other cards in hand', JSON.stringify(reasonsOf(hand, 0)) === JSON.stringify(before));
  const gone = states[at].players[1].settlements[0]?.intersectionIndex ?? states[at].players[1].cities[0].intersectionIndex;
  const moved = run(game, [edit({ op: 'setBuilding', player: 1, vertex: gone, kind: null }), edit({ op: 'resume' })]);
  check('with a building put or taken by hand it counts from there, and says so', countedFrom(replay(moved.options, moved.actions).states, moved.actions) === states[at].turn && kindOf(reasonsOf(moved, 0), 'dice').length === 0);
}
// What set a player back, against the one who won; the rest is told too, but not as a reason.
{
  const slow = all => ({ kind: 'slow', all }), robber = all => ({ kind: 'robber', all }), dice = off => ({ kind: 'dice', all: off.map(n => ({ got: 50 + n, expected: 50 })) });
  check('slower to build than the winner: it counts', setBack(slow([9, 4, 6, 5]), 0, 1) && setBack(slow([null, 4, 6, 5]), 0, 1));
  check('quicker than the winner: it does not', !setBack(slow([6, 5, 9, 13]), 0, 3) && !setBack(slow([6, 5, 9, null]), 0, 3));
  check('nobody has won yet: against the quickest', setBack(slow([6, 5, 9, 13]), 0, null));
  check('fewer cards than average, and than the winner: it counts', setBack(dice([-5, 2, 0, 0]), 0, 1));
  check('more than average, or no worse than the winner: it does not', !setBack(dice([12, 14, 0, 0]), 0, 1) && !setBack(dice([-3, -8, 0, 0]), 0, 1) && !setBack(dice([-0.3, 9, 0, 0]), 0, 1));
  check('more lost to the robber than the winner: it counts', setBack(robber([24, 6, 21, 15]), 0, 1));
  check('less than the winner lost: it does not', !setBack(robber([8, 52, 2, 29]), 0, 1) && !setBack(robber([8, 8, 2, 29]), 0, 1));
  // A resource with no settlement on it: a reason if the bank was paid for it, or if a corner as good had it.
  const ore = (yours, best, paid, got) => ({ kind: 'missing', free: best === null ? [] : [{ pips: best }], yours, bank: { paid, got } });
  check('as good a corner had it: it counts', setBack(ore(8, 8, 0, 0), 0, 1) && setBack(ore(8, 9, 0, 0), 0, 1));
  check('a stronger corner, and nothing paid for it: it does not', !setBack(ore(9, 8, 0, 0), 0, 1));
  check('a stronger corner, but the bank was paid: it counts', setBack(ore(9, 8, 8, 2), 0, 1));
  check('no corner had it any more: it counts', setBack(ore(9, null, 0, 0), 0, 1));
  check('what each cost in cards, against the winner', cardCost(robber([24, 6, 21, 15]), 0, 1) === 18 && cardCost(dice([-5, 2, 0, 0]), 0, 1) === 7 && cardCost(dice([5, 20, 0, 0]), 0, 1) === 0 && cardCost(ore(9, 8, 8, 2), 0, 1) === 6 && cardCost(slow([9, 4, 6, 5]), 0, 1) === 0);
  check('nobody has won yet: no cost against them', cardCost(robber([24, 6, 21, 15]), 0, null) === 0);
  check('all else that is found counts', ['end', 'missed', 'chance', 'short', 'missing', 'finish'].every(kind => setBack({ kind }, 0, 1)));
}
// Where the robber stood when it kept cards back.
{
  let same = true, on = true, some = 0;
  for (let seed = 40; seed < 52; seed++) {
    const g = playGame({ seed, diceMode: 'random' }), { states } = replay(g.options, g.actions);
    for (let who = 0; who < 4; who++) for (const r of kindOf(reasons(states, g.actions, who), 'robber')) {
      some += r.hexes.length;
      if (r.hexes.reduce((sum, h) => sum + h.n, 0) !== r.blocked) same = false;
      if (r.hexes.some(({ hex }) => !VERTEX_TO_HEXES.some((hs, v) => hs.includes(hex) && [...g.state.players[who].settlements, ...g.state.players[who].cities].some(b => b.intersectionIndex === v)))) on = false;
    }
  }
  check(`the robber's hexes add up to the cards it kept back (${some} hexes)`, same && some > 10);
  check('and the player had a building on each', on);
}
check('a game in its setup has none', reasons(replay(newGame({ seed: 1 }).options, []).states, [], 0).length === 0);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
