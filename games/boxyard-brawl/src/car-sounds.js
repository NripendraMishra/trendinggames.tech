// The sounds that go on: each car's engine, its tyres in a drift, the roar of a boost and the scrape along a wall.
import { CAR, forwardSpeed } from './car.js';
import { isWrecked } from './fighter.js';

const ENGINE = { idle: 46, rev: 92, gears: [0, 0.3, 0.6, 1.02], volume: 0.62 }; // Hz, Hz on top, shares of top speed
const RIVAL = 0.75; // a rival's engine against the player's
const FOLLOW = 0.05; // seconds the sound takes to follow the car
const SCRAPE = { holds: 0.12, from: 4 }; // seconds after a touch; m/s of driving

/** 0..1 through the gear a speed is driven in, with a drop at each change. */
function revsAt(share) {
  const { gears } = ENGINE;
  const gear = Math.max(0, gears.findLastIndex((start) => share >= start));
  if (gear >= gears.length - 1) return 1 + (share - gears.at(-1)) * 1.4; // a boost revs past the last gear
  const through = (share - gears[gear]) / (gears[gear + 1] - gears[gear]);
  return (gear === 0 ? 0 : 0.36) + through * (gear === 0 ? 1 : 0.64);
}

function createVoice({ context, channels }, { makeNoise }) {
  const out = context.createGain();
  const pan = context.createStereoPanner();
  out.gain.value = 0;
  out.connect(pan).connect(channels.cars);

  const tone = context.createBiquadFilter(); // opens as the engine works harder
  tone.type = 'lowpass';
  tone.Q.value = 2;
  const engine = context.createGain();
  engine.gain.value = ENGINE.volume;
  tone.connect(engine).connect(out);
  const oscillators = [['sawtooth', 1, 0.5], ['square', 0.5, 0.45], ['sawtooth', 1.012, 0.35]].map(([wave, times, volume]) => {
    const source = context.createOscillator();
    const gain = context.createGain();
    source.type = wave;
    source.frequency.value = ENGINE.idle * times;
    gain.gain.value = volume;
    source.connect(gain).connect(tone);
    source.start();
    return { source, times };
  });

  const hiss = (type, frequency, q) => {
    const source = makeNoise();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(out);
    source.start();
    return { gain, filter };
  };
  return { out, pan, tone, oscillators, squeal: hiss('bandpass', 1250, 9), boost: hiss('bandpass', 520, 0.7), scrape: hiss('bandpass', 2600, 1.6) };
}

export function createCarSounds(mixer, synth, player) {
  const { context, hear } = mixer;
  const voices = new Map(); // fighter → its voice
  const touching = new Map(); // fighter → when it last rubbed a wall

  function follow(fighter) {
    const { car } = fighter;
    const voice = voices.get(fighter);
    const now = context.currentTime;
    const glide = (param, value) => param.setTargetAtTime(value, now, FOLLOW);
    const speed = Math.abs(forwardSpeed(car));
    const share = speed / CAR.topSpeed;
    const pitch = ENGINE.idle + ENGINE.rev * revsAt(share);
    for (const { source, times } of voice.oscillators) glide(source.frequency, pitch * times);
    glide(voice.tone.frequency, 260 + share * 900 + (car.boostTime > 0 ? 900 : 0));

    const heard = fighter === player ? { volume: 1, side: 0 } : hear(car);
    glide(voice.out.gain, isWrecked(fighter) ? 0 : heard.volume * (fighter === player ? 1 : RIVAL) * (0.6 + share * 0.4));
    glide(voice.pan.pan, heard.side);
    glide(voice.squeal.gain.gain, car.driftSide !== 0 && car.isGrounded ? 3.2 : 0);
    glide(voice.squeal.filter.frequency, 1180 + Math.sin(now * 17) * 90 + speed * 8);
    glide(voice.boost.gain.gain, car.boostTime > 0 ? 2.4 : 0);
    const isScraping = now - (touching.get(fighter) ?? -1) < SCRAPE.holds && Math.hypot(car.vx, car.vz) > SCRAPE.from;
    glide(voice.scrape.gain.gain, isScraping ? 2 : 0);
  }

  return {
    /** After every simulation step. */
    notice(fighters) {
      for (const fighter of fighters) if (fighter.car.hit) touching.set(fighter, context.currentTime);
    },
    step(fighters) {
      for (const fighter of fighters) {
        if (!voices.has(fighter)) voices.set(fighter, createVoice(mixer, synth));
        follow(fighter);
      }
    },
  };
}
