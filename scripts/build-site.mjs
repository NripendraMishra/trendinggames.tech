// Builds the whole website into site-dist/ — upload the CONTENTS of that folder to the web root.
//   node scripts/build-site.mjs
//
// site-dist/
//   index.html, favicon.svg, robots.txt, sitemap.xml, llms.txt, llms-full.txt, img/   ← from site/ (+ generated files)
//   basti-se-bhaago-2/                                       ← games/basti-se-bhaago-2 build (horror only; Hindi, with en/ and es/)
//   cricket-duel/                                            ← games/cricket-duel build (no horror version)
//   she-moves-in-the-dark/                                   ← games/she-moves-in-the-dark build (horror only, one page)
//   the-witchs-list/                                         ← games/the-witchs-list build (horror only, one page)
//   paintball-brawl/                                         ← games/paintball-brawl build (no horror version)
//   boxyard-brawl/                                           ← games/boxyard-brawl build (no horror version)
//   soul-serpent-io/                                         ← games/soul-serpent-io build (horror, with assets/)
//   snake-mela-io/                                           ← its classic page (dist/classic/), under its own name
//   midnight-wicket/                                         ← games/midnight-wicket build (horror only, one page)
//   kart-clash/                                              ← games/kart-clash build (+ horror/ version)
//   pumpkin-patch-merge/                                     ← games/pumpkin-patch-merge build (+ horror/ version)
//   sand-pour/                                               ← games/sand-pour build (+ horror/ version)
//   tractor-haul/                                            ← games/tractor-haul build (+ horror/ version)
//   trap-temple/                                             ← games/trap-temple build
//   rickshaw-jam/                                            ← games/rickshaw-jam build
// The Google Analytics and AdSense tags are added to every page here (not in the sources, so local dev sends no hits).
// Game pages also get VideoGame + BreadcrumbList JSON-LD here; sitemap.xml lists every page except 404.html; llms-full.txt is built from game-info.mjs.
// Every game page also gets its text from scripts/game-info.mjs as a section under the game (+ FAQPage JSON-LD).
//
// nginx: serve the styled 404 page for missing URLs (inside the server { } block of the site):
//   error_page 404 /404.html;
//   location = /404.html { internal; }
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAME_INFO } from './game-info.mjs';
import * as InfoSection from './info-section.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'site-dist');
const SITE = 'https://trendinggames.tech';
const GA_ID = 'G-KPQRKT2K0Z'; // same GA4 property as the old site
const ADSENSE_ID = 'ca-pub-3327734760434766';
const GAMES = ['basti-se-bhaago-2', 'the-witchs-list', 'paintball-brawl', 'boxyard-brawl', 'cricket-duel', 'she-moves-in-the-dark', 'basti-se-bhaago', 'soul-serpent-io', 'midnight-wicket', 'kart-clash', 'pumpkin-patch-merge', 'spice-belt', 'tractor-haul', 'rickshaw-jam', 'sand-pour', 'trap-temple']; // Sand Pour and Trap Temple always last (user rule)
// horror versions: a second page inside the game's own build
const HORROR = ['basti-se-bhaago', 'kart-clash', 'pumpkin-patch-merge', 'sand-pour', 'tractor-haul'];
// horror-only games: one page, at the game's own URL, with no classic version (its text is under "horror" in game-info)
const HORROR_ONLY = ['basti-se-bhaago-2', 'the-witchs-list', 'she-moves-in-the-dark', 'midnight-wicket'];
// horror games whose classic version has its own name and URL: built from the same game (its dist/classic/ page);
// the horror text is under "horror" in game-info, the classic page has its own entry under its own name
const TWINS = { 'soul-serpent-io': 'snake-mela-io' };
const twinOf = (g) => TWINS[g] ?? Object.keys(TWINS).find((h) => TWINS[h] === g) ?? null;
// games in other languages: more pages inside the game's own build, as <game>/<language>; each has its own text in game-info and INFO
const LANGUAGE_PAGES = { 'basti-se-bhaago-2': ['en', 'es'] };
const pagesIn = (game) => (LANGUAGE_PAGES[game] ?? []).map((language) => `${game}/${language}`);
const gameOf = (g) => g.split('/')[0];
const SCARY = [...HORROR_ONLY, ...HORROR_ONLY.flatMap(pagesIn), ...Object.keys(TWINS)]; // games at their own URL whose page is a horror page

