# The Witch's List: handover (2026-12-26)

Read this first in the new session, then `docs/WITCHS_LIST_DESIGN.md` (the design note, passed by the owner: story, house, clues, rules, steps).
This file holds what is built, how to work on it, and what is still open. The name "The Witch's List" was checked on the web and kept by the owner (2026-12-27): no game or film of that name found, only a series of novels by Andrew Cairns.

**Now: ALL 12 STEPS DONE, LIVE and pushed 2026-12-27: https://trendinggames.tech/the-witchs-list/ . Next: itch.io and GamePix, see `docs/WITCHS_LIST_PORTALS_HANDOVER.md`.** How it came to this: **step 7 (sounds), plan passed. 7A (house, steps, things) PASSED 2026-12-26 and committed (abeb8b8, not pushed). 7B (voices) PASSED 2026-12-26 and committed (5b1fab8, not pushed). 7C (music, loudness of all; 0 credits) PASSED 2026-12-26 and committed (not pushed); step 7 is done.** Plan of step 8 passed 2026-12-26: 8A measure whole nights, 8B difficulty (out: newcomer 10 to 20%, careful 40 to 50%, who knows the way 70 to 80%; a full bag must be dangerous; steps on a carpet quieter), 8C fear. 8A PASSED and committed (5f9d7c6, not pushed). 8B PASSED and committed (aef7884, not pushed). 8C PASSED 2026-12-27 and committed (not pushed); step 8 is done, numbers in section 5b. Step 9, plan passed 2026-12-27: 9A name (done), 9B the words in Hinglish and Spanish (passed in chat), 9C into the game (PASSED 2026-12-27 and committed, not pushed); step 9 is done, see section 5c. Step 10 (phone), plan passed 2026-12-27: 10A lighter pictures and speed (PASSED 2026-12-27 and committed, cf39c1e, not pushed), 10B fingers and buttons (PASSED 2026-12-27 and committed, not pushed), 10C small screen, words, full screen (PASSED 2026-12-27 and committed, not pushed); step 10 is done, see section 5d. Step 11 (the page on the site), plan and title passed 2026-12-27: 11A the page PASSED 2026-12-27, 11B cover and clip PASSED 2026-12-27 and committed (not pushed), 11C links on the site PASSED 2026-12-27 and committed (not pushed), step 11 is done; see section 5e. The voices stay English. 0 credits. All 34 recordings are paid (1,742 credits in all, about 27,520 left). A line spoken anew costs its letters again and needs a yes of its own.

**Gameplay video and reels:** ideas, story and steps are in `docs/WITCHS_LIST_VIDEOS_HANDOVER.md`, to be made in a new session; the plan is not passed yet.

## 1. Where we are

Game folder `games/the-witchs-list`, dev port 5330. All of it is on `main`, pushed and live. Cost so far: 1,742 credits, all for the voices.

| Step | What | State |
|---|---|---|
| 1A | hall, sitting room, dining room, kitchen; walking, looking, doors | passed, 423e0ed |
| 1B | candle, matches, the thief's hands | passed, f120ae2 |
| 1C | the mistress | passed, e23d4a3 |
| 1D | hiding; with it the owner decided to go on | passed, 0531196 |
| 2A | library, store, cellar | passed, d6c8903 |
| 2B | gallery, study, bedroom, child's room, attic | passed, 4829cda |
| 2C | rooms are loaded as needed | passed, d931085 |
| 3A | locks, keys, the four things, clues, whispers | passed, 1625efd |
| 3B | she grows worse with every theft | passed, 6146294 |
| 4A | valuables and matches, in new places every night | passed, 1c95d47 |
| 4B | bag, noise by weight, throwing away, score | passed, 9907896 |
| 5A | the witch's look, the main door that opens, the opening | passed, 6aa5bf6 |
| 5B | both deaths by the witch, three last cards | passed, 025471f |
| 5C | two endings | passed, 6738382 |
| 6A | save | passed, 3f906dc |
| 6B | menu and pause | passed, 941109b |
| 6C | result: which end, how many of the four, the bag and its worth, times caught, candle left; best score kept, "Endings found: 1 of 2" | passed, 2ee9cee |
| 7A | sounds of the house, steps by floor, doors, things, noises far away | passed, abeb8b8 |
| 7B | voices of the witch and the mistress: 34 recordings, English | passed, 5b1fab8 |
| 7C | music of menu, hunt, deaths and endings; loudness of all | passed |
| 8A | bots play whole nights against her; the game is unchanged | passed, 5f9d7c6 |
| 8B | difficulty: milder before the thefts, a full bag louder, carpets quieter | passed, aef7884 |
| 8C | fear: she rests after much of it; small scares in the calm | passed |
| 9 | name (checked, kept) and languages: English, Hinglish, Spanish | passed |
| 10 | phone: lighter pictures, fingers, small screen | passed |
| 11A | the page on the site: title, text, data | passed |
| 11B | cover (the witch) and clip for the homepage | passed |
| 11C | links: homepage, horror page, llms.txt, `/es/` | passed |
| 12 | live, pushed, IndexNow | done 2026-12-27, 9d5e76d |

