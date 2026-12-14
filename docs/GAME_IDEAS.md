# TrendingGames.tech — Game Ideas

Research date: 26 Nov 2026. All 7 ideas are original concepts. They use common genre mechanics, not copies of existing games.

## Build order

| Order | # | Game | Status |
|---|---|---|---|
| 1 | 3 | Rickshaw Jam | Done |
| 2 | 5 | Trap Temple | Done |
| 3 | 1 | Tractor Haul | Done |
| 4 | 2 | Spice Belt | Done |
| 5 | 4 | Sand Pour | Done |
| 6 | 6 | Pumpkin Patch Merge | Done |
| 7 | 7 | Kart Clash .io | Planned |

## Targets every game must meet (portal benchmarks)

| Metric | Target |
|---|---|
| Load time | Under 10 seconds |
| Build size | Under 20 MB |
| Visit → play 1+ min (conversion) | 80%+ (top titles) |
| Average playtime | 10+ minutes |
| Day-1 retention | 10–15% |
| Devices | Desktop 16:9 **and** mobile portrait, touch + keyboard/mouse |

- The first minute decides everything: instant play, no long menus, something fun within seconds.
- Poki's quality criteria: web-first design, polished presentation, an original twist (not a reskin), easy for new players but deep enough for returning ones.
- Portals like CrazyGames only allow ads through their own SDK. Keep third-party ads off the game builds.

## The 7 ideas

### 1. Tractor Haul
- **Mechanic:** 2D side-view physics driving. Carry a trailer of loose pumpkins over hilly roads. Drive too fast or bumpy and you lose cargo. 30–60 s levels, instant restart.
- **Trend:** On Poki, side-view physics "platform" car games are 7% of car titles but 30% of car plays. Car games are 10% of all US Poki plays.
- **Effort:** Medium (physics engine, vehicle tuning, level design).

### 2. Spice Belt
- **Mechanic:** Coloured spice jars ride a conveyor belt. Flip switches to route each jar to the right box or thali. Belt speed rises over time.
- **Trend:** Flow/conveyor puzzles power 6 of the top 10 highest-grossing hybridcasual puzzles (AppMagic Q3 2026).
- **Effort:** Small–Medium.

### 3. Rickshaw Jam
- **Mechanic:** A packed bazaar grid. Each auto-rickshaw can only exit in the direction it faces. Clear them all in the right order.
- **Trend:** Parking-jam variants are on AppMagic's 2027 watch list. Sort/jam puzzles are growing fast.
- **Effort:** Small. Fastest to ship, so it goes first to collect real player data.

### 4. Sand Pour
- **Mechanic:** Containers of coloured sand. Pour streams into the right bottles. Falling-sand pixel physics gives a satisfying ASMR feel.
- **Trend:** Sort puzzle revenue +229% YoY (H1 2026). ASMR sand-sorting is on AppMagic's 2027 watch list.
- **Effort:** Medium (falling-sand simulation must run smoothly on mobile).

### 5. Trap Temple
- **Mechanic:** Short platformer where the level tricks the player: vanishing floors, fake doors, moving spikes. 20-second levels, instant retry.
- **Trend:** Troll/trap platformers have been breakout hits on web portals.
- **Effort:** Small.

### 6. Pumpkin Patch Merge
- **Mechanic:** Merge seed → sprout → pumpkin, sell them, expand the farm, plus idle income.
- **Trend:** Merge-2 revenue nearly doubled ($636M → $1.24B, H1 2025 → H1 2026). Big studios dominate it.
- **Effort:** Medium–Large (meta progression, economy balancing).

### 7. Kart Clash .io
- **Mechanic:** Small arena, karts and power-ups, 3-minute matches. Bots fill empty lobbies.
- **Trend:** A top kart game on Poki averages about 9.5 min per play, 72.6% above the category average.
- **Effort:** Large (multiplayer server, netcode, bots).

## Next games