// only on the real domain — local previews of site-dist must not count as visits
const GA_TAG = `    <script>
      if (/(^|\\.)trendinggames\\.tech$/.test(location.hostname)) {
        var s = document.createElement('script');
        s.async = true;
        s.src = 'https://www.googletagmanager.com/gtag/js?id=${GA_ID}';
        document.head.appendChild(s);
        window.dataLayer = window.dataLayer || [];
        window.gtag = function () { dataLayer.push(arguments); };
        gtag('js', new Date());
        gtag('config', '${GA_ID}');
      }
    </script>
`;

// Google AdSense: who owns the site and the ad code, on every page (site/ads.txt names the same account)
const ADSENSE_TAG = `    <meta name="google-adsense-account" content="${ADSENSE_ID}">
    <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_ID}"
     crossorigin="anonymous"></script>
`;

// the homepage's "Recently played" line: a game page puts itself first in a list that stays in the player's browser
const RECENT_TAG = `  <script>
      try {
        var played = JSON.parse(localStorage.getItem('recently-played')) || [];
        played = played.filter(function (page) { return page !== location.pathname; });
        localStorage.setItem('recently-played', JSON.stringify([location.pathname].concat(played)));
      } catch (error) {} // storage is blocked: the game plays the same without it
    </script>
`;

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'site'), OUT, { recursive: true });

for (const game of GAMES) {
  const dir = path.join(ROOT, 'games', game);
  if (!fs.existsSync(path.join(dir, 'node_modules'))) execSync('npm install', { cwd: dir, stdio: 'inherit' });
  console.log(`\n▶ building ${game}`);
  execSync('npm run build', { cwd: dir, stdio: 'inherit' });
  fs.cpSync(path.join(dir, 'dist'), path.join(OUT, game), { recursive: true });
  if (TWINS[game]) moveTwin(game, TWINS[game]);
}

/** The classic page of a twin game moves from <game>/classic/ to /<twin>/, still loading the game's assets. */
function moveTwin(game, twin) {
  const from = path.join(OUT, game, 'classic', 'index.html');
  const html = fs.readFileSync(from, 'utf8');
  if (!html.includes('"../assets/')) throw new Error(`${from}: no ../assets/ links to point at /${game}/assets/`);
  fs.mkdirSync(path.join(OUT, twin));
  fs.writeFileSync(path.join(OUT, twin, 'index.html'), html.replaceAll('"../assets/', `"../${game}/assets/`));
  fs.rmSync(path.join(OUT, game, 'classic'), { recursive: true });
}

// analytics and AdSense on every page
const htmlFiles = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? htmlFiles(p) : e.name.endsWith('.html') ? [p] : [];
  });
for (const file of htmlFiles(OUT)) {
  const html = fs.readFileSync(file, 'utf8');
  if (!html.includes('</head>')) throw new Error(`no </head> in ${file}`);
  fs.writeFileSync(file, html.replace('</head>', `${GA_TAG}${ADSENSE_TAG}  </head>`));
}

