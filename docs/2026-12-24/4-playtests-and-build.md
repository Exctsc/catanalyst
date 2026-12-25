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

## Arrows, and the board as a picture

<img src="shots/new-arrows.jpg" width="420">

For creators and coaches. On the Big board, drag to draw an arrow and press to ring a spot. **Save picture** downloads the board, arrows and all. The other Catanalyst website had this and we did not.

## Choices made without asking

| Choice | Why |
|---|---|
| Built "same dice" before the two modes | A different move only teaches you something if the luck stays the same. See [the top player report](3-top-players.md) |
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

## The tournament player again

A new AI tester in the same role was given the old complaints and asked to judge again. Would they now use it to review losses?
**"Yes, narrowly."** It tests a turn they already suspect: at turn 43 it showed they could have had a road and a settlement, one point more, instead of
trading and buying a card. **It did not find that turn for them, and it cannot say whether they would have won.**

They would trust it for that one turn only. The dice are the real ones, but the other players repeat their old moves whatever you change, so
three rounds later the picture is less and less real. They would still use Colonist to play, and TwoSheep or Hexoria for anything that judges a move.

| They said | Now (not tried again by them) |
|---|---|
| "Nothing finds the losing turn." 63 turns, and the list said only whose turn it was | A list of turns. Pick a player: it lists the turns that ended with a city or settlement still possible, cards lost to a 7, and Longest Road or Largest Army lost. One press opens that turn. It gives facts, not a verdict |
| Pressing a line of the log did nothing | It opens the replay at that move |
| The headline of a comparison named one trade, not the settlement that mattered | It has the whole turn, with its number |
| "Player 1's real turn" vanished without a word | It says why the next real move does not fit |
| Undo after a real turn took four presses | One |
| 6 VP in one place, 7 in another | 6+1: the 1 is a hidden victory point card |
| Settlement was grey with all four cards in hand | "No free corner on your roads" |
| Back left the comparison for the home page | It closes the comparison |
| Two what ifs had the same name, and games could not be renamed | The second gets a number, and ✏️ renames any game |
| Deleting a real game broke its what ifs without a word | It warns first |
| 4 of 9 ports read wrong from a picture, with no warning | All doubtful ports are ringed, as doubtful numbers are |

**Not changed:** settlements too close together get a warning, but the editor still lets you go on. Rebuilding a whole position by hand took 40 clicks and
12 typed numbers, and they would not do that after a loss. Reading the pieces off a screenshot is what they want most. So we built it:

## A whole position from a screenshot

![A drawn game screen on the left, the position it became on the right](shots/new-pieces.jpg)

Load the picture and click two hexes. The land, numbers, ports, roads, settlements and cities go on the board, each colour to a
player. Your picture stays under the board, so anything wrong is easy to see and one click puts it right. You add the robber and the cards.
**It has only been tried on pictures we drew ourselves** (left). See "Not checked".

## The tournament player, third time

The same kind of tester, starting fresh, with a lost game and two screenshots (both drawn by us). Would they now use it to review losses?
**"Yes, but only as a sandbox for one specific moment. It will not tell me why I lost."**

What they liked: two clicks put a whole game on the board, and every hex, number, port, road and building was right on both pictures. A middle-of-the-game
position took about 21 clicks and 10 typed numbers, down from 40 and 12. The same dice and both boards side by side: "My spreadsheet can't do this."

What they would tell a friend: "The screenshot reader and same-dice replay are excellent", but the search for the losing turn "pointed me at a turn where I
couldn't do anything", and "you play all four seats yourself".

![What cost the game: what held the player back comes first](shots/new-cost.jpg)

| They said | Now (not tried again by them) |
|---|---|
| The panel named one harmless turn. The real cause, no brick, no wheat and robbed all game, was theirs to spot in the tables | **What cost the game?** says it first: "No brick or wheat all game". Press it, and you are back at that player's second settlement, ready to try another spot |
| A city one trade away did not count | It does, and it says which trade |
| Ten turns later the "what if" was mostly their own play, and the points gap still looked like proof | It counts: "19 of the 25 turns since then went as in the real game, so this gap is not from that one move alone" |
| Green moved before orange, which was wrong | "Who plays first?" Press two houses to swap them |

**Not changed:** it cannot open a Colonist replay, so a real game has to be played in or typed in, and a screenshot has no dice to follow.
It said all 9 ports were hard to read when all were right: better one look too many than a wrong port.

## The tournament player, fourth time

A fresh tester, with a close game nobody had seen: they lost it 9 to 10. **"No, not to find out why I lost. Yes in two narrow cases: turning a
screenshot of a mid-game spot into a playable board, and showing a friend a side-by-side of one different move at the moment it was made."**
They learned "nothing I would take into next league night". To a friend: "It rebuilds positions from a screenshot really well, but it didn't
tell me why I lost, and testing a setup change means clicking through everyone's turns and then playing on by hand."

