// The itch.io build (vite build --mode itch, see scripts/build-itch.mjs): the first levels only, and links that open the whole
// game on our site in a new tab. On our own site there is none of this. Plain values: vite.config.js and the checks read them too.
export const IS_ITCH = process.env.EDITION === 'itch';
export const ITCH_LEVELS = 2; // how many of the levels are played there
export const FULL_GAME_URL = 'https://trendinggames.tech/basti-se-bhaago-2/en/?utm_source=itch&utm_medium=game&utm_campaign=basti-se-bhaago-2';
