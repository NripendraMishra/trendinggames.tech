// "More Games" link to trendinggames.tech. Only in the itch.io build (vite build --mode itch, see scripts/build-itch.mjs);
// on our own site the page itself already links to the other games.
const URL = 'https://trendinggames.tech/?utm_source=itch&utm_medium=game&utm_campaign=tractor-haul-horror';

export const MORE_GAMES = import.meta.env.MODE === 'itch';

/** The button to add to a screen's list: [] when this build has no link. */
export const moreGamesButton = MORE_GAMES ? [{ label: 'More Games', action: 'more' }] : [];

// Canvas buttons run on pointerdown, but browsers only let a touch open a new tab from the click that follows it.
let pending = false;
if (MORE_GAMES) {
  addEventListener('pointerdown', () => (pending = false), true); // a press that never became a click is forgotten
  addEventListener('click', () => {
    if (pending) window.open(URL, '_blank', 'noopener');
    pending = false;
  });
}

/** Call from the button's pointerdown: the site opens in a new tab on the click that follows. */
export function openMoreGames() {
  pending = true;
}
