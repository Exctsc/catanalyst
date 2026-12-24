# Can you trust it, and is it beautiful?

December 24, 2026, the second half of the day. Two jobs: make "What cost the game?" right, then make the app worth looking at.
The testers and design critics below are AI ones playing those parts, not real people.

BEFORE_AFTER

## 1. What cost the game?

**Before:** it looked one build ahead, so it missed a win that takes two. A tournament tester would not trust it.

**Now** it searches the whole turn, however many builds it takes: every trade with the bank, every spot, every development card, every place for the
robber. It names the turn, plays the better move on a live island, counts the points, and says it in one sentence. "Play it out" opens the
game there with those moves made.

| It says | When |
|---|---|
| **Turn 21 was a win** | The win was certain, whatever card came |
| **Turn 20: about 1 in 3 to win** | It hung on one unseen card, and it says how many of them win |
| **Not sure about turn 21** | Too many ways to play it to try them all |
| **With hindsight, turn 20** | Another move a turn earlier would have won, but only on the dice that came |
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

LOOK

## Critic grades

CRITICS

## Speed and access

SPEED

## Not checked

NOTCHECKED

## For Tony to decide

- The name. It is still Catanalyst.
- Merging. This pull request sits on top of the first one, and both are drafts. Nothing is live.