// VideoGame + BreadcrumbList structured data (JSON-LD) on every game page, built from the page's own title / description / image
const INFO = {
  'basti-se-bhaago-2': {
    name: 'Basti Se Bhaago 2',
    genre: ['Horror', 'Driving', 'Survival', 'Action'],
    category: { name: 'Horror Games', url: '/horror-games/' },
    language: 'hi', // the game's own; the text under it is in English
    searchLanguages: ['hi', 'en-IN'], // who search engines should send here: English readers elsewhere get the English version
    languageName: 'Hindi',
    keywords: 'hindi horror game, indian horror game, horror driving game, scary car game online, 3d horror game browser, first person horror game, free no download',
  },
  'basti-se-bhaago-2/en': {
    name: 'Basti Se Bhaago 2 in English',
    genre: ['Horror', 'Driving', 'Survival', 'Action'],
    category: { name: 'Horror Games', url: '/horror-games/' },
    language: 'en',
    languageName: 'English',
    keywords: 'horror driving game, scary car game online, 3d horror game browser, first person horror game, ghost chase game, free no download',
  },
  'basti-se-bhaago-2/es': {
    name: 'Basti Se Bhaago 2 en español',
    genre: ['Terror', 'Manejo', 'Supervivencia', 'Acción'],
    category: { name: 'Juegos de terror (en inglés)', url: '/horror-games/' },
    language: 'es',
    languageName: 'Español',
    textLanguage: 'es', // the text under the game
    keywords: 'juego de terror gratis, juego de terror en español, juego de manejar de noche, juego de miedo online, juego de terror 3d, sin descargar',
  },
  'paintball-brawl': {
    name: 'Paintball Brawl',
    genre: ['Action', 'Shooter', 'Third-Person Shooter', 'Paintball', 'Multiplayer'],
    playMode: ['SinglePlayer', 'MultiPlayer'],
    category: { name: 'Multiplayer Games', url: '/multiplayer-games/' },
    keywords: 'paintball games online, gun games online, multiplayer shooting games, free shooting games, 3d shooting games, paint gun game, shooting games to play with friends, no download',
  },
  'boxyard-brawl': {
    name: 'Boxyard Brawl',
    genre: ['Action', 'Driving', 'Vehicular Combat', 'Battle', 'Multiplayer'],
    playMode: ['SinglePlayer', 'MultiPlayer'],
    category: { name: 'Car Games', url: '/car-games/' },
    keywords: 'car crash games, multiplayer car games, 3d car games, online car games, demolition derby games, car fighting games, free car game no download',
  },
  'cricket-duel': {
    name: 'Cricket Duel',
    genre: ['Sports', 'Cricket', 'Multiplayer'],
    playMode: ['SinglePlayer', 'MultiPlayer'],
    category: { name: 'Cricket Games', url: '/cricket-games/' },
    keywords: 'cricket game online, 3d cricket game, free cricket game online, cricket game online for pc, 2 player cricket game, cricket game to play with friends, no download',
  },
  'basti-se-bhaago': {
    name: 'Basti Se Bhaago',
    genre: ['Driving', 'Racing', 'Escape', 'Action'],
    category: { name: 'Car Games', url: '/car-games/' },
    keywords: 'car escape game, 3d car driving game online, first person driving game, indian village game, chase game, free car game no download',
  },
  'soul-serpent-io': {
    name: 'Soul Serpent .io',
    genre: ['Horror', 'Action', 'Snake', 'Multiplayer'],
    playMode: ['SinglePlayer', 'MultiPlayer'],
    category: { name: 'Horror Games', url: '/horror-games/' },
    keywords: 'horror snake game, snake io online, multiplayer snake game, 2 player snake game, free browser game',
  },
  'snake-mela-io': {
    name: 'Snake Mela .io',
    genre: ['Action', 'Snake', 'Multiplayer'],
    playMode: ['SinglePlayer', 'MultiPlayer'],
    category: { name: 'Snake Games', url: '/snake-games/' },
    keywords: 'snake io game, free snake game online, multiplayer snake game, 2 player keyboard game, games like slither io',
  },
  'the-witchs-list': {
    name: "The Witch's List",
    genre: ['Horror', 'Survival Horror', 'Stealth', 'Escape'],
    category: { name: 'Horror Games', url: '/horror-games/' },
    language: ['en', 'hi-Latn', 'es'], // one page: the player picks theirs on the menu
    keywords: 'haunted house game, thief horror game, first person horror game, escape haunted house game, browser horror game, games like granny, free no download',
  },
  'she-moves-in-the-dark': {
    name: 'She Moves in the Dark',
    genre: ['Horror', 'Puzzle', 'Spot the Difference'],
    category: { name: 'Horror Games', url: '/horror-games/' },
    language: ['en', 'hi-Latn', 'es'], // one page: the game picks the player's own
    keywords: 'horror spot the difference game, anomaly game online, find the anomaly game, scary memory game, 3d horror game browser, free no download',
  },
  'midnight-wicket': {
    name: 'Midnight Wicket',
    genre: ['Horror', 'Sports', 'Cricket'],
    playMode: ['SinglePlayer', 'MultiPlayer'],
    category: { name: 'Cricket Games', url: '/cricket-games/' },
    keywords: 'cricket game online free, horror cricket game, 2 player cricket game online, one tap batting game, free browser cricket',
  },
  'kart-clash': {
    name: 'Kart Clash .io',
    genre: ['Racing', 'Action', 'Battle'],
    category: { name: '.io Games', url: '/io-games/' },
    keywords: 'kart racing games online, kart battle io, bumper car game, drift racing browser game, free car game',
  },
  'pumpkin-patch-merge': {
    name: 'Pumpkin Patch Merge',
    genre: ['Puzzle', 'Merge', 'Casual'],
    category: { name: 'Puzzle Games', url: '/puzzle-games/' },
    keywords: 'merge games free online, farm merge puzzle, idle merge game, pumpkin merge game, no download puzzle',
  },
  'sand-pour': {
    name: 'Sand Pour',
    genre: ['Puzzle', 'Color Sort', 'Casual'],
    category: { name: 'Puzzle Games', url: '/puzzle-games/' },
    keywords: 'sand sort puzzle, color sort game online, colour sort game, water sort alternative, relaxing asmr puzzle',
  },
  'spice-belt': {
    name: 'Spice Belt',
    genre: ['Puzzle', 'Sorting', 'Arcade'],
    category: { name: 'Puzzle Games', url: '/puzzle-games/' },
    keywords: 'color sorting game online, conveyor belt sorting puzzle, fast reaction puzzle, spice sorting game',
  },
  'tractor-haul': {
    name: 'Tractor Haul',
    genre: ['Driving', 'Physics', 'Racing'],
    category: { name: 'Car Games', url: '/car-games/' },
    keywords: 'tractor driving game online, tractor trolley game, 2d hill climb physics game, cargo driving browser game',
  },
  'trap-temple': {
    name: 'Trap Temple',
    genre: ['Platformer', 'Action', 'Puzzle'],
    category: { name: 'Arcade Games', url: '/arcade-games/' },
    keywords: 'arcade games online, free arcade games, troll platformer online, trap platformer game, puzzle platformer no download',
  },
  'rickshaw-jam': {
    name: 'Rickshaw Jam',
    genre: ['Puzzle', 'Logic', 'Traffic'],
    category: { name: 'Puzzle Games', url: '/puzzle-games/' },
    keywords: 'parking jam game online, traffic jam puzzle, car escape puzzle free, auto rickshaw tuk tuk game',
  },
};
const sourceDir = (g) => Object.keys(TWINS).find((h) => TWINS[h] === g) ?? gameOf(g);
// the same games on our itch.io page, by page on this site
const ITCH = 'https://kraftsmen-impact.itch.io';
const ON_ITCH = {
  '/basti-se-bhaago/horror/': `${ITCH}/basti-se-bhaago`,
  '/midnight-wicket/': `${ITCH}/midnight-wicket`,
  '/tractor-haul/horror/': `${ITCH}/tractor-haul-horror`,
  '/basti-se-bhaago-2/en/': `${ITCH}/basti-se-bhaago-2`,
  '/she-moves-in-the-dark/': `${ITCH}/she-moves-in-the-dark`,
  '/the-witchs-list/': `${ITCH}/the-witchs-list`,
};
/** Every language of a game, its own page first: [page]. A game in one language: []. */
const languagesOf = (g) => (LANGUAGE_PAGES[gameOf(g)] ? [gameOf(g), ...pagesIn(gameOf(g))] : []);
/** [[language, url]] for search engines. x-default: for whoever reads none of them. */
const hreflangOf = (g) => {
  const all = languagesOf(g).flatMap((page) => (INFO[page].searchLanguages ?? [INFO[page].language]).map((language) => [language, `${SITE}/${page}/`]));
  return all.length ? [...all, ['x-default', all.find(([language]) => language === 'en')[1]]] : [];
};
const categoryOf = (g, horror) => (horror ? { name: 'Horror Games', url: '/horror-games/' } : INFO[g].category);
const attr = (html, re, file) => {
  const m = html.match(re);
  if (!m) throw new Error(`${re} not found in ${file}`);
  return m[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
};
const d = new Date();
const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; // local date
const lastmod = (...src) => {
  try {
    const dates = src.map((s) => execSync(`git log -1 --format=%cs -- "${s}"`, { cwd: ROOT, encoding: 'utf8' }).trim()).filter(Boolean);
    return dates.sort().pop() || today;
  } catch {
    return today;
  }
};
const jsonLdScript = (obj) => {
  const json = JSON.stringify(obj, null, 2).replace(/</g, '\\u003c').replace(/\n/g, '\n    ');
  return `  <script type="application/ld+json">\n    ${json}\n    </script>`;
};
const gamePages = [...GAMES.flatMap((g) => (TWINS[g] ? [[g, false], [TWINS[g], false]] : [[g, false]])), ...HORROR.map((g) => [g, true]), ...GAMES.flatMap(pagesIn).map((g) => [g, false])];
for (const [g, horror] of gamePages) {
  const file = path.join(OUT, g, ...(horror ? ['horror'] : []), 'index.html');
  if (!fs.existsSync(file)) throw new Error(`no page ${file}`);
  const html = fs.readFileSync(file, 'utf8');
  const url = `${SITE}/${g}/${horror ? 'horror/' : ''}`;
  const displayName = INFO[g].name + (horror ? ' Horror' : '');
  const category = categoryOf(g, horror);
  if (attr(html, /rel="canonical" href="([^"]+)"/, file) !== url) throw new Error(`canonical of ${file} is not ${url}`);
  const data = {
    '@context': 'https://schema.org',
    '@type': 'VideoGame',
    name: displayName,
    url,
    description: attr(html, /name="description" content="([^"]+)"/, file),
    image: attr(html, /property="og:image" content="([^"]+)"/, file),
    genre: horror ? ['Horror', ...INFO[g].genre] : INFO[g].genre,
    keywords: horror ? `${INFO[g].keywords}, scary horror game, jump scare` : INFO[g].keywords,
    gamePlatform: ['Web browser', 'Mobile', 'PC'],
    applicationCategory: 'Game',
    operatingSystem: 'Any (web browser)',
    playMode: INFO[g].playMode ?? 'SinglePlayer',
    inLanguage: INFO[g].language ?? 'en',
    dateModified: lastmod(`games/${sourceDir(g)}`),
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher: { '@type': 'Organization', name: 'TrendingGames.tech', url: `${SITE}/` },
  };
  const itchPage = ON_ITCH[url.replace(SITE, '')];
  if (itchPage) data.sameAs = itchPage;
  if (horror) data.isBasedOn = { '@type': 'VideoGame', name: INFO[g].name, url: `${SITE}/${g}/` };
  else if (HORROR.includes(g)) data.workExample = { '@type': 'VideoGame', name: `${INFO[g].name} Horror`, url: `${url}horror/` };
  else if (TWINS[g]) data.isBasedOn = { '@type': 'VideoGame', name: INFO[TWINS[g]].name, url: `${SITE}/${TWINS[g]}/` };
  else if (twinOf(g)) data.workExample = { '@type': 'VideoGame', name: INFO[twinOf(g)].name, url: `${SITE}/${twinOf(g)}/` };
  if (gameOf(g) !== g) data.translationOfWork = { '@type': 'VideoGame', name: INFO[gameOf(g)].name, url: `${SITE}/${gameOf(g)}/` };
  else if (languagesOf(g).length) data.workTranslation = pagesIn(g).map((page) => ({ '@type': 'VideoGame', name: INFO[page].name, url: `${SITE}/${page}/`, inLanguage: INFO[page].language }));
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      INFO[g].textLanguage === 'es' ? { '@type': 'ListItem', position: 1, name: 'Juegos', item: `${SITE}/es/` } : { '@type': 'ListItem', position: 1, name: 'Games', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: category.name, item: `${SITE}${category.url}` },
      { '@type': 'ListItem', position: 3, name: displayName, item: url },
    ],
  };
  const alternates = hreflangOf(g).map(([language, href]) => `  <link rel="alternate" hreflang="${language}" href="${href}" />\n`).join('');
  // max-image-preview:large lets Google show a big picture of the game in search results and Discover
  fs.writeFileSync(
    file,
    html.replace(
      '</head>',
      `  <meta name="robots" content="max-image-preview:large" />\n  <link rel="alternate" type="text/plain" title="LLM Context" href="/llms.txt" />\n${alternates}${jsonLdScript(data)}\n${jsonLdScript(breadcrumb)}\n  ${RECENT_TAG}  </head>`,
    ),
  );
}