## 2. What can be played now

The whole game, from the first word of the witch to one of five ends: clock → library key → diary → comb → desk drawer → attic key → doll (cellar key sewn in) → ring → main key → out, and there give or burn.

These parts are only stand-ins:

| Now | Comes with |
|---|---|
| The witch's laugh is a girl's from Pixabay, made old by `art/witch_laugh.py`, not of the voice that speaks. The owner passed 7B without minding it | only if the owner asks (costs credits) |

## 3. How the code is laid out

Rules (no picture, no DOM) are kept apart from what draws them. That is why bots can play whole nights in Node. Keep it so. The first line of every file says what it is for.

- **A night:** `src/night.js` puts thief, doors, candle, chain, hiding and mistress together. `step()` returns what happened as `[name, detail]`; `HAPPENS` in `src/main.js` turns that into sound, words and picture.
- **Rules:** `mistress.js`, `chain.js`, `finds.js`, `locks.js`, `hiding.js`, `nooks.js`, `candle.js`, `door.js`, `walker.js`, `reach.js`, `ways.js`, `sight.js`, `nearby.js`, `solids.js`, `quality.js`.
- **The house:** `src/plan.js` holds rooms, doors and locks; walls, collisions and ways are all made from it. What stands in a room is a list in `src/rooms/<room>.js`; the fields are explained in `src/rooms/hall.js`.
- **Words:** all in `src/words.js`.
- No two places share the same x and z, not even on two floors (the cellar lies beside the house, only deeper). So walking, sight and ways stay flat.
- Every thing is a file of its own, `public/models/<set>/<thing>.glb`. Its size is in `src/prop-sizes.json`, so the rules need no models.

## 4. She grows worse (3B, built)

By the number of the four things taken (`chain.wanted`), never by which one it is: the chain does not force the order. `mistress.provoke(thefts)` tells her; each stage keeps what came before.

| Thefts | What changes | Where |
|---|---|---|
| 1 | hears 1.4 times as far, but not during a hunt | `KEENER` in `mistress.js` |
| 2 | all her paces 1.09 times as fast: she hunts at 3.0 instead of 2.75 m/s (the thief runs 3.4) | `HASTE` |
| 3 | shuts the doors behind her, except in a hunt | `shutBehind()` |
| 4 | comes for the thief wherever they are, 2 s after they are out of hiding | `feel()`, `FEELS` |

**Decided by the owner:**

- After the fourth theft hiding still helps, but only for a while: she searches, stands before the place, withdraws, and comes again.
- Caught with the key of the main door: she puts it back into the cellar. Otherwise being caught would be the short way out, since the thief wakes up beside the main door. The four things stay with the thief.
- Her cry after every theft, angrier each time, without a line that explains it. Only at the fourth the witch says: "She knows where you are. Hide."

After a catch she leaves the thief alone for 30 s, less with every theft (see 5b), with all four things taken only for 5 s: in 14 they had the key again for nothing.

**Where difficulty stands** (bots; the fine tuning is step 8):

- A careful runner gets away in 83%, 79% and 73% of the hunts after 0, 1 and 3 thefts. With keener hearing during a hunt it was 0 of 14 after the first theft: do not try that again.
- The last way, from the ring to the main door, within 15 minutes: who hides got out in 39 of 48 nights and never died; most needed 6 to 7 minutes. (An earlier note said 64% within 300 s: that was luck, from 14 nights.) Who only runs always dies. Giving the runner 5, 7 or 9 s before she comes did not help (0%, 0%, 5%).

## 5. Step 4: valuables and the bag

**4A, built:** every night 14 valuables of 9 kinds and 3 match boxes (2 matches each) lie in places drawn by lot from 54: 8 of the valuables in dining room, kitchen and store, 3 behind locks (only there: pearls, jewel box, lion), 3 elsewhere. Matches never lie behind a lock. A glint shows them when a flame is near. Taking them does not anger the mistress.

- Places: `src/spots.js`, measured on the furniture: who moves that moves these. Lots: `src/loot.js`. Picture: `src/loot-view.js`. Models: `art/made_loot.py`.
- A night draws its lots from its own `random`, so bots with the same dice play other nights than before 4A.

**4B, built** (`src/bag.js`, `src/flight.js`, `throwLast()` and `loseBag()` in `src/night.js`):

- No limit to the bag, but its weight makes noise: from empty to 20 kg (about all that lies in the house in one night) steps carry from 2.2 to 9.2 m walking, from 9 to 17 m running (8B), on a carpet 0.7 of it.
- G throws the last thing taken where one looks, 3 to 6 m. Its fall is heard 7, 9 or 12 m away, by size, and draws the mistress there. After the fourth theft that no longer helps in a hunt: she knows where the thief is.
- **Decided by the owner: when caught, the bag falls down where the thief was caught.** It lies there as one sack; one reach brings all of it back. The four things stay with the thief.
- The screen shows weight and worth, without a currency. The score is the worth of the bag of whoever gets out.
- Bots: with a full bag she goes to look at a noise 6.1 instead of 4.2 times in ten minutes, but catches the thief hardly more often (5.1 instead of 4.9). With 8 and 15 m it would be 6.7. Something for step 8.

