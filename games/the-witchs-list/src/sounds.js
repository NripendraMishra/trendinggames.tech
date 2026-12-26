// All that is heard, put together: the house (place-sounds.js), hands and feet (foley.js), the mistress (her-sounds.js), what is said (voices.js), the music (score.js, and card-music.js while nobody plays), and here the candle and the scenes with the witch.
import { SOURCES } from './ambience.js';
import { createCardMusic } from './card-music.js';
import { createFoley, FOLEY } from './foley.js';
import { createHerSounds } from './her-sounds.js';
import { createPlaceSounds, ENDLESS } from './place-sounds.js';
import { createScore, MUSIC } from './score.js';
import { createOutlet, createStudio } from './studio.js';
import { NOISES } from './unease.js';
import { createVoices, VOICES } from './voices.js';

/** Name to file. */
const FILES = {
  dress: 'sounds/her-dress', breath: 'sounds/her-breath-near', heart: 'sounds/heart', scream: 'sounds/scream', laugh: 'sounds/witch-laugh',
  ...Object.fromEntries([...FOLEY, ...ENDLESS, ...Object.values(NOISES).flat()].map((name) => [name, `sounds/${name}`])),
  ...Object.fromEntries(VOICES.map((name) => [name, `voices/${name}`])),
  ...Object.fromEntries(MUSIC.map((name) => [name, `music/${name}`])),
};
const RATE = 44100; // of all files
const LOUD = { sample: 1, strike: 0.5, flare: 0.22, blow: 0.4, gust: 0.7, sizzle: 0.12, metal: 0.11, wood: 0.35, slam: 2.2, mainDoor: 0.5, laugh: 0.9, bite: 0.8, near: 0.45, passes: 0.8, burns: 0.9, takes: 0.75 };
const LAUGH = { far: 0.13, dull: [700, 9000], deep: 0.86, stops: 0.12 }; // from far away: how loud, beside right here; dull: hertz, far and here; stops: seconds, when she speaks

/** Returns { load(): gets all files, before they are needed, start(), pause(), setLoudness(share): of everything, 0 to 1, silence(isSilent): of everything too, whatever the player has chosen, sample(): lets one hear how loud that is, while the game is paused too, slam(), mainDoor(), laugh({ near, side }), face(), bite(), near(), passes(), burns(id), takes(),
 * candle(what), say(names, place, wait), hush() and mouth(): see voices.js, all of foley.js, around(...) and noise(...): step and noise of place-sounds.js, happen(what), cry(thefts), step(dt, her): see her-sounds.js,
 * music(tension, thefts): of the night, at every moment, scene(name), endScene(): see score.js, card(piece): see card-music.js }. The browser allows no sound before the first click. */
export function createSounds() {
  let context = null;
  let outlet = null; // everything of the night goes through it
  let loudness = 1;
  let isSilent = false;
  let files = null; // promised: Map of name to sound
  let parts = null; // { studio, foley, places, her, scenes, voices, score }, as soon as all files are here
  /** Nothing is heard of it before that. */
  const when = (name, what) => (...details) => parts?.[name][what](...details);

  const cardMusic = createCardMusic(load);

  /** Before the first click nothing may be heard, but all can be made ready. */
  function load() {
    const reader = new OfflineAudioContext(1, 1, RATE);
    const read = async ([name, file]) => [name, await reader.decodeAudioData(await (await fetch(`./${file}.mp3`)).arrayBuffer())];
    return (files ??= Promise.all(Object.entries(FILES).map(read)).then((all) => new Map(all)));
  }

  async function start() {
    if (context) return context.resume();
    context = new AudioContext();
    outlet = createOutlet(context, heard());
    const buffers = await load();
    const studio = createStudio(context, outlet.entry, buffers);
    parts = { studio, foley: createFoley(studio), places: createPlaceSounds(studio, SOURCES), her: createHerSounds(context, outlet.entry, buffers), scenes: createScenes(studio), voices: createVoices(studio), score: createScore(studio) };
  }

  const heard = () => (isSilent ? 0 : loudness);

  function tellLoudness() {
    outlet?.setLoudness(heard());
    cardMusic.setLoudness(heard());
  }

  function setLoudness(share) {
    loudness = share;
    tellLoudness();
  }

  function silence(shall) {
    isSilent = shall;
    tellLoudness();
  }

  /** Beside the rest: that stands still while the player is on the menu. */
  function sample() {
    const door = new Audio('./sounds/door-open.mp3');
    door.volume = LOUD.sample * heard();
    door.play().catch(() => {}); // no matter, it is only to try it
  }

  function say(...words) {
    parts?.scenes.stopLaughing();
    parts?.voices.say(...words);
  }

  return {
    load, start, setLoudness, silence, say, sample, card: cardMusic.play,
    music: (tension, thefts) => parts?.score.follow(tension, thefts, parts.voices.isSpeaking()),
    pause: () => context?.suspend(),
    ...Object.fromEntries(Object.entries({
      foley: ['foot', 'door', 'opensItself', 'fellShut', 'nook', 'throwing', 'landed', 'took', 'find'], her: ['happen', 'cry', 'step'], places: ['noise'],
      scenes: ['slam', 'mainDoor', 'laugh', 'face', 'bite', 'near', 'passes', 'burns', 'takes', 'candle'], voices: ['hush', 'mouth'], score: ['scene', 'endScene'],
    }).flatMap(([part, names]) => names.map((name) => [name, when(part, name)]))),
    around: when('places', 'step'),
  };
}

