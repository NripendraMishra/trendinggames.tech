import { defineConfig } from 'vite';
import { LANGUAGES, WORDS } from './src/words.js';

const toRoot = WORDS.folder ? '../' : './'; // from this language's page to the Hindi one, which has the models, sounds and pictures of all

const links = {
  languages: Object.values(LANGUAGES).map(({ folder, page }) => `<a href="${toRoot}${folder}"${folder === WORDS.folder ? ' aria-current="page"' : ''}>${page.name}</a>`).join(''),
};

/** Writes the game's words into index.html, where it says {{menu.back}} and the like: they are there before the game has loaded. */
const fillWords = {
  name: 'fill-words',
  transformIndexHtml: (html) => html.replace(/\{\{([\w.]+)\}\}/g, (place, path) => {
    const words = path.split('.').reduce((part, key) => part?.[key], { ...WORDS, links });
    if (typeof words !== 'string') throw new Error(`index.html asks for ${place}: no such words`);
    return words;
  }),
};

// Relative base so the build works at any path (own site sub-folder or a portal iframe).
// esnext: main.js waits for its models with a top-level await.
// One language at a time: npm run build (build.mjs) makes them all.
export default defineConfig(({ command }) => ({
  base: './',
  publicDir: command === 'build' && WORDS.folder ? false : 'public',
  build: { target: 'esnext', outDir: `dist/${WORDS.folder}` },
  plugins: [fillWords],
  define: {
    'process.env.LANGUAGE': JSON.stringify(process.env.LANGUAGE ?? 'hindi'),
    'process.env.ASSETS': JSON.stringify(command === 'build' ? toRoot : './'), // the dev server has them beside every page
  },
}));
