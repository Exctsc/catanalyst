// What cost one player the game, in the order to show it: their own missed win first, then
// how the winner won, then the rest. See reasons.js, finish.js and earlier.js.
import { replay } from './engine.js';
import { reasons, startOf } from './reasons.js';
import { finish } from './finish.js';
import { ownEnds, setUpAt } from './earlier.js';

export function verdict(game, states, who) {
  const all = reasons(states, game.actions, who), won = finish(game, states, who), first = all.filter(r => r.kind === 'end' || r.kind === 'missed');
  return [...first, ...(won ? [{ kind: 'finish', ...won }] : []), ...all.filter(r => !first.includes(r))];
}

// The same in pieces, for a worker that posts each as it is ready: { list }, and if there was no
// sure win, { early } at the end: a win set up one turn back, or { early: null, cut } if none was
// found; `cut`: some turns had too many lines to try them all.
export function* verdictParts({ options, actions }, who) {
  const { states } = replay(options, actions), game = { options, actions, state: states.at(-1) }, list = verdict(game, states, who);
  yield { list };
  if (!list.some(r => r.kind === 'searched')) return;
  const from = startOf(states, actions), work = { left: 12000 };
  let cut = false;
  for (const end of ownEnds(game, states, who, from)) {
    const share = { left: Math.min(6000, work.left) }, before = share.left, early = setUpAt(game, states, who, end, from, share);
    if (early) { yield { early }; return; }
    cut ||= share.left <= 0;
    work.left -= before - share.left;
    if (work.left <= 0) break;
  }
  yield { early: null, cut };
}
