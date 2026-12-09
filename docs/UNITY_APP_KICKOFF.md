# Unity app: kickoff for a new session

**How to use this file:** open a new Claude Code session in this folder and say:
"Read UNITY_APP_KICKOFF.md and start the discussion."
Claude then reads this file, the project memory and GAME_IDEAS.md, and goes through the open questions below with the user, **one question at a time**. No Unity project, code or files get created until the plan is agreed.

Written 28 Nov 2026, right after the website went live.

---

## Where we are

- All 7 web games are done (JS + canvas, Vite) in `games/<name>/`, and live at https://trendinggames.tech since 28 Nov 2026.
- The SEO/analytics pass is done: GA4 events `level_start` / `level_end` with custom dimensions, privacy/about/contact pages, 404 page, JSON-LD and the sitemap.
- The next phase is the **Unity app**.

## Already decided (by the user)

1. The games are rebuilt in **Unity + C#**, using Unity 6000.4.6f1 (already installed), with the focus on **visual quality**.
2. They ship as **ONE app on the Play Store** with all the games inside.
3. The money comes from **AdMob ads** plus a paid **"remove ads" pass**. No Adsterra for now.
4. **Sand Pour and Sand Pour Horror are NOT in the Unity app.** They stay on the website only.
5. The website stays the games' official site. `app-ads.txt` goes on it once the AdMob publisher ID exists.
6. **The app is called Tapolis** (chosen 28 Nov 2026, for a global audience):
   - It means "tap" + "-polis" (city): a city of tap games.
   - The theme idea: each new game is a new district of the city. A possible horror name is "Tapolis at Night" (an idea, not decided).
   - When it was checked, there was no app called Tapolis on the Play Store and no brand on the web. tapolis.com is registered by someone else; tapolis.app and tapolis.games looked free from a DNS lookup only.
   - **Store title: "Tapolis: Offline Mini Games"** (27 of the 30 characters allowed).
     - "Offline games" and "mini games" are common search words.
     - It is true: all the games run on the phone with bots, with no server. Only the ads need the internet.
     - The title can be changed later, for example if an online game is added.
   - **Package id: `tech.trendinggames.tapolis`**, the reverse of the domain we own.
     - It can NEVER change once the app is published. It must stay the same in Unity Player Settings, AdMob and Play Console.
   - **Still to do before launch:**
     - A trademark search (WIPO / USPTO / India).
     - A native-speaker check of how the name sounds.
     - Confirm the domain at a registrar.

## Games in the app

| Game | Horror version | Web source to read for rules, levels and balance |
|---|---|---|
| Kart Clash .io | yes | `games/kart-clash/src` |
| Pumpkin Patch Merge | yes | `games/pumpkin-patch-merge/src` |
| Tractor Haul | yes | `games/tractor-haul/src` |
| Spice Belt | no | `games/spice-belt/src` |
| Trap Temple | no | `games/trap-temple/src` |
| Rickshaw Jam | no | `games/rickshaw-jam/src` |

**Short notes per game.** The web versions hold the tuned numbers. Read the sim and level files before redesigning anything.

- **Kart Clash .io:**
  - Top-down arena with 8 arenas, bots only and no multiplayer server.
  - Matches last 3 minutes, with drift boost and power-ups.
  - A finish in the top 3 wins.
  - The garage has paints and decals.
- **Pumpkin Patch Merge:**
  - Seed rain: the bag drops seeds by itself, faster and faster.
  - Merge chain of 6 tiers: seed → prize pumpkin.
  - The player fills orders and loses when the patch is full.
  - Coins buy farm decorations, which give idle income.
- **Tractor Haul:**
  - 2D side-view physics with planck.js on the web, 20 levels.
  - Pumpkins crack on hard, fast hits.
  - Scoring is in half-stars.
- **Spice Belt:**
  - Top-down conveyor, 20 levels.
  - The player flips switches to route jars to their boxes and loses after too many broken jars.
- **Trap Temple:** a troll platformer with 15 levels of fake doors, falling floors and hidden spikes.
- **Rickshaw Jam:** a traffic-jam puzzle with 30 levels. Each rickshaw exits only in the direction it faces.

**Horror versions:** only the look and sound change; the rules stay the same. A jump scare plays before the LOST screen.

## Open questions to discuss (one at a time, in this order)

1. **Project setup:**
   - Where should the Unity project live: a new folder, or inside this repo?
   - Should it get its own git repo?
   - (The name, store title and package id are decided: see point 6 above.)
2. **App structure:**
   - How should the home screen / game picker look?
   - Is the horror version a toggle inside each game, or its own entry?
   - Are coins and progress shared across games, or kept per game?
3. **Look per game:**
   - 2D sprites, 2.5D, or real 3D for each game?
   - Which render pipeline (URP)?
   - What "visual quality" means here: art style, lighting, effects.
4. **Art pipeline:**
   - The web games draw everything in code. The app needs real art.
   - Where does it come from: Blender, AI-generated, asset store, or bought?
5. **Port approach:**
   - Port the web sim logic 1:1 to C# (the levels and balance are already tested), or redesign?
   - How are the level files moved over (for example JSON or ScriptableObjects)?
6. **Order of the games:** which game first? A small one, like Rickshaw Jam, could prove the app shell, ads and the build pipeline.
7. **Monetization details:**
   - Ad types and places: interstitial between levels, rewarded for retries or coins, banner or not.
   - Price of the remove-ads pass.
   - Unity IAP vs Google Play Billing.
   - AdMob account setup, then `app-ads.txt` on the website.
8. **Privacy and store:**
   - Privacy policy update for the app and its ads (the website page says ads are not there yet).
   - Consent (UMP) for ads.
   - Data safety form.
   - Store listing assets: icon, screenshots, video.
9. **Analytics in the app:** Firebase / GA4 events, matching the web events `level_start` / `level_end`.
10. **Targets:** minimum Android version, app size budget, and the test devices.

## Working rules for the session

These are the user's standing rules. The global CLAUDE.md and the project memory hold the full text.

- **Before each task:**
  - Show UNDERSTOOD / UNCLEAR / PLAN / WAITING, and wait for "go ahead".
  - Ask **one** question at a time.
  - Never assume.
  - If an approach fails, stop and give 2–3 options.
- **Replies:** in Hinglish.
- **Big tasks:**
  - Work in small steps and show the result after each one (screenshots with full paths).
  - Then wait for "shuru karo" before the next step.
- **Git:**
  - In this repo, commit each verified step.
  - **Never push** unless the user says so in that message.
  - Never deploy, merge, rebase or tag on your own.
- **Images:** compress them before viewing: `python ~/.claude/scripts/compress_image.py <scratchpad> <image>`.
- **Any camera setup:** follow `~/.claude/camera_research.md`, and tell the user which rules were used.
- **Any video or image-sequence render in Unity:** use the Unity Recorder first.
- **Every new game:** check early with a bot that a careless player can actually lose; otherwise the horror loss never shows.
- **Never share** the user's private account email. The public contact email for the games is kraftsmenimpact@gmail.com.

## Useful references

- `GAME_IDEAS.md`: the original research and the trend reasons for each game.
- Project memory, `trendinggames-project-state.md`: full history, lessons learned per game, test scripts, and the live server setup.
- `scripts/build-site.mjs`: the website build. The website keeps all 7 games, including Sand Pour.
