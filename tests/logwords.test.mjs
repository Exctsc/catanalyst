// The log in pictures: every sentence the game writes is read back into what happened.
import { replay } from '../src/game/engine.js';
import { logRow, logGroups } from '../src/game/logWords.js';
import { playGame } from './bot.mjs';

let pass = 0, fail = 0;
function check(name, cond) {
  cond ? pass++ : fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}`);
}
const is = (text, want) => JSON.stringify(logRow(text)) === JSON.stringify(want);

check('a roll', is('Player 1 rolled 4 + 5 = 9', { kind: 'roll', dice: { die1: 4, die2: 5 }, total: 9 }));
check('cards from it', is('Player 1 collected 2 brick, 1 wheat', { kind: 'gain', cards: { brick: 2, wheat: 1 } }));
check('starting cards', is('Player 3 received starting resources: 1 wood, 1 ore', { kind: 'gain', cards: { wood: 1, ore: 1 } }));
check('a settlement, a road, a city', is('Ann built a settlement', { kind: 'house' }) && is('Ann built a road', { kind: 'road' }) && is('Ann built a free road', { kind: 'road', free: true }) && is('Ann upgraded a settlement to a city', { kind: 'city' }));
check('the robber', is('Player 4 moved the robber to mountains (2)', { kind: 'robber', land: 'mountains', number: 2 }) && is('Player 4 moved the robber to desert', { kind: 'robber', land: 'desert', number: null }));
check('a steal', is('Player 4 stole a card from Player 1', { kind: 'steal', from: 'Player 1' }));
check('a trade with the bank', is('Player 3 traded 3 wood for 1 brick with the bank', { kind: 'trade', give: { wood: 3 }, get: { brick: 1 }, with: null }));
check('a trade between players, as the one who accepts sees it', is('Bo accepted: 1 wood, 2 ore for 1 sheep with Ann', { kind: 'trade', give: { sheep: 1 }, get: { wood: 1, ore: 2 }, with: 'Ann' }));
check('a new turn', is("Turn 2: Player 1's turn", { kind: 'turn', turn: 2, name: 'Player 1' }) && is("Player 2's turn", { kind: 'turn', turn: null, name: 'Player 2' }));
check('whose place it is in the setup', is("Player 2's turn to place", { kind: 'turn', turn: null, name: 'Player 2' }) && is('Setup: Player 1, place a settlement', { kind: 'turn', turn: 0, name: 'Player 1' }));
check('dev cards', is('Player 1 bought a development card', { kind: 'dev' }) && is('Player 4 played a Knight', { kind: 'knight' }) && is('Player 2 played Monopoly on ore and collected 5', { kind: 'monopoly', resource: 'ore', n: 5 })
  && is('Player 4 played Year of Plenty and took 1 ore, 1 wheat', { kind: 'plenty', cards: { ore: 1, wheat: 1 } }) && is('Player 4 played Road Building', { kind: 'roads' }));
check('a lost hand', is('Player 1 discarded 4 wheat, 1 brick', { kind: 'lose', cards: { wheat: 4, brick: 1 } }));
check('awards', is('Player 1 takes Longest Road (2 VP)', { kind: 'award', award: 'road' }) && is('Player 4 takes Largest Army (2 VP)', { kind: 'award', award: 'army' }));
check('a win, without the old picture', is('🏆 Ann wins with 10 victory points!', { kind: 'win' }));
check('a name can be anything', is('collected 2 wood rolled 4 + 4 = 8', { kind: 'roll', dice: { die1: 4, die2: 4 }, total: 8 }));
check('a robber on its way says nothing new', is('Player 1 is moving the robber', { kind: 'moving' }));
check('what it does not know stays a sentence', is('Something new happened', { kind: 'text', text: 'Something new happened' }));

// A roll and what it paid are one line; a robber on its way belongs to whatever sent it.
const log = ["Turn 2: Player 1's turn", 'Player 1 rolled 4 + 5 = 9', 'Player 1 collected 2 brick', 'Player 3 collected 1 ore', 'Player 1 built a road', 'Player 1 collected 1 ore', "Turn 3: Player 2's turn", 'Player 2 rolled 3 + 4 = 7', 'Player 2 is moving the robber', 'Player 2 moved the robber to desert'].map((text, id) => ({ id, text }));
check('a roll takes its cards with it, and only those', JSON.stringify(logGroups(log).map(g => g.map(e => e.id))) === '[[0],[1,2,3],[4],[5],[6],[7,8],[9]]');
check('a log that starts in the middle', JSON.stringify(logGroups(log.slice(2, 4)).map(g => g.map(e => e.id))) === '[[2],[3]]' && logGroups([]).length === 0);

const odd = new Set();
for (let seed = 1; seed <= 20; seed++) {
  const g = playGame({ seed });
  const full = replay(g.options, g.actions).states.at(-1).log;
  if (logGroups(full).flat().some((e, i) => e !== full[i])) odd.add('groups lose an entry');
  for (const e of full) if (logRow(e.text).kind === 'text') odd.add(e.text.replace(/\d+/g, '#'));
}
const known = /^(Setup complete|Player # must discard|Player # has no|Player # is moving|The bank is short)/;
check('in whole games only side remarks stay sentences', [...odd].every(t => known.test(t)));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