// the text section under each game (how to play, FAQ, links to the other games)
const pageLink = ([g, horror]) => ({
  name: INFO[g].name + (horror ? ' Horror' : ''),
  url: `/${g}/${horror ? 'horror/' : ''}`,
  img: `/img/${gameOf(g)}${horror ? '-horror' : ''}.jpg`,
});
// a game's own picture on its page reuses the homepage card's alt text (one place to write it)
const homeHtml = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
const coverOf = (link) => ({ img: link.img, alt: attr(homeHtml, new RegExp(`src="${link.img}"[^>]*alt="([^"]+)"`), 'homepage') });
for (const [g, horror] of gamePages) {
  const info = GAME_INFO[g];
  if (!info) throw new Error(`no text for ${g} in scripts/game-info.mjs`);
  const file = path.join(OUT, g, ...(horror ? ['horror'] : []), 'index.html');
  const isScary = horror || SCARY.includes(g);
  const page = { ...info, ...info[isScary ? 'horror' : 'normal'] };
  const other = HORROR.includes(g) ? pageLink([g, !horror]) : twinOf(g) ? pageLink([twinOf(g), false]) : null;
  if (other && !page.versions) throw new Error(`${g}${horror ? ' horror' : ''}: no "versions" text in game-info.mjs`);
  if (isScary && !page.effects) throw new Error(`${g} horror: no "effects" list in game-info.mjs`);
  const others = gamePages.filter(([o, h]) => gameOf(o) === o && (o !== gameOf(g) || h !== horror)).map(pageLink);
  for (const o of others) if (!fs.existsSync(path.join(OUT, o.img))) throw new Error(`no thumbnail ${o.img}`);
  const html = fs.readFileSync(file, 'utf8');
  if (!html.includes('</body>')) throw new Error(`no </body> in ${file}`);
  const crumb = { name: INFO[g].name + (horror ? ' Horror' : ''), category: categoryOf(g, horror) };
  const languages = languagesOf(g).filter((page) => page !== g).map((page) => ({ name: INFO[page].languageName, url: `/${page}/`, language: INFO[page].textLanguage ?? 'en' }));
  fs.writeFileSync(
    file,
    html
      .replace('</head>', `${InfoSection.head(page)}  </head>`)
      .replace('</body>', `${InfoSection.body(page, others, other, isScary, coverOf(pageLink([g, horror])), crumb, INFO[g].textLanguage ?? 'en', languages)}  </body>`),
  );
}

