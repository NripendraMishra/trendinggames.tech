// The itch.io build (vite build --mode itch, see scripts/build-itch.mjs): a 4-over match, and buttons on the title
// and result screens that open our site in a new tab: the full 10-over game, and the 2 Player online mode (not on
// itch, design). On our own site there is none of this.
import { FORMATS } from './match.js';

export const IS_ITCH = import.meta.env.MODE === 'itch';

/** The match this build plays. */
export const FORMAT = IS_ITCH ? FORMATS.short : FORMATS.full;

const SITE_URL = 'https://trendinggames.tech/midnight-wicket/';
const FULL_GAME_URL = `${SITE_URL}?utm_source=itch&utm_medium=game&utm_campaign=midnight-wicket`;
const TWO_PLAYER_URL = `${SITE_URL}?play=2p&utm_source=itch&utm_medium=game&utm_campaign=midnight-wicket-2p`;

// Canvas buttons run on pointerdown, but browsers only let a touch open a new tab from the click that follows it.
let pendingUrl = null;
if (IS_ITCH) {
  addEventListener('pointerdown', () => (pendingUrl = null), true); // a press that never became a click is forgotten
  addEventListener('click', () => {
    if (pendingUrl) window.open(pendingUrl, '_blank', 'noopener');
    pendingUrl = null;
  });
}

/** Call from the button's pointerdown: the site opens in a new tab on the click that follows. */
export function openFullGame() {
  pendingUrl = FULL_GAME_URL;
}

/** The same for the 2 Player button: the site opens straight on the 2 Player menu. */
export function openTwoPlayer() {
  pendingUrl = TWO_PLAYER_URL;
}
