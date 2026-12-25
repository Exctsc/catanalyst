// The two ways to play. `duel` is the 1v1 format of ranked games online: Colonist's own help page
// gives it 15 points, 9 cards and the friendly robber, and there is nobody to trade with but the
// bank. The sources are in docs/2026-12-24/7-screenshot-and-1v1.md.
//   points    needed to win, on your own turn
//   hand      the most cards a 7 leaves alone
//   friendly  the robber may not go beside a player with only two points to be seen
//   trades    whether players may trade with each other
export const FORMATS = {
  four: { players: 4, points: 10, hand: 7, friendly: false, trades: true },
  duel: { players: 2, points: 15, hand: 9, friendly: true, trades: false },
};
export const FRIENDLY = 2; // points that still keep the robber away

export const isFormat = name => typeof name === 'string' && Object.hasOwn(FORMATS, name);

// The rules a game goes by. One without a format, as every game before 2026-12-25, has four players.
export const formatOf = state => FORMATS[state.format] ?? FORMATS.four;