## 5b. Step 8: whole nights, measured before anything was changed

`node checks/measure-nights.mjs [nights] [kinds]`, about a minute for 60 nights of one kind. `checks/players.mjs` is how the bots play: `newcomer` (knows nothing), `careful` (knows the rooms, looks for the things), `expert` (knows every place), `greedy` (careful, but takes everything). How they search, hide and err is a guess about people; trust the differences more than the numbers.

| | newcomer | careful | expert | greedy (40 nights) |
|---|---|---|---|---|
| gets out | 0 of 60 | 42% | 78% | 25% |
| candle burned down | 6 of 60 | 0 | 0 | 2 of 40 |
| out after, minutes | - | 11.8 | 6.8 | 17.8 |
| first caught after, minutes | 1.5 | 2.9 | 1.3 | 5.4 |
| caught a night | 2.8 | 2.4 | 1.2 | 2.5 |
| hunts shaken off | 25% | 74% | 85% | 68% |
| caught within 3 s of being seen (40 nights each) | 38% | 51% | 74% | - |
| candle left when out | - | 50% | 79% | 45% |

- Newcomers who react faster, hide more and never before her eyes: still 1 of 30. She is first near after 44 s, and near (6 m, or hunting) 40% of the time; the longest calm is 67 s. So 8C needs rests rather than more of her.
- A full bag costs time, not blood: the greedy are caught as often in 14 minutes as the careful in 9.
- The candle threatens newcomers only, and only because being caught costs two minutes of it.
- With all four things everything depends on how long one waits in the cellar's hiding place: bots that came out after 8 s were still there after 30 minutes, those that waited longer each time got out. Most of the dead careful and expert ones die between cellar and kitchen.

**8B, passed.** What changed (`MILD` in `src/mistress.js`; `RATTLES`, `MUFFLED`, `WAITS` in `src/night.js`):

- Before the first theft she is milder, after it by 0.7, after the second by 0.3, from the third on not at all: 1.8 times as long until she is sure, stands 1.9 s instead of 0.65 before she comes, hunts at 0.88 of her pace, comes to the thief's room out of boredom later (200 s instead of 75).
- She never catches without a cry before it (else: a thief she touched while roaming was caught at once).
- She leaves the thief alone for 40 s at the start (was 20); after a catch for 30, 25, 19, 14, 5 s by thefts (was 14, and 5 with all four).
- A full bag: walking is heard 9.2 m away (was 5), running 17 m (was 12). On a carpet 0.7 of any step.
- The candle stays as it was: it only ever killed newcomers.

| | newcomer | careful | expert | greedy (40) |
|---|---|---|---|---|
| gets out, before → now | 0 → 0% | 42 → 47% | 78 → 87% | 25 → 30% |
| first caught after, minutes | 1.5 → 2.9 | 2.9 → 3.8 | 1.3 → 1.6 | 5.4 → 7.3 |
| dead with 3 or 4 things | 7 → 36% | | | |

- The newcomer bot does not get out whatever is done to her: a longer rest after each catch, milder after each catch, a catch before the first theft that does not count, getting tired in a long hunt, a bot that learns not to hide before her eyes: 0 to 8%, while the careful got out in 75 to 82%. It gets further, though. What real newcomers do only real play can tell.
- Longer than 2 s until she feels the thief after the fourth theft (`FEELS`): 7 s made it 82% for the careful, so it stayed as it was; the cellar is as hard as before.
- Faster still after the fourth theft (3.08 m/s): no difference.
- Bots can be hunted for minutes: one who ran in a circle did so for 546 s. Nobody has seen that in real play.

**8C, passed.** Two things:

- **She rests** (`RESTS` in `src/mistress.js`): after 40 s of fear (she hunts, or is within 6 m; calm seconds take a quarter of a second each away) she goes to one of the three farthest rooms, stands there for 40 s and hears half as far. Not after the fourth theft. Counting hunts instead ("after two in a row") did nothing: 0.17 times a night. Now 0.6 to 0.9 times (30 nights each), and then the careful have about 63 s of peace, newcomers, who are noisy, 30 s.
- **Small scares** (`src/scares.js`, rules only; the wish `scares`, 1 in the game, none in the checks unless they ask): she stands in a doorway 4.5 to 11 m behind the thief's back; seen for a second, the flame goes down and she is gone. Or a shut door opens by itself within 4.5 s before their eyes. Only in the calm (she herself more than 10 m away, 15 s after a hunt), never twice at one doorway in a night, 1.3 a night with bots. The mistress does not hear them. They have no rustle of her dress: the ear tells the truth.
- The ghost is the one figure of the mistress shown elsewhere (`night.ghost`); she herself is then more than 10 m away. `RIM.ghost` in `src/mistress-view.js`: without it black cloth in a dark doorway was not seen at all, with 0.9 she looked like neon.
- `?scares=8` in the address: eight times as often. `~/Downloads/witchs-list-tools/play-scares.mjs ghost|door <x> <z> <yaw> [open doors]`: pictures `shots/f-*.jpg`.

