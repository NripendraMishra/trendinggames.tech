// What is heard of the house itself: old wood and the night outside, everywhere; clocks, water and wind, from where they are; and now and then a noise.
import { clearness, fading, sideOf } from './studio.js';

const BEDS = { 'old-house': 0.35, night: 0.18 };
const WINDOWLESS = 0.12; // share of the night that comes into a room without a window
const PLACES = { 'tall-clock': { loud: 0.45, far: 20 }, 'small-clock': { loud: 0.2, far: 5 }, drip: { loud: 0.3, far: 15 }, 'attic-wind': { loud: 0.4, far: 13 } }; // far: metres, from here on nothing is heard
const NOISE = { loud: 1, half: 6 }; // metres after which one is half as loud
const ECHOES = { bare: 0.5, furnished: 0.2 }; // share that comes back from the walls
const SPARE = 0.2; // seconds of an endless recording that are repeated at either end, for browsers that add silence to an mp3
const SOFT = 0.25; // seconds
export const ENDLESS = [...Object.keys(BEDS), ...Object.keys(PLACES)];

/** sources: see SOURCES in ambience.js. Returns { step(heard, { hasWindows, isBare }: of the room), noise(one) }; heard: one for each of sources, one: see unease.js. */
export function createPlaceSounds(studio, sources) {
  const { context, bus, buffers } = studio;
  const set = (value, wanted) => value.setTargetAtTime(wanted, context.currentTime, SOFT);

  function endless(name, loud) {
    const buffer = buffers.get(name);
    const source = new AudioBufferSourceNode(context, { buffer, loop: true, loopStart: SPARE, loopEnd: buffer.duration - SPARE });
    const gain = new GainNode(context, { gain: loud });
    source.connect(gain);
    source.start(context.currentTime, SPARE + Math.random() * (buffer.duration - 2 * SPARE)); // two clocks never tick together
    return gain;
  }

  const beds = new Map(Object.entries(BEDS).map(([name, loud]) => {
    const gain = endless(name, loud);
    gain.connect(bus);
    return [name, gain.gain];
  }));
  const places = sources.map(({ name }) => {
    const [gain, clear, side] = [endless(name, 0), new BiquadFilterNode(context, { type: 'lowpass', Q: 0.4 }), new StereoPannerNode(context)];
    gain.connect(clear).connect(side).connect(bus);
    return { ...PLACES[name], gain: gain.gain, clear: clear.frequency, side: side.pan };
  });

  function step(heard, { hasWindows, isBare }) {
    set(beds.get('night'), BEDS.night * (hasWindows ? 1 : WINDOWLESS));
    studio.echo(isBare ? ECHOES.bare : ECHOES.furnished);
    heard.forEach((one, i) => {
      const { loud, far, gain, clear, side } = places[i];
      set(gain, loud * Math.max(0, 1 - one.metres / far) ** 1.6);
      set(clear, clearness(one));
      set(side, sideOf(one.turn));
    });
  }

  const noise = ({ name, ...heard }) => studio.play(name, { loud: NOISE.loud * fading(heard.metres, NOISE.half), side: sideOf(heard.turn), clear: clearness(heard), pitch: 0.88 + 0.16 * Math.random() });

  return { step, noise };
}
