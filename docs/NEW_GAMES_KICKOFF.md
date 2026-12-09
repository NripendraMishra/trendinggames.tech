# New Games Kickoff (games 8–15)

Start the next session from this file. Written 2026-12-02.

## Decisions already made
- Target: at least **15 different games** on trendinggames.tech (7 done, **8 new**).
- The 8 new games are **horror-first**: the horror version is the main one and classic is the variant.
- Every game has a normal and a horror version. Horror changes only the look and sound, and a **jump scare plays before the "Lost" card**.
- The old 7 games and their site URLs stay as they are.
- The 3 old games without a horror version (Spice Belt, Trap Temple, Rickshaw Jam) get one too. When is not decided yet.
- On the homepage, **Sand Pour and Trap Temple are always the last cards**. The homepage layout will change; how is not discussed yet.
- **itch.io comes only after 15 games** (the strategy is in Claude's memory: free + donate HTML5, paid Horror Pack, horror-first pages, 1–2 games per week).

## Research summary (2026-12-01)
- Browser playtime is almost all **hypercasual and puzzle** (puzzle is about 20.6%; all other genres together are tiny).
- **Car games** are about 10% of all plays on Poki. **Idle** games are still popular.
- itch.io: the "web + horror + a few minutes long" filters show thousands of games. Short horror has a big audience, and also a lot of competition.

Sources: [Poki State of Web Gaming 2026](https://poki.com/blog/state-of-web-gaming-report-2026) · [PocketGamer.biz report](https://www.pocketgamer.biz/report-hypercasual-and-puzzle-games-dominate-the-browser-gaming-space/) · [Outlook Respawn](https://respawn.outlookindia.com/gaming/gaming-news/hypercasual-and-puzzle-titles-dominate-99-of-web-browser-gaming) · [itch.io short HTML5 horror](https://itch.io/games/new-and-popular/duration-minutes/html5/input-keyboard/tag-horror) · [itch.io web horror](https://itch.io/games/new-and-popular/platform-web/tag-horror)

Genres the existing 7 already cover, so they were left out: sliding jam, trap platformer, physics truck, conveyor puzzle, sort, merge, .io arena.

## The 14 ideas

| # | Horror / Classic | Genre | Core loop | Loss (scare plays here) | Effort |
|---|---|---|---|---|---|
| 1 | **Grave Dash** / Rooftop Dash | Endless runner (3 lanes) | Swipe to change lanes, jump or duck, collect coins | Hit an obstacle, or the chaser catches you | Medium |
| 2 | **Coffin Stack** / Tiffin Stack | One-tap stacker | Drop the swinging box at the right moment to build a tall tower | The tower falls | Easy |
| 3 | **Cursed Tiles** / Bazaar Tiles | Triple tile-match | Move tiles from the board to a tray; 3 of a kind vanish | The tray (7 slots) fills up | Medium |
| 4 | **Hearse Parking** / Parking Rush | Car parking | Drive along a route and park in the marked spot | Crash, or time runs out | Medium |
| 5 | **Something's Wrong** / Spot It | Spot the difference / anomaly | Look at a room and tap whatever has changed | Wrong tap, or time runs out | Easy–Medium |
| 6 | **Candle Ward** / Garden Guard | Tower defense | Place candles or charms beside the path to stop the ghosts | A ghost reaches the house | Hard |
| 7 | **Soul Bubbles** / Mela Bubbles | Bubble shooter | Aim and shoot; 3 of the same colour pop | Bubbles reach the bottom line | Medium |
| 8 | **Midnight Diner** / Chai Stall | Time management | Make orders and serve customers | 3 angry customers | Medium |
| 9 | **Lantern Keeper** / Lighthouse | Survival / tap management | Refill the lamps; a creature creeps towards the dark ones | A lamp goes out while the creature is close | Easy–Medium |
| 10 | **Ghost Archer** / Mela Archery | Physics aim | Set the arrow's arc and hit targets | Arrows run out, or a ghost reaches you | Medium |
| 11 | **Dark Halls** / Night Guard | Top-down torch maze | Find keys in the torchlight and escape | You are caught | Medium–Hard |
| 12 | **Ghost Train** / Toy Train | Snake-style | Drive the train, pick up passengers, the train grows | Crash into yourself or a wall | Easy |
| 13 | **Deep Lake** / Lake Fishing | Fishing | Cast, then reel in at the right moment | The line snaps, or something pulls you in | Medium |
| 14 | **Hex Ball** / Brick Breaker | Brick breaker | Bounce the ball off the paddle and break bricks | The ball falls and all lives are gone | Easy |

## Claude's recommended 8 (NOT chosen by the user yet)
**1 Grave Dash, 2 Coffin Stack, 3 Cursed Tiles, 4 Hearse Parking, 5 Something's Wrong, 7 Soul Bubbles, 8 Midnight Diner, 9 Lantern Keeper**

Why these 8:
- Every one has a different genre, and they are among the biggest web genres (runner, stacker, tile-match, car, puzzle, shooter, time management).
- Losing comes naturally in each one, so the jump scare has a place.
- All can be played with one-finger taps or swipes, so they suit mobile.
- Tower defense (6) and the maze (11) are the hardest to build, so they are kept for after 15.
- Something's Wrong (5) is the strongest fit for the itch.io horror crowd.

## Open questions for the new session (ask one at a time)
1. Which 8 games are final?
2. In what order are they built?
3. When do the 3 old games (Spice Belt, Trap Temple, Rickshaw Jam) get their horror versions: before, between or after the new games?
4. How does the homepage layout change (Sand Pour and Trap Temple stay last)?
5. Horror-first site URLs: is the horror version at `/<game>/` and classic at `/<game>/classic/`, or the other way round? This is not decided.

## Working rules (from earlier games)
- Build each game in **8 steps**, as Sand Pour did: setup → gameplay → levels → screens/save → feel/sound → horror look + sound → jump scare → mobile + site. Show the result after each step.
- **Early on, check with a bot that a careless player can lose.** Without a real loss, the horror scare never shows.
- Each game has `npm run check-levels` (a headless solver or bot) to prove every level can be beaten.
- Test on desktop only during the steps. **All mobile/touch work goes in the last step.**
- Art is drawn in code (2D canvas, Vite + vanilla JS). The logic in `sim.js` has no DOM.
- Pre-draw the jump-scare image on a hidden canvas about 1.5 s after load, so the first draw does not stall a frame.
- Each new game must be added to `GAMES` (and `HORROR`) in `scripts/build-site.mjs`, to `site/index.html` as a card, to `site/img` as a thumbnail, and to the sitemap. Thumbnails are real gameplay screenshots (640x360 jpg).
- Commit each step freely. **Never push or deploy unless the user says so in that message.**
