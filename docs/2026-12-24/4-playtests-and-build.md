# What we built tonight, and why

December 24, 2026. Three fresh testers used the live site: a tournament player, a casual player on a phone, and a
creator recording a video. They are AI testers playing those parts, not real people. Real players still need to try this.

## The new thing: "What if?" on the same dice

Go to any moment. Play a different move. **The rest of the real game's dice keep coming.** Then see both boards, with every
piece that differs ringed.

![The real game and the what if, side by side](shots/new-compare.jpg)

| On a phone | Replay on a phone |
|---|---|
| <img src="shots/new-compare-phone.jpg" width="230"> | <img src="shots/new-replay-phone.jpg" width="230"> |

**Share** turns either one into a link. A viewer opens it and lands on that exact moment, or on both boards. The whole game is
inside the link, so nothing is uploaded and there is no account.

## Tony's two modes

![Before and after: Flip the pips on top, Flip the hexes below](shots/new-flips.jpg)

- **Flip the pips** (top): settle on hexes you can see, then the numbers land.
- **Flip the hexes** (bottom): settle on numbers you can see, then the land appears.

Both work with friends online, in replays, in "What if?" and in share links.

## What the three testers said, and what changed

| They said | Now |
|---|---|
| **"The two rules bugs would make me distrust the answer"** (tournament player) | Both fixed. You win only on your own turn. When the bank runs short, nobody is paid unless only one player is owed |
| "Comparing lines: no side by side" (tournament player), "I can't show the payoff" (creator) | Both boards side by side, on a phone too |
| No link to a position (creator) | Share button |
| About 120 actions to rebuild a position (tournament player), about 65 clicks (creator) | One Build tool: a corner is a settlement, again a city, again clear. An edge is a road. Two players took 11 board clicks in our check |
| Terrain and numbers were dropdown lists | Pick a picture, click the board |
| Replay hides the board on a phone (casual) | Controls sit under the board |
| Points hidden behind the menu on a phone (casual) | Score strip under the top bar |
| Discard did not show your cards (casual) | Each card says how many you have |
| Delete had no second chance (casual) | It asks once |
| Your saved games were far down the page (casual) | They come first |
| Editing was replayed click by click (creator) | One edit is one step |
| A wrong screenshot click still said "Screenshot read" (creator) | It says what is wrong and leaves your board alone |
| Only one hand shows, side panels in every shot (creator) | **Big board**: the whole screen, all four hands. Arrow keys step the replay |
| Players are only "Player 1" to "Player 4" (creator) | Names |
| A wrong click could not be undone | Undo, dice included |
| The "Powered by Netlify" badge sat on buttons (creator) | Every screen leaves room for it. Checked by loading the live page with the new files in a test browser. It is still in the corner of a video, and only Netlify's settings can remove it |

| Big board | Painting a board | Setting up a position on a phone |
|---|---|---|
| <img src="shots/new-big-board.jpg" width="380"> | <img src="shots/new-palette.jpg" width="380"> | <img src="shots/new-edit-phone.jpg" width="170"> |

## Choices made without asking

| Choice | Why |
|---|---|
| Built "same dice" before the two modes | It is what no other tool does. See [the top player report](3-top-players.md) |
| Old saved games keep the old rules | So they replay move for move and keep their winner |
| Undo after "Done" goes back into the editor | One press should not wipe out a position that took 40 clicks |
| Same steals and dev cards only until the line changes something | After that the hands and the deck are different, so they cannot match |
| Flip modes leave the ports and the desert in view | The desert is the one hex with no number, so it gives itself away |
| A balanced board stays balanced after the pips flip | Otherwise two red numbers could land side by side |
| New words on the home page | The casual tester did not know what "branch" or "control the dice" meant |
| The name was left alone | Renaming is Tony's call. See [the name report](2-name.md) |

## What the reviewer found

A fresh reviewer read all the code and tried to break it. They built 90 games with the live site's code and opened them with the new
code: none was lost. They and a second reviewer found seven bugs, all fixed and checked again in a browser.

| Bug | Now |
|---|---|
| Undo after "Done" left a half-finished position in play | It opens the editor again |
| A refused number, like 25 wood, vanished when you pressed "Done" | The editor stays open and says why |
| 4 of the 90 old games lost their winner | All 90 keep it |
| A "what if" said its real game was deleted when it had only been undone | It says the game was changed |
| The Undo row was twice as tall as it should be on a phone | One line |
| On a phone, "Done" still dropped a refused number (second reviewer) | It stays open there too |
| After Undo or a reload, changing whose turn it is also changed whose pieces you were placing (second reviewer) | It stays on the player you picked |

They also warned that two open tabs could overwrite each other's games. Share links open new tabs, so that is fixed too: both tabs
keep everything.

A second reviewer then tried to break that fix, and found one serious problem: **a tab still open on today's live site would have
deleted games made in the new version.** The new version now saves in its own place, and copies today's games across the first time.
We checked it with the real live site and the new version open side by side: both kept everything, and the live site still opens its games.

## A fourth tester tried the new version

Another AI tester, playing a tournament player who uses Colonist and TwoSheep, was asked if they would switch. **"Yes, a small slice": going over one
position with a friend, and opening practice in the Flip modes. "No for reviewing my losses."** We then fixed their reasons:

| They said | Now |
|---|---|
| "The comparison hides what differs": 8 cards against 8 cards | Every hand is shown, and every count that differs is ringed |
| "You replay every opponent's move by hand" | **Real turn** plays an opponent's turn as it really happened, in one press. In our test games 207 of 238 turns still fit whole; the rest stop and say why |
| 12 clicks to reach a decision | The jump list has every player's turn |
| The editor allowed settlements side by side without a word | They are ringed, with a warning |
| Played knights did not leave the dev card pile | They do, and the editor refuses more than the game has |
| Edit position gave away a hidden Flip board | It is not offered until the board is dealt |
| The browser's Back button left the site | It goes to your games |

A third reviewer then read this round's code and found seven more problems. Six are fixed, each with a test or a browser check: Real turn could
play the wrong player's moves after an edited turn, or wipe the real dice; a game split between an old tab and a new one was copied
again at every visit; the comparison showed every hand in an online game; each press of Home left a dead Back press; the turn list
showed turns that never happened; and a full browser stopped saving. The seventh only touches games saved on last night's preview, so it was left.

## Not checked

- **Screenshot reading has not been tried on a fresh Colonist screenshot.** It was tried on 96 game screens we drew ourselves: two styles,
  big to small, some squeezed as JPEG, some with pieces and a robber on them. All 1,824 hexes were read right. Numbers went from 1,628 to
  1,715 of 1,728 after fixes, and of the 13 still wrong or empty all but one are ringed for you to check. Because we drew them in the layout the
  reader expects, real screenshots may do worse. The ports prove little: we drew our own ships and icons, and a third of the port types came out wrong.
- No real phone, no real players, no sound check.

## Good next steps

1. **Draw arrows on the board, and download it as a picture.** The other Catanalyst website has both, and creators need them.
2. **Read settlements, cities and roads from a screenshot**, not just the board. Nobody has this.
