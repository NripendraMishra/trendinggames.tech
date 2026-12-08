// The itch.io build (vite build --mode itch, see scripts/build-itch.mjs): a 4-over match, and a button on the title
// and result screens that opens the full 10-over game on our site in a new tab. On our own site there is neither.
import { FORMATS } from './match.js';

export const IS_ITCH = import.meta.env.MODE === 'itch';

/** The match this build plays. */
export const FORMAT = IS_ITCH ? FORMATS.short : FORMATS.full;

const FULL_GAME_URL = 'https://trendinggames.tech/midnight-wicket/?utm_source=itch&utm_medium=game&utm_campaign=midnight-wicket';

// Canvas buttons run on pointerdown, but browsers only let a touch open a new tab from the click that follows it.
let isPending = false;
if (IS_ITCH) {
  addEventListener('pointerdown', () => (isPending = false), true); // a press that never became a click is forgotten
  addEventListener('click', () => {
    if (isPending) window.open(FULL_GAME_URL, '_blank', 'noopener');
    isPending = false;
  });
}

/** Call from the button's pointerdown: the site opens in a new tab on the click that follows. */
export function openFullGame() {
  isPending = true;
}
