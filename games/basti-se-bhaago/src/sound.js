// Every sound in the game, made in the browser with the Web Audio API (no sound files to download).
//   always: the wind, and her payal (anklet bells) stepping closer as she gains on the car
//   night only: the driver's heartbeat (faster as she gains) and dogs howling far off
//   the scares: scream, whoosh, thud, whisper, glass cracking (night); a burst of payal (day)
// Browsers keep sound off until the player presses something: start() is called on the first key or tap.
const VOLUME = 0.8;
const HOWL_EVERY = [12, 25]; // seconds between far-off dog howls, at random
const STEP_INTERVAL = [0.55, 0.22]; // seconds between her payal steps: far, and right behind the car
const HEART_RATE = [70, 160]; // beats per minute: calm, and caught

/** isNight: the horror version's sounds. Returns { start(), update(nearness), play(name) }. */
export function createSound(isNight) {
  let context = null;
  let master = null;
  let noise = null;
  let nextStep = 0;
  let nextBeat = 0;
  let nextHowl = 0;

  function start() {
    if (context) return;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = VOLUME;
    master.connect(context.destination);
    noise = noiseBuffer(context);
    startWind();
    nextHowl = context.currentTime + 6;
  }

  // nearness: chaserNearness, 0 (far) to 1 (she has the car). Called every frame.
  function update(nearness) {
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
      nextHowl = now + lerp(HOWL_EVERY[0], HOWL_EVERY[1], Math.random());
    }
  }

  function play(name) {
    if (!context) return;
    const now = context.currentTime;
    ({ scream, whoosh, thud, whisper, payalBurst, crack })[name](now);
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

  // breath-like hisses in syllables, from behind on the left
  function whisper(time) {
    const side = context.createStereoPanner();
    side.pan.value = -0.6;
    side.connect(master);
    for (let i = 0; i < 5; i++) {
      const at = time + i * 0.22 + Math.random() * 0.05;
      filteredNoise(at, 2400 + Math.random() * 1600, 4, 0.25, 0.04, 0.16, side);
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

function lerp(from, to, share) {
  return from + (to - from) * share;
}
