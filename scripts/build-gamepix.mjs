// Builds the GamePix upload of one game:
//   node scripts/build-gamepix.mjs <name>       name = tractor-haul-horror | she-moves-in-the-dark | the-witchs-list
//   → gamepix-dist/<name>/      the files, to test locally
//   → gamepix-dist/<name>.zip   upload this on my.gamepix.com
//
// GamePix rules (https://partners.gamepix.com/guidelines/submission): no outside links, analytics or religious
// symbols, every path relative, and ads only through their SDK. The game's "gamepix" mode handles the game side
// (its src/portal.js); this script makes the page: no SEO tags, the SDK loaded before the game.
import { execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// page = the built page to ship, relative to the vite build folder. files = folders that go along besides assets/
// instead = files that only GamePix gets, from the game's own folder
const BUILDS = {
  'tractor-haul-horror': { game: 'tractor-haul', title: 'Tractor Haul Horror', page: 'horror/index.html' },
  'she-moves-in-the-dark': {
    game: 'she-moves-in-the-dark', title: 'She Moves in the Dark', page: 'index.html', files: ['models', 'sounds'],
    instead: { 'sounds/morning.mp3': 'gamepix/morning.mp3' }, // without the temple bell
  },
  'the-witchs-list': { game: 'the-witchs-list', title: "The Witch's List", page: 'index.html', files: ['models', 'music', 'pictures', 'sounds', 'voices'] },
};
const NAME = process.argv[2];
if (!BUILDS[NAME]) throw new Error(`usage: node scripts/build-gamepix.mjs <${Object.keys(BUILDS).join(' | ')}>`);
const { game, title, page, files = [], instead = {} } = BUILDS[NAME];
const SDK = 'https://integration.gamepix.com/sdk/v3/gamepix.sdk.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAME = path.join(ROOT, 'games', game);
const OUT = path.join(ROOT, 'gamepix-dist');
const BUILD = path.join(OUT, `vite-build-${NAME}`);
const DIR = path.join(OUT, NAME);
const ZIP = path.join(OUT, `${NAME}.zip`);

for (const p of [BUILD, DIR, ZIP]) fs.rmSync(p, { recursive: true, force: true }); // only this game's output
execSync(`npx vite build --mode gamepix --outDir "${BUILD}" --emptyOutDir`, {
  cwd: GAME,
  stdio: 'inherit',
});

for (const folder of ['assets', ...files]) fs.cpSync(path.join(BUILD, folder), path.join(DIR, folder), { recursive: true });
for (const [to, from] of Object.entries(instead)) fs.copyFileSync(path.join(GAME, from), path.join(DIR, to));
const html = fs
  .readFileSync(path.join(BUILD, page), 'utf8')
  .replace(/^\s*<(link rel="(canonical|icon)"|meta (property="og:|name="(twitter:|description))).*\r?\n/gm, '')
  .replace(/<title>.*<\/title>/, `<title>${title}</title>`)
  .replace('initial-scale=1,', 'initial-scale=1, maximum-scale=1, user-scalable=no,')
  .replaceAll('"../assets/', '"./assets/')
  .replace(
    /(<meta charset[^>]*>)/,
    `$1\n    <script>window.GamePixConfig = { lifecycle: 'manual' };</script>\n    <script src="${SDK}"></script>`,
  );

const check = (ok, message) => {
  if (!ok) throw new Error(`${message}\n${html}`);
};
check(html.includes('data-theme="horror"'), 'the page is not the horror version');
check(html.includes('user-scalable=no'), 'the viewport tag was not changed');
check(html.includes(SDK), 'the SDK tag was not added');
check(!/(src|href)="(\/|\.\.|http)/.test(html.replace(SDK, '')), 'a path in index.html is not inside the zip');
for (const file of fs.readdirSync(path.join(DIR, 'assets')))
  check(!/https?:\/\/(?!www\.w3\.org\/)|gtag/.test(fs.readFileSync(path.join(DIR, 'assets', file), 'utf8')), `outside link or analytics in ${file}`); // w3.org: the name of a kind of element, not a link
fs.writeFileSync(path.join(DIR, 'index.html'), html);
fs.rmSync(BUILD, { recursive: true });

// Windows' own tar writes zips; the tar of Git Bash does not
const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot, 'System32', 'tar.exe') : 'bsdtar';
execFileSync(tar, ['-a', '-cf', ZIP, '-C', DIR, 'index.html', 'assets', ...files]);
console.log(`\n✔ ${ZIP} (${(fs.statSync(ZIP).size / 1024).toFixed(0)} KB)`);
