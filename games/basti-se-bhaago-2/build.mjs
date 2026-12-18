// Builds the game in every language: dist/ (Hindi, with the models, sounds and pictures of all), dist/en/, dist/es/.
import { execSync } from 'node:child_process';
import { LANGUAGES } from './src/words.js';

const hindiFirst = Object.keys(LANGUAGES).sort((a, b) => LANGUAGES[a].folder.length - LANGUAGES[b].folder.length); // its build empties dist/
for (const language of hindiFirst) execSync('npx vite build', { stdio: 'inherit', env: { ...process.env, LANGUAGE: language } });
