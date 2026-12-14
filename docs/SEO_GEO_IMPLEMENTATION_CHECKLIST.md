# TrendingGames.tech — SEO, LLM/GEO & Worldwide Keywords Implementation Checklist

Created: 2026-12-14  
Goal: Fix technical/GEO gaps found in the 2026-12-14 audit, re-target titles/content toward high-volume worldwide keywords, expand category hubs, and build off-site authority so `trendinggames.tech` grows Google Search, Google Discover, and AI Search (ChatGPT, Perplexity, Gemini, AI Overviews) impressions.

---

## Audit Baseline (Verified 2026-12-14)

- **Portal timeline:** Clean-slate rebuild started `2026-11-27`; `llms.txt`, category pages, and game text sections launched between `2026-12-01` and `2026-12-11` (brand new in search engines).
- **Indexing status:** Core pages (`/`, category pages, game pages, `/horror/` variants) are indexed, and ultra-niche queries (`"horror cricket game"`) already surface `trendinggames.tech/midnight-wicket/`.
- **Why impressions are low:**
  1. Almost zero external backlinks / editorial citations / social proof outside the site.
  2. High-volume global search terms are missing or buried behind branded names and long titles.
  3. Technical & GEO gaps across `scripts/build-site.mjs`, `scripts/info-section.mjs`, `site/llms.txt`, `games/*/index.html`, and `site/img/*.jpg` (`640×360`).

---

## Phase 1: Immediate Technical SEO & GEO Fixes (Codebase)

### 1.1 Fix `site/llms.txt` & Add `llms-full.txt`
- [x] **Fix multiplayer contradiction** in `site/llms.txt` line 34:
  - Current: `- Every game is free, single-player and needs no account.`
  - Replace with: `- Every game is free, plays in the browser with no account, and offers solo play — plus online multiplayer and local 2–4 player modes in Snake Mela .io, Soul Serpent .io, and Midnight Wicket.`
- [x] **Add metadata & discovery links** to `site/llms.txt`:
  - Link to `https://trendinggames.tech/sitemap.xml`
  - Publisher/Creator details (`TrendingGames.tech`, contact email `kraftsmenimpact@gmail.com`)
  - Links to official external profiles (`https://kraftsmen-impact.itch.io/tractor-haul-horror` added; expand as YouTube/itch pages go live)
  - Quick genre/discovery bullets (*"Snake .io / Slither-style Arena, Cricket, Color Sort / Sand Sort, Parking Jam, Troll Platformer, Merge & Physics Driving"*)
- [x] **Create `llms-full.txt`** containing full rules, controls, modes, level counts, and FAQs in clean markdown for LLM ingestion (generated automatically into `site-dist/llms-full.txt` from `scripts/game-info.mjs` in `scripts/build-site.mjs` so it never drifts out of sync).
- [x] **Add `<link rel="alternate" type="text/plain" title="LLM Context" href="/llms.txt" />`** inside `<head>` across `site/index.html`, category pages, utility pages, and `scripts/build-site.mjs` injection.

### 1.2 Fix Structured Data (`JSON-LD`) in `scripts/build-site.mjs` & `site/`
- [x] **Fix `Midnight Wicket` `playMode`** in `scripts/build-site.mjs` (`INFO['midnight-wicket']`, line 97):
  - Set `playMode: ['SinglePlayer', 'MultiPlayer']` (previously fell back to `'SinglePlayer'` despite 2P online launch on 2026-12-11).
- [x] **Enrich `VideoGame` schema** in `scripts/build-site.mjs`:
  - Add descriptive `genre` arrays (e.g., `['Puzzle', 'Color Sort', 'Casual']` for `sand-pour`; `['Platformer', 'Action', 'Puzzle']` for `trap-temple`; `['Racing', 'Action', 'Battle']` for `kart-clash`).
  - Add `keywords` string per game (matching target global search terms).
  - Add `dateModified` from `lastmod(...)`.
