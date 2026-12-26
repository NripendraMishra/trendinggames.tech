# The Witch's List on itch.io and GamePix: handover (2026-12-27)

Read this first in the new session. How the game is built: `docs/WITCHS_LIST_HANDOVER.md` (read only the sections you need). Story and rules: `docs/WITCHS_LIST_DESIGN.md`.

## 1. Where we are

**The game is finished and LIVE since 2026-12-27:** https://trendinggames.tech/the-witchs-list/ . All 12 steps are done, everything up to 9d5e76d is pushed. Nothing has been made for itch.io or GamePix yet.

| | |
|---|---|
| Live site | equals the build of 9d5e76d, all 714 files compared |
| Backup of the site before | `/var/www/trendinggames.tech.bak-20261227` on the server |
| Checked before | `npm run check`, all without errors; 3,109 links on 44 pages |
| Checked live | menu, opening skipped, walking, looking, pause, text under the game, at computer and phone size in a headless Edge |
| IndexNow | sent, 43 addresses accepted |
| Own server | none, the game needs none |
| Cost so far | 1,742 ElevenLabs credits for the voices, about 27,520 left |

**Open, for the owner:**

- Play the live page once on a real phone. The page and the cover have not been seen on one.
- Search Console: "Request indexing" for `/the-witchs-list/`, `/` and `/horror-games/`.
- She Moves in the Dark was seen in GamePix's public list on 2026-12-27, so its review has probably passed. The owner has not confirmed it from the dashboard. Worth knowing before a second game goes there.

## 2. Order of work

Proposed, not yet approved. Show it as a plan and wait. First itch.io, then GamePix.

**itch.io**

1. The build (`scripts/build-itch.mjs`), tested in a frame from another address.
2. Cover (630 x 500), 5 pictures, `itch/the-witchs-list/page.md`.
3. Draft on itch; the owner plays it.
4. Public, only on the owner's word. If the itch build sends players on to the site, the site part must be live first.
5. Devlog and forum post; the owner passes both texts first.

**GamePix**

1. The build (`scripts/build-gamepix.mjs`) with their SDK.
2. The view on a phone held upright.
3. Checks in their player.
4. Icon, cover, texts.
5. Draft; the owner uploads the zip and plays; review only on the owner's word.

**First question for the owner: the whole game on itch, or a part?** She Moves in the Dark has 2 of 5 nights there, Basti Se Bhaago 2 has 2 of 6 levels, both with a button that goes on at the website. Basti Se Bhaago Horror is there whole. This game has no levels. A natural cut would be after the second of the four things. A kept night (`src/save.js`) already holds the state after every theft, but the site cannot take one from an address yet; that would be new code.

## 3. What each build needs

Nothing in `games/the-witchs-list/src` knows of itch or GamePix yet. The pattern is in She Moves in the Dark: `src/itch.js`, `src/portal.js`, `checks/check-portal.mjs`, `src/upright.css`, `src/phone.js`.

Both:

- Add `the-witchs-list` to `BUILDS` in the script, with `files: ['models', 'music', 'pictures', 'sounds', 'voices']`.
- The Vite base is relative already, and `data-theme="horror"`, which both scripts ask for, is there.
- The build is about 34 MB in 289 files. itch allows 500 MB and 1,000 files (itch docs, read 2026-12-03).
- The storage names are the same everywhere (`the-witchs-list:...`), but each portal is another address, so nothing gets mixed.

itch.io:

- A link to the site on the menu and the last card, opened in a new window, with `utm_source=itch&utm_medium=game&utm_campaign=the-witchs-list`.
- The mouse lock and full screen inside itch's frame must be tried on the draft: headless Edge refuses both.

