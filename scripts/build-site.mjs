// Builds the whole website into site-dist/ — upload the CONTENTS of that folder to the web root.
//   node scripts/build-site.mjs
//
// site-dist/
//   index.html, favicon.svg, robots.txt, sitemap.xml, img/   ← from site/ (+ generated sitemap)
//   soul-serpent-io/                                         ← games/soul-serpent-io build (horror, with assets/)
//   snake-mela-io/                                           ← its classic page (dist/classic/), under its own name
//   midnight-wicket/                                         ← games/midnight-wicket build (horror only, one page)
//   kart-clash/                                              ← games/kart-clash build (+ horror/ version)
//   pumpkin-patch-merge/                                     ← games/pumpkin-patch-merge build (+ horror/ version)
//   sand-pour/                                               ← games/sand-pour build (+ horror/ version)
//   tractor-haul/                                            ← games/tractor-haul build (+ horror/ version)
//   trap-temple/                                             ← games/trap-temple build
//   rickshaw-jam/                                            ← games/rickshaw-jam build
// The Google Analytics tag is added to every page here (not in the sources, so local dev sends no hits).
// Game pages also get VideoGame JSON-LD here; sitemap.xml lists every page except 404.html.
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
const GAMES = ['soul-serpent-io', 'midnight-wicket', 'kart-clash', 'pumpkin-patch-merge', 'spice-belt', 'tractor-haul', 'rickshaw-jam', 'sand-pour', 'trap-temple']; // Sand Pour and Trap Temple always last (user rule)
// horror versions: a second page inside the game's own build
const HORROR = ['kart-clash', 'pumpkin-patch-merge', 'sand-pour', 'tractor-haul'];
// horror-only games: one page, at the game's own URL, with no classic version (its text is under "horror" in game-info)
const HORROR_ONLY = ['midnight-wicket'];
// horror games whose classic version has its own name and URL: built from the same game (its dist/classic/ page);
// the horror text is under "horror" in game-info, the classic page has its own entry under its own name
const TWINS = { 'soul-serpent-io': 'snake-mela-io' };
const twinOf = (g) => TWINS[g] ?? Object.keys(TWINS).find((h) => TWINS[h] === g) ?? null;
const SCARY = [...HORROR_ONLY, ...Object.keys(TWINS)]; // games at their own URL whose page is a horror page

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

// analytics on every page
const htmlFiles = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? htmlFiles(p) : e.name.endsWith('.html') ? [p] : [];
  });
for (const file of htmlFiles(OUT)) {
  const html = fs.readFileSync(file, 'utf8');
  if (!html.includes('</head>')) throw new Error(`no </head> in ${file}`);
  fs.writeFileSync(file, html.replace('</head>', `${GA_TAG}  </head>`));
}

// VideoGame structured data (JSON-LD) on every game page, built from the page's own title / description / image
const INFO = {
  'soul-serpent-io': { name: 'Soul Serpent .io', genre: ['Horror', 'Action', 'Snake'], playMode: ['SinglePlayer', 'MultiPlayer'] },
  'snake-mela-io': { name: 'Snake Mela .io', genre: ['Action', 'Snake'], playMode: ['SinglePlayer', 'MultiPlayer'] },
  'midnight-wicket': { name: 'Midnight Wicket', genre: ['Horror', 'Sports', 'Cricket'] },
  'kart-clash': { name: 'Kart Clash .io', genre: ['Racing', 'Action'] },
  'pumpkin-patch-merge': { name: 'Pumpkin Patch Merge', genre: ['Puzzle'] },
  'sand-pour': { name: 'Sand Pour', genre: ['Puzzle'] },
  'spice-belt': { name: 'Spice Belt', genre: ['Puzzle'] },
  'tractor-haul': { name: 'Tractor Haul', genre: ['Driving'] },
  'trap-temple': { name: 'Trap Temple', genre: ['Platformer'] },
  'rickshaw-jam': { name: 'Rickshaw Jam', genre: ['Puzzle'] },
};
const attr = (html, re, file) => {
  const m = html.match(re);
  if (!m) throw new Error(`${re} not found in ${file}`);
  return m[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
};
const gamePages = [...GAMES.flatMap((g) => (TWINS[g] ? [[g, false], [TWINS[g], false]] : [[g, false]])), ...HORROR.map((g) => [g, true])];
for (const [g, horror] of gamePages) {
  const file = path.join(OUT, g, ...(horror ? ['horror'] : []), 'index.html');
  if (!fs.existsSync(file)) throw new Error(`no page ${file}`);
  const html = fs.readFileSync(file, 'utf8');
  const url = `${SITE}/${g}/${horror ? 'horror/' : ''}`;
  if (attr(html, /rel="canonical" href="([^"]+)"/, file) !== url) throw new Error(`canonical of ${file} is not ${url}`);
  const data = {
    '@context': 'https://schema.org',
    '@type': 'VideoGame',
    name: INFO[g].name + (horror ? ' Horror' : ''),
    url,
    description: attr(html, /name="description" content="([^"]+)"/, file),
    image: attr(html, /property="og:image" content="([^"]+)"/, file),
    genre: horror ? ['Horror', ...INFO[g].genre] : INFO[g].genre,
    gamePlatform: ['Web browser', 'Mobile', 'PC'],
    applicationCategory: 'Game',
    operatingSystem: 'Any (web browser)',
    playMode: INFO[g].playMode ?? 'SinglePlayer',
    inLanguage: 'en',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher: { '@type': 'Organization', name: 'TrendingGames.tech', url: `${SITE}/` },
  };
  if (horror) data.isBasedOn = { '@type': 'VideoGame', name: INFO[g].name, url: `${SITE}/${g}/` };
  else if (HORROR.includes(g)) data.workExample = { '@type': 'VideoGame', name: `${INFO[g].name} Horror`, url: `${url}horror/` };
  else if (TWINS[g]) data.isBasedOn = { '@type': 'VideoGame', name: INFO[TWINS[g]].name, url: `${SITE}/${TWINS[g]}/` };
  else if (twinOf(g)) data.workExample = { '@type': 'VideoGame', name: INFO[twinOf(g)].name, url: `${SITE}/${twinOf(g)}/` };
  const json = JSON.stringify(data, null, 2).replace(/</g, '\\u003c').replace(/\n/g, '\n    ');
  // max-image-preview:large lets Google show a big picture of the game in search results and Discover
  fs.writeFileSync(
    file,
    html.replace('</head>', `  <meta name="robots" content="max-image-preview:large" />\n  <script type="application/ld+json">\n    ${json}\n    </script>\n  </head>`),
  );
}