- [x] **Inject `BreadcrumbList` JSON-LD on all 14 game pages** in `scripts/build-site.mjs`:
  - Map each game to its primary category (`Games → Puzzle Games → Sand Pour`, `Games → .io Games → Snake Mela .io`, `Games → Horror Games → Midnight Wicket`, etc.).
- [x] **Expand `Organization` schema in `site/index.html`**:
  - Add `@id`, `logo`, `email` (`kraftsmenimpact@gmail.com`), `description`, and `sameAs` array (expand as more external profiles go live).
- [x] **Add `AboutPage`, `ContactPage`, and `WebPage` JSON-LD** to `site/about/index.html`, `site/contact/index.html`, and `site/privacy/index.html`.
- [x] **Add `<meta name="robots" content="max-image-preview:large" />`** to `site/index.html`, all category pages, and utility pages (previously only on game pages).

### 1.3 Fix Game Page UX, Discoverability & Internal Linking (`scripts/info-section.mjs` & `games/*/index.html`)
- [x] **Update `.tg-foot` internal links** in `scripts/info-section.mjs`:
  - Add missing `/io-games/` and `/2-player-games/` links so all 14 game pages pass internal link equity to every category page (add Phase 3 hubs here once created).
- [x] **Add visible breadcrumb navigation** at top of `.tg-wrap` in `scripts/info-section.mjs` (`.tg-crumb`: `Games › Category › Game`), matching the injected `BreadcrumbList` JSON-LD.
- [x] **Improve below-the-fold `.tg-info` discoverability on Desktop & Mobile** (`scripts/info-section.mjs`):
  - Make `.tg-hint` (`↓ How to play`) visible on both desktop and touch devices on initial load, automatically fading out (`tg-off`) on `#game` `pointerdown`, gameplay `keydown`, or `scrollY > 40`.
- [x] **Remove `maximum-scale=1, user-scalable=no` from viewport meta tag** across all 14 source files:
  - `games/kart-clash/index.html`
  - `games/kart-clash/horror/index.html`
  - `games/midnight-wicket/index.html`
  - `games/pumpkin-patch-merge/index.html`
  - `games/pumpkin-patch-merge/horror/index.html`
  - `games/rickshaw-jam/index.html`
  - `games/sand-pour/index.html`
  - `games/sand-pour/horror/index.html`
  - `games/soul-serpent-io/index.html`
  - `games/soul-serpent-io/classic/index.html`
  - `games/spice-belt/index.html`
  - `games/tractor-haul/index.html`
  - `games/tractor-haul/horror/index.html`
  - `games/trap-temple/index.html`
  - Changed to `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />`.

### 1.4 Verify Production Server & Legacy Redirects
- [ ] Confirm live nginx / hosting config enforces **301 redirect**:
  - `http://` → `https://`
  - `https://www.trendinggames.tech/...` → `https://trendinggames.tech/...`
- [ ] Add **301 redirects** for old March–May 2026 URLs removed in the `2026-11-27` reset (e.g., `/pumpkin-collector-article.html` → `/` or `/pumpkin-patch-merge/`).
- [ ] Confirm live HTTP `200` + `Content-Type` + gzip/brotli compression on `/sitemap.xml`, `/robots.txt`, `/llms.txt`, and `/404.html` (returning HTTP `404` status).

---

## Phase 2: Worldwide High-Volume Keyword Re-Targeting

Target rule: Keep `<title>` around **50–60 chars** (to avoid SERP truncation) and `<meta name="description">` around **140–158 chars**, front-loading high-volume global search intent before brand names.

### 2.1 Rewrite Titles & Meta Descriptions (Homepage + Categories + 14 Games)
- [x] Updated `<title>`, `<meta name="description">`, `og:title`, `og:description` (and `CollectionPage.description` on categories) across `/`, all 6 category pages, and all 14 game pages (all titles ≤ 52 chars, all descriptions ≤ 158 chars, 100% unique).

