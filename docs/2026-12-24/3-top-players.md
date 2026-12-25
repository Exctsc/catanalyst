# What serious players use now, and what would make them switch

Checked December 24, 2026.

## The short answer

- **Yes, someone already does most of our idea.** It is [TwoSheep](https://twosheep.io/), and it is good.
- It launched its three closest tools, a position editor, a replay builder and "play from any moment of a replay",
  in posts dated **today, December 24, 2026**.
- It does not do the heart of our idea:

> **Change one move, keep the exact same dice, and see both games side by side.**

TwoSheep says rolls after you branch are ["new"](https://twosheep.io/blog/play-from-a-replay) on purpose, so nobody can look ahead.
That is right for a place to play. It is wrong for study: if the dice also change, you cannot tell whether
the better result came from your move or from luck.

**So that is what we built tonight.** See [what we built](4-playtests-and-build.md).

## Who does what

✅ yes &nbsp; ➖ partly &nbsp; ❌ no &nbsp; ❔ could not check

| | TwoSheep | Hexbandit | Colonist | Catan Universe | Ours |
|---|:-:|:-:|:-:|:-:|:-:|
| Play ranked games | ✅ | ✅ | ✅ | ✅ | ❌ |
| Watch replays | ✅ | ✅ | ➖ paid | ❔ | ✅ |
| Set up any position with hands | ✅ | ❔ | ❌ | ❌ | ✅ |
| Enter a real table game | ✅ | ❌ | ❌ | ❌ | ✅ |
| Play on from any moment | ✅ | ❔ | ❌ | ❌ | ✅ |
| **Same dice after you change a move** | ❌ | ❔ | ❌ | ❌ | ✅ new |
| **Compare both games side by side** | ❌ | ❔ | ❌ | ❌ | ✅ new |
| Read a board from a screenshot | ❌ | ❔ | ❌ | ❌ | ✅ |
| Choose every dice roll | ❌ | ❔ | ❌ | ❌ | ✅ |
| See and play all four hands yourself | ❌ | ❔ | ❌ | ❌ | ✅ |
| Computer tells you your mistakes | ✅ | ✅ | ❌ | ❌ | ❌ |
| Opening puzzles | ✅ 3,000+ | ✅ 360+ | ❌ | ❌ | ❌ |
| Computer opponents | ✅ | ❔ | ✅ | ✅ | ❌ |

![TwoSheep's position editor](shots/twosheep-scenario.jpg)

## The tools in use

| Tool | What it is | Size we could see |
|---|---|---|
| [Colonist](https://colonist.io/) | Where most people play | 3.6 million players in 2025, by its own count |
| [TwoSheep](https://twosheep.io/) | Free place to play, plus the best study tools today | 1,071 games and 366 players in a day |
| [Hexbandit](https://www.hexbandit.io/) | Ranked play, tournaments, [guides](https://www.hexed.gg/guides/), puzzles, computer review | 928 games and 268 players in a day |
| [Landover](https://landover.io/) | Ranked play, custom maps, money tournaments | 13,789 players in all |
| [Colonized](https://colonized.io/) | Add-on that saves Colonist games and shows luck | [10 users](https://chromewebstore.google.com/detail/colonizedio-replay-and-st/kbnljjgfdgclbmpnmkhpmcilcnligiln?hl=en) |
| [Catan Trainer](https://catantrainer.com/) | Computer coach for opening spots | [44 users](https://chromewebstore.google.com/detail/catan-trainer-for-colonis/fanibfjfhoedmdggkfcpbjlncacjkoda?hl=en) |
| [Stats Tracker](https://chromewebstore.google.com/detail/colonistio-stats-tracker/midjajejbacllkidpmngcffkgncmgndm) | Counts cards and dice on Colonist | 17 users |
| [CatanBot](http://catanbot.com/) | Computer review of 1 on 1 games | Site was down when we looked |
| Coaching | [King of Catan](https://kingofcatan.net/catan-coaching), [Learn Catan](https://learncatan.com), private lessons | Small, paid |

**One small project has our exact idea:** a hobby script on GitHub, `sansitilli/colonist_simulation`, replays a Colonist game with a
different choice. It needs coding to use and has no stars. We read about it and did not run it.

## What players complain about

| Complaint | Where |
|---|---|
| Replays cost money on Colonist. Free replays drew 104 votes on its wish list | [Wish list](https://colonist.featureupvote.com/suggestions/66715/replay-mode), read through search results |
| Dice feel rigged | [Trustpilot](https://www.trustpilot.com/review/colonist.io) and other review sites, small samples |
| Ads, bots taking seats, dropped games | Same |

## The one feature that would make a serious player switch

**"What if?" on the same dice.** A coach can say "put the robber on the 8 instead" and show the rest of the game again, roll for
roll. It opens in a browser, with both boards side by side. (A small script on GitHub also replays on the same dice, see above. So we never say
we are the only ones.)

**Second:** read a *whole position* from a screenshot, with the settlements, cities and roads, not just the board.
Ours does now, on pictures we drew ourselves. How often it is right: [the reader report](7-screenshot-and-1v1.md).

**Do not chase:** ranked play, computer opponents, or a computer that grades moves. TwoSheep and Hexbandit are years ahead there.

## Can we win?

| Fight | Verdict |
|---|---|
| Against the other two Catanalysts | **Yes, already.** They do not do study |
| As a place to play | **No.** Do not try |
| As the best place to answer "what if I had done that instead?" | **Yes, if we move now.** TwoSheep ships fast: three study tools in one day |

## What could not be checked

Reddit (blocks automated reading), Colonist's wish list directly (blocked), anything behind a login, private Discord servers,
CatanBot's site (down). ❔ in the table means exactly that.
