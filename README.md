# Catanalyst

**A training tool for competitive Catan players.** Build any board, set up any position,
control the dice, and replay or branch any game, all on one screen.

**Try it: https://catanalyst.netlify.app**

## Why I built this

I'm Tony, and I made Catanalyst to study my own Catan games. I wanted one tool that anyone who
plays Catan seriously could open and use to get better.

I've had friends try it, from casual players on Colonist to national-level players,
including the 2025 Canadian national champion, and they've all liked it. What they keep
coming back to:

- **Screenshot import.** Take a screenshot of an online board and it's rebuilt in a few
  clicks, so reviewing a game starts in seconds instead of re-entering every hex by hand.
- **Exact positions.** You can set up the moment you want to study: the board, every
  player's hand, and even their development cards, then play it out from there.
- **Better than a replay.** Players have told me it helps them analyze their games far
  more than rewatching a replay, because they can stop, change the decision, and see what
  happens instead.

![Catanalyst game screen](docs/screenshot.png)

## Who it's for

Players who already know the rules and want to get better: tournament and ladder players,
people coaching friends, and anyone who has ever said "what if I'd settled there instead?"
after a game.

## The problem

Most Catan sites are built for playing first. After a game you want to rebuild the board from a
screenshot, set up the exact position where you made a choice, decide what the dice will do, and
try a different line. Chess players have had analysis boards for decades. This is one for Catan.

## Features

- **What if, on the same dice**: open any moment of a finished game, play a different move, and
  the rest of the game's real rolls keep coming. The sidebar scores the new line against the
  real game, and "See both boards" puts the two side by side: what only one game has glows there and is an
  empty place in the other, and a chart runs as one line up to the changed move and as two from there. It also counts how
  many turns since then were the real ones, since a gap after many turns by hand proves little. One press plays
  everyone's real moves up to your next turn; a move that no longer fits is left out and named.
  Pick "New dice" instead to see the same spot with fresh luck.

  ![The real game and the what if, side by side](docs/2026-12-24/shots/glass-compare.jpg)

- **What cost the game?** Pick a player and see the win they let go, if there was one: the turn, the moves in
  pictures, the spot on the board, and what they did instead. It looks through every build, bank trade and card
  they held on every one of their turns, however many builds the win takes, and it is checked against a slow
  search of every possibility on thousands of positions. Where it can not be certain it says "not sure", and a chance comes with
  the count behind it ("5 of the 14 dev cards they had not seen are victory points"). "Open it in the replay", then "Play it out", plays the win on the board.
  Then how the game ended, whether the robber elsewhere would have stopped it, and the turns to look at again.
  Luck and the board (dice against the average, the robber, land they never had) are kept apart from mistakes.
  It does not judge trades with other players, or when to go after the leader.
- **Links that hold a moment**: Share copies a link to the whole game, opened at the exact move
  on screen. Whoever opens it can step through it or try their own move. The game is packed into
  the link itself (under 1,000 characters for a typical game), so nothing is uploaded. A link from
  a "what if" line opens on both boards. Add a note, and it greets whoever opens the link.
- **Big board**: the whole screen for one position with all four hands face up, for coaching and
  video. Drag to draw an arrow, press to ring a spot, and save the board as a picture. The arrow keys step the replay.
- **Flip the pips, Flip the hexes**: two ways to practise settling. Place on the hexes and then
  the numbers are dealt, or place on the numbers and then the land is dealt.
