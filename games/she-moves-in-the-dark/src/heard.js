// What is heard during a night, and when. Nothing is played here (sounds.js does that), and nothing is drawn.
import { MISTAKES } from './night.js';

/** They say nothing about what has changed. */
export const EMPTY_NOISES = ['steps-above', 'scratching', 'window'];
const HERS = ['her-breath-outside', 'her-steps', 'her-dress', 'her-breath-near'];
const HAPPENINGS = ['power-out', 'power-back', 'right', 'wrong', 'hurry', 'heart', 'morning', 'scream', 'lost'];
// Own noise or an empty one: a change is not always heard, and a cut without one is never silent. So no noise gives the answer
// away by itself: one still has to look.
const TELLING = 0.75; // of the changes make their own noise
const MISLEADING = 0.5; // of the cuts without a change make the noise of something that has not changed
const HURRY = 5; // the last seconds to find it
const HEART = [null, { every: 1.05, loudness: 0.55 }, { every: 0.8, loudness: 0.75 }, { every: 0.62, loudness: 0.9 }]; // by mistakes; every: seconds
const HEART_WAITS = 1.4; // seconds after a mistake

const pick = (list, random) => list[Math.floor(random() * list.length)];

/** The names of all the sounds of a night in this room: what has to be brought before it. */
export function soundsOf(room) {
  return [...new Set(['night', 'hum', room.air, ...room.changes.map(({ noise }) => noise), ...EMPTY_NOISES, ...HERS, ...HAPPENINGS])];
}

/**
 * night, power: those of the game, room: where it is played, search: seconds to find what changed.
 * Returns { step(dt), air(power) }. step, once after every step of the night: the sounds that begin now, [{ name, after:
 * seconds from now, loudness: times its usual one, where: the thing it comes from, 'her', or nothing for all around }].
 * air: how loud each of the sounds is that go on all the time.
 */
export function createHearing({ night, power, room, search, random = Math.random }) {
  const untouched = new Set(room.changes);
  let before = { phase: night.phase, isDark: false, mistakes: 0, left: Infinity };
  let toNextBeat = 0; // seconds
  let isSilent = false; // she is coming in: everything holds its breath
  let cues = [];

  const add = (name, after = 0, loudness = 1, where = null) => cues.push({ name, after, loudness, where });

  function noiseInTheDark() {
    const { change } = night;
    untouched.delete(change);
    const heard = change ? random() < TELLING && change : random() < MISLEADING && pick([...untouched], random);
    if (heard) add(heard.noise, 0.35, 1, heard.things[0]);
    else add(pick(EMPTY_NOISES, random), 0.35);
  }

  function darkBegins(hasComeNearer) {
    if (isSilent) return; // the last dark: nothing before the scream
    if (night.mistakes === MISTAKES) {
      isSilent = true;
      add('her-dress', 1, 0.7);
      add('her-breath-near', 3, 1.3);
      return;
    }
    noiseInTheDark();
    if (!hasComeNearer) return;
    if (night.mistakes === 1) add('her-breath-outside', 1.6, 1.2, 'her');
    else add('her-steps', 1.4, 0.9, 'her');
  }

  function phaseBegins() {
    if (night.phase === 'cut') add('power-out', 0.34); // as the lamp stutters: power.js
    if (night.phase === 'failing') add('power-out', 0.34, 0.6);
    if (night.phase === 'scream') add('scream');
    if (night.phase === 'answer') add(night.verdict === 'right' ? 'right' : 'wrong');
    if (night.phase === 'won') add('morning');
    if (night.phase === 'lost') add('lost');
  }

  function beat(dt) {
    if (night.mistakes > before.mistakes) toNextBeat = HEART_WAITS;
    const heart = HEART[night.mistakes];
    if (!heart || isSilent || isOver()) return;
    toNextBeat -= dt;
    if (toNextBeat > 0) return;
    add('heart', 0, heart.loudness);
    toNextBeat += heart.every;
  }

  const isOver = () => night.phase === 'won' || night.phase === 'lost';
  let mistakesInTheDark = 0; // when it was dark the last time

  function step(dt) {
    cues = [];
    const left = night.phase === 'search' ? night.searchLeft * search : Infinity;
    if (night.phase !== before.phase) phaseBegins();
    if (power.isDark && !before.isDark) {
      darkBegins(night.mistakes > mistakesInTheDark);
      mistakesInTheDark = night.mistakes;
    }
    if (!power.isDark && before.isDark && !isSilent) add('power-back', 0.42, 0.8);
    if (left > 0 && left <= HURRY && Math.ceil(left) < Math.ceil(before.left)) add('hurry');
    beat(dt);
    before = { phase: night.phase, isDark: power.isDark, mistakes: night.mistakes, left };
    return cues;
  }

  /** The bulb hums as brightly as it burns. */
  function air() {
    const rest = isSilent || isOver() ? 0 : 1;
    return { night: rest, [room.air]: rest, hum: rest * power.brightness };
  }

  return { step, air };
}
