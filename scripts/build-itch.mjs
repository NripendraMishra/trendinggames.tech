// Builds the itch.io upload of Tractor Haul Horror:
//   node scripts/build-itch.mjs
//   → itch-dist/tractor-haul-horror/      the files, to test locally
//   → itch-dist/tractor-haul-horror.zip   upload this on itch.io (Kind of project: HTML)
//
// The horror page becomes index.html at the zip root, without the site's text section, GA tag and SEO tags.
// itch.io serves the game from a sub-folder, so every path must be relative.
import { execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAME = path.join(ROOT, 'games', 'tractor-haul');
const NAME = 'tractor-haul-horror';
const TITLE = 'Tractor Haul Horror';
const OUT = path.join(ROOT, 'itch-dist');
const BUILD = path.join(OUT, 'vite-build');
const DIR = path.join(OUT, NAME);
const ZIP = path.join(OUT, `${NAME}.zip`);

fs.rmSync(OUT, { recursive: true, force: true });
execSync(`npx vite build --mode itch --outDir "${BUILD}" --emptyOutDir`, { cwd: GAME, stdio: 'inherit' });

fs.cpSync(path.join(BUILD, 'assets'), path.join(DIR, 'assets'), { recursive: true });
const html = fs
  .readFileSync(path.join(BUILD, 'horror', 'index.html'), 'utf8')
  .replace(/^\s*<(link rel="(canonical|icon)"|meta (property="og:|name="(twitter:|description))).*\r?\n/gm, '')
  .replace(/<title>.*<\/title>/, `<title>${TITLE}</title>`)
  .replaceAll('"../assets/', '"./assets/');
if (!html.includes('data-theme="horror"')) throw new Error('the page is not the horror version');
if (/(src|href)="(\/|\.\.|http)/.test(html)) throw new Error(`a path in index.html is not inside the zip:\n${html}`);
fs.writeFileSync(path.join(DIR, 'index.html'), html);
fs.rmSync(BUILD, { recursive: true });

// Windows' own tar writes zips; the tar of Git Bash does not
const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot, 'System32', 'tar.exe') : 'bsdtar';
execFileSync(tar, ['-a', '-cf', ZIP, '-C', DIR, 'index.html', 'assets']);
console.log(`\n✔ ${ZIP} (${(fs.statSync(ZIP).size / 1024).toFixed(0)} KB)`);
