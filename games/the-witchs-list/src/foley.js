// What hands and feet do: steps, doors, drawers, keys and all that one takes or throws. The recordings come from art/sounds.py, all equally loud.
import { clearness, fading, sideOf } from './studio.js';

const STEPS = { files: { wood: 8, stone: 6, carpet: 8 }, slot: 0.5 }; // how many are in steps-<floor>.mp3, and seconds of each
const FLOORS = { wood: 1, stone: 1.15, carpet: 0.6 }; // how loud each is
const LOUD = { walk: 0.27, run: 0.62, clink: 0.12, open: 0.4, shut: 0.4, swings: 0.22, creeps: 0.55, locked: 0.3, unlocked: 0.36, nook: 0.24, find: 0.42, took: 0.4, case: 0.3, landing: 0.45, throwing: 0.16, matches: 0.4, ring: 0.11 };
const HEAVIER = 0.7; // so much louder the feet are with a full bag
const CREEPS = 0.5; // so slow and deep a door creaks that opens by itself
const HALF = 3.5; // metres after which something is half as loud
const HELD = ['diary', 'comb', 'doll']; // of the chain, with a recording of their own; all else there is a key, but for the ring
export const FOLEY = ['steps-wood', 'steps-stone', 'steps-carpet', 'door-open', 'door-open-old', 'door-open-heavy', 'door-swings', 'door-shut', 'door-shut-heavy', 'locked', 'unlocked', 'wardrobe', 'under', 'clock-case', 'drawer', ...HELD, 'key',
  'coins', 'pocket_watch', 'goblet', 'candlestick', 'elephant', 'clock', 'jewel_box', 'lion', 'sack']; // the files it needs
const between = (least, most) => least + Math.random() * (most - least);

/** studio: see studio.js. Returns { foot(isRunning, fullness, floor), door(door, heard), opensItself(door, heard), fellShut(door, heard), nook(kind), throwing(), landed(thing, size, heard, floor), took(thing), find(what) }.
 * heard: see hearing.js, floor: see floors.js, thing: see loot.js. */
export function createFoley({ play, hiss, ring, knock }) {
  let lastStep = -1;

  function step(floor, loud, pitch) {
    let which = Math.floor(Math.random() * (STEPS.files[floor] - 1));
    if (which >= lastStep) which += 1; // never the same one twice
    lastStep = which;
    play(`steps-${floor}`, { loud, pitch, from: which * STEPS.slot, seconds: STEPS.slot });
  }

  /** The fuller the bag, the heavier, and what is in it clinks. */
  function foot(isRunning, fullness, floor) {
    step(floor, (isRunning ? LOUD.run : LOUD.walk) * FLOORS[floor] * between(0.8, 1.15) * (1 + HEAVIER * fullness), between(0.95, 1.05) * (1 - 0.08 * fullness));
    if (fullness > 0) play('pocket_watch', { loud: LOUD.clink * fullness * (isRunning ? 1 : 0.45) * between(0.5, 1), pitch: between(0.8, 1.2), wait: between(0.03, 0.09) });
  }

  const from = (heard, loud) => ({ loud: loud * fading(heard.metres, HALF), side: sideOf(heard.turn), clear: clearness(heard) });
  /** Each door has a voice of its own, always the same. */
  const voiceOf = ({ id }) => 0.92 + 0.16 * (([...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 10) / 9);

  /** Somebody has pushed it. creak: see plan.js. */
  function door({ plan, isToOpen }, heard) {
    if (!isToOpen) return play('door-swings', { ...from(heard, LOUD.swings), pitch: voiceOf(plan) * (plan.creak === 'heavy' ? 0.7 : 1) });
    play(plan.creak ? `door-open-${plan.creak}` : 'door-open', { ...from(heard, LOUD.open), pitch: voiceOf(plan) });
  }

  /** Nobody has pushed it. */
  const opensItself = ({ plan }, heard) => play('door-open-old', { ...from(heard, LOUD.creeps), pitch: CREEPS * voiceOf(plan) });

  function fellShut({ plan }, heard) {
    play(plan.creak === 'heavy' ? 'door-shut-heavy' : 'door-shut', { ...from(heard, LOUD.shut), pitch: voiceOf(plan) });
  }

  /** Into a hiding place or out of it: a door that creaks, or cloth along the boards. */
  const nook = (kind) => play(kind === 'inside' ? 'wardrobe' : 'under', { loud: LOUD.nook, pitch: between(0.95, 1.05) });
  const throwing = () => hiss({ seconds: 0.3, pitch: 700, sharp: 0.6, loud: LOUD.throwing, shape: (t) => Math.sin(Math.PI * t) ** 2 });

  /** What was thrown hits the floor, and jumps once or twice. size: 1 to 3, see loot.js. */
  function landed({ what }, size, heard, floor) {
    const { loud, ...where } = from(heard, LOUD.landing * (0.6 + 0.2 * size));
    step(floor, loud * 0.9, 0.85); // the floor has its say
    [0, 0.16, 0.26].forEach((wait, i) => {
      knock(wait, 420 - 90 * size, (loud * 0.8) / (1 + 1.4 * i));
      if (what === 'pearls') pearls(loud * 0.25, wait);
      else play(what, { ...where, loud: loud / (1 + 1.6 * i), pitch: 0.92 + 0.08 * i, wait });
    });
  }

  /** A string of them runs through the fingers. */
  const pearls = (loud, wait = 0) => Array.from({ length: 9 }, (_, i) => ring([between(3200, 5200)], { wait: wait + i * between(0.035, 0.05), loud: loud * between(0.4, 1), seconds: 0.035 }));

  function took({ kind, what }) {
    if (kind === 'matches') return [0, 0.06, 0.15, 0.21].forEach((wait) => knock(wait, between(1500, 2200), LOUD.matches));
    if (what === 'pearls') return pearls(LOUD.took * 0.3);
    play(kind === 'sack' ? 'sack' : what, { loud: LOUD.took });
  }

  const FINDS = {
    ring: () => ring([3120, 4980], { wait: 0.05, loud: LOUD.ring, seconds: 0.7 }),
    clock: () => play('clock-case', { loud: LOUD.case }),
    drawer: () => play('drawer', { loud: LOUD.case * 1.4 }),
    locked: () => play('locked', { loud: LOUD.locked, pitch: between(0.95, 1.05) }),
    unlocked: () => play('unlocked', { loud: LOUD.unlocked }),
  };
  /** what: a thing or a case of the chain (see finds.js), 'locked' or 'unlocked'. */
  const find = (what) => (FINDS[what] ? FINDS[what]() : play(HELD.includes(what) ? what : 'key', { loud: LOUD.find }));

  return { foot, door, opensItself, fellShut, nook, throwing, landed, took, find };
}
