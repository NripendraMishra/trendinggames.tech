// Which screen stops the game, and what it offers. Plain logic, no Three.js or DOM.
import { WORDS } from './words.js';

/**
 * state: the run's, or 'ending' and then 'ended'. isAsking: the player has stopped the game. title: the level's.
 * thing: { name, isFound }: what lies in this level, or null. isSecret: the ending is the secret one.
 * missing: [{ name, level }]: what has not been found. isLastHere: the levels after this one are played on our site (itch.js).
 * Returns null while the game goes on, or { kind, heading, text, hasFinds, hasVolume, choices: [{ does, level, label }] }. The first choice is the usual one.
 */
export function screenOf({ state, isAsking, title, thing, isSecret, missing, isLastHere = false }) {
  const words = WORDS.screens;
  const { choices } = words;
  const offer = (...does) => does.map((one) => ({ does: one, label: choices[one] }));
  const screen = { hasFinds: false, hasVolume: false, text: '' };
  if (state === 'ended' && isSecret) return { ...screen, kind: 'ended', heading: words.secret, text: words.secretMore, hasFinds: true, choices: offer('menu') };
  if (state === 'ended') {
    const fetches = missing.slice(0, 1).map(({ name, level }) => ({ does: 'level', level, label: choices.fetch(name, level) }));
    return { ...screen, kind: 'ended', heading: words.death, text: words.deathMore, hasFinds: true, choices: [...fetches, ...offer('menu')] };
  }
  if (state === 'finished') {
    const ofThing = !thing ? '' : thing.isFound ? words.found(thing.name) : words.leftBehind(thing.name);
    const done = { ...screen, kind: 'finished', heading: words.finished, text: `${words.finishedMore(title)} ${ofThing}`.trim(), hasFinds: true };
    if (isLastHere) return { ...done, text: `${done.text} ${WORDS.full.more}`, choices: [{ does: 'full', label: WORDS.full.play }, ...offer('replay', 'menu')] };
    return { ...done, choices: offer('next', 'replay', 'menu') };
  }
  if (words.lost[state]) return { ...screen, kind: 'lost', heading: words.lost[state], text: words.lostMore[state], choices: offer('back', 'again', 'menu') };
  if (!isAsking) return null;
  return { ...screen, kind: 'paused', heading: words.paused, text: title, hasVolume: true, choices: state === 'ending' ? [{ does: 'resume', label: choices.watch }, ...offer('menu')] : offer('resume', 'again', 'menu') };
}
