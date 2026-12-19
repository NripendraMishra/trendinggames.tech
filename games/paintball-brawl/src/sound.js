// The game's sound as one thing: it starts with the first key or click (browsers allow none before) and falls silent
// while the page is hidden. Everything is made by code; there are no sound files.
import { createFightSounds } from './fight-sounds.js';
import { createMixer } from './mixer.js';
import { createMusic } from './music.js';
import { createSynth } from './synth.js';

const RUSH_FROM = 30; // seconds left
const COUNT_FROM = 10;

/** The last seconds and the end of a round. */
function createRoundSounds({ channels: { cues } }, { tone }) {
  const run = (notes, gap, time) => notes.forEach((from, i) => tone(cues, { wave: 'triangle', from, time, volume: 0.42, after: i * gap }));
  const chord = (notes, after) => { for (const from of notes) tone(cues, { wave: 'triangle', from, time: 1.5, volume: 0.22, after }); };
  let lastSecond = null; // the one that beeped last

  const endings = {
    won() {
      run([587, 740, 880, 1175, 880, 1175], 0.13, 0.45);
      chord([587, 740, 880, 1175], 0.85);
    },
    joined() {
      run([587, 740, 880], 0.15, 0.4);
      chord([440, 587, 740], 0.5);
    },
    lost() {
      run([440, 415, 392, 330], 0.24, 0.5);
      chord([165, 247], 0.96);
    },
    draw: () => run([587, 587, 587], 0.2, 0.3),
  };

  return {
    count(timeLeft) {
      const second = timeLeft > 0 && timeLeft <= COUNT_FROM ? Math.ceil(timeLeft) : null;
      if (second !== null && second !== lastSecond) tone(cues, { wave: 'square', from: second <= 3 ? 880 : 660, time: 0.08, volume: 0.16 });
      lastSecond = second;
    },
    end: (outcome) => endings[outcome](),
  };
}

/** The parts of the sound on a given context; a check can hand in one that records. */
export function buildSound(context) {
  const mixer = createMixer(context);
  const synth = createSynth(context);
  const music = createMusic(mixer, synth);
  const fight = createFightSounds(mixer, synth);
  const signals = createRoundSounds(mixer, synth);
  return {
    context,
    setState: mixer.setState,
    start: music.start,
    end(outcome) {
      music.stop();
      signals.end(outcome);
    },
    notice(events, players, playersBefore, player, timeLeft) {
      fight.notice(events, players, playersBefore, player);
      signals.count(timeLeft);
    },
    step(camera, timeLeft) {
      mixer.listenFrom(camera);
      music.step(timeLeft < RUSH_FROM);
    },
  };
}

/** state: { isMuted, isPaused } */
export function createSound(state) {
  let sound = null; // until the first key or click

  function wake() {
    if (sound) {
      if (sound.context.state === 'suspended' && !document.hidden) sound.context.resume();
      return;
    }
    sound = buildSound(new AudioContext());
    sound.setState(state);
    sound.start();
  }
  for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, wake); // iPhones allow sound only once the finger lifts
  document.addEventListener('visibilitychange', () => {
    if (sound) document.hidden ? sound.context.suspend() : sound.context.resume();
  });

  return {
    setState(change) {
      state = { ...state, ...change };
      sound?.setState(state);
    },
    /** A new round: the tune from its beginning. */
    start() { sound?.start(); },
    /** outcome: what judge in round.js says. */
    end(outcome) { sound?.end(outcome); },
    /** After every simulation step. */
    notice(...happened) { sound?.notice(...happened); },
    /** Each frame; camera: where the player hears from. */
    step(camera, timeLeft) { sound?.step(camera, timeLeft); },
  };
}