/** The candle, and what happens with the witch. */
function createScenes({ context, play, hiss, ring, knock }) {
  let laughing = null; // how loud her last laugh is

  const CANDLE = {
    struck() {
      hiss({ seconds: 0.2, pitch: 3400, sharp: 0.9, loud: LOUD.strike, wait: 0.1, shape: (t) => (0.35 + 0.65 * Math.random() ** 3) * Math.sin(Math.PI * t) ** 0.6 });
      hiss({ seconds: 0.55, pitch: 900, sharp: 0.5, loud: LOUD.flare, wait: 0.27, shape: (t) => Math.min(1, t * 9) * (1 - t) ** 2 });
    },
    caught: () => hiss({ seconds: 0.35, pitch: 420, sharp: 0.6, loud: LOUD.flare, shape: (t) => Math.sin(Math.PI * t) ** 2 }),
    blown: () => hiss({ seconds: 0.38, pitch: 950, sharp: 0.45, loud: LOUD.blow, shape: (t) => Math.min(1, t * 6) * (1 - t) ** 1.5 }),
    flutters: () => hiss({ seconds: 1, pitch: 240, sharp: 0.45, loud: LOUD.gust, shape: (t) => Math.min(1, t * 9) * (1 - t) ** 2 }), // a cold draught
    gone: () => hiss({ seconds: 1.1, pitch: 5200, sharp: 0.7, loud: LOUD.sizzle, shape: (t) => (1 - t) ** 2 * (0.5 + 0.5 * Math.random()) }),
  };
  /** what: as candle.js tells it, or 'flutters'. */
  const candle = (what) => CANDLE[what]?.();

  /** The main door falls shut behind the thief. */
  function slam() {
    play('door-shut-heavy', { loud: LOUD.mainDoor, pitch: 0.85 });
    hiss({ seconds: 0.5, pitch: 75, sharp: 0.7, loud: LOUD.slam, shape: (t) => (1 - t) ** 5 });
    hiss({ seconds: 0.16, pitch: 420, sharp: 0.6, loud: LOUD.slam * 0.4, shape: (t) => (1 - t) ** 4 });
    ring([520, 830], { wait: 0.32, loud: LOUD.metal, seconds: 0.12 }); // the bolt
    knock(0.32, 300, LOUD.wood);
  }

  /** The witch laughs. near: 0 far away in the house to 1 before the thief's face, side: -1 left to 1. */
  function laugh({ near, side }) {
    laughing = play('laugh', { pitch: LAUGH.deep + 0.14 * near, clear: LAUGH.dull[0] * (LAUGH.dull[1] / LAUGH.dull[0]) ** near, loud: LOUD.laugh * (LAUGH.far + (1 - LAUGH.far) * near ** 1.5), side });
  }

  /** She cannot do both at once. */
  const stopLaughing = () => laughing?.setTargetAtTime(0, context.currentTime, LAUGH.stops);

  /** Her face comes out of the dark: a blow in the chest, and her laugh. */
  function face() {
    hiss({ seconds: 0.7, pitch: 62, sharp: 0.7, loud: LOUD.slam, shape: (t) => (1 - t) ** 4 });
    ring([311, 329, 466, 494], { loud: LOUD.metal * 1.4, seconds: 1.3 });
    laugh({ near: 1, side: 0 });
  }

  function bite() {
    play('scream', { loud: LOUD.bite, pitch: 0.66 });
    hiss({ seconds: 0.5, pitch: 70, sharp: 0.7, loud: LOUD.slam, shape: (t) => (1 - t) ** 5 });
  }

  /** The mistress stands right behind the thief. */
  function near() {
    play('breath', { loud: LOUD.near, side: 0.25, pitch: 0.92 });
    play('heart', { loud: LOUD.near });
  }

  /** She glides past them, on the side without the candle, out of the house. */
  const passes = () => play('dress', { loud: LOUD.passes, side: -0.45, pitch: 0.95 });

  /** One of the four things goes up in the flame. */
  function burns(id) {
    hiss({ seconds: 0.9, pitch: 320, sharp: 0.5, loud: LOUD.burns, shape: (t) => Math.min(1, t * 8) * (1 - t) ** 2 });
    hiss({ seconds: 1.1, pitch: 3600, sharp: 0.8, loud: LOUD.burns * 0.25, shape: (t) => (1 - t) * Math.random() ** 6 }); // it crackles
    if (id === 'ring') ring([523, 787, 1174], { wait: 0.05, loud: LOUD.metal * 1.5, seconds: 1.6 });
  }

  /** The mistress takes the witch: two screams, and then nothing. */
  function takes() {
    play('scream', { loud: LOUD.takes, pitch: 0.62 });
    play('scream', { loud: LOUD.takes * 0.6, pitch: 0.95 });
    hiss({ seconds: 1.4, pitch: 180, sharp: 0.5, loud: LOUD.slam * 0.5, shape: (t) => Math.sin(Math.PI * t) ** 2 }); // a gust
  }

  /** The leaves of the main door swing open. */
  function mainDoor() {
    play('unlocked', { loud: LOUD.mainDoor });
    play('door-open-heavy', { loud: LOUD.mainDoor, wait: 0.3, pitch: 0.9 });
  }

  return { slam, mainDoor, laugh, stopLaughing, face, bite, near, passes, burns, takes, candle };
}
