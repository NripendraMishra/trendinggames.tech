// Every sound in the game, made in the browser with the Web Audio API (no sound files to download).
//   always: the wind, and her payal (anklet bells) stepping closer as she gains on the car
//   night only: the driver's heartbeat (faster as she gains), dogs howling far off, a low beating drone under
//   everything, whispers from one side or the other, knocking on wood far off, and wood creaking in the shamshaan
//   the scares: scream, whoosh, thud, whisper, glass cracking, a jump screech (night); a burst of payal (day)
//   the house windows' power failing (night): an electric hum and crackle while they flicker
//   the car: a spare battery clicking in (night), the engine coughing out, the starter, the engine catching,
//   and the splash as it falls off the bridge into the river
// Browsers keep sound off until the player presses something: start() is called on the first key or tap.
const VOLUME = 0.8;
const HOWL_EVERY = [12, 25]; // seconds between far-off dog howls, at random
const STEP_INTERVAL = [0.55, 0.22]; // seconds between her payal steps: far, and right behind the car
const HEART_RATE = [70, 160]; // beats per minute: calm, and caught
const WHISPER_EVERY = [20, 40]; // seconds between whispers out of nowhere
const KNOCK_EVERY = [15, 35]; // seconds between far-off knocks on wood
const CREAK_EVERY = [8, 18]; // seconds between creaks of wood, in the shamshaan
// the drone: two low notes 3 Hz apart beat against each other, a slow throb felt more than heard
const DRONE = { notes: [55, 58], loudness: 0.07 };

/**
 * isNight: the horror version's sounds. Returns { start(), update(nearness, levelId), play(name, seconds) }:
 * seconds only for the windows' 'powerFlicker', which lasts as long as the flicker.
 */
