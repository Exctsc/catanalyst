# Catanalyst: Progress Log

> Stack: React 19 + Vite 8, plain JavaScript (no TypeScript), no UI libraries, React is the only
> runtime dependency. `npm run dev` · `npm test` · `npm run build` · `npm run lint`.
>
> **State on 2026-11-08 (end of the finish run):** every item in `FINISH.md` Phases 0–3 is done.
> Code lives in the public GitHub repo `Exctsc/catanalyst` (`main`, linked from Home); the app is live at
> https://catanalyst.netlify.app. `npm test`: 712 assertions, 0
> failures across 34 suites. Build and lint are clean. The full product was verified end to end
> in a real browser with drifting pointer clicks (see "Verification").

---

## The look (2026-12-24)

- **Glossy tiles on a warm white table.** The board is pictures of 3D renders, in one folder a look: `src/art/<look>/`, the same file names in each. The usual one is `soft-glass`;
  `?look=<name>` in the address shows another, and a look may hold only the pictures in which it differs. `components/pictures.js` has names and sizes (tested against the
  files themselves), `artFiles.js` finds the files, `python3 tools/pictures.py <renders> <look>` makes them.
- **A thing and its shadow are two pictures.** The four colours of a piece share one shadow, all tiles share one and it lies under the whole island, so nothing is
  dirtied by its neighbour, and in the log and on buttons things stand without any. `ground` on a piece adds the shadow. Pieces are rendered once in grey and coloured by the tool.
- **Players' colours in the state (`COLOURS`) are names**: they are stored in saved games and links and never change. What is shown is a calmer tone (`SHADES`, and `NIGHT_SHADES` on dark blue), in the pictures too. In the page use `paint(colour)`: a variable that follows day and night.
- **Day and night** (`src/theme.js`): the phone's setting until the player picks one (`catanalyst.theme` in localStorage; picking is final, there is no way back to "follow the phone" but clearing it). `index.html` marks the page before it is painted. Every colour is a variable at the top of `game.css`, once for each; `tests/theme.test.mjs` measures the contrast. Never write a colour in a rule unless it is the same by day and by night, like the dice and the number plates. A saved picture gets the variables' values written in.
- **The automatic fit may go below half size** (`MIN_FIT` in `viewport.js`), by hand it may not: on a small phone the board shrinks to the space a trade leaves (`--covered`). Fit shows on a phone only once the board was moved.
- **No roof reaches the pips**: `PIECE`, `RISE`, `TOKEN_Y` and `PIPS_END` in `pictures.js` are tested against each other, and the tool warns when a render stands higher.
- **Harbours**: `dock()` in `gameRules.js` says where one lies, `portName`, `portScale` and `pierTo` in `pictures.js` which pictures it gets. The jetties are drawn between the tiles' shadow and the tiles, the platforms over the tiles. `pierTo` aims a little inside the tile, not at the corner itself, because a drawn tile is smaller than its hex, and stretches the nearest picture to reach from under the platform to there. The two places at the far east and west points lie closer in and are a little smaller. `tests/pictures.test.mjs` checks all 30.
- `land.js` has the few colours the drawn parts share with the pictures and the outline of a tile's face (`FACE_PATH`). `BoardArt.jsx` has the pictures as components, the harbours
  and the action signs; `HexBoard.jsx` puts them together and animates only what is new (`useFresh`, on while `live`).
- **The board lies on sheets**, bottom to top: `.g-land` (tiles, numbers, ports), `.g-island` (robber, roads, houses, places to press), `Spots` (the corners that can be built
  on, lit) and `Trail` (a win). A move only draws `.g-island` again. Boards that stand still and exported pictures (`savePicture.js`) draw it all in one svg.
- **On a wide screen the table runs under everything** and the panels lie on it; a phone keeps its bars. `.g-game` is a grid there (last part of
  `game.css`): the island over the whole height, and one column beside it with the players and the log over the tray, which holds the cards and what
  they buy. `.g-body` is `display: contents`. With `.g-foot` (a replay, a win) the tray lies along the bottom. Whatever opens for a choice lies over
  the log, never over the island. In a window under 830 px high the build buttons lie down.
- **Harbours lie where `dock` in `gameRules.js` puts them**: straight out from the middle of their two corners, one hex size away, for old saves too. The board is
  only as wide as its harbours (`PADDING_X`, `PADDING_Y`), so an island fills a phone from side to side.
- **The log has one line for a roll and all it paid** (`logGroups` in `game/logWords.js`). In a replay the hands give way while the Analysis tab is open.
- **White is what can be pressed or belongs to a player, dark ink is the one main button, gold is what is picked or new, purple (`--g-other`) is the what-if and nothing else.** The colours are variables at the top of `game.css`.
  A resource card is its tile (`ResourceIcon`), with its count on a white disc in the hand. One typeface, Figtree, for everything.
- **The four scores are one row** over the log on a wide screen (`g-players-row`), and they stay in sight while something opens under them. On a phone the
  tray has a small handle on its edge, the cards across the whole width, the prompt with undo beside it, and the build buttons.
- **During setup every free corner is lit**; the mouse or the arrow keys on one outline its tiles and say how many pips it has, and the column
  shows what it would bring (`Corner.jsx`, `cornerBrings` in `game/analysis.js`; `wire.js` carries the corner there without drawing the game again). After setup the corners show only in the editor.
