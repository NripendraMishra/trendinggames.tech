// Builds the whole website into site-dist/ — upload the CONTENTS of that folder to the web root.
//   node scripts/build-site.mjs
//
// site-dist/
//   index.html, favicon.svg, robots.txt, sitemap.xml, img/   ← from site/ (+ generated sitemap)
//   kart-clash/                                              ← games/kart-clash build (+ horror/ version)
//   pumpkin-patch-merge/                                     ← games/pumpkin-patch-merge build (+ horror/ version)
//   sand-pour/                                               ← games/sand-pour build (+ horror/ version)
//   tractor-haul/                                            ← games/tractor-haul build (+ horror/ version)
//   trap-temple/                                             ← games/trap-temple build
//   rickshaw-jam/                                            ← games/rickshaw-jam build
// The Google Analytics tag is added to every page here (not in the sources, so local dev sends no hits).
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'site-dist');
const SITE = 'https://trendinggames.tech';
const GA_ID = 'G-KPQRKT2K0Z'; // same GA4 property as the old site
const GAMES = ['kart-clash', 'pumpkin-patch-merge', 'sand-pour', 'spice-belt', 'tractor-haul', 'trap-temple', 'rickshaw-jam'];
// horror versions: a second page inside the game's own build
const HORROR = ['kart-clash', 'pumpkin-patch-merge', 'sand-pour', 'tractor-haul'];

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

// sitemap
const d = new Date();
const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; // local date
const urls = ['/', ...GAMES.map((g) => `/${g}/`), ...HORROR.map((g) => `/${g}/horror/`)];
for (const g of HORROR) if (!fs.existsSync(path.join(OUT, g, 'horror', 'index.html'))) throw new Error(`no horror page in ${g}`);
fs.writeFileSync(
  path.join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`,
);

// summary
const size = (p) => (fs.statSync(p).isDirectory() ? fs.readdirSync(p).reduce((s, f) => s + size(path.join(p, f)), 0) : fs.statSync(p).size);
console.log(`\n✔ site-dist ready (${(size(OUT) / 1024).toFixed(0)} KB total)`);
for (const e of fs.readdirSync(OUT)) console.log(`  ${e.padEnd(14)} ${(size(path.join(OUT, e)) / 1024).toFixed(1)} KB`);
