// The itch.io build (vite build --mode itch, see scripts/build-itch.mjs): a "More games" link on the screens that
// opens our site in a new tab. On our own site there is none of this.
export const IS_ITCH = import.meta.env.MODE === 'itch';

export const MORE_GAMES_URL = 'https://trendinggames.tech/?utm_source=itch&utm_medium=game&utm_campaign=basti-se-bhaago-horror';
