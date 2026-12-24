// A whole game, opened at one exact moment, packed into a link.
import { isDeepStrictEqual } from 'node:util';
import { NOTE_MAX, encodeShare, decodeShare } from '../src/game/shareLink.js';
import { newGame, applyAction, replay } from '../src/game/engine.js';
import { whatIf, compareLines } from '../src/game/whatif.js';
import { generateBoard } from '../src/game/boardGen.js';
import { createRng } from '../src/game/rng.js';
import { DEFAULT_BOARD } from '../src/game/gameRules.js';
import { playGame, chooseAction } from './bot.mjs';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}
const [board] = generateBoard(createRng(4), { balanced: true });
const back = async (game, extra = {}) => decodeShare(await encodeShare({ name: 'n', game, ...extra }));
const same = (a, b) => typeof a !== 'string' && isDeepStrictEqual(a.game.state, b.state) && isDeepStrictEqual(a.game.actions, b.actions);

// Finish a game the way the bot would.
function playOn(game) {
  const memo = {};
  for (let g = game; ;) {
    const action = g.state.winner === null && chooseAction(g.state, memo);
    if (!action || g.actions.length > 2000) return g;
    g = applyAction(g, action);
  }
}

const longest = [];
for (const [seed, diceMode] of [[1, 'random'], [2, 'balanced'], [3, 'balanced'], [4, 'random']]) {
  const game = playGame({ seed, board, diceMode });
  const code = await encodeShare({ name: 'Semifinal, table 2', game, at: 40 });
  const got = await decodeShare(code);
  check(`game ${seed}: comes back move for move (${game.actions.length} moves, ${code.length} characters)`, same(got, game));
  check(`game ${seed}: keeps its name and the moment`, got.name === 'Semifinal, table 2' && got.at === 40);
  longest.push(code.length);
  check(`game ${seed}: only characters that are safe in a link`, /^[\w-]+$/.test(code));
}
// Discord cuts messages at 2,000 characters; leave room for the address and a sentence.
check(`a full game fits in a chat message (longest ${Math.max(...longest)})`, Math.max(...longest) < 1700);

const start = newGame({ seed: 5, board: DEFAULT_BOARD });
check('an empty game can be shared', same(await back(start), start));
check('no moment given: opens at the end', (await back(playGame({ seed: 1, board }))).at === playGame({ seed: 1, board }).actions.length);

const setup = playGame({ seed: 9, board }).actions.slice(0, 16).reduce(applyAction, newGame({ seed: 9, board }));
const res = { brick: 3, wood: 2, ore: 0, wheat: 1, sheep: 0 };
const zero = { brick: 0, wood: 0, ore: 0, wheat: 0, sheep: 0 };
const edited = [
  { type: 'sandbox', edit: { op: 'setHand', player: 0, resources: res } },
  { type: 'sandbox', edit: { op: 'setHand', player: 1, resources: { ...zero, sheep: 2 } } },
  { type: 'sandbox', edit: { op: 'setDevCards', player: 0, counts: { knight: 1, monopoly: 1, yearOfPlenty: 1 } } },
  { type: 'sandbox', edit: { op: 'setTurn', player: 0, rolled: true } },
  { type: 'sandbox', edit: { op: 'resume' } },
  { type: 'proposeTrade', player: 0, to: 1, give: { ...zero, brick: 1 }, get: { ...zero, sheep: 1 } },
  { type: 'acceptTrade', player: 1 },
  { type: 'playMonopoly', player: 0, resource: 'wheat' },
].reduce((g, a) => { const n = applyAction(g, a); if (typeof n === 'string') throw new Error(n); return n; }, setup);
check('edited positions, trades and dev cards survive', same(await back(edited), edited));
const real = playGame({ seed: 2, board, diceMode: 'balanced' });
const line = applyAction(whatIf(real, 60), { type: 'endTurn' });
check('a what-if line keeps its dice', same(await back(line), line));
for (const twist of ['pips', 'hexes']) {
  const g = playGame({ seed: 6, board, twist });
  check(`${twist}: shared with the same deal`, same(await back(g), g));
}
const scripted = playGame({ seed: 6, board, diceMode: 'scripted', diceQueue: [{ total: 6 }, { die1: 3, die2: 4 }] });
check('scripted dice survive', same(await back(scripted), scripted));
const old = playGame({ seed: 6, board, rules: 1 });
check('an old game keeps the old rules', (await back(old)).game.state.rules === 1);
check('a moment past the end is pulled back', (await back(real, { at: 9999 })).at === real.actions.length);
check('names are kept short and any language works', (await decodeShare(await encodeShare({ name: 'é漢'.repeat(200), game: start }))).name.length === 120);