### Basti Se Bhaago: Haunted Village Escape
- **Story:** At night a car is trapped in a haunted village (basti). A chudail chases it. Reach the highway to escape.
- **Camera:** First person from the driver's seat: dashboard, windshield and a rear-view mirror.
- **Look / tech:** PS1 style in Three.js: low-res render (about 320×240) scaled up, vertex snapping, affine textures, nearest-filter textures, reduced colours with dithering, fog and a short draw distance.
- **Controls:** The car drives forward on its own. Steer left / right, brake for tight turns, boost for speed (boost drains the headlight battery).
- **Levels (each with its own hazard):**
  1. Basti: narrow lanes, goats, empty swings, windows lit by diyas
  2. Khet: open road in thick fog, scarecrows in the way
  3. Shamshaan: burning pyres, ash cuts visibility, the engine stalls (tap to restart)
  4. Nadi ka kinara: mud makes the car slide, hands reach out of the water
  5. Pul: narrow bridge, broken railings, one mistake and you fall
  6. Highway: final sprint, the chudail at full speed. Reach it to win.
- **Mechanics:** The chudail shows in the rear mirror and closes in when you crash, brake or slow down. Pick up batteries to keep the headlights on; when the battery runs out, it goes dark. Engine stalls need tap-tap to restart.
- **Lost:** The chudail catches you, or you fall off the bridge. A jump scare plays before Lost.
- **Win:** Reach the highway.
- **Fear tools:** Darkness and fog, flickering lights, sound (silence, whispers, radio static, temple bell, heartbeat), rear-mirror appearances, handprints on the windshield, dashboard needles going wild, vignette and grain. Indian folklore: backward feet, threads on a peepal tree, swings moving on their own.
- **Normal version:** The same village by day. Same levels, no chudail or scares, a race against a timer.
- **Trend:** Car games are 10% of all US Poki plays (see Tractor Haul). Desi horror sets it apart on international portals.
- **Effort:** Large (first-person 3D PS1-style low-poly, 6 levels, chase AI, sound design).

## Genres to avoid (saturated or declining)
Match-3, blast, generic endless runner, generic .io arena, plain dress-up, word, hidden objects.

## Distribution plan
1. Own site (trendinggames.tech) works as the hub. Each game gets its own page and URL with description, controls, tips, meta tags and a sitemap entry.
2. Publish each game on CrazyGames (Basic Launch). It needs 7 days live and 500 plays, or ends after 21 days, and gives real playtime, retention and conversion data. Ads are off during Basic Launch.
3. Then consider Poki and GameDistribution.

## Caveats
- The mobile revenue data (AppMagic) shows trends. It does not predict web portal earnings.
- Portal revenue shares are not officially published. The one figure found, 60% ads / 70% IAP at CrazyGames, comes from a 2026 jam's terms.
- Some genre-demand figures come from third-party write-ups that were not verified.

## Sources
- [Poki – Car games intelligence 2026](https://poki.com/blog/game-intelligence-car-games)
- [Poki – State of Web Gaming Report 2026](https://poki.com/blog/state-of-web-gaming-report-2026)
- [Poki – What makes a high-quality browser game](https://poki.com/blog/what-makes-high-quality-browser-game)
- [Poki – 2025 Year in Review](https://poki.com/blog/2025-at-poki-a-year-in-review)
- [CrazyGames – Basic Launch metrics](https://docs.crazygames.com/resources/basic-launch-metrics/)
- [CrazyGames – Technical requirements](https://docs.crazygames.com/requirements/technical/)
- [CrazyGames – Ads requirements](https://docs.crazygames.com/requirements/ads/)
- [AppMagic – Casual Puzzles in 2026](https://appmagic.rocks/blog/puzzles-in-2026)
- [AppMagic – Casual Games Report H1 2026](https://appmagic.rocks/research/casual-report-H12026/?hl=en)
- [Gamigion – AppMagic Q3 2026, flow puzzles](https://www.gamigion.com/appmagics-q3-2026-report-reveals-the-rise-of-flow-puzzle-games/)
- [Defold – Poki best practices](https://defold.com/extension-poki-sdk/best-practices)
- [Cinevva – Web game monetization](https://app.cinevva.com/guides/web-game-monetization)
