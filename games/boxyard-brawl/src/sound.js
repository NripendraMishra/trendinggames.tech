// The game's sound as one thing: it starts with the first key or click (browsers allow none before) and falls silent
// while the page is hidden. Everything is made by code; there are no sound files.
import { createCarSounds } from './car-sounds.js';
import { createFightSounds } from './fight-sounds.js';
import { createMatchSounds } from './match-sounds.js';
import { createMixer } from './mixer.js';
import { createMusic } from './music.js';
import { createSynth } from './synth.js';

const RUSH_FROM = 30; // seconds left

/** The parts of the sound on a given context; a check can hand in one that records. */
export function buildSound(context, match, player) {
  const mixer = createMixer(context);
  const synth = createSynth(context);
  const music = createMusic(mixer, synth);
  const fight = createFightSounds(mixer, synth, player);
  const cars = createCarSounds(mixer, synth, player);
  const signals = createMatchSounds(mixer, synth, match, player);
  const { fighters } = match.world;
  music.start();
  return {
    context, setLevels: mixer.setLevels, restart: music.start,
    sample() { synth.tone(mixer.channels.cues, { wave: 'triangle', from: 784, time: 0.2, volume: 0.45 }); },
    warn() { synth.tone(mixer.channels.cues, { wave: 'square', from: 1150, time: 0.06, volume: 0.16 }); },
    notice(worldEvents, matchEvents) {
      fight.notice(worldEvents, fighters);
      cars.notice(fighters);
      signals.notice(matchEvents);
      if (matchEvents.some(({ phase }) => phase === 'running')) music.start(); // the tune begins on GO
      if (matchEvents.some(({ phase }) => phase === 'over')) music.stop();
    },
    /** isMatch: false while the bots only fight behind the menu, to the whole tune. */
    step(camera, isMatch) {
      mixer.listenFrom(camera);
      cars.step(fighters);
      const isRush = match.phase === 'sudden' || (match.phase === 'running' && match.time < RUSH_FROM);
      music.step({ isFull: !isMatch || match.phase !== 'countdown', isRush: isMatch && isRush });
    },
  };
}

/** levels: see setLevels() in mixer.js. */
export function createSound(match, player, levels) {
  let sound = null; // until the first key or click

  function wake() {
    if (sound) {
      if (sound.context.state === 'suspended' && !document.hidden) sound.context.resume();
      return;
    }
    sound = buildSound(new AudioContext(), match, player);
    sound.setLevels(levels);
  }
  addEventListener('pointerdown', wake);
  addEventListener('pointerup', wake); // iPhones allow sound only once the finger lifts
  addEventListener('keydown', wake);
  document.addEventListener('visibilitychange', () => {
    if (sound) document.hidden ? sound.context.suspend() : sound.context.resume();
  });

  return {
    setLevels(newLevels) {
      levels = newLevels;
      sound?.setLevels(levels);
    },
    /** One short note, to hear how loud the sounds are. */
    sample() { sound?.sample(); },
    /** One beep: a rocket is coming. */
    warn() { sound?.warn(); },
    /** After every simulation step of a match. */
    notice(worldEvents, matchEvents) { sound?.notice(worldEvents, matchEvents); },
    /** Each frame; camera: where the player hears from. */
    step(camera, isMatch) { sound?.step(camera, isMatch); },
    /** The tune from its beginning. */
    restart() { sound?.restart(); },
  };
}
