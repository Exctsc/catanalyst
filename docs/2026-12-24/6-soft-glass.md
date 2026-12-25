# The soft glass look

December 24, 2026, evening, and the night after. Tony picked glossy "soft glass" 3D tiles for the day and a dark blue table for the night. This puts both in the app and makes everything round them match.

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
- **Night is a dark blue table with its own set of renders**, so the tiles sit in cold shadow. The number plates and the dice stay white, and the main button turns white too.
- **Player colours are a little lighter at night**, so they stand out from the blue. Saved games and links are the same in both.
- **All words can be read in both.** A test measures every text colour on every background, and a second check measured the words on the real screens. The bar is the usual guideline: 4.5 to 1, or 3 to 1 for large words. They found six weak ones, all fixed, and most were on the day's table: the green and the red words, the big number of points at a win, the small ×2 on the replay's bar, and the name and count on a development card.
- By day the orange player on the bare table is only 1.9 to 1. The house still has its shape and shadow, as in the picture Tony picked.

## The harbours

Tony liked the rest and asked for better harbours. They were a small tile on two thin sticks, and the 3:1 ones looked like number plates.

- **A round glossy platform** with its resource on it, and a **sailboat with five colours** for 3:1.
- **Wooden jetties** run from under the platform to the two corners a harbour serves and end under the tiles. The first version stopped short of some tiles or ran past them. Now a test holds both ends of all 60.
- **The rate stands on a white plate**, as white as the ones under the numbers.
- **It works on all 30 places of the coast**, not only the nine usual ones. No house or city hides a rate, and nothing is cut off. Tests hold both.
- The board got 5 units taller, of 520, so that the mast of a boat at the top is whole.

One old fault turned up on the way: painting over the desert in the board editor made the whole page go blank. Fixed.

![The new harbours](shots/glass-harbours.jpg)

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
| Pictures, day (night: 304 KB) | 0 KB | 303 KB |
| Everything else | 303 KB | 223 KB |
| **Total** | **303 KB** | **526 KB** |

Only the look on the screen is fetched. The other one comes when you press the moon or the sun.

The harbours are 90 KB of the pictures. The loss review adds 19 KB when it is opened, as before.

## Speed

A phone-sized page with the processor slowed four times, on a slow laptop with nothing else running. Smooth is 60 frames a second.

| | Before | Now |
|---|---|---|
| A roll, cards fly to the players | 45 to 52 | 58 to 59 |
| A win is counted | 52 | 59 to 60 |
| Everything else | 45 to 60 | 56 to 59 |

Measured again with the new harbours. Day and night are about equally fast.

## Checked

- 1,454 tests in 55 files, the build and the lint pass.
- Every screen at five window sizes from 360 to 1,920 pixels wide: no text cut off or outside its box.
- Setup, the board, the dice, the replay and the comparison, all without a mouse.
- Reduce Motion: things only fade or change colour.
- Painting hexes and ports in the board editor, painting all 19 hexes, and picking and sliding every harbour, with a mouse and by touch.

Four old checks went away with what they checked: two for the light that followed the leader, two for how the drawn landscapes were laid out. One was changed: the board may now shrink below half size to fit a small phone, but only by itself, never by hand.

## The grades

**Given before the new harbours.** Nobody has graded the board with them yet.

A new AI design critic, told to be harsh, saw the day and the night, the two pictures Tony picked and two rivals. It had not seen any earlier grade. Looks only. 8 means "I would show this to other designers", 5 is ordinary.

| | By day | By night |
|---|---|---|
| The picture Tony picked | 8.5 | 8 |
| **Our board** | **6** | **6.5** |
| **Our phone screens** | **5.5** | **6** |
| **Our computer screens** | **6** | **6** |
| Colonist, from its App Store pictures, so better than its real screens | 6.5 | |
| TwoSheep | 4 | |

The evening before, another critic gave our board 6, our computer screens 5.5 and our phone screens 5. Two critics are not one ruler, so half a point up may be luck. It is not a jump. The best grade for the old drawn look was 6.8, from other critics again, so there is still no proof that the new look is better than the old one. The best screen now is the game on a computer by night, the weakest is the comparison on a phone by day.

### What it found

| Fault, worst first | Now |
|---|---|
| The comparison is a puzzle: two full boards, two kinds of outline, a graph, chips and dice | **Not changed, for Tony to decide.** Its idea: one large board with a switch between the real game and the what-if |
| Houses and roads are thin, and a city looks like two houses | Not changed: in the renders. They were made a tenth smaller the evening before, because then they hid the land |
| By day the tiles look soft and a little washed out next to the picture | Not changed: in the renders |
| The number plates cover much of the land | Not changed: smaller plates are harder to read on a phone |
| The harbours look like a spider's legs | Tony said so too. New 3D harbours and jetties, see above |
| Buttons on the phone's board that do nothing | Fit now shows only after you zoomed or moved the board |
| "What cost the game?" is a stack of parts on a phone | Not changed |
| Nothing shows where the robber may go | Not changed |
| At night, cards you have none of nearly disappear | Fixed, and buttons you cannot use yet are clearer too |

### What was fixed before that

| What earlier critics found | Now |
|---|---|
| The shine at the foot of a tile was a flat pale patch | New renders, with a bright curved streak |
| Comparison and replay crowded on a phone | Comparison: no harbours, boards a fifth larger, the players on one slim line. Replay: sharing moved to the top, and the board got its room |
| Phone: the trade panel covered the lowest harbours | The board shrinks to the space that is left. Checked on five phones, from 320 x 568 to 430 x 932 |
| Flat dice and hexes in the New game choices beside 3D tiles | Real tiles, number plates and dice |
| Houses and roads too big: they hid the land and, on a phone, the dots under a number | A tenth smaller, and more on a phone. A test makes sure no roof reaches the dots |
| Player colours too bright for calm tiles | Calmer red, blue, green and orange, everywhere. Saved games and links still work |
| Harbours louder than the numbers, on strings of beads | First a small tile on two thin piers, now the 3D ones |
| Too many colours in the buttons and words | White is a button, gold is what you picked, dark ink is the main button, purple is only the what-if |
| Trade panel cut the score cards in half on a computer | It ends below them |
| Position editor: cards cut off on a computer, menu button off the edge on a phone | Both fixed |

## Not checked

- A real phone. Everything ran in a headless browser at phone size.
- Real people. The grades come from AI critics.
- Safari and Firefox.
- Playing online for real: a room goes through a public server, so it was not opened.
- Tracing a photo of a board with the new look behind it.

## For Tony to decide

- **The comparison.** Two boards at once, as now, or one large board with a switch between the real game and the what-if.
- Which other variations of the look he wants. Each new one is a folder.
- The name. It is still Catanalyst, and the small icon in the browser tab is still the old purple one.
- Merging. Three draft pull requests now sit on top of each other, and nothing is live.