- **Full base-game rules**: snake-order setup, production, robber (discard, move, steal),
  bank and port trades, player-to-player trades, all five development cards, Largest
  Army, Longest Road (with opponents' settlements breaking roads), supply limits
  (5 settlements, 4 cities, 15 roads), and a win at 10 points (15 in 1v1) with hidden VP cards.
- **1v1 ranked**: choose it for a new game or a board. First to 15 points, 9 cards are safe from a 7, no trades
  between players, and the friendly robber stays away from anyone with only 2 points. The search for a missed
  win and "What cost the game?" go by these rules too.
- **Picture-based controls**: build and trade from a row of illustrated tiles showing pieces
  left and costs; pick Road, Settlement or City and the legal spots glow on the board. Trades,
  discards and dev card choices are made by clicking resource cards.
- **Play online with friends**: set up any position, press **Play online**, and send the link.
  Friends join with a room code and take a seat; each player sees only their own hand and can
  only act on their own turn. Browsers connect directly (WebRTC via PeerJS), so there is no
  server or account. Seats nobody takes are played on the host's screen.
- **Works on phones**: the board fills the screen, players, log and online seats slide out from
  a ☰ menu, the cards and action buttons fold away to see the board, and board targets grow
  for fingers.
- **Board generator**: standard random boards, or **balanced** boards with no touching
  6/8 and no touching equal numbers.
- **Board from a screenshot**: load a screenshot of an online game's board (an earlier version was tested on Colonist),
  click the top-left and bottom-right hexes to line it up, and the terrain, number tokens and all 9
  ports fill in. It reads night mode, dimmed or warm screens, phone screenshots and crops. Runs
  entirely in the browser, no OCR: terrain by colour; numbers from the token's pips, digit count and
  closed loops; ports by finding each ship, following its docks to the coastal edge, and reading the
  sail's icon. Roads, settlements and cities are read as well, and **Set up a position on it**
  starts with them on the board and the screenshot underneath, so you can see what still needs a
  click. Anything doubtful is ringed and comes up spot by spot, enlarged from your picture, and one
  press puts it right. The hard cases and the pieces have only been measured on pictures drawn for
  the tests, not yet on real screenshots ([results](docs/2026-12-24/7-screenshot-and-1v1.md)).
- **Board editor**: pick a picture (land, number or port) and click the board to put it down, and slide
  ports along the coast. Validates
  against standard counts, with a free mode for custom layouts.
- **Shareable board codes**: every board packs into a short code (28 characters, or 36 when
  ports sit off the standard slots);
  `?board=<code>` opens it.
- **Dice modes**: Random, Balanced (a 36-combination deck, reshuffled when it runs low),
  or Scripted (type the rolls in advance, like `6 8 3+4`, and edit the queue mid-game).
- **Undo**: take back moves one at a time, dice included.
- **Edit position**: one tool builds everything (click a corner for a settlement, again for a city,
  again to clear; click an edge for a road). From any moment, place or remove pieces for any player, set hands, dev
  cards and knights, move the robber, and pick whose turn it is. Then resume normal rules
  from that position.
- **Replay**: the whole game as a strip, with everyone's points over the turns. Pull the handle through it, press
  play, or use the keys: ← and → a move at a time, with Shift a turn at a time, Space to play and pause.
- **Save, load, export**: games autosave in the browser; export a game as `.json` (seed +
  board + actions) to move it to another browser or send it to someone, and open it there.
  Imports are fully replayed and validated.
- **Analysis tab**: pip values on every open intersection, each player's pips and
  expected cards per roll, a histogram of rolled totals against the 2d6 expectation,
  and an income breakdown (rolls, setup, trades, dev cards, steals; losses to the robber,
  discards and Monopoly).
- Original board art: glossy 3D tiles and pieces, rendered for this app, on a warm white table. Resource cards
  are the same tiles. Dice tumble, pieces are set down, the robber jumps, and a roll lifts the tiles that pay.
  With Reduce Motion on, all of it simply appears.
- Zoom and pan (wheel, trackpad pinch, touch, or the − / + / Fit buttons), the board opening
  fitted to the window, synthesized sound effects with a mute
  toggle, and an action log.

## Run it locally

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:5173. Other scripts:

```bash
npm test
```

```bash
npm run build && npm run preview
```

`npm run lint` runs ESLint. It is hosted on Netlify at https://catanalyst.netlify.app:
`npm run deploy` builds and publishes (`netlify.toml` rewrites every path to the app so board
and join links work).

## How it works

- **React 19 + Vite**, plain JavaScript, no UI libraries. The only runtime dependency beyond
  React is PeerJS, for online play.
- **Online play is host-authoritative**: the host's browser keeps the real game; guests send
  the actions they want, the host checks the sender owns that seat, applies them with the same
  engine and broadcasts them. Because the engine is deterministic, every screen stays identical
  from the action list alone (`src/game/online.js`, tested by playing whole games through it).
- **Pure game engine** in `src/game/`: every rule is a pure function from state to state
  (or an error string). There is no React in that folder, so the whole rulebook is tested
  in Node.
- **Action-sourced and deterministic**: every change, including sandbox edits and dice-queue
  changes, is a plain action through one `dispatch(state, action)`. All randomness (dice,
  steals, the dev deck shuffle, random boards) comes from a counter-based seeded PRNG whose
  seed and position live in game state. A game is just `{ options, actions }`, which is what
  makes replay, branching, autosave and export cheap and exact.
- **Tests**: 41 Node suites (`tests/*.test.mjs`, over 1,000 assertions). These include a
  scripted bot that plays complete games, which must replay to a deep-equal state.
- The SVG board sits inside a CSS-transformed viewport, so hit-testing stays exact at
  any zoom.

## What I cut and why

- **A game server and accounts.** Colonist already does matchmaking and ranked play very well.
  Catanalyst's online mode is for friends playing a position together: browsers connect
  directly, with no server of mine and no sign-up.
- **AI opponents and move suggestions.** A good Catan AI is a research project, and a weak
  one teaches bad habits. The analysis tab gives you the numbers (pips, expected income,
  dice luck) and leaves the judgment to you.
- **Expansions** (Seafarers, Cities & Knights, 5–6 players). The base game is where
  competitive play happens.
- **A native phone app.** The site works on phones (a dedicated layout under 720px wide), but
  deep study is still easiest on a desktop.