So we fixed both reasons:

| They said | Now |
|---|---|
| Nothing about how the winner got to 10 | The panel starts with it: both players' points as pictures, and the turn the winner went ahead for good |
| 54 cards against 73 on average, but was the winner luckier? | "19 fewer than their numbers bring on average. Player 4 got 3 more than theirs bring on average" |
| "No single turn stands out" | "1 ore short of winning", for the last turn. If a trade at the bank would have done it: "Could have won on turn 73", with the trade |
| A "what if" fell apart after two turns: one move that no longer fitted stopped everything | That move is left out and named, and the turn goes on. It only stops when somebody has to choose, such as which cards to discard |
| Clicking through everyone's turns | **"To Player 1's next turn"** plays everyone's real moves in one press |
| Lined up one hex off, it still said "Read the land" in green | "That doesn't look right. The picture gives 7 ore hexes, and a normal board has 3" |
| The order of play was wrong, without a word | It asks: "Is this the order they play in?" |
| The turn number was lost, and the log asked Player 1 for a settlement | You can type the turn, and the log says "Position set up by hand" |
| Found no way to draw an arrow or add a note | The Big board button has a pencil. After Share, **"Add a note"**: your question greets whoever opens the link |

A fifth reviewer then read this code and found one serious fault and five small ones, all fixed with tests: after Road Building on a "what if", a road that
should have been paid for could be laid for free.
Then a stress test: 50 games changed at a random moment and played on with 2,187 presses of the new buttons. No card appeared or vanished, and no
press did nothing.

One thing we added ourselves: "No ore until turn 5" now also says whether that could have been helped. "At the second settlement, 9 free corners had
ore. The best had 7 pips, theirs 8." Press it and the best five are ringed on the board.

## The tournament player, fifth time

Another fresh tester, another close game (lost 9 to 10), one drawn screenshot. Would they use it to go over their losses?
**"Yes, for the replay-and-change part; no, for its verdict on why I lost."** "Seeing both boards side by side is something Colonist plus my spreadsheet
cannot do. But 'What cost the game?' missed the mistake that mattered, and a what-if can make a losing line look like it worked."

This is the first plain yes from a tournament player, for half of the job. What they took into Thursday, "roll first, then play the knight", **they worked out by
hand; the app did not tell them.** So we built what they did by hand:

![Player 3 won with a city: what the robber on the ringed hex would have done](shots/new-finish.jpg)

| They said | Now (not tried again by them) |
|---|---|
| It missed the mistake that mattered: where the robber stood on the last turn | **"Player 3 won with a city. 3 ore for it came when Player 2 rolled 4. On the same dice, the robber on one other hex would have stopped the city. Player 3 could still win, by buying a dev card."** Press it: that hex is ringed, and you can try it |
| "Not possible here, so left out: Player 3's city." But Player 3 could trade 3 sheep for the ore, and still won | If one or two trades at the bank still pay for a real settlement or city, they are made, and it says so. In this game Player 3 now wins there too |
| "1 wheat and 3 ore short of winning" was never within reach | Only said for one or two cards |
| "Ended with 9 cards, then a 7 took 5" does not add up | "Ended with 9 cards, had 10 when a 7 came, and lost 5" |
| One hex, 4 ports and the robber read wrong; all 42 pieces placed by hand, 83 clicks in all | Their two clicks were almost half a hex off, and the app went along with it. It now straightens the picture first. With the same clicks: every hex, 27 roads and 15 settlements right. **The ports are still a guess, and it says so.** The robber is still yours to place |
| A friend saw "5 VP" for a player with 2 hidden points | A shared position shows 5+2 |

**The first version of that robber line was wrong, and a sixth fresh reviewer caught it.** It called hexes a sure stop when the winner could still win with one
trade or a dev card, or only failed because of which card was stolen; and with a knight still in hand it named every hex without playing on. Now it tells four cases
apart: stopped for certain, stopped but for a dev card, stopped only by stealing the right card, and no hex at all. Checked by brute force (every hex, victim and
stolen card, then every build after any two trades): 80 games, no difference.

**In the game above, moving the robber on the last turn came too late.** No hex would have saved it for certain. We also tried the tester's own lesson, roll first and then the
knight, on every hex: Player 3 still wins, except on one hex if an ore is stolen, and then the dev card wins it anyway. The app does not try that order by itself yet.

On 46 saved drawings with clicks up to almost half a hex off, pictures where no pieces were found went from 18 to 0, and wrong roads from 40 to 4.
Straightening first made small blurry pictures lose a few numbers, because the reader hung on exactly how far out it looked. It now looks two or three times and takes
the majority: 0 wrong numbers in 42 of those drawings after ordinary clicks. All of these are drawings of ours; **a real Colonist screenshot has still not been tried.**

## The tournament player, sixth time