export function createSound(isNight) {
  let context = null;
  let master = null;
  let noise = null;
  let nextStep = 0;
  let nextBeat = 0;
  let nextHowl = 0;
  let nextWhisper = 0;
  let nextKnock = 0;
  let nextCreak = 0;

  function start() {
    if (context) return;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = VOLUME;
    master.connect(context.destination);
    noise = noiseBuffer(context);
    startWind();
    if (isNight) startDrone();
    const now = context.currentTime;
    nextHowl = now + 6;
    nextWhisper = now + 15;
    nextKnock = now + 10;
    nextCreak = now + 3;
  }

  // nearness: chaserNearness, 0 (far) to 1 (she has the car). levelId: the level the car is in. Called every frame.
  function update(nearness, levelId) {
    if (!context) return;
    const now = context.currentTime;
    if (nearness > 0 && now >= nextStep) {
      nextStep = Math.max(nextStep, now); // after a quiet spell, from now, not a burst of missed steps
      payalStep(nextStep, 0.04 + 0.22 * nearness);
      nextStep += lerp(STEP_INTERVAL[0], STEP_INTERVAL[1], nearness);
    }
    if (isNight && nearness > 0 && now >= nextBeat) {
      nextBeat = Math.max(nextBeat, now);
      heartbeat(nextBeat, 0.15 + 0.5 * nearness);
      nextBeat += 60 / lerp(HEART_RATE[0], HEART_RATE[1], nearness);
    }
    if (isNight && now >= nextHowl) {
      howl(now);
      nextHowl = now + randomIn(HOWL_EVERY);
    }
    if (isNight) updateNightNoises(now, levelId);
  }

  function updateNightNoises(now, levelId) {
    if (now >= nextWhisper) {
      whisper(now, Math.random() < 0.5 ? -0.9 : 0.9);
      nextWhisper = now + randomIn(WHISPER_EVERY);
    }
    if (now >= nextKnock) {
      knocks(now);
      nextKnock = now + randomIn(KNOCK_EVERY);
    }
    if (now >= nextCreak) {
      if (levelId === 'shamshaan') creak(now);
      nextCreak = now + randomIn(CREAK_EVERY);
    }
  }

  function play(name, seconds) {
    if (!context) return;
    const now = context.currentTime;
    ({ scream, whoosh, thud, whisper, payalBurst, crack, jumpScreech, powerFlicker, click, cough, starter, engineCatch, splash })[name](now, seconds);
  }

  // --- the parts ---

  function startWind() {
    const source = noiseSource(true);
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 400;
    filter.Q.value = 0.6;
    const gusts = context.createOscillator(); // the wind rises and falls every ~8 s
    const gustDepth = context.createGain();
    gusts.frequency.value = 0.12;
    gustDepth.gain.value = 250;
    gusts.connect(gustDepth).connect(filter.frequency);
    const gain = context.createGain();
    gain.gain.value = isNight ? 0.06 : 0.025;
    source.connect(filter).connect(gain).connect(master);
    source.start();
    gusts.start();
  }

  function startDrone() {
    const deep = context.createBiquadFilter(); // only the low end: felt in the chest more than heard
    deep.type = 'lowpass';
    deep.frequency.value = 160;
    const gain = context.createGain();
    gain.gain.value = DRONE.loudness;
    deep.connect(gain).connect(master);
    for (const pitch of DRONE.notes) {
      const note = context.createOscillator();
      note.type = 'triangle';
      note.frequency.value = pitch;
      note.connect(deep);
      note.start();
    }
  }

  // one step of the payal: a few small bells ringing at once
  function payalStep(time, loudness) {
    for (let i = 0; i < 4; i++) {
      const bell = context.createOscillator();
      bell.frequency.value = 3200 + Math.random() * 3000;
      const at = time + i * 0.012 + Math.random() * 0.01;
      bell.connect(envelope(at, loudness * 0.5, 0.002, 0.09)).connect(master);
      bell.start(at);
      bell.stop(at + 0.12);
    }
  }

  function payalBurst(time) {
    for (let i = 0; i < 6; i++) payalStep(time + i * 0.11, 0.35);
  }

  function heartbeat(time, loudness) {
    [0, 0.17].forEach((offset, i) => {
      const thump = context.createOscillator();
      thump.frequency.setValueAtTime(60, time + offset);
      thump.frequency.exponentialRampToValueAtTime(38, time + offset + 0.12);
      thump.connect(envelope(time + offset, loudness * (i === 0 ? 1 : 0.7), 0.01, 0.13)).connect(master);
      thump.start(time + offset);
      thump.stop(time + offset + 0.2);
    });
  }

  function howl(time) {
    const voice = context.createOscillator();
    voice.type = 'triangle';
    voice.frequency.setValueAtTime(420, time);
    voice.frequency.linearRampToValueAtTime(640, time + 0.8);
    voice.frequency.linearRampToValueAtTime(460, time + 2.4);
    const wobble = context.createOscillator();
    const wobbleDepth = context.createGain();
    wobble.frequency.value = 5;
    wobbleDepth.gain.value = 12;
    wobble.connect(wobbleDepth).connect(voice.frequency);
    const far = context.createBiquadFilter(); // far away: the high end is lost
    far.type = 'lowpass';
    far.frequency.value = 900;
    const side = context.createStereoPanner();
    side.pan.value = Math.random() * 2 - 1;
    voice.connect(far).connect(envelope(time, 0.05, 0.5, 2.0)).connect(side).connect(master);
    for (const oscillator of [voice, wobble]) {
      oscillator.start(time);
      oscillator.stop(time + 2.6);
    }
  }

  function scream(time) {
    [880, 1240].forEach((pitch) => {
      const voice = context.createOscillator();
      voice.type = 'sawtooth';
      voice.frequency.setValueAtTime(pitch, time);
      voice.frequency.exponentialRampToValueAtTime(pitch * 0.55, time + 1.0);
      const shriek = context.createOscillator(); // a fast, ragged warble
      const shriekDepth = context.createGain();
      shriek.frequency.value = 28;
      shriekDepth.gain.value = pitch * 0.06;
      shriek.connect(shriekDepth).connect(voice.frequency);
      voice.connect(envelope(time, 0.22, 0.015, 1.0)).connect(master);
      for (const oscillator of [voice, shriek]) {
        oscillator.start(time);
        oscillator.stop(time + 1.1);
      }
    });
    filteredNoise(time, 2600, 1, 0.35, 0.01, 0.8);
  }

  function whoosh(time) {
    const source = noiseSource(false);
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2;
    filter.frequency.setValueAtTime(200, time);
    filter.frequency.exponentialRampToValueAtTime(2200, time + 0.35);
    filter.frequency.exponentialRampToValueAtTime(200, time + 0.8);
    source.connect(filter).connect(envelope(time, 0.5, 0.25, 0.55)).connect(master);
    source.start(time);
    source.stop(time + 0.9);
  }

  function thud(time) {
    const boom = context.createOscillator();
    boom.frequency.setValueAtTime(70, time);
    boom.frequency.exponentialRampToValueAtTime(28, time + 0.5);
    boom.connect(envelope(time, 0.8, 0.005, 0.6)).connect(master);
    boom.start(time);
    boom.stop(time + 0.7);
    filteredNoise(time, 300, 1, 0.3, 0.002, 0.15);
  }

  // the windscreen cracking: a sharp snap, then the glass splintering in a few ticks
  function crack(time) {
    filteredNoise(time, 4500, 0.7, 0.6, 0.001, 0.08);
    for (let i = 1; i <= 4; i++) filteredNoise(time + i * 0.05 + Math.random() * 0.03, 6000 + Math.random() * 3000, 3, 0.2, 0.001, 0.04);
  }

  // the jump when she is suddenly ahead: a screech of clashing high notes over a deep hit
  function jumpScreech(time) {
    [1320, 1397, 1975].forEach((pitch) => { // a semitone apart and a tritone up: as harsh as notes can clash
      const voice = context.createOscillator();
      voice.type = 'sawtooth';
      voice.frequency.setValueAtTime(pitch, time);
      voice.frequency.linearRampToValueAtTime(pitch * 1.06, time + 0.7); // rising: it does not let go
      voice.connect(envelope(time, 0.16, 0.004, 0.8)).connect(master);
      voice.start(time);
      voice.stop(time + 0.9);
    });
    const hit = context.createOscillator();
    hit.frequency.setValueAtTime(90, time);
    hit.frequency.exponentialRampToValueAtTime(30, time + 0.4);
    hit.connect(envelope(time, 1.0, 0.003, 0.7)).connect(master);
    hit.start(time);
    hit.stop(time + 0.8);
    filteredNoise(time, 1800, 0.8, 0.5, 0.002, 0.25);
  }

  // the house windows' power failing: a mains hum that cuts in and out, with sparks crackling, for seconds
  function powerFlicker(time, seconds) {
    const side = context.createStereoPanner();
    side.pan.value = Math.random() * 1.6 - 0.8;
    side.connect(master);
    const hum = context.createOscillator();
    hum.type = 'sawtooth';
    hum.frequency.value = 50; // the mains: 50 Hz in India
    const buzz = context.createBiquadFilter();
    buzz.type = 'bandpass';
    buzz.frequency.value = 300;
    buzz.Q.value = 1.5;
    const chop = context.createGain(); // the hum stutters with the failing power
    chop.gain.setValueAtTime(0.0001, time);
    for (let at = time; at < time + seconds; at += 0.05 + Math.random() * 0.1) {
      chop.gain.setValueAtTime(Math.random() < 0.6 ? 0.12 : 0.0001, at);
    }
    chop.gain.setValueAtTime(0.0001, time + seconds);
    hum.connect(buzz).connect(chop).connect(side);
    hum.start(time);
    hum.stop(time + seconds + 0.05);
    const sparks = Math.round(seconds * 14);
    for (let i = 0; i < sparks; i++) {
      filteredNoise(time + Math.random() * seconds, 3000 + Math.random() * 4000, 2, 0.12 + Math.random() * 0.2, 0.001, 0.02, side);
    }
  }

  // three knocks on wood, far off, from one side: someone out there
  function knocks(time) {
    const side = context.createStereoPanner();
    side.pan.value = Math.random() * 2 - 1;
    const far = context.createBiquadFilter(); // far away: the high end is lost
    far.type = 'lowpass';
    far.frequency.value = 1200;
    far.connect(side).connect(master);
    for (let i = 0; i < 3; i++) {
      const at = time + i * (0.35 + Math.random() * 0.08);
      const knock = context.createOscillator();
      knock.frequency.setValueAtTime(190, at);
      knock.frequency.exponentialRampToValueAtTime(120, at + 0.06);
      knock.connect(envelope(at, 0.25, 0.002, 0.09)).connect(far);
      knock.start(at);
      knock.stop(at + 0.12);
      filteredNoise(at, 900, 4, 0.15, 0.001, 0.04, far);
    }
  }

  // old wood creaking under a weight: a slow train of clicks that speeds up and slows down
  function creak(time) {
    const side = context.createStereoPanner();
    side.pan.value = Math.random() * 1.6 - 0.8;
    side.connect(master);
    const clicks = context.createOscillator();
    clicks.type = 'sawtooth';
    clicks.frequency.setValueAtTime(18, time);
    clicks.frequency.linearRampToValueAtTime(45, time + 0.5);
    clicks.frequency.linearRampToValueAtTime(25, time + 1.1);
    const wood = context.createBiquadFilter();
    wood.type = 'bandpass';
    wood.frequency.value = 650;
    wood.Q.value = 6;
    clicks.connect(wood).connect(envelope(time, 0.35, 0.2, 1.0)).connect(side);
    clicks.start(time);
    clicks.stop(time + 1.3);
  }

  // breath-like hisses in syllables, from one side (pan: -1 left to 1 right; a scare's comes from behind on the left)
  function whisper(time, pan = -0.6) {
    const side = context.createStereoPanner();
    side.pan.value = pan;
    side.connect(master);
    for (let i = 0; i < 5; i++) {
      const at = time + i * 0.22 + Math.random() * 0.05;
      filteredNoise(at, 2400 + Math.random() * 1600, 4, 0.25, 0.04, 0.16, side);
    }
  }

  // a spare battery clipped in: two quick metal clicks
  function click(time) {
    filteredNoise(time, 3500, 3, 0.4, 0.001, 0.03);
    filteredNoise(time + 0.07, 2800, 3, 0.35, 0.001, 0.04);
  }

  // the engine dying: a few rough, falling coughs, the last one weak
  function cough(time) {
    [0, 0.28, 0.62].forEach((offset, i) => {
      const at = time + offset;
      const rumble = context.createOscillator();
      rumble.type = 'sawtooth';
      rumble.frequency.setValueAtTime(48 - i * 8, at);
      rumble.frequency.exponentialRampToValueAtTime(22, at + 0.22);
      const muffle = context.createBiquadFilter();
      muffle.type = 'lowpass';
      muffle.frequency.value = 500;
      rumble.connect(muffle).connect(envelope(at, 0.5 - i * 0.13, 0.01, 0.22)).connect(master);
      rumble.start(at);
      rumble.stop(at + 0.3);
      filteredNoise(at, 250, 1, 0.25 - i * 0.06, 0.005, 0.18);
    });
  }

  // one try of the starter motor: a whirring grind that does not catch
  function starter(time) {
    const motor = context.createOscillator();
    motor.type = 'square';
    motor.frequency.setValueAtTime(22, time);
    motor.frequency.linearRampToValueAtTime(30, time + 0.4);
    const grind = context.createBiquadFilter();
    grind.type = 'bandpass';
    grind.frequency.value = 700;
    grind.Q.value = 1.2;
    motor.connect(grind).connect(envelope(time, 0.4, 0.02, 0.4)).connect(master);
    motor.start(time);
    motor.stop(time + 0.5);
  }

  // the engine catching: the starter, then a roar that settles into a running note
  function engineCatch(time) {
    starter(time);
    const roar = context.createOscillator();
    roar.type = 'sawtooth';
    roar.frequency.setValueAtTime(35, time + 0.3);
    roar.frequency.exponentialRampToValueAtTime(95, time + 0.6);
    roar.frequency.exponentialRampToValueAtTime(55, time + 1.3);
    const muffle = context.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = 600;
    roar.connect(muffle).connect(envelope(time + 0.3, 0.5, 0.08, 1.1)).connect(master);
    roar.start(time + 0.3);
    roar.stop(time + 1.6);
  }

  // the car hitting the river: a deep boom, a roar of water, then bubbling as it goes under
  function splash(time) {
    const boom = context.createOscillator();
    boom.frequency.setValueAtTime(55, time);
    boom.frequency.exponentialRampToValueAtTime(25, time + 0.6);
    boom.connect(envelope(time, 0.9, 0.005, 0.7)).connect(master);
    boom.start(time);
    boom.stop(time + 0.8);
    filteredNoise(time, 900, 0.5, 0.7, 0.01, 1.2);
    filteredNoise(time, 2500, 0.8, 0.35, 0.01, 0.6);
    for (let i = 0; i < 10; i++) {
      const at = time + 0.5 + i * 0.12 + Math.random() * 0.08;
      const bubble = context.createOscillator();
      bubble.frequency.setValueAtTime(300 + Math.random() * 300, at);
      bubble.frequency.exponentialRampToValueAtTime(700 + Math.random() * 400, at + 0.05);
      bubble.connect(envelope(at, 0.1, 0.005, 0.05)).connect(master);
      bubble.start(at);
      bubble.stop(at + 0.08);
    }
  }

  // --- helpers ---

  function filteredNoise(time, frequency, q, loudness, attack, release, output = master) {
    const source = noiseSource(false);
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = q;
    source.connect(filter).connect(envelope(time, loudness, attack, release)).connect(output);
    source.start(time);
    source.stop(time + attack + release + 0.05);
  }

  function noiseSource(isLooped) {
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = isLooped;
    return source;
  }

  // a gain that rises to peak in attack seconds and dies away over release seconds
  function envelope(time, peak, attack, release) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(peak, time + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + attack + release);
    return gain;
  }

  return { start, update, play };
}

function noiseBuffer(context) {
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
}

function randomIn([from, to]) {
  return lerp(from, to, Math.random());
}

function lerp(from, to, share) {
  return from + (to - from) * share;
}
