// Builds the GamePix upload of Tractor Haul Horror:
//   node scripts/build-gamepix.mjs
//   → gamepix-dist/tractor-haul-horror/      the files, to test locally
//   → gamepix-dist/tractor-haul-horror.zip   upload this on my.gamepix.com
//
// GamePix rules (https://partners.gamepix.com/guidelines/submission): no outside links, analytics or religious
// symbols, every path relative, and ads only through their SDK. The game's "gamepix" mode handles the game side
// (games/tractor-haul/src/portal.js); this script makes the page: no SEO tags, the SDK loaded before the game.
import { execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const NAME = 'tractor-haul-horror';
const TITLE = 'Tractor Haul Horror';
const SDK = 'https://integration.gamepix.com/sdk/v3/gamepix.sdk.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'gamepix-dist');
const BUILD = path.join(OUT, `vite-build-${NAME}`);
const DIR = path.join(OUT, NAME);
const ZIP = path.join(OUT, `${NAME}.zip`);

for (const p of [BUILD, DIR, ZIP]) fs.rmSync(p, { recursive: true, force: true }); // only this game's output
execSync(`npx vite build --mode gamepix --outDir "${BUILD}" --emptyOutDir`, {
  cwd: path.join(ROOT, 'games', 'tractor-haul'),
  stdio: 'inherit',
});

fs.cpSync(path.join(BUILD, 'assets'), path.join(DIR, 'assets'), { recursive: true });
const html = fs
  .readFileSync(path.join(BUILD, 'horror', 'index.html'), 'utf8')
  .replace(/^\s*<(link rel="(canonical|icon)"|meta (property="og:|name="(twitter:|description))).*\r?\n/gm, '')
  .replace(/<title>.*<\/title>/, `<title>${TITLE}</title>`)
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
  check(!/https?:\/\/|gtag/.test(fs.readFileSync(path.join(DIR, 'assets', file), 'utf8')), `outside link or analytics in ${file}`);
fs.writeFileSync(path.join(DIR, 'index.html'), html);
fs.rmSync(BUILD, { recursive: true });

// Windows' own tar writes zips; the tar of Git Bash does not
const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot, 'System32', 'tar.exe') : 'bsdtar';
execFileSync(tar, ['-a', '-cf', ZIP, '-C', DIR, 'index.html', 'assets']);
console.log(`\n✔ ${ZIP} (${(fs.statSync(ZIP).size / 1024).toFixed(0)} KB)`);
