# Can you trust it, and how should it look?

December 24, 2026, the second half of the day. Two jobs: make "What cost the game?" right, then make the app worth looking at.

**The look is not settled.** Tony likes the layout and wants a different art style: crisper, cleaner, more abstract. So work on the art below stopped after
round nine, and there are [five art directions](../art-directions/index.html) to pick from (download the file and open it in a browser), or as pictures:
[1 Cut](../art-directions/1-cut.png), [2 Count](../art-directions/2-count.png), [3 Metro](../art-directions/3-metro.png), [4 Cloth](../art-directions/4-cloth.png), [5 Horizon](../art-directions/5-horizon.png). The app is not redrawn until he has picked.

The testers and design critics below are AI ones playing those parts, not real people.

![Before and after on a computer](shots/look-desk.jpg)

![Before and after on a phone](shots/look-phone.jpg)

## 1. What cost the game?

**Before:** it looked one build ahead, so it missed a win that takes two. A tournament tester would not trust it.

**Now** it searches the whole turn, however many builds it takes: every trade with the bank, every spot, every development card, every place for the
robber. It names the turn, plays the better move on a live island, counts the points, and says it in one sentence. "Open it in the replay", then "Play it out", opens the
game there with those moves made.

| It says | When |
|---|---|
| **Turn 21 was a win** | The win was certain, whatever card came |
| **Turn 20: a 1 in 3 chance missed** | It hung on one unseen card, and it says how many of them win |
| **Turn 62: a 64% chance did not come** | They played that chance and lost it. Nothing was missed |
| **Not sure about turn 21** | Too many ways to play it to try them all |
| **With hindsight, turn 20** | Another move a turn earlier would have won, but only on the dice that came |
| **No wood or ore all game** | No turn could have been won, so it names what cost the most cards against the winner: here the bank took 34 cards for 11. It can also be the robber, the dice, or never building |
| **No sure win in any of 21 turns** | It looked at every turn and found none |

**Checked against brute force.** A slow second program knows only the rules and presses every button.

| | New games | Positions compared | Sure wins | Wins that take two or more builds | Wrong answers |
|---|---|---|---|---|---|
| This check | 700 | 18,172 | 1,316 | 444 | **0** |
| Earlier check | 700 other games | 15,714 | 811 | not counted | **0** |

- The longest line it found takes 4 builds.
- 207 positions had too many ways to play for the slow program, so those were not compared.
- Once it was right but bought one thing too many. Fixed, and those games were checked again: 50 games, 1,290 positions, 0 wrong.

TESTER

## 2. The look

Everything is drawn in code for this app: no pictures from Catan, Colonist or a stock site. The two fonts are free to use (SIL Open Font License).

- **The board.** Every tile is a raised slab with its own terrain: shadows fall one way, the sea gets deeper away from the beach, harbours are little ships.
  Nothing ever covers a number.
- **The light follows the leader.** The day starts in the morning and gets later as someone nears ten points. At a win the ships in the winner's own harbours run up a flag.
- **The dice lie with the roll on top**, as at a real table. You look down on them, and the top is the bright face.
- **Moves.** Dice tumble in and nothing gives the roll away before they lie still. Cards fly from the tile to the player. The robber leaps. Roads and houses land.
- **Same dice.** One island tears into two along a seam, with the dice on the seam because both games get the same ones. Each side marks only what the other
  game does not have. A road that forks shows where they split and by how much they are apart.
- **A what-if lies in a violet sea**, so it is never mistaken for the real game.
- **Replay.** One lane a player, filled as high as their points, a sign on the sea that says what just happened, turn numbers under them, and pins on the turns worth another look. A pin rings the spots where something could be built.
- **What cost the game?** A live island plays the better move, shows the cards leave the hand, and counts the points. Things that look bad but did not
  cost the game, such as dice that were better than average, go under "Not the reason".
- **Settling.** Point at a corner and the side column shows its three tiles, its harbour, and your pips of each resource before and after.
- **Scores are cream sails**, like the harbour ships, and each card in hand carries its count on a number token, like the tiles.
- **The home screen** is one island torn in two: 8 points as it happened, 10 with one more road. Press the dice to roll both.

## Critic grades

Each round a new critic, told to be harsh, who had not seen the earlier rounds. 8 means "I would show this to other designers". It never got there: the best was 6.8.

| Round | Grade | Its biggest complaint | What changed |
|---|---|---|---|
| 1 | 5.8 | Things popped in and out, nothing moved | Dice, cards, robber, pieces and wins all got real motion |
| 2 | 6.5 | The board had no depth or light, and could not be played by keyboard | Raised tiles, one sun with real shadows, a moving sea, arrow keys on the board |
| 3 | 6.2 | Comparison and loss review were small spreadsheets, worst on a phone | Both became a live board with one plain sentence |
| 4 | 6.6 | The loss review cut its board off and gave two answers; the robber's glow hid a number | One whole live board, one sentence, one button; nothing covers a number any more |
| 5 | 6.4 | The right column was cramped, and the loss review did not show the move it named | Scores in one row, only the new piece marked, cards leave the hand |
| 6 | 6.2 | The replay's side column was too full and its type too small; the win went dark | The strip got its own header, the column wider and larger, one log line a roll, the win flies the winner's flags |
| 7 | 6.7 | The newest log line was hidden on a laptop, the bar charts could not be read, and the loss review listed things that did not cost the game | The log fits, bars run the full width, and the review now has a short "Not the reason" list |
| 8 | 6.8 | The island was good but its frame was a stock dark dashboard: an empty hand after the game, a strip that squeezed the board, a dimmed comparison | Scores became sails, the replay strip became one row, nothing is dimmed, a phone can show one large board, the big board fills the screen |
| 9 | 6.8 | Two things misled: a fact whose own numbers spoke against it, and a replay heading that ran ahead of the board | The headline is now a cause the page can prove, the heading always means the board you see, and a win lights the winner's land |

## Speed and access

SPEED

## Not checked

- A real phone. Everything was run in a headless browser at phone size on a slow laptop.
- Real people. No tournament player, beginner or designer has seen this; the grades come from AI testers.
- A real screenshot from an online game. Reading a board was only tried on pictures made for the test.
- Playing online with friends, for real. The connection code did not change. Its panel was redrawn and looked at with a stand-in for the connection, because a real room goes through a public server.
- Safari and Firefox.
- Sound. Nobody listened to it with the new motion.

## For Tony to decide

- **The art.** Pick from the [five directions](../art-directions/index.html), whole or in parts: "hexes from 5, robber from 4".
- The name. It is still Catanalyst.
- Merging. This pull request sits on top of the first one, and both are drafts. Nothing is live.
