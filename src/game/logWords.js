// The log's sentences, read back into what happened, so that the screen can show pictures.
// The sentences themselves stay: they are in saved games, and a screen reader says them.
const cardsIn = text => Object.fromEntries(text.split(', ').map(part => { const [n, r] = part.split(' '); return [r, +n]; }));
const CARDS = '((?:\\d+ (?:brick|wood|ore|wheat|sheep)(?:, )?)+)';

const ROWS = [
  [/ rolled (\d) \+ (\d) = (\d+)$/, m => ({ kind: 'roll', dice: { die1: +m[1], die2: +m[2] }, total: +m[3] })],
  [/ rolled (\d+)$/, m => ({ kind: 'roll', dice: null, total: +m[1] })],
  [/^Turn (\d+): (.+)'s turn$/, m => ({ kind: 'turn', turn: +m[1], name: m[2] })],
  // Turn 0 is the setup.
  [/^Setup: (.+), place a settlement$/, m => ({ kind: 'turn', turn: 0, name: m[1] })],
  [/^(.+)'s turn(?: to place)?$/, m => ({ kind: 'turn', turn: null, name: m[1] })],
  [new RegExp(` (?:collected|received starting resources:) ${CARDS}$`), m => ({ kind: 'gain', cards: cardsIn(m[1]) })],
  [new RegExp(` discarded ${CARDS}$`), m => ({ kind: 'lose', cards: cardsIn(m[1]) })],
  [new RegExp(` traded ${CARDS} for ${CARDS} with the bank$`), m => ({ kind: 'trade', give: cardsIn(m[1]), get: cardsIn(m[2]), with: null })],
  // Said by the one who accepts, with the cards as the other one offered them.
  [new RegExp(` accepted: ${CARDS} for ${CARDS} with (.+)$`), m => ({ kind: 'trade', give: cardsIn(m[2]), get: cardsIn(m[1]), with: m[3] })],
  [/ built a settlement$/, () => ({ kind: 'house' })],
  [/ built a road$/, () => ({ kind: 'road' })],
  [/ built a free road$/, () => ({ kind: 'road', free: true })],
  [/ upgraded a settlement to a city$/, () => ({ kind: 'city' })],
  [/ moved the robber to (\w+)(?: \((\d+)\))?$/, m => ({ kind: 'robber', land: m[1], number: m[2] ? +m[2] : null })],
  // The seven or the knight above it says so already.
  [/ is moving the robber$/, () => ({ kind: 'moving' })],
  [/ stole a card from (.+)$/, m => ({ kind: 'steal', from: m[1] })],
  [/ bought a development card$/, () => ({ kind: 'dev' })],
  [/ played a Knight$/, () => ({ kind: 'knight' })],
  [/ played Road Building$/, () => ({ kind: 'roads' })],
  [/ played Monopoly on (\w+) and collected (\d+)$/, m => ({ kind: 'monopoly', resource: m[1], n: +m[2] })],
  [new RegExp(` played Year of Plenty and took ${CARDS}$`), m => ({ kind: 'plenty', cards: cardsIn(m[1]) })],
  [/ takes (Longest Road|Largest Army) \(2 VP\)$/, m => ({ kind: 'award', award: m[1] === 'Longest Road' ? 'road' : 'army' })],
  [/ wins with 1[05] victory points!$/, () => ({ kind: 'win' })],
];

export function logRow(text) {
  for (const [pattern, make] of ROWS) { const m = text.match(pattern); if (m) return make(m); }
  return { kind: 'text', text };
}

// The log in lines: a roll takes the cards it paid with it, and what has nothing to show joins the line above it.
const kinds = new WeakMap(); // a long game's log is read again after every move
const kindOf = entry => { if (!kinds.has(entry)) kinds.set(entry, logRow(entry.text).kind); return kinds.get(entry); };
export function logGroups(log) {
  const lines = [];
  let paying = false;
  for (const entry of log) {
    const kind = kindOf(entry);
    if (lines.length && (kind === 'moving' || (paying && kind === 'gain'))) { lines.at(-1).push(entry); continue; }
    lines.push([entry]);
    paying = kind === 'roll';
  }
  return lines;
}
