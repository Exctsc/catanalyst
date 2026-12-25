# The soft glass look

December 24, 2026, evening. Tony picked glossy "soft glass" 3D tiles. This puts them in the app and makes everything round them match.

![Before and after on a computer](shots/glass-desk.jpg)

![Before and after on a phone](shots/glass-phone.jpg)

## What changed

- **The board is 3D renders**: tiles, houses, cities, roads and the robber. Numbers sit on glossy white discs.
- **A warm white table** in place of the dark sea. White is what you can press, dark ink is the one main button, gold is what you picked, lilac is the what-if.
- **Resource cards are the same tiles**, in your hand, in a trade, in the log and on the harbours. No flat icons beside them.
- **One plain, round typeface** (Figtree, free to use) in place of two old-style ones.
- **Gone with the sea:** waves, the beach, ships as harbours, flags at a win, and the light that got later as someone neared ten points.
- **How it plays did not change.** No rule, search or button does anything else than before.

![The real game and the what-if, side by side](shots/glass-compare.jpg)

## Swapping the look

One folder a look, the same file names in each: `src/art/soft-glass/`. To add one:

1. `python3 tools/pictures.py <folder with the renders> <name>` makes the small files.
2. Open the app with `?look=<name>` at the end of the address.

A look may hold only the pictures in which it differs. The tool cuts each render into the thing and its shadow, so nothing gets a grey box or a dirty edge, and it
colours each piece for the four players.

## Size

What a first visit downloads:

| | Before | Now |
|---|---|---|
| Pictures | 0 KB | 228 KB |
| Everything else | 308 KB | 222 KB |
| **Total** | **308 KB** | **450 KB** |

The loss review adds 19 KB when it is opened, as before.

## Speed

A phone-sized page with the processor slowed four times, on a slow laptop with nothing else running. Smooth is 60 frames a second.

| | Before | Now |
|---|---|---|
| A roll, cards fly to the players | 45 to 52 | 59 to 60 |
| A win is counted | 52 | 60 |
| Everything else | 45 to 60 | 57 to 60 |

## Checked

- 1,400 tests in 54 files, the build and the lint pass.
- Every screen at five window sizes from 360 to 1,920 pixels wide: no text cut off or outside its box.
- Setup, the board, the dice, the replay and the comparison, all without a mouse.
- Reduce Motion: things only fade or change colour.
- Painting hexes and ports in the board editor, on 60 random boards.

Four old checks went away with what they checked: two for the light that followed the leader, two for how the drawn landscapes were laid out.

## The grade

An AI design critic, told to be harsh, saw 29 screenshots of the new look and nothing of the old. 8 means "I would show this to other designers".

| | Grade |
|---|---|
| Board | 7.5 |
| What cost the game? | 6.5 |
| Side column and panels | 6 |
| Phone | 6 |
| Comparison | 4.5 |
| **Overall** | **6.5** |

The best grade for the drawn look was 6.8, from other critics, so this is not proof that the new look is better. They liked the board and the type most, and the comparison least.

What they found, and what happened to it:

| Complaint | Now |
|---|---|
| Comparison: too many marks at once | Tiles that pay have a white edge. Gold now only means "only here". They were partly judging a moment when cards were flying, which is still busy |
| Position editor: cards cut off above an empty bar | The bar is gone and Undo stands by the board, so the cards and their counts fit |
| Trade panel cut the score cards in half | It ends below them |
| Replay: numbers and pictures jammed together | A fixed place for each resource, zeros left out, development cards apart |
| Thick rings lay over the numbers in "What cost the game?" | Small beads on the corners, clear of every number |
| Phone: the hand covered a harbour | It stays clear |
| Pale labels on buttons that are off | Darker; only the picture fades |
| The place in the comparison's line looked like a glitch | A dark line shows where you are |
| Phone: harbour rates and dots are small | **Not changed** |
| Phone: the trade panel covers the lowest harbours | **Not changed** |
| Home screen: scores close to the harbours, small "Roll them" button | **Not changed** |

The grades are from before these fixes. Nobody graded it again.

## Not checked

- A real phone. Everything ran in a headless browser at phone size.
- Real people. The grade comes from an AI critic.
- Safari and Firefox.
- Playing online for real: a room goes through a public server, so it was not opened.
- Tracing a photo of a board with the new look behind it.

## For Tony to decide

- Which variation of the look. Each new one is a folder.
- The name. It is still Catanalyst, and the small icon in the browser tab is still the old purple one.
- Merging. Three draft pull requests now sit on top of each other, and nothing is live.