// llms-full.txt: complete markdown knowledge base built directly from GAME_INFO & INFO so it never drifts
// (a game in several languages: once, its own page)
const fullGameDocs = gamePages.filter(([g]) => gameOf(g) === g).map(([g, horror]) => {
  const info = GAME_INFO[g];
  const isScary = horror || SCARY.includes(g);
  const page = { ...info, ...info[isScary ? 'horror' : 'normal'] };
  const name = INFO[g].name + (horror ? ' Horror' : '');
  const url = `${SITE}/${g}/${horror ? 'horror/' : ''}`;
  const genres = (horror ? ['Horror', ...INFO[g].genre] : INFO[g].genre).join(', ');
  const modes = [].concat(INFO[g].playMode ?? 'SinglePlayer').join(', ');
  const lines = [
    `## ${name}`,
    `- URL: ${url}`,
    ...pagesIn(g).map((page) => `- In ${INFO[page].languageName}: ${SITE}/${page}/`),
    `- Genre: ${genres}`,
    `- Modes: ${modes}`,
    `- Platforms: Web browser (phone, tablet, PC — touch, mouse, keyboard${g.includes('serpent') || g.includes('mela') ? ', gamepad' : ''})`,
    '',
    ...(page.warning ? [`**${page.warning[0]}** ${page.warning[1]}`, ''] : []),
    ...page.intro,
  ];
  if (page.facts?.length) {
    lines.push('', '### Quick facts', ...page.facts.map(([k, v]) => `- **${k}:** ${v}`));
  }
  lines.push(
    '',
    '### How to play',
    ...page.howTo.map((step, i) => `${i + 1}. ${step}`),
    '',
    '### Controls',
    ...page.controls.map(([k, v]) => `- **${k}:** ${v}`),
  );
  if (isScary && page.effects) {
    lines.push('', '### What makes it scary', ...page.effects.map((e) => `- ${e}`));
  }
  if (page.versions) {
    lines.push('', '### Classic and horror versions', page.versions);
  }
  lines.push('', '### FAQ', ...page.faq.flatMap(([q, a]) => [`- **${q}** ${a}`]));
  return lines.join('\n');
});
const llmsSummary = fs.readFileSync(path.join(ROOT, 'site', 'llms.txt'), 'utf8').trim();
fs.writeFileSync(
  path.join(OUT, 'llms-full.txt'),
  `# TrendingGames.tech — Full Game Reference\n\n> Complete, authoritative guide to every free browser game on TrendingGames.tech, generated directly from the site source.\n\n${llmsSummary}\n\n---\n\n${fullGameDocs.join('\n\n---\n\n')}\n`,
);