GamePix (rules: https://partners.gamepix.com/guidelines/submission):

- **No "rotate your phone" sign.** `#turn-phone` in `index.html` and the pause in `src/fullscreen.js` must go in this build, so an upright phone needs a view of its own. For She Moves in the Dark the owner chose the whole picture in a band. Here the stick and the buttons need room too: show two looks as pictures before building.
- No outside links, no analytics, no religious symbols. A search for such words in the code and the list of models found nothing; look through the pictures on the walls and listen to the sounds as well.
- The SDK holds, silences and lets go on (`pause`, `resume`, `soundOff`, `soundOn`). Set `sdk.soundOff` and `sdk.soundOn` as properties, or their preview warns. All sound goes through one gain, `out` in `src/sounds.js`; the music on the cards has a sound clock of its own (`src/card-music.js`) and must be silenced too.
- Ads only between nights, never in one. She Moves in the Dark leaves at least 60 s between two (`AD_GAP`).
- Tell the SDK how loading goes. Rooms are loaded as they are needed.
- Limits: description 500 characters, how to play 500, two extra sections of 350, answers 150. Icon 256 x 256, cover 1360 x 850.
- The zip will be larger than the 10.4 MB the Chrome tool can upload: the owner must choose the file in the browser.

## 4. Words and tags (research of 2026-12-27, free)

- **itch:** browser games: Horror 34,974, but Heist only 488; Survival Horror 4,274, Stealth 4,202, Escape Game 2,782. Proposed tags: Horror, Survival Horror, First-Person, Stealth, Heist, Escape Game, Ghosts, Multiple Endings, Atmospheric, 3D.
- **GamePix:** 118 horror games in the feed, many with "escape", "house", "mansion", "granny", none about a thief. Tags: horror, scary, escape. Begin the description with "Rob a haunted mansion".
- **Granny:** only as an honest comparison, never in a title.
- Texts to start from: `the-witchs-list` in `scripts/game-info.mjs`. GamePix wants a text that is not copied from another site.

## 5. What is ready

| What | Where |
|---|---|
| Page texts of the last game, as a model | `itch/she-moves-in-the-dark/page.md`, `gamepix-page.md` |
| Cover of the site, 1200 x 675 | `site/img/the-witchs-list.jpg` |
| The same picture without title, large | `~/Downloads/witchs-list-tools/shots/cover-a9.png` |
| Cover B, the mistress screaming (not chosen) | `~/Downloads/witchs-list-tools/covers/cover-B.jpg` |
| Clip, 7.5 s, silent | `site/video/the-witchs-list.mp4` |
| Tools for pictures | `cover.mjs`, `poses.mjs`, `make-cover.py`, `clip.mjs`, `make-clip.py` in the same tools folder |
| Test of a page as a player sees it | `play-page.mjs computer\|phone\|upright`; `BASE=https://trendinggames.tech` tests the live one |

- The site cover was made with `python make-cover.py shots/cover-a9.png <out.jpg> "STEAL FOUR THINGS. GET OUT ALIVE." .25 .212 .95 .912 1.12 190`.
- No picture of the jump scare in the itch cover or pictures: itch may take pages whose point is shock out of its lists.
- itch wants to know what AI made. For the earlier games graphics, sounds, text and code were ticked.
- The raw recordings (Pixabay, She Moves in the Dark) must stay out of the repository and of every zip; the finished sounds in `public/` go along, as on the site.

## 6. The owner's rules

- Simple, short Hinglish in chat. UNDERSTOOD / UNCLEAR / PLAN / WAITING before each task, one question at a time, one step at a time, wait for "pass". Always show the list of steps.
- Commit a step once it has passed. Push, go live, publish, post or send in for review only when told so in that message.
- **Before any paid call: the exact cost, then wait for a yes.** Every retake needs its own yes.
- Claude in Chrome stays off. Ask: "Chrome chahiye — /chrome se chalu kar do."
- Before code read `~/.claude/coding_research.md`, before camera work `~/.claude/camera_research.md`; say so, and which rules were used.
- Do not weaken what sets the game apart from Granny: two enemies, the bargain with the candle, a ghost that grows worse with every theft.
- Not ours to commit: `.claude/`, the two `.xlsx` files, `docs/SHE_MOVES_REELS_PLAN.md`.