- **A what-if lies on a lilac table** (`OtherFloor`, on `HexBoard`'s `other`) with a sign over it (`WhatIfSign`), so it is never taken for the real game. The
  comparison uses the same two tables.
- **A comparison never dims a board.** Gold is what only this game has, dashed is what only the other has, and the legend lies on the table. On a phone
  "Large" gives one board the whole height, and a press on it turns to the other.
- **Nothing covers a number.** The robber stands behind his tile's number, his gold runs along the tile's edge, what only the other game has shows
  through in a dashed line (`piecesOnlyIn` says which piece and whose), and the sums of a win hang over a road (`byRoof`).
- **`Verdict.jsx` is the page behind "What cost the game?"**: one live island (`Stage`) that plays the line move by move (`playOut` in
  `game/lineWords.js`), marks only the new piece (`lineMarks`), shows the hand with what each move takes and gives (`cardMoves`) and counts the points,
  one sentence (`lineSaid`), one button, and the facts as one line each, which say the rest when pressed. Pressing a fact shows its
  place on the island. A chance is drawn as cards face down, the winning ones turned up (`Odds`). `game/headline.js` picks the headline (tested): a win or a chance they had, else what
  cost them the most cards against the winner (`cardCost` in `game/reasons.js`: robber, dice, the bank for a resource with no settlement on it) if that is a
  city's worth, else never or late building, else since when they were behind. A chance they played and lost is `taken`, never missed. The page opens from the win and from the Analysis tab.
  A fact that did not set the player back next to the winner (`setBack` in `game/reasons.js`, tested) goes under "Not the reason"; so does a
  resource left for a corner with more pips and never bought from the bank. A tile to notice
  gets its edge drawn, never a ring over its number.
- **On a what-if line the column has a third tab, "What if"**: whose cards differ from the real game, and the ways back.
- **The online panel** is a room code, one button for the link and one card a seat; the rules of play are folded away under it.
- **Nothing gives a roll away before the dice lie still**: `useLanded` in `GameScreen.jsx` keeps hands, scores and the log on the state before it.
- `Twin.jsx` is one island that tears into two along a seam: the comparison (`Compare.jsx`) and the home screen (`Hero.jsx`) use it. The dice
  stand on the seam because both games get the same ones. `compareLines` says per roll what each game was paid (`pays`) and by how much
  they are apart (`gap`), and keeps the shared moves before the fork (`trail`).
- **The board can be played by keyboard**: Tab to it, arrows go from place to place, Enter presses. `game/cursor.js` picks the place and says it
  aloud (tested); `HexBoard` gathers the places from whatever can be pressed at that moment.
- Keep `:has()` off `:root` and off anything that wraps the board: it made every step of a replay restyle the whole page.
- `Dice.jsx` CSS cubes, thrown in from the right and in sight from the first frame; `Icons.jsx` one set of signs instead of emoji.
- `die.js` is how a die lies: the face on top is what was rolled, as with real dice, and you look down on it from 60 degrees. The top is bright, the sides darker (tests/die.test.mjs).
- `docs/art-directions/` holds five flat art directions, drawn in code (`src/`). Tony turned all five down on 2026-12-24 and picked glossy "soft glass" renders.
- `Timeline.jsx` the replay's strip: a lane a player, filled as high as their points, and pins to look at again (data in `game/timeline.js`). A sign on the table says
  the turn and what was just done, or why the pin under the mouse is there; a pin rings the places where that build was possible (`couldBuild` in `game/moments.js`). That sign is always about
  the board as it stands: what the mouse is over on the strip gets a tag of its own right there; "Try another move here" stands at its end. Points read the same there and in the list.
  `Compare.jsx` both games, one tile a player and the road that forks (`forkSigns`). The strip's signs are drawn once: only the handle knows where the replay
  stands, and its flag says the turn and what was just done.
- What a scrub step does not change must stay the same object: `Land`, `Port`, `Road`, the houses and the log are memoised, and
  the log and the sounds wait while the handle is held.
- **A win keeps the board readable**: the winner's pieces are lifted one by one and the tiles round them take the winner's colour along their edge, the others step back a little, and a light runs along the winner's
  roads. The robber's tile goes dull under a grey veil.
- **What just happened is staged.** `game/events.js` works out which cards moved, whose points to count and in what order (tested);
  `Flights.jsx` flies the cards, `Won.jsx` and `Count` in `HexBoard.jsx` count a win, `GameLog.jsx` + `game/logWords.js` show the log in pictures.
- **Anything that keeps moving sits on a sheet of its own** (`Beckon`, `Trail`: transform and opacity only). An animation inside the board's own
  svg draws the whole board again every frame, so those are short.
- `Hero.jsx` replays turn 75 of a game the test bots played: what happened, and the same position with one more road.
  "Try this turn" opens that very moment as a what-if (`game/example.js`, packed like a shared link; `tests/example.test.mjs`
  checks that what the page says about it is true). A what-if before its first move does not open on both boards and does not
  offer the real turn yet: there is nothing to compare.
- **Nothing lies on a harbour.** A phone's board leaves room for the tab of the card tray and for the sign of a what-if; on a computer
  a long line about a move has its own strip above each of the two boards.
- `Analysis.jsx`: pips, rolls and where the cards came from. The header's other buttons are in one menu (`#more`, a popover).
- When every development card nobody has seen is a victory point, buying one is certain, and the search counts it so.
- `game/verdict.js` runs in a worker. `game/winline.js` is the search; `tests/win-oracle.mjs` is the slow one it is checked against.
- Font: Figtree (SIL Open Font License, `src/fonts/OFL.txt`), served from here.

---

## What it is

A training tool for competitive Catan players: build any board, set up any position, control the
dice, and replay or branch any game. Hotseat (one screen) is the only play mode. Online
multiplayer, AI and chat are deliberately out of scope.

---

## Architecture

```
src/
  main.jsx, index.css        Vite entry
  App.jsx                    screen switcher (home / editor / game / guest), game library, autosave, import/export, ?board= and ?join= links, hosting + joining
  game.css                   the whole theme: CSS variables + every g-* class
  components/
    Home.jsx                 new game (board + dice mode), join a friend's room, saved games, board editor, import
    Cards.jsx                resource cards, click-to-pick rows, trade panel
    BoardEditor.jsx          per-hex terrain/number, per-port type, validation + free mode, share code, start
    DiceSetup.jsx            dice-mode picker used by Home and the editor
    FilePicker.jsx           styled button standing in for a native file input
    GameScreen.jsx           the play screen + sandbox panel, replay panel, analysis tab, trade UI
    HexBoard.jsx             SVG board; renders only from gameRules geometry + gameState.board
    BoardViewport.jsx        zoom/pan frame around the board (CSS transform)
    BoardArt.jsx             tiles, pieces and robber as pictures; harbours and bar icons in SVG
  game/                      pure, no React — all tested in Node
    gameRules.js             geometry: vertices, hexes, edges, adjacency, port slots, board extents, standard counts, DEFAULT_BOARD
    gameState.js             createGame(options) → initial state; default export is a fixed-seed game for tests
    gameActions.js           every rule as a pure (state, …) → state | error string
    engine.js                dispatch(state, action), replay, applyAction, newGame, turnStarts, branchGame
    rng.js                   counter-based seeded PRNG (mulberry32) + shuffle + randomSeed (the only Math.random)
    dice.js                  random / balanced / scripted dice, script parsing, setDiceQueue
    boardGen.js              random + balanced board generation, validateBoard, terrain/number/port vocabularies
    boardCode.js             28-char URL-safe board codes
    sandbox.js               position-editor edits as actions, and `resume`
    saveFile.js              export/import format, autosave library (de)serialisation
    analysis.js              pips, expected income, roll histogram, income breakdown
    boardImage.js            screenshot tracing: colour → terrain, two-click alignment
    pieceImage.js            roads, settlements and cities from an aligned screenshot
    targets.js               what a press on the board means: the nearest corner or edge that fits
    arrows.js                arrows and rings on the Big board
    moments.js               turns worth another look, for "What cost the game?"
    reasons.js               what held a player back over the whole game, for the same panel
    viewport.js              zoom/pan maths
    online.js                online protocol: seats, who may act, host/guest message reducers (pure)
  net/
    peer.js                  PeerJS transport: host a room / join by code, heartbeat, error text
  audio/                     synthesized Web Audio cues + state-diff → cue mapping
tests/                       *.test.mjs suites (npm test runs each with node) + bot.mjs
netlify.toml                 build, publish dist, SPA redirect
```

### The engine (why replay, branching, autosave and export are cheap)

- **A game is `{ options, actions }`.** `options = { seed, board, diceMode, diceQueue }`.
  `createGame(options)` is pure, so the initial state is reproducible; every later change is a
  plain serialisable action run through `dispatch(state, action)`.
- **`dispatch`** maps `action.type` to the pure functions in `gameActions.js`, `dice.js` and
  `sandbox.js`. It returns the next state, the same state for a no-op (rolling twice), or an
  error string; it never throws on a malformed action. Action types: `roll`, `endTurn`,
  `placeSettlement`, `placeRoad`, `upgradeToCity`, `bankTrade`, `discard`, `moveRobber`, `steal`,
  `buyDevCard`, `playKnight`, `playRoadBuilding`, `skipRoadBuilding`, `playYearOfPlenty`,
  `playMonopoly`, `proposeTrade`, `acceptTrade`, `declineTrade`, `setDiceQueue`, `sandbox`.
- **All randomness is seeded.** `rng.js` is counter-based mulberry32: the n-th draw for a seed is
  a pure function of `(seed, n)`, and `state.rng = { seed, n }`. Dice, steals, the dev deck shuffle
  and random boards all draw from it. Only `randomSeed()` touches `Math.random`, once per new game
  at the UI boundary; `tests/engine.test.mjs` fails if any other game module does.
- **`applyAction(game, action)`** appends the action only if the state changed. The UI's `act()`
  takes one action or a list (applied in order before a single `setGame`, so a two-step click such
  as "apply dev cards + knights" can't lose an update).
- **`replay(options, actions)`** returns every intermediate state, or the first failing action.
  The replay viewer, the Analysis tab's history, imports and autosave loading all use it.
- **Determinism is tested by playing.** `tests/bot.mjs` is a deterministic scripted player that
  drives whole games through `dispatch` only. `engine.test` plays a full game to a winner twice
  and asserts the two action lists and final states are deep-equal, and that replaying the
  actions (also after a JSON round trip) rebuilds the identical state.

### Board data

The geometry (vertex/edge/hex positions and indices, port slot positions) lives only in
`gameRules.js`. The per-game layout lives only in `gameState.board = { tiles, numbers, ports }`.
HexBoard draws hex polygons from `HEX_TO_VERTICES` and centres from `HEX_CENTERS`; nothing
re-derives geometry. The robber starts on the desert (or off-board for a free-mode board with
none).

---

## Features

**Rules (base game, 4 players, hotseat)**
- Snake-order setup (1,2,3,4,4,3,2,1), one settlement + connected road per turn, second
  settlement grants starting resources.
- Roll-before-act: building, trading and ending the turn need a roll first; dev cards can be
  played before rolling.
- Production with city ×2, robber hex blocked, bank-capped.
- Robber: discard half (rounded down) over 7 cards, move to a different hex, steal one random card
  (seeded) from an adjacent opponent with cards.
- Placement rules: distance rule; play-phase settlements must touch the owner's road; roads must
  connect and **cannot extend through an opponent's settlement or city**; setup road must touch
  the settlement just placed.
- **Supply limits**: 5 settlements, 4 cities, 15 roads; upgrading returns the settlement piece.
- Bank trades at 4:1, 3:1 (generic port) or 2:1 (resource port).
- **Player-to-player trades**: the current player offers any counts to one opponent after rolling;
  the opponent accepts or declines on the same screen; the offerer can withdraw; both hands are
  re-validated at accept time; End Turn clears a pending offer; all logged.
- Development cards (25-card deck): Knight, Road Building, Year of Plenty, Monopoly, Victory Point
  (hidden, counted toward the owner's 10). One play per turn, not the turn it was bought.
- Largest Army (3+ knights, strictly more), Longest Road (5+, longest trail, broken by opponents'
  buildings), win at 10 VP; every action rejects after a win.
- **Player index validation** on every action ('Invalid player'), plus vertex/edge bounds.
- **Turn counter** = round number, shown as "Turn N" in the header.

**Play controls** (added after the run, at Tony's request): the bottom bar is a row of picture
tiles (Trade, Dev card, Road, Settlement, City, Roll dice / End turn) with pieces left (or cards
left in the deck) as a badge and the cost shown as cards on hover; a tile greys out when that
move is impossible right now. Picking Road, Settlement or City makes exactly the legal spots
glow on the board (`legalSpots` in `engine.js` asks `dispatch` about every edge or corner, so
cost, supply, phase and placement rules all count); setup and Road Building glow automatically.
A one-line prompt says what to do next. Trading is one panel of clickable resource cards
(terrain pictures, port rates on your cards): pick what you give and get, then trade with the
bank (`bankTradePlan` turns e.g. 8 brick for ore + wheat into two 4:1 trades) or offer it to a
player. Discard, Year of Plenty and Monopoly use the same cards instead of number boxes and
dropdowns.

**Online play** (added after the run, at Tony's request): **Play online** in a game opens a room
(6-character code, invite link `?join=CODE`). Guests enter a name and the code on Home, then take
a seat (one each; the host can take one back). Seats nobody takes are played on the host's screen.
The host's browser is the authority: `hostReceive` checks each guest action's acting player
(`actorOf`) against the seat list, applies it with the normal engine and broadcasts the appended
actions; guests rebuild the game from the first sync and apply appends in order, asking for a
resync if one is missed. Sandbox edits and scripted dice are host-only. Each screen shows its own
seat's hand and dev cards, glows spots and enables controls only on its own turn, answers only
trades addressed to it, and shows "Waiting for …" otherwise; guests get no Replay, Edit position
or Analysis. A 4-second heartbeat drops a silent guest after 15 s (their seat returns to the host)
and tells a guest when the host is gone.

**Training features**
- **Board generator**: random, or balanced (no adjacent 6/8, no adjacent equal numbers).
- **Board editor**: click a hex for terrain + number, click a port for its type; validation against
  standard counts with a free-mode toggle; start a game from it.
- **Board from a screenshot** (added after the run, at Tony's request): on Home or in the editor,
  load a jpg/png; click the centre of the top-left hex, then the bottom-right hex (`alignFromHexes`
  in `boardImage.js` turns those two image points into a placement). `readBoard` then does the rest;
  how it handles light is under "The light of a picture" below.
  **Numbers are read too** (`readToken`/`detectNumbers`): within each hex the token is the pale
  patch holding the most separate ink marks; small marks low in it are pips (a blurred bar is
  counted by its length), tall marks are digits. Pips pick the pair (1→2/12, 2→3/11, 3→4/10,
  4→5/9, 5→6/8), two digits mean 10–12, a closed loop makes 9 not 5, two loops make 8 not 6, and
  red ink forces 6/8. Unread tokens are left blank and counted in the panel.
  **Ports are read too** (`findShips`/`detectPorts`): each coastal edge is checked a little out to
  sea for white sail; the strongest sail is a ship, and its edge is the one whose two corners the
  orange plank docks run to (a small fan of lines per corner absorbs a rough alignment). The
  sail's icon gives three features (ink share, how much is one piece, that piece's aspect), and
  the standard set (4×3:1 + one of each resource) is assigned by the lowest total distance to six
  measured icon profiles. Terrain sampling ignores near-white/near-black pixels (tile icons,
  tokens, text). Colonist puts ports on different edges than our standard slots, so ports can
  now sit on any coastal edge: validation requires a coastal edge and no shared corner, board
  codes gain version "2" (adds a 5-bit coastal edge per port; standard-slot boards keep the short
  "1" code), and the editor's port panel has ◀ ▶ Move along the coast.
  Verified on a real Colonist screenshot: terrain 19/19 and numbers 18/18 for seven click
  positions (up to ±20px) at 100/60/45% size; ports 9/9 except the sloppiest clicks (8/9).
  At 35% size numbers are 17/18 and several port icons swap. Browser-verified end to end. Our own low-res
  (800px) board reads about 11 of 18; small cream tokens blur, and validation shows the gaps.
- **Board codes**: `1` + 27 base64url chars (7 bits per hex, 3 per port); `?board=<code>` opens it
  in the editor; Share section with code field, Copy link and Open link.
- **Dice modes** chosen at start: Random; Balanced (36-combination deck, reshuffled when fewer
  than 13 remain); Scripted (queue of totals or `a+b` pairs, editable mid-game from the sidebar,
  random once empty).
- **Sandbox** ("Edit position"): choose a player and a tool (settlement, city, road, robber,
  remove) and click the board; set any player's hand, dev cards and knights played; choose who is
  to move and whether they have rolled; "Done" resumes normal rules.
- **Replay viewer**: first / back / forward / last, a slider, "Jump to" any turn, "Play from here"
  branches into a new game (original kept), "Back to live game".
- **Save / load / export**: every game autosaves to `localStorage` (`catanalyst.games.v2`, wrapped in
  try/catch); Home lists them with Resume / Delete; Export downloads `.json`; Import validates
  structure and replays every action, rejecting bad files with a specific message.
- **Analysis tab**: pip overlay on every open intersection; pips per resource per player; expected
  cards per roll; histogram of rolled totals against the 2d6 expectation (bars + expectation ticks
  + a numeric table); income breakdown (rolls, setup, trades, dev cards, stolen; robbed, discards,
  Monopoly). Follows the replay position when replaying.

**Shell**
- **Board art** (added after the run, at Tony's request; **replaced on 2026-12-24 by pictures, see "The look"**): drawn in SVG in `BoardArt.jsx`, no image
  files or licences. The whole board area is sea (the frame's background) with a sand beach around the island; each tile has a soft bevel and
  an illustration above its token (pines, sheep, wheat, bricks, snowy peaks; a cactus fills the
  desert); settlements are houses, cities a tall house with a hall, the robber a pawn standing
  in the illustration's place; roads get a highlight; harbours are round medallions showing the
  resource's picture (an anchor for 3:1) over the rate, joined to their two corners by wooden piers
  (the SVG allows overflow so medallions on far coastal edges are not clipped). Art, sea and tokens hide while tracing a
  screenshot so the image shows through. All art ignores the pointer, so click targets are
  unchanged.
- Home screen with the two-sentence pitch, new game options, saved games, editor, import.
- Zoom and pan: wheel / trackpad pinch / touch pinch, 0.5×–3×, pan limits keep 120px on screen,
  − / zoom % / + / Fit buttons. The board opens fitted to the frame (it magnifies in a big
  window; it used to stop at 100%), and a one-time hint in the corner says how to zoom and pan,
  dismissed by its × or by the first zoom/pan and remembered in `localStorage`. Drag vs click threshold 12px; pointer capture is taken only once a drag is
  confirmed (see the lesson below).
- Synthesized sound cues (no audio files) with mute + volume persisted in `localStorage`.
- Action log in the sidebar, coloured by player.

---

## Tests (`npm test`)

34 suites, 712 assertions. Original suites: `roads`, `setup`, `cities`, `trade`, `robber`, `win`,
`log`, `devcards`, `largestarmy`, `longestroad`, `turnlock`, `ports`, `viewport`, `sound`. Added in
the finish run: `board` (state-owned layout), `roadblock`, `connectivity`, `supply`,
`playerindex`, `turncounter`, `playertrade`, `engine` (rng, dispatch, full scripted game twice +
replay), `boardgen` (400 seeds; validation), `boardcode` (300 boards round-trip, malformed codes),
`dice` (balanced distribution over 3,600 rolls, scripted queue, mid-game edits replay), `sandbox`,
`replay` (stepping, jump-to-turn, branching), `savefile` (round trip, 13 malformed-file cases,
tolerant library parsing), `analysis`. Added after the run: `boardimage` (colour classification,
whole synthetic screenshots with tokens, pieces and noise, two-click alignment) and `tokens`
(synthetic number tokens in a 5x7 font: every number, square and round tokens, a pale decoy,
blurred pip bars, a whole board) and `harbours` (coastal edges, ships found by their docks on a
synthetic sea, the 4+5 type assignment, version-2 codes, port placement validation) and
`buildui` (legal spots in setup and play, the shown build costs match what the rules charge,
bank trades picked on cards) and `online` (who may make each move, seats, malformed and
out-of-seat messages refused, a whole game played through a host and two guests ending on
identical states, resync after a gap, leaving and reclaiming seats).

Fixture changes made because a rule changed (no assertion was weakened): play-phase settlement
fixtures in `win` and `longestroad` gained a road to the spot (connectivity rule); the city-win
fixture in `win` holds 3 cities + 3 settlements instead of 4 + 1 (4-city cap); `setup` reads tiles
from state instead of a duplicated constant.

---

## Verification (real browser, 2026-11-08)

Driven in the Claude desktop app's browser pane against `npm run dev` (and `npm run preview` for
the Netlify item). Every board click was a drag of 2–3px, never a zero-travel click.

- A full game from setup to a win on a **balanced board with Balanced dice**: Player 1 won at
  turn 7 with 3 cities, 1 settlement and 3 hidden VP cards (109 actions), including rolled 7s,
  discards, steals, a Knight, bank trades and player trades.
- Edited a board (number swap), took its code, reloaded from `?board=`: identical board.
- Sandbox: placed a settlement, road and city for two players, resumed, rolled normally.
- Exported the won game, imported it (identical win), replayed it, jumped to turn 4, stepped,
  branched from there and played on in the branch; both games kept in the list.
- A fresh tab's console had **no errors** through those flows.

### Bugs found and fixed during verification
- **The board shifted ~9px between setup steps.** The status chip ("Place a settlement" vs
  "Place a road") wrapped to two lines next to the new header buttons, changing the header's
  height and re-centring the board, so a click aimed at the previous position missed. The header
  is now one line at any status (chip truncates with an ellipsis, full text in `title`).
- `form_input` on a native `<select>` does update React state; an earlier "it didn't work" was a
  stale screenshot. Screenshots in the pane can lag one frame behind; read the DOM to confirm.

### Lesson kept from earlier: verify input with a press that moves
`BoardViewport` once called `setPointerCapture` on every `pointerdown`. While capture is held the
browser retargets `pointerup` (and the compatibility `mouseup`) to the frame, so `click` lands on
the frame and an intersection's own `onClick` never runs — every real click that moved a pixel
failed while zero-travel synthetic clicks passed. Capture is now taken only once a gesture crosses
`DRAG_THRESHOLD` (12px). The Node suite cannot see this class of bug; only real pointer input can.

---

## Known issues and limits

1. **Hotseat trust model.** On one screen the current player's hand and dev cards (including
   hidden VP cards) are visible to whoever is at the keyboard. Online, each screen shows only its
   own seats' cards, but guests receive the full action list, so someone who opens developer
   tools could work out other hands: fine between friends, not cheat-proof.
2. **Road Building "Skip" forfeits free roads** (forgiving simplification to avoid soft-locks).
3. **Discard requirement is computed at roll time**; a hand changing mid-discard (impossible via
   the UI, possible via sandbox edits during a pending discard) would leave it stale. Sandbox
   `resume` clears any pending robber step.
4. **Log and action history grow unbounded**; fine for a game, no trimming.
5. **Longest Road is an exact DFS**, exponential in the worst case; fine for ≤15 roads.
6. **Balanced boards use rejection sampling** (~3% of deals pass, ~35 tries); fine in practice.
7. **Autosave rewrites the whole library** on every change; fine for dozens of games.
8. **Zoom/pan isn't persisted and the board has no keyboard control** (buttons are focusable).
9. **Sound cues come from state diffs**, so bank and player trades play their cue explicitly.
10. **Copy link** depends on clipboard permission; when refused (e.g. some embedded browsers) the
    button stays as is, and the code field and Open link still work.
11. **Phones (≤720px wide)** get their own layout: the board fills the width; the sidebar
    (players, log, online room, plus Home / Play online / Export / Replay / Edit position and
    sound) is a slide-out ☰ menu; the tray folds away ("Hide cards", and it unfolds itself when
    your turn starts); tiles and cards shrink to fit six tiles on one row; pop-up panels span the
    screen; board hit targets grow on touch screens (vertex r=22, edge 26). Cost tooltips are
    hover-only, so phones don't show them. The editor stacks its sidebar under the board. Landscape
    phones get the desktop layout. Below 1100px the header brand shows only the ⬡ icon.
12. **Screenshot tracing assumes the standard orientation** (rows of 3-4-5-4-3, pointy-top hexes)
    and Colonist-style ships for ports (white sails, orange plank docks). A rotated board can't be
    read. A robber or piece on a token, very sloppy clicks or a very small screenshot leave spots
    in doubt; the check card asks about each. The light, blur and crop cases were measured on
    pictures we drew, in `docs/2026-12-24/7-screenshot-and-1v1.md`, not on real screenshots.
13. **Port icon profiles are measured on Colonist's current art**; new artwork means re-measuring
    the six rows in `ICON_PROFILES`.
14. **Online play needs a direct browser-to-browser connection.** The free PeerJS server only
    introduces the browsers. A VPN (Cloudflare WARP on Tony's Mac blocks it completely) or a strict
    school/work network can stop it; there is no relay (TURN) server, so the guest gets a clear
    message after 20 s. The fix if it matters: a TURN service (e.g. Cloudflare or Metered, both
    need an account) added to the Peer config in `src/net/peer.js`. Guests' own copies are not
    saved; the host's game autosaves as usual. A guest who drops can rejoin with the same code.
15. **Hosting**: live at https://catanalyst.netlify.app (`npm run deploy`). Netlify's free plan
    pins a 202×64 "Powered by Netlify" badge iframe over the bottom-right corner; a `:has(#nl-badge-frame)`
    rule in `game.css` pads the tray, sidebar and Home so it never covers a button.

---

## Added 2026-12-24 (branch `rival-study-and-flip-modes`)

- **What if** (`src/game/whatif.js`, `WhatIf.jsx`): a line is an ordinary game that starts with the
  parent's first `at` actions and then `setDiceLine` (the parent's later rolls) or `freshLuck` (a new
  seed). While a dice line lasts, `drawDice` still makes the game's own draw and throws it away, so
  the rng moves exactly as it did in the parent: repeat the same moves and you get the same steals and
  the same dev cards. The library entry's `parent` is now `{ id, at }`.
- **Flip modes** (`src/game/twist.js`): `options.twist` is `'pips'` or `'hexes'`. While hidden,
  `state.board` has `null` numbers or `'hidden'` tiles and `state.hidden` holds the loose pieces in
  sorted order. The last setup road deals them from the game's rng.
- **Share links** (`src/game/shareLink.js`): `#game=<code>`, a compact text form of the game, deflated
  and base64url. It is in the hash, so the host's logs never see it. Any move the compact letters can't
  say exactly is written as JSON, so a link never changes a game. A note (200 characters at most) is the last
  item, only there if one was written, so older versions of the site still open the link. It is shown as text, never as HTML.
- **Rules version** (`RULES` in `gameState.js`, `options.rules`): files with no number replay under
  rules 1 (seat-order payment, and the game ends the moment anyone has 10), so games saved before this
  branch still replay move for move and keep their winner. Bump it whenever a rule changes
  what an old action list would do.
- **Two tabs** (`mergeLibrary`, `takeStored`): a save writes only the games changed in this tab on top of
  what is stored, and the `storage` event brings in the other tab's games, moves and deletions. A game
  that can't be read is left in storage, not dropped.
- **Storage slot** (`openLibrary`): games now live under `catanalyst.games.v2`. The site before this branch
  rewrites all of `catanalyst.games` on every save, so a tab still running it would have wiped newer games.
  The old slot is read on every load (new games, and moves added since) and left alone, unless the browser has no
  room for both copies. So going back
  a version loses nothing. **Use a new slot again if a later version stores something this one would drop.**
- **Undo** drops the last action. Undoing the editor's "Done" opens the editor again (`leftEditing`), since
  the edits are still there but not settled. It is off online and in the replay, and a what-if line can't undo past
  the moment it was cut at.
- **Comparing** (`compareLines`, `piecesOnlyIn`): the two games are lined up by rolls since the cut. A line
  that has only repeated the real moves is put against the very same moment, so it starts level. A share
  link from a line carries the real game's later moves too and opens on both boards.
- **Real turn** (`compareLines().turn`, `playReal`): on a same-dice line, the rest of the current player's
  turn as it went in the real game. Turns match by how many have ended since the cut. A move that is not
  possible is left out and named (`leftOut`). It stops only at a choice nobody made (`waiting`: discard,
  robber, steal, free road, setup), which the player makes by hand; `placeIn` then finds where the real turn
  goes on. Not offered once the turn has gone another way. `playRound` does this for everyone up to the next
  turn of the player whose move was changed (`cmp.mover`).
- **Dev pile**: under rules 2 an edit keeps the pile to what the 25 cards leave (`trimDeck`). `editProblem`
  refuses impossible hands in the editor; `positionWarnings` only points out impossible pieces.
- **Browser Back** goes from a game or the editor to Home (`history.state.inside` in `App.jsx`). It first closes what lies
  on top: the comparison or Big board, then the replay. `history.state.over` in `GameScreen.jsx` counts those steps, and
  Home goes back over all of them at once.
- **Ways out**: the header has "✕ Close replay" and "✓ Done editing" while either is open.
- **Presses on the board** go through one click handler on the svg and `boardTarget`: the nearest corner or edge, with
  the spots that fit counted as nearer. Only edges while a road is placed, only corners while a building is.
- **Greyed tiles** can be pressed: `aboutTile` says why, with the cost as cards and a tick on those in the hand.
- **`useGains`**: a green +n on the cards that came in with the last move.
- **The light of a picture** (`light.js`, `readBoard.js`): the paper of the number tokens is found first and shows the light
  (dimmed, warm, night look); every colour is put back to daylight by it. The lands are then shared out over the hexes
  all at once, so that the known counts (4, 4, 4, 3, 3, 1) are met with the least difference in colour. A hex that looks
  more like another land's hexes is still given that land: a board need not be a normal one. Dark tokens with light ink
  are read inside out.
- **The check card** (`CheckCard.jsx`): everything in doubt (`check`, `checkLand`, `checkPorts`, `pieces.doubt`) comes up
  spot by spot, enlarged from the picture, with our reading beside it. After reading, the board shows only what was read. The
  picture is no longer under it, because its own numbers showed through and made a misread one look right.
- **Ports a crop cut off** (`fillPorts`): from three ships on, those seen are kept, the others are filled in and marked as guesses.
  One guess puts all nine up for checking (`portsToCheck`): in tight crops a port that looked sure was wrong too often.
- **Things a reading can't hide**: a number the board has too many of (`overCounted`), a colour with fewer than two houses
  (`shortOfHouses`), and coast outside the picture (`edgesOutside`) are each said in words in the editor.
- **1v1 ranked** (`format.js`): `state.format` is only there for `duel`. Points to win, the safe hand, trades and the friendly
  robber (`robberHexes`) all come from `formatOf(state)`. Files and links of a 1v1 game are version 2, others are unchanged.
- **Pieces from a screenshot** (`readPieces`, `piecesFor`, `pieceEdits`): the bare borders show how far the two clicks were
  off, which is put right first. An edge where the border does not show has a road; the colours of those edges are the
  players; a building is a player's colour spread out from a corner, a city a bigger one. Borders come in two kinds, one
  with a colour of its own and a thin line with land right up to it, and the kind that explains more edges is used. Each
  colour goes to the player it looks most like. A reading that breaks the rules a lot (roads that lead to no building)
  is dropped whole. The robber, hands and dev cards are not read.
- **Reload** opens the same game again, at the shared moment if it came from a link (`sessionStorage`, `catanalyst.open`).
- **What cost the game?** (`reasons.js`, `moments.js`, `Verdict.jsx`): both players' final points and when the winner went
  ahead for good, how close the last turn came to a tenth point (`missed` or `short`), what a player never produced, how late they grew, dice against average, the robber. Then the turns: turns that ended with a city or settlement still
  possible, cards lost to a 7 (with the hand the turn ended on), Longest Road or Largest Army lost. Facts, no verdict.
- **Log lines are buttons**: each opens the replay just before that move. In a replay the lines still to come are faint.
- **Undo** takes back a whole real turn played in one press.
- **Names**: ✏️ on Home renames a saved game; a second what if from the same turn gets a number.
- **Doubtful ports** (`unsurePorts`): an icon unlike the measured ones is ringed, and three or more mean another site's
  drawings, so all nine are.
- **Position editor**: `clickEdit` turns a board click into an edit (tools `build`, `robber`, `remove`).
  `setName` names a player. A game left in the middle of an edit opens in the editor again.
- **Replay stops** (`replayStops`): one visit to the editor is a single step. The arrow keys step.
- **Big board** (`ShowBoard.jsx`) shows every hand, so it is not offered in online games.
- **Arrows and rings** (`arrows.js`, `Drawing.jsx`): on the Big board only, gone when the position changes, not saved with the game.
  `savePicture.js` turns the board's svg into a PNG; that works because the board is drawn with plain attributes, so keep it that way.
- **A win let go** (`winningMove` in `moments.js`): one settlement, city, road or knight, after at most two bank trades, at any moment of the
  player's own turns. Dev cards are left out: what is on top of the deck is luck.
- **How it was won** (`finish.js`): the winning move, the roll that brought its cards, and the robber on every hex on the loser's last turn,
  each played on with everyone's real moves to the end. Every victim and every card that could be stolen is tried, and then anything the winner
  could still build after two trades with the bank. A line that gets stuck proves nothing and is not counted. A knight never played is tried at the end
  of that last turn only.
- **Trades on a what if** (`playReal`): a real settlement or city that no longer fits is built after one or two bank trades if those
  pay for it (assumption: nobody lets a point go for that). Roads and dev cards are left out instead.
- **Lining up a picture** (`lineUp.js`): `settle` follows the borders and is exact, but only finds them within 0.15 of a hex. In between, a
  search for the spot where each hex has one colour finds the board up to 0.45 of a hex away. Glossy tiles never have one colour,
  so a small gain there does not move a board that already fits.
- **Whiter paper** (`readToken`): a shine or a pale table can run into a token. If the patch is no disc or square, it is looked for again with less grey allowed.
- **A crooked line-up** (`readingProblem`): land more than two hexes over what a normal board has is refused, with "Use it anyway".
- **Turn number**: `setTurn` takes `turn`; only changing the number keeps the turn's dev card as played.
- **Turn order of a screenshot**: no picture shows it for sure, so the board editor asks. `setColour` swaps two players' colours; seats and names stay.
- **`since`** in `compareLines`: whole turns after the first new move, and how many went move for move as in the real game.
- **Board editor** (`BoardPalette.jsx`): pick a picture, click the board. No dropdowns.
- **Screenshot check** (`hexesOutside`, `readingProblem`): a reading with hexes outside the picture, or with
  fewer than half the numbers, is held back and explained. "Use it anyway" still applies it.
- **Doubtful numbers** (`settleNumbers`): the 18 tokens of a real board are known (6 and 8 in red, one 2, one 12,
  two of the rest), so a number read once too often is shared out the way that fits best, and every hex it could be
  is ringed for the player to check. Tokens in small pictures are read enlarged.
- **Real turn** skips a line's change of luck (`isLuck`) and is only offered to the player whose turn it was.
- **Comparison and Real turn are off in online games**: they show every hand.

## Assumptions

**1v1 and screenshots run (2026-12-25)**
- **1v1 ranked follows Colonist's rules**: 15 points, 9 cards are safe, friendly robber, no trades between players. Where
  Colonist does not say: half is rounded down as always, a knight follows the friendly robber too, and the robber also stays
  off tiles next to the mover's own settlements while they have only 2 points.
- **Friendly robber counts points everyone can see.** Hidden victory point cards do not lift the protection.
- **The bank stays at 19 of each** and the order of the first settlements is first, second, second, first.
- **Our balanced dice are a 36-roll deck, reshuffled under 13 cards.** Colonist's own balanced dice are not published in
  detail, so ours are close, not the same.
- **A picture with pieces of exactly two colours is taken for 1v1**, and the editor says so. One press makes it 4 players.
- **A number the board has too many of puts every hex with it in doubt**, even if each was easy to read.

**Trust and look run (2026-12-24, second branch)**
- **Tony asked for a restyle**, so "No restyling of existing screens" in `CLAUDE.md` does not hold for this branch. The file itself is
  left alone: whether the rule comes back is his call.
- **A missed win is shown from the last point of that turn where it was still there**, not from the roll, and the turn
  with the fewest moves comes first, not the earliest. That is the mistake a player can learn from.
- **A lost hand counts as a mistake only if they ended the turn with more than seven cards and could have got under that**
  by building or trading with the bank. Cards that came after their turn were not theirs to spend.
- **Trades with other players are never assumed.** A win that needed one is not named.
- **The timeline shows hidden victory point cards**, as the replay does: the game is over.
- **Over 150 turns the strip shows rounds in two shades** instead of players' colours, which would be too thin to tell apart.

**Rival study run (2026-12-24)**
- **You can only win on your own turn** (official rule). A player who reaches 10 on someone else's turn,
  for example when a road is broken, wins at the start of their own turn if they still have it.
- **Short bank**: when a roll owes more of a resource than the bank holds, nobody gets that resource,
  unless only one player is owed, who takes what is left (official rule). Before, seat order decided.
- **Same dice covers every random thing it can**: rolls always match. Steals and dev cards match only
  until the line does something different, because after that the hands and the deck are different.
- **When the real rolls run out**, a same-dice line goes on with its own dice.
- **Flip modes keep ports and the desert in sight.** The desert is the only hex with no number, so in
  Flip the hexes the numbers already give it away. The desert does not move.
- **Flip the pips on a balanced board deals a balanced board** (no touching 6/8, no touching equal
  numbers). On a random board the deal is random too.
- **Flip the hexes pays starting cards after the deal**, for each player's second settlement.
- **Leaving Edit position during a flipped setup deals the board** and keeps the hands as typed.
- **Hands typed in Edit position can't ask for more than the 19 cards of a resource that exist.**
- **Player names** are 1 to 20 characters and no two are the same. Log lines keep the name from when they
  were written.

**Finish run (2026-11-08)**
- **Turn counter = round number.** `turn` starts at 1 when play begins and advances each time play wraps back to Player 1; setup is not counted (the header shows "Setup" instead). The log marks each new round with `Turn N — …`.
- **Player trades** must have at least one card on each side (no gifts) and may not list the same resource on both sides. Either side can call off a pending offer.
- **Board editor free mode** still rejects shape errors (wrong hex/port count, unknown terrain or port type, a 7 token) but allows any counts, a numbered desert (it produces nothing) and a board with no desert (the robber then starts off-board).
- **`?board=<code>` opens the board in the Board Editor** (not straight into a game), so whoever receives a link can look it over and pick Start. A non-standard shared board opens with free mode already on; an invalid code lands on Home with an error.
- **Balanced dice** draw without replacement from the 36 two-dice combinations and reshuffle the full deck once fewer than 13 remain (the last 12 of each deal stay unseen). Colonist's extra per-player streak adjustments are not modelled.
- **Scripted dice**: a scripted total becomes a fixed pair (`max(1, t−6)` + rest, e.g. 9 → 3+6); an exact pair is typed `3+4`. The queue can be replaced at any time, and the edit is a recorded action so replays match.
- **Sandbox resume always lands in play phase** (setup counters are dropped), clears any pending robber / trade / Road Building step, sets each bank pile to 19 minus what the hands hold, and recomputes Largest Army, Longest Road, VP and the winner from scratch. A sandbox "has rolled" turn has no dice values; the tray shows "rolled". Sandbox placement ignores costs, placement rules and supply limits.
- **Sandbox dev cards** come out of the draw pile when it has that type; removed ones go to the bottom of the pile, so the next draw is unaffected.
- **Replay steps are actions, not turns.** "Jump to" lands on the first state of a turn. "Same dice" and "New dice" (once "Play from here") add the line as a new game and leave the original as it was.
- **Autosave covers every game in the session** (branches and imports included). (Changed 2026-12-24: a reload used to land on Home; it now stays in the game that was open.) A saved entry that no longer replays is dropped instead of breaking the rest.
- **Export/import format**: `{ format: 'catanalyst-game', version: 1, name, options: { seed, board, diceMode, diceQueue }, actions }`. Import fully replays the actions, so an illegal move is rejected with the failing action named.
- **Analysis numbers**: pip totals are structural (the robber is ignored), while "expected cards per roll" skips the robbed hex and ignores bank shortages. Income is attributed by the action that caused each hand change; spending on builds, cards given in trades and sandbox edits are not counted.
- **Native `<select>` dropdowns** (still in the sandbox, replay and Home) were driven with the browser tool's form input during verification (the preview pane cannot drive a native select popup with clicks or keys). Board clicks always used real pointer travel.

- **The board opens fitted to its frame** (magnifying past 100% in a big window), at Tony's request; `fitZoom`'s old "never past 1:1" test was changed with the rule.
- **Board art was hand-drawn rather than taken from a free pack** so there is nothing to license or bundle; a CC0 set (e.g. Kenney) could replace `BoardArt.jsx` later.
- **Fonts were enlarged after the run at Tony's request** (CSS sizes ~15% up, Home larger still), an explicit exception to "no restyling".
- **Screenshot number reading** trusts the token's structure (pips, digit count, loops, red ink) rather than recognising digit shapes, so it works across token styles without OCR; desert hexes are always left without a number.
- **The Home file import is relabelled "Open a Catanalyst game file"**: online platforms don't export games, so it is presented as moving Catanalyst's own exports between browsers, and "Board from a screenshot" is the way in for online games.

**First visit (2026-12-28, branch `first-visit`)**
- **A roll that brings the player to move nothing is said in words** ("A 5 brings Player 1 no cards"). A 7 is not: the robber speaks for itself.
- **A won what-if leads to both boards** instead of "What cost the game?", which is about the real game.

**Earlier sessions (still current)**
- The dev deck is the standard 25 (14 Knight, 5 VP, 2 each Road Building / Year of Plenty / Monopoly).
- A Knight uses the robber flow at the move stage (no discard); its Largest Army recompute happens first, so an army-driven win skips the move. Hidden VP cards count toward the win the moment they are drawn.
- Longest Road's tie/handoff rule also strips a holder whose chain drops below 5.
- Dev cards are not sold before the roll, as in the rulebook and on Colonist (changed 2026-12-24: it used to be allowed). Games saved under rules 1 or 2 replay as they were played.
- Panning works from anywhere on the board; a press becomes a pan only past 12px of travel.
- Zoom is 0.5×–3×; initial/reset view is fit-to-frame. A win plays only the win fanfare.