// sitemap: lastmod = date of the last git commit that touched the page's source (so it only moves when the page changes)
const urls = [
  ['/', ['site/index.html']],
  ...GAMES.map((g) => [`/${g}/`, [`games/${g}`]]),
  ...GAMES.flatMap(pagesIn).map((g) => [`/${g}/`, [`games/${gameOf(g)}`]]),
  ...Object.entries(TWINS).map(([g, twin]) => [`/${twin}/`, [`games/${g}`]]),
  ...HORROR.map((g) => [`/${g}/horror/`, [`games/${g}`]]),
  ['/horror-games/', ['site/horror-games', 'site/pages.css']],
  ['/addictive-games/', ['site/addictive-games', 'site/pages.css']],
  ['/car-games/', ['site/car-games', 'site/pages.css']],
  ['/puzzle-games/', ['site/puzzle-games', 'site/pages.css']],
  ['/io-games/', ['site/io-games', 'site/pages.css']],
  ['/2-player-games/', ['site/2-player-games', 'site/pages.css']],
  ['/snake-games/', ['site/snake-games', 'site/pages.css']],
  ['/arcade-games/', ['site/arcade-games', 'site/pages.css']],
  ['/cricket-games/', ['site/cricket-games', 'site/pages.css']],
  ['/games-to-play-when-bored/', ['site/games-to-play-when-bored', 'site/pages.css']],
  ['/multiplayer-games/', ['site/multiplayer-games', 'site/pages.css']],
  ['/relaxing-games/', ['site/relaxing-games', 'site/pages.css']],
  ['/pt/', ['site/pt', 'site/pages.css']],
  ['/es/', ['site/es', 'site/pages.css']],
  ['/id/', ['site/id', 'site/pages.css']],
  ['/about/', ['site/about', 'site/pages.css']],
  ['/privacy/', ['site/privacy', 'site/pages.css']],
  ['/contact/', ['site/contact', 'site/pages.css']],
];
const HREFLANG_URLS = {
  '/': [
    ['en', `${SITE}/`],
    ['pt', `${SITE}/pt/`],
    ['es', `${SITE}/es/`],
    ['id', `${SITE}/id/`],
    ['x-default', `${SITE}/`],
  ],
};
HREFLANG_URLS['/pt/'] = HREFLANG_URLS['/'];
HREFLANG_URLS['/es/'] = HREFLANG_URLS['/'];
HREFLANG_URLS['/id/'] = HREFLANG_URLS['/'];
for (const g of GAMES) for (const page of languagesOf(g)) HREFLANG_URLS[`/${page}/`] = hreflangOf(g);
for (const [u] of urls) if (!fs.existsSync(path.join(OUT, u, 'index.html'))) throw new Error(`sitemap: no page for ${u}`);