Out after 8C (rests and scares, chance about 6 in 100): careful 53% (47 before), expert 90% (87), newcomer 0 of 40; newcomers are first caught after 3.4 min (2.9).

## 5c. Step 9: languages

- `src/words/english.js`, `hinglish.js`, `spanish.js`: the same places in the same order; `src/words.js` exports `WORDS`, which `setWords(name)` changes for everybody who imports it. What is on the screen already must be written again: `speakAsChosen()` and the bar's `onChange` in `src/main.js`.
- English for everybody at first (owner). The choice is kept (`the-witchs-list:language`, `src/language.js`). The three buttons (`src/language-bar.js`) stand on the menu only, not on the pause, and not while the house opens.
- The witch says "tu" to the thief in Hinglish, everybody else "tum". The Spanish is Latin American, ours, and no Spaniard has read it yet.
- The writing on the child's wall hangs there three times, `writing/<language>`; `src/writing-view.js` shows the one that is read now. A new language needs: a file in `src/words/`, a `writing(...)` line in `art/pictures.py`, its name in `art/made_chain.py` (set `writing`) and in `src/rooms/childs-room.js`.
- `checks/check-words.mjs`: every word in every language, none left in English, the choice, the wall. The checks of the opening, the deaths and the endings test the time for reading in every language.
- `~/Downloads/witchs-list-tools/play-words.mjs <language>`: all cards, the wall, the next visit; pictures `shots/w-*.jpg`.

## 5d. Step 10: phone