After the rebuild, a fresh tester got another game: lost 9 to 10 as Player 2. Would they use it to go over their losses?
**"Only for part of it: I'd use the replay and 'Same dice' to test my own ideas, but I wouldn't trust 'What cost the game?' to tell me why I lost."**

**So the answer has not changed: yes for replaying and changing moves, no for the verdict.** They had good reason. They had the win in their own hands on turn 21, and all the app said was "1 wheat short of winning".

| They said | Now (checked by us, not tried again by them) |
|---|---|
| It misses a win on my own turn. "This should be the headline" | It is, right under the score: **"Could have won on turn 21. After trading 3 brick for 1 wood with the bank, a road would have won Longest Road and the game."** Every moment of their own turns is searched. Here it found a win one move before the one they found |
| One ringed hex only worked because fewer dev cards were bought, so the deck came out in another order | Such a hex is no longer counted |
| "No sheep until turn 14" is false: I had stolen one | "No settlement on sheep until turn 14" |
| "17 blocked, nobody lost more": the income table shows only thefts | "Nobody lost more, both together" |

Still true of the panel: it says what happened, not which habit to change, and lines like "first settlement on turn 6" are often beside the point.
It looks one move ahead, after at most two trades with the bank, so a win that takes two builds is still missed.

![Could have won on turn 21](shots/new-missed-win.jpg)

## A total beginner on a phone

A sixth AI tester had never played Catan. Would they use it? **"Maybe, to play pass-and-play on one phone. Not to 'study'."** And:
**"The road tapping would have made me quit on my first game."**

| They said | Now |
|---|---|
| Roads were almost impossible to tap on a phone | A tap goes to the nearest spot that fits. 8 of 8 off-centre finger taps landed in our check |
| No way out of Replay or Edit position on a laptop | "✕ Close replay" and "✓ Done editing" at the top |
| Back from a replay went all the way home | It closes the replay |
| Grey buttons said nothing | Press one: it says why, and shows the cards you still need |
| A double tap on Roll also ended the turn | It doesn't |
| Discarding showed another player's cards | It shows the hand of whoever must discard |
| After a steal, no sign of what came in | A green +1 on the card |
| A friend's link ended on "Back to the game". Which game? | "Play on from here" |

**Left as it is:** words like pip, hex, VP and 4:1 are not explained, and the first page speaks to serious players, because that is who it is for. A shared link now says that somebody shared it, with their note if they wrote one.

### A second beginner, with a friend's game file

Another fresh AI tester, who had played three times at a kitchen table. Open it again tomorrow? **"Yes, but only to pick apart real games. No for playing a game,
since there's nobody to play against."** They found why they lost in 2 presses, and tried another move in about 13.

| They said | Now |
|---|---|
| A new game: "I'm suddenly playing all four colours, with no word about it" | The first line says "You play every colour, or pass it round" |
| "I can't ask my friend my question": where the browser won't copy the link itself, there was no way to add one | "💬 Add a note" is there too |
| The friend's page said "press What if", and no button is called that | "Try another move: it does not change theirs" |
| The robber line, read three times: "still don't know what I should have done" | Shorter. **It still tells what happened, not what to do** |
| "Settlem..." on the build button | "Settlement" |

**Left as it is:** nobody to play against (no computer players, by the project's rules), the tables of decimals under the panel, small boards in Compare on a phone,
corners close together for a thumb, and a zoom hint that covers the top of the board until you close it. They loaded the file directly, so finding the open button is untested.
The fixes were tried by us on a phone-sized browser, not by them again.

## Not checked

- **Screenshot reading has not been tried on a fresh Colonist screenshot.** It was tried on 96 game screens we drew ourselves: two styles,
  big to small, some squeezed as JPEG, some with pieces and a robber on them. All 1,824 hexes were read right. Numbers went from 1,628 to
  1,715 of 1,728 after fixes, and of the 13 still wrong or empty all but one are ringed for you to check. Because we drew them in the layout the
  reader expects, real screenshots may do worse. The ports prove little: we drew our own ships and icons, and a third of the port types came out wrong.
- **Pieces from a screenshot were only tried on pictures we drew**, and the reader was adjusted until those worked. The
  honest number is from the last set of 180 drawings, made after the adjusting: 16 of 5,520 roads and 10 of 1,860
  settlements and cities wrong. On 30 pictures of Catanalyst's own board: none of 741 roads wrong, 3 of 273 buildings the wrong size.
  Real screenshots may do worse. The robber, the cards in hand and the dev cards are not read.
- No real phone, no real players, no sound check.

## Good next steps

1. **Try the screenshot reader on real Colonist screenshots** from your own games, and keep the ones it gets wrong. That is the biggest unknown.
2. **Watch one real league player review one real loss**, without helping. All our testers were AI.
3. **Typing in a real game is still slow.** The tester's first wish was pasting a Colonist replay link. We did not look into whether Colonist allows that.