#### Homepage & Category Pages
| Page | Proposed `<title>` (≤ 60 chars) | Primary High-Volume Keywords |
|---|---|---|
| `/` ([site/index.html](file:///C:/Users/nripm/OneDrive/Documents/Projects/trendinggames.tech/site/index.html)) | `Free Online Games – Play Instantly, No Download \| TG` | `free online games`, `browser games no download`, `play games online`, `instant play html5 games` |
| `/horror-games/` | `Free Horror Games Online – Scary Browser Games` | `free horror games online`, `scary browser games`, `jumpscare games no download` |
| `/io-games/` | `Free .io Games Online – Snake & Kart Battle Games` | `io games`, `free io games online`, `snake io`, `kart io` |
| `/2-player-games/` | `Free 2 Player Games Online – Same Screen & Friends` | `2 player games`, `2 player games online`, `games to play with friends`, `2 player keyboard games` |
| `/puzzle-games/` | `Free Puzzle Games Online – Sort, Merge & Jam Games` | `free puzzle games online`, `color sort game`, `parking jam online`, `merge puzzle` |
| `/car-games/` | `Free Car & Driving Games Online – Kart & Tractor` | `free car games online`, `driving games no download`, `kart racing games`, `tractor game` |
| `/addictive-games/` | `Addictive Browser Games – Quick Games When Bored` | `addictive games online`, `games to play when bored`, `quick mini games no download` |

#### Game Pages (`games/*/index.html` + `scripts/game-info.mjs` `h1`)
| URL | Proposed `<title>` (≤ 60 chars) | High-Volume Global Keywords to Target |
|---|---|---|
| `/midnight-wicket/` | `Cricket Game Online Free – 2 Player & Horror Cricket` | `cricket game online free`, `play cricket online`, `2 player cricket game`, `horror cricket game` |
| `/snake-mela-io/` | `Snake .io Game Online – Free Multiplayer & 2 Player` | `snake io game`, `snake game online`, `multiplayer snake game`, `games like slither io` |
| `/soul-serpent-io/` | `Horror Snake .io Game – Soul Serpent Online` | `horror snake game`, `scary io games`, `multiplayer snake io`, `2 player horror game` |
| `/sand-pour/` | `Sand Sort Puzzle Online – Free Color Sort Game` | `sand sort puzzle`, `color sort game online`, `water sort alternative`, `asmr sand game` |
| `/sand-pour/horror/` | `Sand Pour Horror – Scary Color Sort Puzzle Online` | `horror puzzle game`, `scary sort puzzle`, `jumpscare puzzle game` |
| `/rickshaw-jam/` | `Parking Jam Game Online – Free Car Escape Puzzle` | `parking jam game online`, `car escape puzzle`, `traffic jam puzzle free`, `tuk tuk game` |
| `/trap-temple/` | `Troll Platformer Online – Free Trap & Rage Game` | `troll platformer game`, `trap adventure online`, `hard platformer no download`, `rage game browser` |
| `/pumpkin-patch-merge/` | `Farm Merge Game Online – Free Idle Merge Puzzle` | `merge games free online`, `farm merge game`, `idle merge puzzle`, `pumpkin merge` |
| `/pumpkin-patch-merge/horror/` | `Halloween Merge Game – Scary Pumpkin Merge Online` | `halloween merge game`, `scary merge puzzle`, `spooky browser game` |
| `/kart-clash/` | `Kart Racing .io Game – Free Arena Battle Online` | `kart racing games online`, `kart battle io`, `bumper car io game`, `drift racing browser` |
| `/kart-clash/horror/` | `Horror Kart Racing Game – Scary .io Arena Battle` | `horror racing game`, `scary car game online`, `haunted kart battle` |
| `/tractor-haul/` | `Tractor Driving Game Online – 2D Hill Climb Physics` | `tractor driving game`, `tractor trolley game`, `hill climb physics game`, `cargo truck game` |
| `/tractor-haul/horror/` | `Haunted Tractor Driving Game – Scary Physics Game` | `scary driving game`, `halloween truck game`, `horror physics driving` |
| `/spice-belt/` | `Color Sorting Game Online – Fast Conveyor Puzzle` | `color sorting game`, `conveyor belt sorting game`, `fast puzzle game online`, `indian spice game` |

### 2.2 Upgrade Content Depth in `scripts/game-info.mjs` & `scripts/info-section.mjs`
- [x] **Add a "Quick Facts" table (`facts`) on every game page** (Genre, Modes / Levels, Controls, Platforms, Price & Account, Scares) rendered via `.tg-facts` in `scripts/info-section.mjs` and exported to `llms-full.txt`.
- [x] **Include global spelling & query synonyms naturally** in `intro` and `faq`:
  - Paired US/global terms (`color sort` + `colour sort`, `tuk-tuk` + `auto-rickshaw`, `Chromebook, phone, tablet, or PC`, `games to play when bored`).
  - Added natural genre/similarity context (`water sort or ball sort puzzles`, `slither-style .io arena`, `troll platformers and trap adventures`, `hill climb driving and Indian tractor trolley games`).
- [x] **Differentiate Horror vs Classic Pages**:
  - Added horror-mode-specific survival/strategy tips in `howTo` for `Sand Pour Horror`, `Kart Clash .io Horror`, `Pumpkin Patch Merge Horror`, `Tractor Haul Horror`, and `Soul Serpent .io`, plus distinct `facts`, `h1`, `intro`, and `faq`.
- [x] **Update `site/index.html` Hero & About Copy**:
  - Added `"instant-play HTML5 browser games"`, `"Chromebook, phone, tablet, or PC"`, `"games to play when bored"`, `"no download or login"`, and global genre phrases.

---

## Phase 3: New High-Volume Category / Hub Pages

Create these static landing pages in `site/` (reusing `site/pages.css` + `CollectionPage` + `ItemList` + `FAQPage` + `BreadcrumbList` JSON-LD), then register them in `scripts/build-site.mjs` (`urls` array), `scripts/info-section.mjs` (`.tg-foot`), `site/index.html`, and `site/llms.txt`:

- [x] **`/snake-games/`** (`site/snake-games/index.html`)
  - Target: `free snake games online`, `snake io games`, `multiplayer snake game`, `2 player snake game`
  - Games: `Snake Mela .io`, `Soul Serpent .io`
- [x] **`/cricket-games/`** (`site/cricket-games/index.html`)
  - Target: `free cricket games online`, `2 player cricket game online`, `one tap batting game browser`
  - Games: `Midnight Wicket` (+ comparison of Solo 10-Over Chase vs 2P Online Bat & Bowl)
- [x] **`/games-to-play-when-bored/`** (`site/games-to-play-when-bored/index.html`)
  - Target: `games to play when bored`, `quick browser games`, `chromebook games no download`, `5 minute break games`
  - Games: Curated picks organized by mood (*1-Minute Quick Play*, *Relaxing Puzzles*, *Play With a Friend*, *Scary Dare*)
- [x] **`/multiplayer-games/`** (`site/multiplayer-games/index.html`)
  - Target: `free online multiplayer browser games`, `play with friends no download`, `local multiplayer keyboard games`
  - Games: `Snake Mela .io`, `Soul Serpent .io`, `Midnight Wicket` (clear Online vs Same-Screen breakdown)
- [x] **`/relaxing-games/`** (`site/relaxing-games/index.html`)
  - Target: `relaxing browser games`, `asmr puzzle games`, `cozy merge games online`, `no timer color sort`
  - Games: `Sand Pour`, `Pumpkin Patch Merge`, `Rickshaw Jam`

---

## Phase 4: Image & Google Discover Upgrades

- [x] **Re-export all 14 thumbnails in `site/img/*.jpg` at `1200×675` (16:9)** (upgraded from `640×360` with Lanczos + subtle sharpen; progressive JPEGs `46–116 KB`; `width="1200" height="675"` updated in HTML & `info-section.mjs`).
- [x] **Create a `1200×630` branded composite OG image** (`site/img/og-home.jpg`, `111.9 KB`) showing 6 flagship games and updated `og:image` on `/`, `/about/`, `/contact/`, `/privacy/`, `/games-to-play-when-bored/`, `/pt/`, `/es/`, and `/id/`.

---

## Phase 5: Worldwide Multilingual / Geo Expansion (`hreflang`)

- [x] **Portuguese — `/pt/`** (`site/pt/index.html` — `jogos online gratis`, `jogos de 2 jogadores`, `jogos de terror gratis`, `jogos io`)
- [x] **Spanish — `/es/`** (`site/es/index.html` — `juegos gratis sin descargar`, `juegos de 2 jugadores`, `juegos de terror online`, `juegos de carros`)
- [~] **Hindi / Hinglish — `/hi/`** — skipped per user decision (2026-12-14).
- [x] **Indonesian — `/id/`** (`site/id/index.html` — `game online gratis tanpa download`, `game horor browser`, `game cacing io`)
- [x] Added `<html lang="...">`, `<link rel="alternate" hreflang="en|pt|es|id|x-default" />` across `/`, `/pt/`, `/es/`, `/id/`, localized `CollectionPage` + `FAQPage` + `BreadcrumbList` JSON-LD, language links in `site/index.html` + `site/llms.txt`, and `xhtml:link` hreflang alternates in `site-dist/sitemap.xml`.

---

## Phase 6: Off-Page Authority, Distribution & GEO Citations

Technical SEO alone will not beat Poki/CrazyGames without external links and entity citations:

- [ ] **Google Search Console & Bing Webmaster Tools:**
  - Verify property, submit `https://trendinggames.tech/sitemap.xml`.
  - Inspect top URLs (`/`, `/midnight-wicket/`, `/snake-mela-io/`, `/sand-pour/`, `/trap-temple/`) and check Crawl Stats / Page Indexing for any excluded or 404 URLs.
  - [x] IndexNow setup created in repo (`site/22f07f813a20ea06b5502c2bcf418eb5.txt` + `scripts/indexnow.mjs`). Deploy `site-dist/` and run `node scripts/indexnow.mjs` after each release.
- [ ] **Publish ALL 10+ games on `itch.io`** (currently only `tractor-haul-horror` and `midnight-wicket` in `itch/`):
  - Keep playable HTML5 builds + clean backlinks to full/multiplayer versions on `trendinggames.tech`.
- [ ] **Portal Submissions (per `docs/GAME_IDEAS.md`):**
  - Submit best performers (`Midnight Wicket`, `Sand Pour`, `Kart Clash .io`, `Trap Temple`, `Tractor Haul`) to **CrazyGames Basic Launch**, **GameDistribution**, and **Poki** (drives brand searches + entity recognition).
- [ ] **Community & Short-Form Video Citations (Critical for LLM/GEO):**
  - Post genuine dev showcases in `r/WebGames`, `r/indiegaming`, `r/BrowserGames`, `r/Cricket` (when sharing `Midnight Wicket` 2P), and `itch.io` devlogs.
  - Publish 20–30 s YouTube Shorts / Instagram Reels gameplay clips targeting exact search titles (*"Horror Cricket Game in Browser — Midnight Wicket"*, *"Sand Pour ASMR vs Horror"*, *"Impossible Troll Platformer Trap Temple"*) linking directly to the game URL.
  - List the portal on Product Hunt / IndieDB / AlternativeTo (`AlternativeTo` entries help LLMs associate your games with *"games like Slither.io / Water Sort / Level Devil"*).
  - Add all live external profile URLs to `Organization.sameAs` in `site/index.html` and `site/llms.txt`.

---

## Verification Checklist (Run After Each Phase)

- [x] **Build succeeds cleanly (verified 2026-12-14 after Phase 5):**
  ```powershell
  node scripts/build-site.mjs
  ```
- [ ] **Validate generated HTML & JSON-LD:**
  - [x] Every `site-dist/**/*.html` has valid JSON-LD (`VideoGame`, `FAQPage`, `BreadcrumbList`, `CollectionPage`, `Organization`), canonical URL matching `og:url`, and zero `user-scalable=no` (verified on all 33 built HTML files after Phase 5).
  - [x] Unique `<title>` (≤ 60 chars for all main/game/hub/localized pages) and `<meta name="description">` (≤ 158 chars) — verified on all 33 built HTML files after Phase 5.
  - [x] `site-dist/sitemap.xml` includes every built route (32 URLs with `xhtml:link` hreflang alternates, excluding `404.html`) and matches `site/llms.txt` URLs.
- [ ] **Google & Lighthouse checks on live URLs:**
  - [Google Rich Results Test](https://search.google.com/test/rich-results) passes with 0 errors on `/`, `/puzzle-games/`, `/midnight-wicket/`, `/snake-mela-io/`.
  - Chrome Lighthouse Mobile & Desktop scores ≥ 95 on Performance, Accessibility, Best Practices, and SEO.
  - Live `curl -I` confirms `200 OK` on `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/llms-full.txt`, and `301` from `www.` to apex `https://trendinggames.tech/`.


---

## Phase 6B: High-Volume CSV Keyword Alignment & `/arcade-games/` Hub (2026-12-14)
Exact-phrase alignment from Google Ads Keyword Planner CSV (`Keyword Stats 2026-12-14`) for existing games only (titles `<= 60` chars, descriptions `<= 158` chars):

- [x] **New Hub `/arcade-games/` (`site/arcade-games/index.html`):** Targets `arcade games` (500K/mo), `arcade games online` (50K/mo), `free arcade games`, `web games`, `no downloads`; includes `CollectionPage`, `ItemList`, `BreadcrumbList`, `FAQPage` JSON-LD, `.facts` table, and `1200x675` thumbnails.
- [x] **Site-wide Footer & Build Registration:** Added `/arcade-games/` link to `site/index.html`, all `site/` category/info/localized pages, `scripts/info-section.mjs` (`.tg-foot`), `scripts/build-site.mjs` (`urls` + `trap-temple` category/keywords), and `site/llms.txt`.
- [x] **Meta / H1 Exact-Phrase Updates:**
  - `site/index.html`: `play free online games`, `free games for pc`, `free games to play`, `free online games no downloads`, `online games for pc`, `web games`.
  - `site/car-games/index.html` + `kart-clash`, `tractor-haul`, `rickshaw-jam`: `free car games`, `car games`, `car games online`, `car driving games`, `car parking game`, `free racing games`, `racing games online`.
  - `site/multiplayer-games/index.html` & `site/2-player-games/index.html`: `online multiplayer games`, `free online multiplayer games`, `two player games online`, `online games to play with friends`.
  - `site/snake-games/index.html`, `site/io-games/index.html`, `soul-serpent-io/classic`: `snake game online`, `worm game`, `best io games`, `io games online`.
  - `site/cricket-games/index.html`: `online cricket games`, `play cricket online`, `online cricket`.
  - `site/games-to-play-when-bored/index.html` & `site/addictive-games/index.html`: `fun games to play when bored`, `browser games to play when bored`, `free games to play when bored`, `fun free games`, `best free online games`.

### Future Game Expansion Roadmap (Next Implementation Phase)
High-volume game genres from Keyword Planner CSV deferred to next build phase:
- **Solitaire / Spider Solitaire / Classic Cards** (`solitaire`, `free solitaire`, `spider solitaire`, `freecell`, `klondike solitaire`)
- **Chess / Online Chess** (`chess`, `chess online`, `play chess`, `free chess games`)
- **Wordle / Crossword / Hangman / Word Search** (`wordle`, `nyt connections` style word puzzle, `crossword`, `hangman`)
- **Bubble Shooter / Poppit / Brick Breaker** (`bubble shooter`, `brick breaker`, `tetris`-style falling blocks)
- **Minesweeper / Sudoku / Mahjong / 2048** (`sudoku`, `minesweeper`, `mahjong solitaire`, `2048`)
- **Archery / Basketball / Penalty Kick / Mini Golf** (`basketball games`, `mini golf`, `penalty kick`, `archery game`)
