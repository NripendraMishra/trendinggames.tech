// The game's sound as one thing: it starts with the first key or click (browsers allow none before), M turns it off
// and on, and it falls silent while the page is hidden. Everything is made by code; there are no sound files.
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
  if (match.phase !== 'over') music.start();
  return {
    context, setMuted: mixer.setMuted, restart: music.start,
    notice(worldEvents, matchEvents) {
      fight.notice(worldEvents, fighters);
      cars.notice(fighters);
      signals.notice(matchEvents);
      if (matchEvents.some(({ phase }) => phase === 'running')) music.start(); // the tune begins on GO
      if (matchEvents.some(({ phase }) => phase === 'over')) music.stop();
    },
    step(camera) {
      mixer.listenFrom(camera);
      cars.step(fighters);
      const isRush = match.phase === 'sudden' || (match.phase === 'running' && match.time < RUSH_FROM);
      music.step({ isFull: match.phase !== 'countdown', isRush });
    },
  };
}

export function createSound(match, player) {
  let sound = null; // until the first key or click
  let isMuted = false;

  function wake() {
    if (sound) {
      if (sound.context.state === 'suspended' && !document.hidden) sound.context.resume();
      return;
    }
    sound = buildSound(new AudioContext(), match, player);
    sound.setMuted(isMuted);
  }
  addEventListener('pointerdown', wake);
  addEventListener('keydown', ({ code, repeat }) => {
    wake();
    if (code !== 'KeyM' || repeat) return;
    isMuted = !isMuted;
    sound.setMuted(isMuted);
  });
  document.addEventListener('visibilitychange', () => {
    if (sound) document.hidden ? sound.context.suspend() : sound.context.resume();
  });

  return {
    /** After every simulation step. */
    notice(worldEvents, matchEvents) { sound?.notice(worldEvents, matchEvents); },
    /** Each frame; camera: where the player hears from. */
    step(camera) { sound?.step(camera); },
    restart() { sound?.restart(); },
  };
}
