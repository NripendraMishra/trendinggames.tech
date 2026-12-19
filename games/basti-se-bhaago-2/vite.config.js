import { defineConfig } from 'vite';
import { LANGUAGES, WORDS } from './src/words.js';
import { LEVELS } from './src/courses/index.js';
import { ITCH_LEVELS, FULL_GAME_URL } from './src/itch.js';

const toRoot = WORDS.folder ? '../' : './'; // from this language's page to the Hindi one, which has the models, sounds and pictures of all

const languages = Object.values(LANGUAGES).map(({ folder, page }) => `<a href="${toRoot}${folder}"${folder === WORDS.folder ? ' aria-current="page"' : ''}>${page.name}</a>`).join('');
const fullGame = `<span>${WORDS.full.part(ITCH_LEVELS, LEVELS.length)}</span><a href="${FULL_GAME_URL.replaceAll('&', '&amp;')}" target="_blank" rel="noopener">${WORDS.full.play}</a>`;

/** Writes the game's words into index.html, where it says {{menu.back}} and the like: they are there before the game has loaded. */
const fillWords = (links) => ({
  name: 'fill-words',
  transformIndexHtml: (html) => html.replace(/\{\{([\w.]+)\}\}/g, (place, path) => {
    const words = path.split('.').reduce((part, key) => part?.[key], { ...WORDS, links });
    if (typeof words !== 'string') throw new Error(`index.html asks for ${place}: no such words`);
    return words;
  }),
});

// Relative base so the build works at any path (own site sub-folder or a portal iframe).
// esnext: main.js waits for its models with a top-level await.
// One language at a time: npm run build (build.mjs) makes them all. --mode itch: one language alone, with everything beside its page.
export default defineConfig(({ command, mode }) => ({
  base: './',
  publicDir: command === 'build' && mode !== 'itch' && WORDS.folder ? false : 'public',
  build: { target: 'esnext', outDir: `dist/${WORDS.folder}` },
  plugins: [fillWords({ languages: mode === 'itch' ? fullGame : languages })],
  define: {
    'process.env.LANGUAGE': JSON.stringify(process.env.LANGUAGE ?? 'hindi'),
    'process.env.EDITION': JSON.stringify(mode === 'itch' ? 'itch' : 'site'),
    'process.env.ASSETS': JSON.stringify(command === 'build' && mode !== 'itch' ? toRoot : './'), // the dev server has them beside every page
  },
}));
