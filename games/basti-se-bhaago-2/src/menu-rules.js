// What the menu offers, from how far the player has come. Plain logic, no Three.js or DOM.
import { findsOf } from './hunt.js';
import { WORDS } from './words.js';

/**
 * open: the highest level that may be played. has(kind): is this thing of Naina's found.
 * played: how many of the levels this build has, see itch.js.
 * Returns { hasBegun, next: the level that the main button starts, finds: [{ name, isFound }], tally: how many of them in words, levels: [{ number, name, isOpen, isElsewhere, thing, isFound }] }.
 * thing: what lies in that level, '' where nothing does.
 */
export function menuOf(levels, open, has, played = levels.length) {
  const finds = findsOf(has);
  return {
    hasBegun: open > 1 || finds.some(({ isFound }) => isFound),
    next: open,
    finds,
    tally: WORDS.menu.tally(finds.filter(({ isFound }) => isFound).length, finds.length),
    levels: levels.map(({ name, keepsake }, i) => ({
      number: i + 1, name, isOpen: i < open, isElsewhere: i >= played, thing: keepsake ? WORDS.things[keepsake.kind] : '', isFound: !!keepsake && has(keepsake.kind),
    })),
  };
}