// Sharing a what-if line brings the real game along, so both boards can be compared.
const longLine = playOn(whatIf(real, 200));
const both = await encodeShare({ name: 'Better move', game: longLine, real: { name: 'Final', game: real, at: 200 } });
const pair = await decodeShare(both);
check('a line and its real game both come back', same(pair, longLine) && same(pair.real, real) && pair.real.name === 'Final' && pair.real.at === 200);
check('and can be compared', isDeepStrictEqual(compareLines(pair.real.game, 200, pair.game), compareLines(real, 200, longLine)));
check(`both fit in a chat message (${both.length})`, both.length < 1700);
check('a game on its own brings nothing along', (await back(real)).real === null);
check('a real game that does not match the line is left out', (await back(longLine, { real: { name: 'x', game: playGame({ seed: 77, board }), at: 200 } })).real === null);

const good = await encodeShare({ name: 'n', game: real });
for (const [what, code] of [['nothing', ''], ['junk', 'hello'], ['a cut off link', good.slice(0, 200)], ['a changed link', good.slice(0, 300) + 'AAAA' + good.slice(304)], ['not a string', null]]) {
  let r;
  try { r = await decodeShare(code); } catch (e) { r = e; }
  check(`${what} gives a message, not a crash`, typeof r === 'string' && r.length > 0);
}
// A tiny link that unpacks to something enormous must not freeze the page.
const bomb = Buffer.from(await new Response(new Blob([new Uint8Array(60_000_000)]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()).toString('base64url');
check('a link that unpacks to something huge is refused', typeof await decodeShare(bomb) === 'string');
check('states along the way match too', isDeepStrictEqual(replay((await back(real)).game.options, real.actions).states[40], replay(real.options, real.actions).states[40]));

// A note for whoever opens the link.
{
  const note = 'Orange to move. Ore or brick?\nÉ 漢';
  check('a note comes along', (await back(real, { at: 40, note })).note === 'Orange to move. Ore or brick? É 漢');
  const pairNote = await back(longLine, { note: 'Which one?', real: { name: 'Final', game: real, at: 200 } });
  check('next to the real game too', pairNote.note === 'Which one?' && same(pairNote.real, real));
  check('no note is no note', (await back(real)).note === null && (await back(real, { note: '  \n ' })).note === null);
  check('a link without one is as short as before', await encodeShare({ name: 'n', game: real }) === await encodeShare({ name: 'n', game: real, note: ' ' }) && await encodeShare({ name: 'n', game: real }) === await encodeShare({ name: 'n', game: real, note: null }));
  check('a long note is cut', [...(await back(start, { note: '漢'.repeat(999) })).note].length === NOTE_MAX);
}

// The real game was taken back past the cut: the line still goes, without it.
{
  const game = playGame({ seed: 2, board, diceMode: 'balanced' });
  const line = whatIf(game, 40), undone = replay(game.options, game.actions.slice(0, 30)).states.at(-1);
  const got = await decodeShare(await encodeShare({ name: 'n', game: line, real: { name: 'r', at: 40, game: { ...game, actions: game.actions.slice(0, 30), state: undone } } }));
  check('a line whose real game was undone past the cut is shared alone', same(got, line) && got.real === null);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