**10A, PASSED 2026-12-27** (the tour ran to its end on the owner's phone; its numbers were not told). On a phone or tablet (`pointer: coarse`) every picture larger than 256 pixels is halved before the graphics card gets it: `src/pictures.js`, called by `upload` in `src/workshop.js`; `PICTURES` in `src/main.js`. The files are the same for all.

- Megabytes on the graphics card, menu / at most after going through every room: 783 / 1,043 whole, 231 / 300 halved. All sounds take 99 MB more. On a computer nothing changes.
- Side by side at 844x390 one hardly sees it; the writing on the wall is as easy to read.
- `checks/phone-tour.js`: for a real phone, without any controls. It goes through six rooms by itself and writes pictures a second, the slowest one, the sharpness; also when the browser closed the page the last time. `npx vite build --mode tour --outDir <scratch>`, then `npx vite preview --outDir <scratch> --host <Wi-Fi address> --port 5200 --strictPort`. The real build does not contain it.
- Tools: `memory.mjs phone|computer`, `halves.mjs half|whole`, `tour.mjs`, `settle.mjs`.
- When a phone takes the graphics away from the page (another app in front), the pictures are gone, for their bitmaps are closed: see 10C.

**10B, PASSED 2026-12-27.** The left thumb has a stick (up: ahead, sideways: turns, down: back), any other finger looks round, buttons for hand, candle, throwing (only with something in the bag) and pause; "Skip" in the opening, and two buttons for the last question.

- What a push does: `src/stick.js`, numbers only, `checks/check-stick.mjs`. Half a push is the full walk; only a thumb at the rim runs, and then the stick is red, for running is heard far away.
- Fingers on the page: `src/touch.js`; it tells `src/input.js`, which knows keys, mouse and fingers and is the only one that says what the thief does. Which buttons are there now: `partsNow()` in `src/main.js`. Look and places: `index.html`, under `.is-touch`.
- `is-touch` on the body: at first by `pointer: coarse`, then by what last touched a card, so a laptop with a touch screen has both.
- The button of the hand is golden when it would do something. Hints lose their key ("E – open" is "Open") by `withoutKeys` in `src/words.js`, in every language.
- Skip, give and burn count only when the finger lifts, and give and burn not in their first 0.8 s: this cannot be taken back.
- Another app in front of the browser pauses the game.
- Tools: `play-fingers.mjs walk|scene|asks|hide|death` (real touches, two at once), `served.mjs` (the served build).

**10C, PASSED 2026-12-27.**

- `src/fullscreen.js`: every tap that begins or goes on with a night asks for full screen and holds it sideways; phones and tablets only. An iPhone has no full screen and plays in the page. Upright, `#turn-phone` covers everything and the night pauses; a tap on it asks for full screen too (for phones with their rotation switched off).
- Cards on a low screen (up to 500 pixels, sideways): two columns, in `index.html` at the end of the styles. No scrolling at 844x390, 667x375 and 640x300 in all three languages.
- On touch the menu and the pause show what the fingers do, with the icons of the buttons (`fingers` in the words, `<g id="...-icon">` in `index.html`). "Mouse speed" is "Look speed" everywhere, for it sets the fingers as well.
- Graphics taken away (`webglcontextlost`): a card says so, and its button loads the page again; the night goes on from where it was last saved. After this card no other one comes.
- Tools: `play-small.mjs english|hinglish|spanish|phone`, `full.mjs`; `play-fingers.mjs` takes a size (`walk 640 300`). Headless Edge refuses every full screen, so only a real phone shows it.

## 5e. Step 11: the page on the site

**11A, passed.** The page is `/the-witchs-list/`: title and description in `index.html`, the text under the game in `scripts/game-info.mjs`, the data for search engines in `INFO` in `scripts/build-site.mjs`.

- Main words, from the research of 2026-12-27: "haunted house" and "thief horror game", for no free browser game about a thief in a haunted house was found. Granny only as an honest comparison in the text, never in the title.
- The text lies under the game and slides over it. During a night the page does not scroll (`html:has(#card[hidden])` in `index.html`); a night always begins at the top (`setPlaying()` in `src/main.js`); while the text covers the picture nothing is drawn (`isCovered()`).

**11B, passed.** The owner chose the witch with her candle (`covers/cover-A.jpg`, now in `site/img/`); cover B, the mistress screaming, stays unused in the tools folder. The clip `site/video/the-witchs-list.mp4` is made (7.5 s, silent). The sign for a phone held upright now shows the game's name.
- Made with `cover.mjs` (poses in `poses.mjs`) and `make-cover.py`; `clip.mjs` and `make-clip.py`. All pictures come from the game; 0 credits.

**11C, passed.** The homepage has a new line "Horror games" after the multiplayer games, with this game and She Moves in the Dark, both big; the puzzles are now eight equal cards. The horror page has the game in its list and table and two new parts, "Haunted house horror games" and "Horror games like Granny". `/es/` and `llms.txt` name it too. The title on the cover is a little smaller than in `cover-A.jpg`, for a homepage card cuts off the sides (`covers/cover-A-site.jpg`).

- Checks: `links.mjs <site-dist>` (every link, picture and clip leads to a file; the data for search engines is sound), `shelves.mjs <width> <path> <name> <selector>` (picture, full rows; in Git Bash with `MSYS_NO_PATHCONV=1`).
- `/pt/`, `/id/` and `/about/` do not name the game: they were not in the plan.
- Tools: `serve-site.mjs <site-dist> 5201`, then `play-page.mjs computer|phone|upright`; pictures `shots/g-*.jpg`.

## 5a. Step 5: the witch

**5A, built:** every night begins with a scene of 21 s in the open main door: she comes nearer, the thief takes her candle, she says four lines, the door falls shut, the eyes turn to the hall. E skips it (a click does not); who skips gets the whole list in one line.

- What happens when: `src/opening.js`, tracks of [second, value]. `night.phase` is `'opening'` meanwhile; nights without the wish `hasOpening` (all bots) begin at once.
- Pictures: `src/witch-view.js`; `src/main-door-view.js` (leaves and porch; the porch is drawn only while the door is open). The hole in the wall is `MAIN_DOOR` in `src/plan.js`; for walking and seeing the wall stays whole.
- The house has only one light: at first it burns in her hand (`shareFire()` in `src/main.js`). Another light would mean new shaders for everything.
- Her model: `art/witch.py` (about 2 minutes), then `art/shrink_models.mjs`. Its parts are "head" (shape key "laugh"), "hair", "body" and "shawl"; her empty hand stays held out, which 5C can use.
- The leaves of the door are apart only because `art/props.py` gives them materials of their own.

**5B, built:** `night.phase` is `'dying'` while she comes, `night.scene` holds what plays by itself (the opening or a death), `night.end` says how the night ended: `'mistress'`, `'candle'`, `'list'`, `'gave'` or `'burned'`; `night.isDead`: one of the first three.

- What happens when: `src/deaths.js`, with the same kind of tracks as the opening (`src/tracks.js`).
- Candle burned down (10 s): blind dark, her laugh from the left and nearer from the right, two lines, then her face. The thief can look round but not walk.
- Out with fewer than four (17 s): the first E at the main door warns, the second opens it, but only 1.5 s later, or who presses twice would be dead. The warning is forgotten in another room, or when one more thing is found. The candle lights by itself when she comes, and goes out when she takes them. Her second line depends on how many things they have.
- Both end with her face, `src/witch-face.js`, drawn over the house like the hands and the mistress's face (`src/overlay.js`). Without her shawl: from below one looks into its open hood.
- A death cannot be skipped. A candle that is out never brings her: the time stands still.
- A real player can come out with 1 to 3 things: the way to the key needs only the doll.

**5C, built:** with all four things the first E at the main door opens it. The witch holds out her hand, the mistress whispers from behind "Burn them. Let me go.", and after 16 s the thief may answer (`night.phase` is `'bargain'`, `night.isAsked`; then `'ending'`).

- E gives (17 s): the things lie in her hand one by one, the mistress glides past the thief and follows her sister into the night. F burns (21 s): the things go up in the flame, the mistress comes past, the candle goes out, two screams; then she stands there alone: "Go home, thief."
- Candle out: F strikes a match first, the second F burns. No matches: only giving is left.
- She waits as long as it takes, and the candle does not get shorter. A click is no answer, and who pressed keys while she talked is asked only 1.5 s after the last one: this cannot be taken back.
- What happens when: `src/endings.js`. The clock of such a scene is `src/scene.js` now, for the deaths too. The four things: `src/gifts-view.js`; they are brought after the fourth theft.
- The witch's right hand is there twice in her model, "fist" and "palm" (open); `art/witch.py` takes 3 minutes now.
- The mistress speaks only here. Her words are pale blue, the witch's green.

## 6. How to run and check

```
cd games/the-witchs-list
npx vite --port 5330 --strictPort      # http://localhost:5330/
npm run check                          # twenty-four checks: rules and bots. check-hiding and check-mistress take 3 to 4 minutes each, so run them side by side
npx vite build --outDir <temporary folder>
```

The dev server of the old session ends with it. Addresses for tests, dev server only: `?candle=60&matches=2` (a short candle, two matches), `?unlocked=1` (all doors open; this breaks the chain), `?things=1` (all four things and the main key from the start: turn round and try the endings), `?opening=0` (without the opening; the page tests use it).
In the page, `window.game` gives the tests everything.

**Page tests** are in `~/Downloads/witchs-list-tools`, outside the repository. They start a headless Edge and need the dev server. Run them from that folder:

| Script | What it does |
|---|---|
| `look.mjs <room> <x> <z> <yaw> <pitch>` | one picture of a room, `shots/<room>.jpg` |
| `play-chain.mjs` | a bot plays the chain up to the main key, the mistress switched off |
| `play-end.mjs` | the same from the cellar out of the main door, and into a new night |
| `play-worse.mjs` | the fourth theft, the hunt after it, and being caught with the main key |
| `play-opening.mjs <seconds ...>` or `run` | the opening as pictures `shots/o-*.jpg`, or by the clock with frame times |
| `play-again.mjs` | pause and skip in the opening, three times caught, and the next night |
| `play-death.mjs candle 0` or `list <0-3>`, then `<seconds ...>` or `run` | how the witch kills, as pictures `shots/d-*.jpg` or by the clock with frame times |
| `play-ending.mjs gave` or `burned`, then `run`, `run out` (candle out) or `<seconds ...>`; `asks <seconds ...>` | the two endings, as pictures `shots/e-*.jpg` or by the clock |
| `sheet.py <out.jpg> <pictures ...>` | puts pictures of `shots/` on one sheet |
| `play-save.mjs` | takes the diary, loads the page again, goes on, is caught, loads again; new night; death. Pictures `shots/s-*.jpg` |
| `play-menu.mjs <width> <height>` | menu, sliders, pause, the question, a mouse that the browser refuses, the last card; pictures `shots/m-*.jpg` |
| `play-result.mjs <width> <height>` | the last card after every end, with best score and endings from visit to visit; pictures `shots/r-*.jpg` |
| `play-after.mjs` | pause while she comes, and the opening after a death |
| `play-loot.mjs` | takes every kind of valuable, pictures `shots/l-*.jpg` |
| `play-bag.mjs` | throws things, is caught, finds the bag again, gets out; pictures `shots/b-*.jpg` |
| `flat.mjs` | finds flat free places on the furniture |
| `cost.mjs http://localhost:5330/` | milliseconds a frame in six rooms; run it alone |

- After about 50 s this headless Edge falls to exactly 1 frame a second. Older steps do it too, and the page itself is idle then. Keep page tests shorter. The owner has never reported it.
- Headless Edge refuses the pointer lock, so the scripts fake it. The fake tells of it a moment later, as a browser does; up to 6A it told at once, and that hid a fault (see 6B).
- Prepare a test night only after the click: "New night" begins everything anew. `e.click()` presses the main button of the card, or the mouse while one plays.
- To compare speed, run old and new code in turns: OneDrive and other programs disturb single measurements.

## 7. Models and pictures

Blender 5.3: `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`. After every new set, in this order, from the game folder:

```
blender -b --factory-startup --python art/props.py -- <set> ~/Downloads/witchs-list-models
node art/shrink_models.mjs ~/Downloads/somethings-wrong-tools/meshoptimizer
python art/split_sets.py
node art/measure_props.mjs
```

- The sets `chain` and `loot` take a third folder: `~/Downloads/somethings-wrong-tools/before`.
- `art/catalogue.py` lists the models from polyhaven.com (CC0). `art/made.py`, `art/made_chain.py` and `art/made_loot.py` hold what we made. `art/pictures.py` makes pictures, the wall writing too.
- Take things of She Moves in the Dark from `~/Downloads/somethings-wrong-tools/before` with `art/pick.py`. The files in that game's folder were made smaller for a player who never moves.
- The skull is "Human Skull" by CDmir, CC0, https://opengameart.org/content/human-skull-0. The hands come from MPFB (CC0).
- `shrink_models.mjs` refuses models with vertex colours: remove them in Blender.

## 8. What is known, and what is not

**6A, built:** `src/night.js` tells `keep` (the state) after every theft and as soon as she has caught the thief, and `forget` when they die or it is over; `src/save.js` puts it into localStorage, one night only, and refuses what is damaged or of another `VERSION` (raise it when places in the house move). `night.resume(state)` wakes them in the hall like after being caught: burning candle, no key of the main door (else it would be the short way out), she stands far away and is as angry as before, and the witch says what is next. **Decided by the owner: death takes the kept night away.** What was found since the last theft is not kept. Nights with test addresses other than `?opening=0` are never kept. `checks/check-save.mjs` goes on from every kept night to the end; `play-save.mjs` does it in the page with reloads.

**6B, built:** `src/cards.js` holds all cards (menu, question, pause, end), `src/screen.js` only what is seen while playing. `src/settings.js` keeps sound and speed of the mouse in localStorage, `src/settings-bar.js` draws the sliders; `src/store.js` is the one way into the storage, for `save.js` too.

- Which card comes is decided in one place, `setPlaying()` in `src/main.js`, when the browser tells that the mouse is free. Before, that event came after the last card and put the pause card over it.
- Just after Esc the browser refuses the mouse for a good second: `input.start()` asks again for 2 s, and the card is `inert` meanwhile. A kept night is given up only when the player really has the controls.
- Pause, then Menu, then Continue goes on right where they stood; only after the page was closed they wake in the hall. The question before New night comes only when there is something to lose: not in the opening, not after a death.
- All sound goes through one gain, `out` in `src/sounds.js`. The sample when one lets go of the slider is an element of its own, because the rest stands still in the pause.

**6C, built:** `src/records.js` keeps the best score and the endings found in localStorage; `src/result.js` makes the lines of the last card, `src/cards.js` shows them. A night counts as soon as it is over (`over` in `HAPPENS`), nights with test addresses do not count.

- Only who gets out has a score: the worth of the bag. The dead read what their bag was worth and that it is lost.
- The third time she catches the thief, the bag stays with them (before, it was dropped as after the first and second time), so that the last card can tell what was in it.

**7A, built:** `art/sounds.py` makes the files, all equally loud, out of three folders of raw recordings (`~/Downloads/witchs-list-sounds`): Kenney's RPG sounds and Fantozzi's footsteps, both CC0, and raw ones of She Moves in the Dark, which must stay out of the repository.

- Rules: `src/hearing.js` lets a sound go through the house from door to door, and come out of the last doorway; a shut door counts as 4 m more. So one can follow the tall clock to the first key. `src/distances.js` is shared with `nearby.js`. `src/floors.js`: wood, stone, carpet. `src/ambience.js`: what always sounds, and where (things with `ticks`, the drip into the bucket in the cellar, the wind in the attic). `src/unease.js`: a noise a few rooms away every 35 to 85 s, never while the mistress is nearer than 10 m or hunts, and never one like hers.
- What plays them: `src/studio.js` (recording, hiss, ring, and the echo, stronger in rooms with a stone floor), `src/foley.js` (feet, doors, things), `src/place-sounds.js` (the house), `src/her-sounds.js`, `src/sounds.js` (puts it together; candle and witch).
- `night.step()` also tells `fellShut`: a door is heard when it is pushed and when it has closed. `creak` in `plan.js`: 'old' or 'heavy' doors.
- The floor changes only what one hears: she hears a step on a carpet as far as one on wood. Whether a carpet should be safer is a question for step 8.
- `~/Downloads/witchs-list-tools/hear.mjs <folder> [part of a name]` plays every sound into a wav file and tells how loud it is; the list is in `hear-calls.mjs`. `play-sounds.mjs` walks through the house and measures what the loudspeaker gets.

**7B, built:** the witch is Ann Hawes, the mistress Autumn Veil (ElevenLabs library, eleven_v3; no voice of rate 2, the owner wants to save money).

- `art/voice_lines.py`: every line as it is sent, named after its place in `words.js`. `art/speak.py` has them spoken (PAID; it sends nothing if there are more letters than agreed; what lies in `art/voices/` is not paid for again). `art/voices.py` makes `public/voices/` out of them (free): trimmed, equally loud, pauses cut to 0.38 s, and writes `src/voice-lengths.json`.
- `src/voices.js` gives each voice its place: in the door, in the flame (thin, flickering), out of the dark, behind the thief, outside. Only one speaks at a time, and the witch's laugh fades when she speaks. `speak()` in `main.js` shows and says a line, `fallQuiet()` ends it. Her mouth moves with the loudness of her voice.
- The scenes were stretched to fit: the opening takes 24 s (was 21), the bargain asks after 16 s (15.2), the death at the main door is 0.7 s longer.
- All sounds are now loaded while the menu is shown, not after the first click, so that her first line is not lost.
- `checks/check-voices.mjs`: the spoken words are those on the screen, each line can be heard to its end, her mouth moves as long. Change a line in `words.js` and this check tells it.
- `~/Downloads/witchs-list-tools/play-voices.mjs opening|skip|candle|list [0-3]|burned|gave|flame` plays them in the page and measures them.

**7C, passed:** `art/music.py` composes all music out of numbers (free, ours): seven pieces in `public/music/`, and `src/music-lengths.json`.

- One lullaby of an old music box runs through it: `lullaby` (menu, and the last card of who got out), `breaks` (last card of the dead: the box runs down and stops at a wrong note), `bound` (E: the mistress follows the witch), `free` (F: in a major key), `rises` (7 s up to her face, or to the mistress taking the witch; `RISES` in `src/scene.js` must be as long), and `stalks` and `chase` for the hunt.
- `src/tension.js` (rules): the music is silent until she has seen the thief, so it never tells what they cannot know. In a hunt `chase` grows the nearer she is and the longer it lasts; when she has lost them only `stalks` stays, and goes slowly after she has given up. It also presses while the witch waits for the answer. With every theft the hunt sounds 2% faster and higher.
- `src/score.js` plays it in the night and steps back while somebody speaks. `src/card-music.js` plays on the cards with a sound clock of its own, because the one of the night stands still then; the pause is silent. Before the first click a browser allows no sound, so at the first visit the menu music begins with the first click or key.
- The hunt has nothing above 700 Hz: there her dress is 7 to 12 dB louder than the music at 3 m. The old drone is gone, and the heart is silent in a hunt, for the drums beat instead.
- Loudness of all: `createOutlet` in `src/studio.js` presses down what is loud and brings up the rest by about 5 dB. Steps, doors and things came up by 3 to 5 dB, screams stayed where they were (-10.5 to -11 dB), voices are about -13 to -18, the hunt at most -22, nothing over peak 0.8.
- `checks/check-music.mjs`; `~/Downloads/witchs-list-tools/play-music.mjs cards|hunt|candle|gave|burned`, and `hear.mjs <folder> [part] [1/3]` measures a third of all sounds (run three at once).

**Checked for 7C:** all twenty-two checks, the build, play-music with every part, play-save, play-menu, play-again, play-voices opening, play-worse, play-sounds, play-death list 2 run, without errors. How it sounds to an ear: only the owner can tell.

**Checked for 7B:** all twenty-one checks, the build, play-voices with every part (all 34 were heard), play-opening run, play-save, play-again, play-menu, play-worse, play-after, play-sounds, without errors. The words of each recording were checked by speech recognition. How it sounds to an ear: only the owner can tell.

**Checked for 7A:** all twenty checks (new: check-hearing), the build, and play-sounds, play-bag, play-opening, play-death list run, play-ending burned run, play-save, play-after, play-menu, play-worse, play-again, without errors; play-chain up to the upper floor (then Edge falls to 1 frame a second, as before). How it sounds to an ear: only the owner can tell.

**Checked for 6C:** all nineteen checks, the build, play-result at 1366x650 and 1024x520, play-ending gave run, play-death candle run, play-menu, play-bag, play-again, play-save, without errors.

**Checked for 6B:** all eighteen checks, the build, and every page test, without errors; play-chain up to the key of the cellar (then Edge falls to 1 frame a second), the rest of the way with play-end. The real mouse lock in a visible browser was not tried by me.

**Checked for 6A:** all seventeen checks, the build, play-save, play-again, play-worse, play-ending gave run and play-after, without errors.

**Checked for 5C:** all sixteen checks and the build; both endings in the page by the clock, with the candle burning and out, without errors; alone on the machine 15 ms a frame, the slowest 39 ms. `checks/guide.mjs` is the bot that knows the way; it plays from the first clue to both ends, without the mistress.

**Not checked:** a whole night against her by a bot, from the first clue to the exit; the sounds by ear, her cry and the witch's laugh too; an NVIDIA chip; any phone.
The owner passed 3A, 3B, 4A, 4B, 5A and 5B without remarks. How long those games took, and where they got stuck, was not told; it would help step 8.

**Good to know:**

- A player who knows the way needs 99 s walking, 11% of the candle.
- First visit: 6.8 MB instead of 26.8, 7.7 s at 10 Mbit/s (measured after 2C). The whole build is 29 MB.
- Intel UHD at 1600x900: 8 to 24 ms a frame at the lowest sharpness (0.7).
- Tried without gain, do not repeat: drawing front to back, mirroring only on metal.

## 9. The owner's rules that matter most here

The full list is in the global `CLAUDE.md` and in the project memory (file `witchs-list`).

- Simple Hinglish in chat, short. Show UNDERSTOOD / UNCLEAR / PLAN, ask one question at a time, build one step at a time, wait for "pass".
- Always show the list of steps: done ones struck through, the current one marked.
- Commit a step once it has passed. Never push or go live unless told so in that message.
- **Before any paid call: the exact cost, then wait for a yes. Every retake needs its own yes.**
- Before code, read `~/.claude/coding_research.md`; before camera work `~/.claude/camera_research.md`. Say so, and which rules were used.
- Phone work comes last (step 10). Until then, test on the computer only.
- Claude in Chrome stays off; ask first.
- Do not weaken what sets the game apart from Granny: two enemies, the bargain with the candle, a ghost that grows worse with every theft.
- Not ours to commit: `.claude/`, the two `.xlsx` files, `docs/SHE_MOVES_REELS_PLAN.md`.
