// Builds the itch.io upload of one game:
//   node scripts/build-itch.mjs <name>          name = tractor-haul-horror | midnight-wicket | basti-se-bhaago-horror | basti-se-bhaago-2 | she-moves-in-the-dark | the-witchs-list
//   → itch-dist/<name>/      the files, to test locally
//   → itch-dist/<name>.zip   upload this on itch.io (Kind of project: HTML)
//
// The game is built with vite's "itch" mode (the game itself adds what only the itch build has: a link to the
// site, Midnight Wicket's 4-over match, the first two levels of Basti Se Bhaago 2 and nights of She Moves in the Dark, The Witch's List up to the second theft). Its page becomes index.html at the zip root, without the site's text
// section, GA tag and SEO tags. itch.io serves the game from a sub-folder, so every path must be relative.
import { execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// page = the built page to ship, relative to the vite build folder
// env = for the build. files = folders that go along besides assets/, without what leaveOut matches (the other languages)
const BUILDS = {
  'tractor-haul-horror': { game: 'tractor-haul', title: 'Tractor Haul Horror', page: 'horror/index.html' },
  'midnight-wicket': { game: 'midnight-wicket', title: 'Midnight Wicket', page: 'index.html' },
  'basti-se-bhaago-horror': { game: 'basti-se-bhaago', title: 'Basti Se Bhaago: Haunted Village Escape', page: 'horror/index.html' },
  'basti-se-bhaago-2': {
    game: 'basti-se-bhaago-2', title: 'Basti Se Bhaago 2', page: 'index.html', env: { LANGUAGE: 'english' },
    files: ['models', 'sounds', 'textures', 'voices'],
    leaveOut: /^(textures\/es|textures\/(posters|news|keepsakes|car_papers)\.webp|voices\/[^/]+\.mp3)$/,
  },
  'she-moves-in-the-dark': {
    game: 'she-moves-in-the-dark', title: 'She Moves in the Dark', page: 'index.html',
    files: ['models', 'sounds'], leaveOut: /^models\/(kitchen|study|attic)(-props)?\.glb$/, // the rooms of Nights 3 to 5
  },
  'the-witchs-list': { game: 'the-witchs-list', title: "The Witch's List", page: 'index.html', files: ['models', 'music', 'pictures', 'sounds', 'voices'] },
};

const NAME = process.argv[2];
if (!BUILDS[NAME]) throw new Error(`usage: node scripts/build-itch.mjs <${Object.keys(BUILDS).join(' | ')}>`);
const { game, title, page, env = {}, files = [], leaveOut = null } = BUILDS[NAME];

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAME = path.join(ROOT, 'games', game);
const OUT = path.join(ROOT, 'itch-dist');
const BUILD = path.join(OUT, `vite-build-${NAME}`);
const DIR = path.join(OUT, NAME);
const ZIP = path.join(OUT, `${NAME}.zip`);

for (const p of [BUILD, DIR, ZIP]) fs.rmSync(p, { recursive: true, force: true }); // only this game's output
execSync(`npx vite build --mode itch --outDir "${BUILD}" --emptyOutDir`, { cwd: GAME, stdio: 'inherit', env: { ...process.env, ...env } });

const isWanted = (from) => !leaveOut?.test(path.relative(BUILD, from).replaceAll('\\', '/'));
for (const folder of ['assets', ...files]) fs.cpSync(path.join(BUILD, folder), path.join(DIR, folder), { recursive: true, filter: isWanted });
const html = fs
  .readFileSync(path.join(BUILD, page), 'utf8')
  .replace(/^\s*<(link rel="(canonical|icon)"|meta (property="og:|name="(twitter:|description))).*\r?\n/gm, '')
  .replace(/<title>.*<\/title>/, `<title>${title}</title>`)
  .replaceAll('"../assets/', '"./assets/');
if (!html.includes('data-theme="horror"')) throw new Error('the page is not the horror version');
if (/<(?!a )[^>]*(src|href)="(\/|\.\.|http)/.test(html)) throw new Error(`a path in index.html is not inside the zip:\n${html}`);
fs.writeFileSync(path.join(DIR, 'index.html'), html);
fs.rmSync(BUILD, { recursive: true });

// Windows' own tar writes zips; the tar of Git Bash does not
const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot, 'System32', 'tar.exe') : 'bsdtar';
execFileSync(tar, ['-a', '-cf', ZIP, '-C', DIR, 'index.html', 'assets', ...files]);
console.log(`\n✔ ${ZIP} (${(fs.statSync(ZIP).size / 1024).toFixed(0)} KB)`);
