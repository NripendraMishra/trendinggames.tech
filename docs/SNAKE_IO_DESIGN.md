# Snake .io (working name) — Design

Status: APPROVED 2026-12-09 (all open questions decided, see the end).

## Why this game
- Keyword Planner (India, 2026-12-09): snake game 100k–1m, snake io 10k–100k, io games 10k–100k, 2 player games 10k–100k.
- The site has no 2-player game. A 2-player mode inside this game targets "2 player games" without a second game.
- It replaces idea #12 "Ghost Train" in NEW_GAMES_KICKOFF.md (same snake core).
- An original game in the snake / .io genre. No name, art or look of any existing snake game.

## Versions (horror-first, like every new game)
| | Horror (main) | Classic |
|---|---|---|
| Name (user OK 2026-12-09) | **Soul Serpent .io** | **Snake Mela .io** |
| Arena | Graveyard at night: fog, gravestones, dead trees, moonlight | A village fair (mela) ground: rangoli, stalls, lights |
| Snake | See-through spirit serpent with a bone spine and glowing eyes | Bright snake with rangoli patterns |
| Food | Floating souls (small glowing orbs) | Sweets and marigold petals |
| Sound | Wind, whispers, low drone; heartbeat when you are big and close to a rival | Fair music loop, cheerful pops |
| Lose | Jump scare, then a dripping LOST card | Plain "Lost" card |

Gameplay is the same in both; only look and sound change (rule from horror-versions).

## Mode 1: Solo (vs bots)
- You and 11 bot snakes in a round arena (bigger than the screen, camera follows you).
- Eat food to grow. A snake whose head hits another snake's body dies and turns into big food.
- Hitting your own body is safe (standard .io rule, keeps it casual). Hitting the arena wall kills.
- Boost: go faster, but you shed length as food.
- **Match: 3 minutes**, like Kart Clash. One life.
  - Die before the end = **Lost** (scare plays).
  - Alive at the end: ranked by length. Top 3 = win, otherwise "survived".
- Bots: wander to food, chase smaller snakes, flee from bigger heads, sometimes cut in front of you. 3 skill levels mixed in each match.

## Mode 2: Party, 2 to 4 players (same screen) — changed 2026-12-09
- 2, 3 or 4 players on one device, plus 4 bots (2 easy, 2 normal) so the arena is never empty.
  (User 2026-12-09: "n players kyu nahi" → option A: local 2–4; online multiplayer is a separate later project.)
- Arena grows with the players (radius 1000 + 150 per player: 1300 for 2, 1600 for 4). The user found the first
  2 Player arena (700, whole arena always on screen) too small.
- Camera frames every living player: zooms out as they spread, never past the whole arena.
- Rounds of 2 minutes: the last player alive takes the round; time up = the longest living player.
  A tie at the top, or the last ones dying at once, is a draw (no point). **First to 2 round wins.**
- Horror: the scare plays on the shared screen at the end of every round, before the round's card (changed
  2026-12-09, user option B: a scare per death would stop play up to 3 times a round and wear the fright out).
- Solo balance (2026-12-09): bots trace the curved path they would really drive before turning; hunters chase only
  snakes 1.6× smaller, less often. User played and found solo balanced.

## Controls
| | Solo | Party (2–4) |
|---|---|---|
| Desktop | Mouse: snake heads toward the pointer; hold click or Space to boost. Arrows / A-D also turn. | P1: A / D turn, W boost. P2: ← / → turn, ↑ boost. P3: J / L, I. P4: Numpad 4 / 6, 8. Gamepad N also drives player N (stick points, d-pad turns, A / right trigger boosts). |
| Phone | Drag anywhere: a floating stick steers; a boost button on the right. | Each player gets half the screen (P2's half is rotated to face them). Tap the left or right side of your half to turn, hold both to boost. |

## Saves
- Best length, matches played, top-3 finishes (Solo).
- Party keeps no save (a local party mode).
- Own save key per version, like the other games.

## Tech (same pattern as Kart Clash / Midnight Wicket)
- Vite + Canvas 2D, no engine.
- `sim.js` holds all rules with no DOM (movement, growth, collisions, food, match clock). `bots.js` holds the bot brain. The view draws on top.
- `theme.js` with HORROR / COL / TXT; horror-only modules (horror.js, horror-sound.js, horror-scare.js, horror-ui.js).
- Headless checks: a bot-only match runs 3 minutes without errors; collision rules; 2-player round logic.
- Performance: 12 snakes × up to a few hundred segments at 60 fps on a mid phone (spatial grid for collisions).

## Build steps (8, one result shown after each)
1. Setup + arena + one snake that steers (mouse/keys) and grows on food.
2. Collisions, death, boost + bots.
3. Match rules (3-minute clock, ranks, win/lost) + the party mode (2–4 players).
4. Screens (title, mode select, pause, result) + save.
5. Feel + game sound.
6. Horror look + ambience (classic look kept through the theme).
7. Jump scare + LOST flow.
8. Phone/touch (both modes) + site page, thumbnail, sitemap, game-info text.

## OPEN (ask one at a time)
1. ~~Names~~ DECIDED 2026-12-09: Soul Serpent .io (horror) / Snake Mela .io (classic).
2. ~~Site URLs~~ DECIDED 2026-12-09 (option A): horror Soul Serpent .io at `/soul-serpent-io/`, classic Snake Mela .io at `/snake-mela-io/`. Each version has its own URL and name.
3. ~~Own-body hit~~ DECIDED 2026-12-09 (option A): safe. A snake dies only when its head hits ANOTHER snake's body (bot or the other player) or the arena wall. Head-on (user did not object, 2026-12-09): head-on (head hits head), the shorter snake dies; same length, both die.
4. ~~2 Player bots~~ DECIDED 2026-12-09 (option A): 2 players + 4 bots.