// share pictures: apps that show a link preview (WhatsApp, Facebook, X) get the size and a description of the page's og:image.
// Game pictures take both from their homepage card.
const SITE_PICTURE = '/img/og-home.jpg';
const sharePictureDetails = (img) => {
  if (img === SITE_PICTURE) return { width: 1200, height: 630, alt: 'TrendingGames.tech: free online games, with Basti Se Bhaago 2, Boxyard Brawl, Midnight Wicket, Snake Mela .io, Kart Clash .io and Basti Se Bhaago' };
  const tag = attr(homeHtml, new RegExp(`(<img src="${img}"[^>]*>)`), 'homepage');
  return { width: attr(tag, /width="(\d+)"/, img), height: attr(tag, /height="(\d+)"/, img), alt: attr(tag, /alt="([^"]+)"/, img) };
};
const sharePictureOf = {};
for (const [u] of urls) {
  const file = path.join(OUT, u, 'index.html');
  const html = fs.readFileSync(file, 'utf8');
  const tag = attr(html, /(<meta property="og:image" content="[^"]+" \/>)/, file);
  const img = attr(tag, /content="([^"]+)"/, file).replace(SITE, '');
  if (!fs.existsSync(path.join(OUT, img))) throw new Error(`${file}: no share picture ${img}`);
  const { width, height, alt } = sharePictureDetails(img);
  const details = [['width', width], ['height', height], ['alt', alt]].map(([name, value]) => `\n    <meta property="og:image:${name}" content="${value}" />`).join('');
  fs.writeFileSync(file, html.replace(tag, () => tag + details));
  sharePictureOf[u] = img;
}
fs.writeFileSync(
  path.join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls
  .map(([u, src]) => {
    const alts = HREFLANG_URLS[u]
      ? '\n' + HREFLANG_URLS[u].map(([lang, href]) => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${href}" />`).join('\n') + '\n  '
      : '';
    // the site's own collage is for link previews only, not a picture of a game
    const picture = sharePictureOf[u] === SITE_PICTURE ? '' : `<image:image><image:loc>${SITE}${sharePictureOf[u]}</image:loc></image:image>`;
    return `  <url><loc>${SITE}${u}</loc><lastmod>${lastmod(...src)}</lastmod>${picture}${alts}</url>`;
  })
  .join('\n')}
</urlset>
`,
);

// summary
const size = (p) => (fs.statSync(p).isDirectory() ? fs.readdirSync(p).reduce((s, f) => s + size(path.join(p, f)), 0) : fs.statSync(p).size);
console.log(`\n✔ site-dist ready (${(size(OUT) / 1024).toFixed(0)} KB total)`);
for (const e of fs.readdirSync(OUT)) console.log(`  ${e.padEnd(14)} ${(size(path.join(OUT, e)) / 1024).toFixed(1)} KB`);
