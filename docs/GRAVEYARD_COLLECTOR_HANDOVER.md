# Graveyard Collector: handover (2026-12-08)

Read this first in the new session. It holds everything decided so far and what is still open.
Memory file: `graveyard-collector` (in the project memory folder).

## 1. What the game is

A thief (chor) enters a graveyard (kabristan) at night and has to collect items there. Horror, first person.
It is the **first paid game**: **$2.99**. All earlier games (the 7 site games, Midnight Wicket) are free.

## 2. Final decisions (user, 2026-12-08)

| Topic | Decision |
|---|---|
| Price | $2.99, paid |
| Camera | First person |
| Engine | **Unity** (URP), same as the horror jungle survival game, so the PS1 pipeline (shaders, controls, scares) can be shared with it |
| Look | **Modern-PSX** (option B, details in section 4), with the "Dark Grain" filter on top |
| Core idea | **To be revised** by the user. The proposal in section 3 is NOT approved |

## 3. Proposal from me, not approved (the user will revise the core idea)

- **Extraction loop:**
  - Loot (coins, rings, lockets, brass urns, old lanterns) makes the bag heavier, so the thief is slower and louder.
  - It also raises a curse meter, and more ghosts wake.
  - Leave by the gate at any time to keep the loot.
  - If you are caught, you lose that night's loot and get a jump scare.
- **Progress:** between nights, sell the loot to a kabaadi wala (scrap dealer) and buy upgrades (quiet shoes, bigger bag, lantern, salt, amulet). A collection book of about 40 rare items gives a reason to replay.
- **Enemies:** about 4-5 types: a watchman with a lantern, a wandering ghost, hands from the graves, dogs, and a churail when the curse is full.
- **Content:** about **45-90 minutes**, which is typical for $2.99 PSX horror. This replaces my first estimate of 2-3 hours (5 graveyards × 3 nights).
- **Sales:**
  - A free demo on trendinggames.tech (PC only; first person on a phone browser is hard), with a "Buy the full game" button that leads to itch.
  - The full game on itch.io for $2.99, playable in the browser and as a Windows download.
- **Setting:** I recommended an old, deserted graveyard without the symbols of any one religion, so nobody is offended. The user has not answered this yet.

## 4. Look: Modern-PSX (final)

Option B of three (A = full PS1, harsh; C = light retro, too clean for the PSX crowd).

| Part | Setting |
|---|---|
| Render resolution | 240-360p (start around 320×240 / 426×240 for 16:9) into a render texture, upscaled with point filtering |
| Vertex jitter | Light: vertices snapped to a coarse grid in the vertex shader |
| Texture warping (affine) | Slight only; subdivide big floors so it does not swim |
| Textures | 64-128 px, point filtering, few or no mipmaps |
| Colour | 15-bit colour (32 levels per channel) + Bayer ordered dithering, in a full-screen pass |
| Lighting | Per-vertex light; blob shadows instead of real shadows |
| Draw distance | Fog from about 25-40 m (the graveyard mist hides the edge) |
| Models | Low-poly, props about 300-1500 triangles |
| Off | Anti-aliasing, bloom, normal maps |
| Comfort setting | "PS1 filter: Off / Light / Full" in the settings (jitter and warp can make some players sick) |

**Dark Grain** is our own mood filter from the jungle game. It is not a bought tool, and it sits on top of the PS1 look:
- distance fog
- film grain
- dull, desaturated colours
- warm light vs cold light (orange lantern or diya vs blue-green moonlight)
- a vignette

**Shaders:** write our own (they are small). The same shaders are meant to be reused in the jungle game.

## 5. Open questions, ask ONE at a time, in this order

1. **The core idea.** The user will revise it. Ask what changes, starting from section 3.
2. **Setting.** A graveyard without any one religion's symbols?
3. **Assets.** Made by ourselves or with fal.ai only, with no bought asset packs? This is the jungle game's rule; confirm that it applies here too.
4. **Gore level.** Midnight Wicket used level B (blood, headless body), with none on the itch cover or screenshots.
5. **Demo size** and where the demo goes (site, itch, or both).
6. **itch paid HTML games.** Check itch's rules on how browser play works for a paid page before deciding "browser + Windows".
7. **Unity project location** (a separate folder outside this web repo?) and the project name.

## 6. Before any building

- The **unity-mcp tools failed to load** on 2026-12-08. Get them working (or check the connection) before Unity work.
- Unity skills available in Claude Code:
  - `unity:new-unity-project`: start here when the project is created
  - `unity:optimize-web`: for the WebGL demo
  - `unity:urp-postprocessing`
  - `unity:craft-game-floors`
- Draft a step plan like the web games', adjusted for Unity. Suggested ~12 steps:
  1. setup + PS1 pipeline
  2. first-person movement + hiding
  3. loot + bag
  4. enemies
  5. graveyards + nights
  6. shop + upgrades
  7. collection book
  8. save + screens
  9. sound
  10. horror look + scares
  11. Windows + WebGL builds
  12. demo, itch page, site
  - Show the result after each step and wait.

## 7. The user's standing rules (from CLAUDE.md and memory)

- Before every task, show UNDERSTOOD / UNCLEAR / PLAN / WAITING. Write no code until the user says "go ahead". Ask ONE question at a time and never assume.
- Before coding, read `~/.claude/coding_research.md` and say "As per our prior research (coding standards)". For C# / Unity, also read `~/.claude/csharp_unity_research.md` and say "As per our prior research for C# standards".
- Any camera work: read `~/.claude/camera_research.md` and say "Camera settings follow our camera study".
- Compress images before viewing them: `python ~/.claude/scripts/compress_image.py <scratchpad> <image>`.
- Commit only when the user says so in that message. Never push unless told. Deploy only when asked.
- Never suggest Opus. Keep the user's email private. Reply in Hinglish.
- Posting anything public (itch pages, forums) needs the user's OK on the exact text.

## 8. Related

- Memory: `horror-jungle-survival` (Unity, PS1 + Dark Grain, $12.99 Windows). GDD: https://claude.ai/artifact/VXXtj8EreHJuQhTCcwCHjh
- Memory: `midnight-wicket`, `itchio-strategy`, `horror-versions`.
- itch account: https://kraftsmen-impact.itch.io
