# She Moves in the Dark: handover (2026-12-24)

Until step 8C the game was called "Something's Wrong", folder `games/somethings-wrong`. This file and the test tools keep the old name.

Read this first in the new session. It holds what is decided, what is built, where step 8 stands, and what is still open.
The step-by-step history is in the project memory, file `somethings-wrong`.

## 1. Where we are

| Step | State |
|---|---|
| 1 to 6: rooms, play, five nights, save + menu, sounds, horror look + jump scare | passed, committed |
| 8A: phone screen + touch | passed on the owner's phone, committed (254f46d) |
| 8B: lighter + faster | passed on the owner's phone, committed (4442e7d) |
| 8C: name + language | passed, committed ("step 8C" in the git log) |
| 8D: site page | passed, committed ("step 8D" in the git log) |
| 9: live | done and pushed 2026-12-24 (42d8a2a), plays fine on the owner's phone |
| 9: itch.io, nights 1 and 2 only | public since 2026-12-24, devlog and forum post are out |
| 9: English for everybody | live on the site and on itch.io since 2026-12-25 (b548d57) |
| **10: GamePix, all five nights** | **sent for review 2026-12-25, no answer yet** |
| 11: YouTube video (8:29) and reel 1 | uploaded by the owner 2026-12-25 |
| 11: reel 2 | no plan yet; decide after the numbers of reel 1, about 2026-12-29; ideas in `docs/SHE_MOVES_REELS_PLAN.md`, section 6 (on the owner's computer, not in git) |
| 7: normal version "Spot It" | next new game, after the reels, in a new session |

Where the game is:

- **Site:** https://trendinggames.tech/she-moves-in-the-dark/ (all five nights).
- **itch.io:** https://kraftsmen-impact.itch.io/she-moves-in-the-dark (edit page: https://itch.io/game/edit/5740542). Build: `node scripts/build-itch.mjs she-moves-in-the-dark`.
  Its button after night 2 opens the site, which goes on at night 3 (`src/itch.js`). Texts and tags: `itch/she-moves-in-the-dark/page.md`.
- **GamePix:** https://my.gamepix.com/games/she-moves-in-the-dark. Build: `node scripts/build-gamepix.mjs she-moves-in-the-dark`. Ads only between nights (`src/portal.js`);
  there an upright phone shows the whole room in a band (`src/upright.css`), while the site and itch.io ask to turn the phone. Texts and tags: `itch/she-moves-in-the-dark/gamepix-page.md`.

A change to the game reaches these three one by one: each needs its own build and upload. Deploy, upload and push only when the owner says so.

Not checked yet: a real ad on GamePix, and an iPhone.

## 2. The game in short

A horror game for the browser (Three.js + Vite, folder `games/she-moves-in-the-dark`, dev port 5320). One night is one room of an old bungalow.

- Look at the room (10 s before the first cut). The power goes out for 3.5 s. When the light is back, tap what changed, or "Nothing changed" if nothing did (about 1 cut in 4).
- 9 power cuts a night. 15 s to find it on night 1, down to 11 s on night 5.
- Every mistake brings *her*, the dead mistress of the house, one step nearer: window, door, room. The third one is the jump scare and "Lost".
- Rooms: sitting room, bedroom, kitchen, study, attic. 12 possible changes in each, 60 in all.
- The noise in the dark is a hint, but not always an honest one.
- Free, no downloads for the player, progress kept in the browser (`localStorage`, `she-moves-in-the-dark:progress`).

## 3. Decisions that stand

- 3D rooms, no CCTV: the power-cut idea is what sets it apart from Anomaly Watch and Seeing Things. Good play on phones is our edge.
- The horror game goes live first; "Spot It" comes later.
- Name: "She Moves in the Dark", the same in every language. Languages: English for everybody, Hinglish and Spanish by choice in the menu (section 5).
- "Indian" or "Hindi" must not be the site's identity.
- The house, her face, all sounds, the scream and the cold look are passed. Do not change them without asking.

## 4. What 8B did

| | Before | Now |
|---|---|---|
| Download on the first visit | 15.6 MB | 6.4 MB |
| Menu is there on a 10 Mbit/s line | 19 s | about 8 s |
| All models | 41 MB | 17 MB |
| Work for one frame, phone size, on an Intel UHD chip (nights 1 and 5) | 36 and 31 ms | 25 and 22 ms |

All measured on the owner's computer with a simulated phone, not on a real one.

- `art/shrink_pictures.py` + `art/picture_sizes.json`: no picture is larger than a 1920x1080 screen can show.
- `art/shrink_models.mjs`: joins the parts of a thing, drops triangles nobody can see, packs the numbers (meshopt).
- `src/house.js`: unpacks the models, brings the first files side by side.
- `src/lights.js`: the bulb's shadow was made twice a frame, now once every second frame; all materials are made at once.
- `src/loading.js` (new), `index.html`: name and a filling bar instead of a black screen; "try again" when the line breaks.
- `src/main.js`: the picture quality is chosen with her in the room, the most there ever is to draw. `src/cards.js`, `src/words.js`: "Kamra khul raha hai…".
- `art/props.py`: one line of comment.

Checked: all five rooms against the old look (only the weave of cloth differs a little when zoomed in), the scream, all 60 changes tapped on a phone screen,
all five nights won plus two lost, computer keys and clicks, a broken line, `npm run check`.

**After any new export from Blender** run, in this order, from `games/she-moves-in-the-dark`:

```
python art/shrink_pictures.py
node art/shrink_models.mjs ~/Downloads/somethings-wrong-tools/meshoptimizer
```

Both leave files alone that are packed already. The unpacked models are in git at 254f46d.

## 5. What 8C did

- **Name:** in the game, the folder, `package.json` and the names under which the browser keeps things (`she-moves-in-the-dark:*`), so nights played before 8C start anew.
  A web search found no game with exactly this name. It was not a trademark check.
- **Words:** one file for each language in `src/words/` (`english.js`, `hinglish.js`, `spanish.js`), all of the same shape. `src/words.js` holds the name and the language in use.
  The owner approved the list. No Spanish speaker has read it.
- **Which language** (`src/language.js`): English for everybody, whatever the browser's language or time zone (the owner, 2026-12-25; until then the game picked it by itself, as the homepage banner of Basti Se Bhaago 2 still does). The same on the site, itch.io and GamePix.
  Three buttons in the menu (`src/language-bar.js`) change it at once; only a choice made there is kept.
- `src/phone.css`: on narrow phones long answers no longer touch the clock and the mistake marks (that was there since 8A).

Checked: `npm run check` (`check-words.mjs` is new: same shape, words for all 56 changes, the language rule), players from the USA, India and Mexico,
every card and the longest lines on six screen sizes, one night won and one lost. Not on a real phone.

## 6. What 8D did

- **Page:** title, description and share picture in the game's `index.html`; the text under the game (English) in `scripts/game-info.mjs` and `scripts/build-site.mjs`. The owner approved title, cover and text.
- **On the site:** a big card in "Puzzle & platform games" on the homepage, an entry on the horror page, `site/llms.txt`,
  cover `site/img/she-moves-in-the-dark.jpg`, silent clip `site/video/she-moves-in-the-dark.mp4` (made from the game).
- The tile "More games coming soon" is gone from the homepage and Pumpkin Patch Merge is a small card, so that the rows stay full.
- Card class `titled`: the name is already in the picture, so the label only shows while the clip plays.
- **Game:** the canvas needs `id="game"` for the text to slide over it. The night pauses when the player scrolls to the text; Space does nothing there.

Checked in the finished site on the computer, at computer and phone size: menu, scrolling, pause, playing on, homepage and horror page.
Not checked: iPhone. Not touched: the About, Spanish, Portuguese and Indonesian pages, which do not name this game.

Build the whole site again after the commit and before going live: the sitemap takes its dates from git.
Going live (step 9): the exact steps are in the project memory, file `trendinggames-commit-push-deploy`.

## 7. How to run and test

```
cd games/she-moves-in-the-dark
npx vite --port 5320 --strictPort                      # the dev server; ?night=1..5 starts at that night (dev only)
npm run check                                          # the rules and the bots
npx vite build --outDir <temporary folder>
npx vite preview --outDir <that folder> --host <Wi-Fi address> --port 5200 --strictPort      # for the phone
```

The servers of the old session end with it. Vite allows one preview per project at a time. Look the Wi-Fi address up again, it changes (last: 192.168.1.6).

Test scripts are in `~/Downloads/somethings-wrong-tools/tools` (outside the repository). They start a headless Edge and need the dev server on 5320. Run at most two at a time.
`sizes.py`, line 28, still writes to the old folder name; change it before using it.

| Script | What it does |
|---|---|
| `phoneB.mjs <night> [w h]` | taps all 12 changes of a room on a phone screen |
| `flow8.mjs <night> W,L,W` | plays nights by itself, winning or losing; longest frames |
| `ab.mjs <out folder> <night> [her]`, then `abcmp.py <old> <new>` | still pictures and how much they differ; with `OLD=1` it shows the old models |
| `load8.mjs <address> <Mbit/s>` | the first visit over a slow line |
| `parts8.mjs`, `cost8.mjs`, `prof8.mjs <night>` | what a frame costs, and where loading time goes |
| `deskE.mjs`, `tablet.mjs`, `scareP.mjs` | computer keys and clicks, tablets, the scream |

Pictures shown to the owner: `~/Downloads/somethings-wrong-face`. Raw sounds: `~/Downloads/somethings-wrong-sounds` (must stay out of the repository).

## 8. Good to know

- Adding a light, or changing the picture quality, while playing stops the picture for a moment: every material is made anew.
- Do not draw while the canvas is hidden; the pictures pile up in the graphics chip.
- Listeners for clicks on card buttons must use capture: the button leaves the card when it is pressed.
- Doors that open are `leaves` in `src/rooms/*.js`; `shrink_models.mjs` reads them there and keeps them apart.
- Not known from a real phone yet: speed after 8B, iPhone (no full screen there), and "the screen stays on" (needs https, so only on the live site).

## 9. The owner's rules that matter most here

The full list is in the global `CLAUDE.md` and in the project memory.

- Simple Hinglish in chat. Show "Samjha / Unclear / Plan", one question at a time, one step at a time, wait for "pass".
- **Before any paid call: the exact estimate and what is left, then wait for a yes. Every retake needs its own yes.** Step 8 cost 0 credits.
- Commit a step once it has passed. Never push or go live unless told so in that message.
- Always show the list of steps: done ones struck through, the current one marked.
- Claude in Chrome stays off; ask first.