// the text section under each game (how to play, FAQ, links to the other games)
const pageLink = ([g, horror]) => ({
  name: INFO[g].name + (horror ? ' Horror' : ''),
  url: `/${g}/${horror ? 'horror/' : ''}`,
  img: `/img/${g}${horror ? '-horror' : ''}.jpg`,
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
  const others = gamePages.filter(([o, h]) => o !== g || h !== horror).map(pageLink);
  for (const o of others) if (!fs.existsSync(path.join(OUT, o.img))) throw new Error(`no thumbnail ${o.img}`);
  const html = fs.readFileSync(file, 'utf8');
  if (!html.includes('</body>')) throw new Error(`no </body> in ${file}`);
  fs.writeFileSync(file, html.replace('</head>', `${InfoSection.head(page)}  </head>`).replace('</body>', `${InfoSection.body(page, others, other, isScary, coverOf(pageLink([g, horror])))}  </body>`));
}

// sitemap: lastmod = date of the last git commit that touched the page's source (so it only moves when the page changes)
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
const urls = [
  ['/', ['site/index.html']],
  ...GAMES.map((g) => [`/${g}/`, [`games/${g}`]]),
  ...Object.entries(TWINS).map(([g, twin]) => [`/${twin}/`, [`games/${g}`]]),
  ...HORROR.map((g) => [`/${g}/horror/`, [`games/${g}`]]),
  ['/horror-games/', ['site/horror-games', 'site/pages.css']],
  ['/addictive-games/', ['site/addictive-games', 'site/pages.css']],
  ['/car-games/', ['site/car-games', 'site/pages.css']],
  ['/puzzle-games/', ['site/puzzle-games', 'site/pages.css']],
  ['/io-games/', ['site/io-games', 'site/pages.css']],
  ['/2-player-games/', ['site/2-player-games', 'site/pages.css']],
  ['/about/', ['site/about', 'site/pages.css']],
  ['/privacy/', ['site/privacy', 'site/pages.css']],
  ['/contact/', ['site/contact', 'site/pages.css']],
];
for (const [u] of urls) if (!fs.existsSync(path.join(OUT, u, 'index.html'))) throw new Error(`sitemap: no page for ${u}`);
fs.writeFileSync(
  path.join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([u, src]) => `  <url><loc>${SITE}${u}</loc><lastmod>${lastmod(...src)}</lastmod></url>`).join('\n')}
</urlset>
`,
);

// summary
const size = (p) => (fs.statSync(p).isDirectory() ? fs.readdirSync(p).reduce((s, f) => s + size(path.join(p, f)), 0) : fs.statSync(p).size);
console.log(`\n✔ site-dist ready (${(size(OUT) / 1024).toFixed(0)} KB total)`);
for (const e of fs.readdirSync(OUT)) console.log(`  ${e.padEnd(14)} ${(size(path.join(OUT, e)) / 1024).toFixed(1)} KB`);
