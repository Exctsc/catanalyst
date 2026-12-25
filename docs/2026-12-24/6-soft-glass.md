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

## Day and night

![Day and night](shots/glass-night.jpg)

- **The app follows the phone's own light or dark setting.** The moon or the sun on the home page, and in the game menu, changes it. Your choice is remembered.
- **Night is a dark blue table.** The number plates and the dice stay white, and the main button turns white too.
- **Player colours are a little lighter at night**, so they stand out from the blue. Saved games and links are the same in both.
- **All words can be read in both.** A test measures every text colour on every background, and a second check measured the words on the real screens. The bar is the usual guideline: 4.5 to 1, or 3 to 1 for large words. It found three weak ones, all fixed: the green and the red words on the day's table, and the name on a development card.
- By day the orange player on the bare table is only 1.9 to 1. The house still has its shape and shadow, as in the picture Tony picked.

## Swapping the look

One folder a look, the same file names in each: `src/art/soft-glass/`. To add one:

1. `python3 tools/pictures.py <folder with the renders> <name>` makes the small files.
2. Open the app with `?look=<name>` at the end of the address.

Its night pictures go in a folder with `-night` after the name. A look may hold only the pictures in which it differs: what is missing comes from the day, or from the usual look. The tool cuts each render into the thing and its shadow, so nothing gets a grey box or a dirty edge, and it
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

- 1,434 tests in 55 files, the build and the lint pass.
- Every screen at five window sizes from 360 to 1,920 pixels wide: no text cut off or outside its box.
- Setup, the board, the dice, the replay and the comparison, all without a mouse.
- Reduce Motion: things only fade or change colour.
- Painting hexes and ports in the board editor, on 60 random boards.

Four old checks went away with what they checked: two for the light that followed the leader, two for how the drawn landscapes were laid out.

## The grades

Two AI design critics, both told to be harsh, one after the other. 8 means "I would show this to other designers". Neither was a real person.

**The second one** compared the app with the picture Tony fell for and with two rivals. Looks only:

| | Grade |
|---|---|
| The picture Tony picked | 8 |
| Colonist, from its App Store pictures, so better than its real screens | 7 |
| **Our board** | **6** |
| **Our computer screens** | **5.5** |
| **Our phone screens** | **5** |
| TwoSheep | 4.5 |

The first one, an hour earlier, had not seen the picture or the rivals and gave 6.5 overall: board 7.5, comparison 4.5. The best grade for the old drawn look was 6.8, from other critics. So there is no proof yet that the new look is better than the old one.

**All grades are from before the fixes below. Nobody graded it again.**

| What they found | Now |
|---|---|
| Houses and roads too big: they hid the land and, on a phone, the dots under a number | A tenth smaller, and more on a phone. A test makes sure no roof reaches the dots |
| Player colours too bright for calm tiles | Calmer red, blue, green and orange, everywhere. Saved games and links still work |
| Harbours louder than the numbers, on strings of beads | A small tile with its rate on it, on two thin piers |
| Too many colours in the buttons and words | White is a button, gold is what you picked, dark ink is the main button, purple is only the what-if |
| Table too flat | A little brighter where the light falls |
| Comparison: gold meant two things | Gold only means "only here" |
| Position editor: cards cut off on a computer, menu button off the edge on a phone | Both fixed |
| Trade panel cut the score cards in half on a computer | It ends below them |
| Replay: numbers and pictures jammed together | A fixed place for each resource, zeros left out |
| Thick rings lay over the numbers in "What cost the game?" | Small beads on the corners |
| **The shine at the foot of a tile looks like a flat pale patch, not like gloss** | **Not changed: it is in the renders.** In the picture Tony picked it is a bright curved streak |
| Comparison and replay are crowded on a phone | Comparison: no harbours, boards a fifth larger, the players on one slim line. Replay: sharing moved to the top, and the board got its room |
| Phone: the trade panel covers the lowest harbours | The board shrinks to the space that is left, on any phone |
| Flat dice and hexes in the New game choices beside 3D tiles | Real tiles, number plates and dice |

## Not checked

- A real phone. Everything ran in a headless browser at phone size.
- Real people. The grades come from AI critics.
- Safari and Firefox.
- Playing online for real: a room goes through a public server, so it was not opened.
- Tracing a photo of a board with the new look behind it.

## For Tony to decide

- Which variation of the look. Each new one is a folder.
- The name. It is still Catanalyst, and the small icon in the browser tab is still the old purple one.
- Merging. Three draft pull requests now sit on top of each other, and nothing is live.
