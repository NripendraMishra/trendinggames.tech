// Every sound in the game. What a machine or the night makes is built in the browser with the Web Audio API; voices and
// the dogs are recordings (recordings.js).
//   always: the car's engine, the wind, a low beating drone; owls and whispers from far off
//   as Naina gains: her payal (anklet bells) stepping closer, her breath at the driver's ear, and his heart beating faster
//   hush: before a scare all of it dies away, but for a single step of the payal
//   the radio's crackle while it speaks; and the scares, each by its name (play)
//   what is said (speak): everything else steps back for it, and a scream cuts it off
// Browsers keep sound off until the player presses something: start() is called on the first key or touch, and again: a finger only counts once it is lifted.
import { RECORDINGS } from './recordings.js';
import { GUST } from './gust.js';

const VOLUME = 0.85;
const SHOCK = 1.7; // how much louder than everything else the built blows are: under the recorded screams, over the drive
const CEILING = 2.5; // how far over full loudness is still rounded off, not torn
const DRONE = { notes: [49, 51.6], loudness: 0.05 }; // 2.6 Hz apart: a slow throb felt more than heard
const STEP_INTERVAL = [0.6, 0.24]; // seconds between the payal's steps: far, and right behind the car
const HEART_RATE = [66, 165]; // beats per minute: calm, and caught
const OWL_EVERY = [14, 30]; // seconds, at random
const WHISPER = { every: [18, 36], lasts: 3.5, loudness: 1 }; // seconds; a piece of the recording, from anywhere in it
const BREATH = { from: 0.3, every: [7, 11] }; // how near she must be, 0 to 1; seconds
const HUSH = { level: 0.06, in: 0.35, out: 1.2, payalAfter: 1.1, engine: 0.14 }; // share of the loudness; seconds; the engine's share
const DEAFENED = { level: 0.15, lasts: 2.6, pitch: 5200, loudness: 0.035 }; // after a scream the ears ring and the rest is far away
const SPEECH = { loudness: 1.15, rest: 0.45 }; // under the screams, over the drive; the share of the rest meanwhile
const STILLNESS = 0.8; // seconds
const CAVE = { echo: 1.1, voices: 0.35, engine: 0.5, wind: 0.25, drips: [0.7, 3.2] }; // in a tunnel: what each sends to the echo; the wind's share; seconds
const ENGINE = { idle: 30, perSpeed: 3.1, loudness: 0.055 }; // Hz, Hz per m/s
const BIRDS = { every: [0.35, 1.5], pitch: 3300, loudness: 0.1 }; // seconds; Hz
const SIREN_OF_PITCHES = [1320, 1397, 1975]; // a semitone apart and a tritone up: as harsh as notes can clash

/** recordings: a Map, name -> AudioBuffer. makeContext: a check can pass an OfflineAudioContext. Returns { start(), update(state), play(name, pan), speak(name, pan, from), stopRecordings(part), setVolume(share), sleep(), wake() }. */
export function createSound(recordings = new Map(), makeContext = () => new AudioContext()) {
  let context = null;
  let chosen = null; // the player's own volume, last of all
  let wanted = 1;
  let master = null; // all of it, after the limiter
  let rest = null; // what steps back while somebody speaks
  let speech = null;
  let around = null; // what goes quiet in a hush
  let voices = null; // the recordings: they go on when the car stops, for her last scream
  let shock = null; // what makes one jump
  let echo = null; // send here for the valley's echo
  let noise = null;
  let engine = null;
  let crackle = null;
  let nextStep = 0;
  let nextBeat = 0;
  let nextOwl = 0;
  let nextWhisper = 0;
  let nextBreath = 0;
  let nextDrip = 0;
  let nextBird = 0;
  let wind = null;
  let cave = null; // the sends to the echo that only a tunnel opens
  let isLeftEar = true;
  let deafUntil = 0;
  let playing = []; // [{ source, gain, part }]: the recordings heard now
  let hushedSince = null;
  let hasStepped = false;

  function start() {
    if (context) {
      if (context.state !== 'running') context.resume();
      return;
    }
    context = makeContext();
    const limiter = context.createDynamicsCompressor(); // a scream over a crash must be loud, not torn
    Object.assign(limiter.threshold, { value: -5 });
    limiter.ratio.value = 12;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.18;
    master = gainOf(VOLUME, limiter);
    const ceiling = context.createWaveShaper(); // the limiter itself lets the first instant of a blow through
    ceiling.curve = Float32Array.from({ length: 1025 }, (_, i) => 0.97 * Math.tanh((i / 512 - 1) * CEILING));
    limiter.connect(gainOf(1 / CEILING, ceiling));
    chosen = gainOf(wanted, context.destination);
    ceiling.connect(chosen);
    voices = gainOf(VOLUME, limiter);
    noise = noiseBuffer(context);
    speech = gainOf(VOLUME, limiter);
    rest = gainOf(1, master);
    around = gainOf(1, rest);
    shock = gainOf(SHOCK, master);
    const hall = context.createConvolver();
    hall.buffer = echoBuffer(context);
    echo = gainOf(0.5, hall);
    hall.connect(master);
    cave = { voices: gainOf(0, hall), engine: gainOf(0, hall) };
    voices.connect(cave.voices);
    startWind();
    startDrone();
    startEngine();
    engine.gain.connect(cave.engine);
    startCrackle();
    nextOwl = context.currentTime + 5;
    nextWhisper = context.currentTime + 14;
  }

  /** Called every frame. nearness: of Naina behind the car, 0 to 1. speed: m/s. shelter: 0 in the open, 1 deep in a tunnel. isRunning: the car is being driven. isSpeaking: somebody is. isEngineOn: not while it stands at the pump. isMorning: the birds are up, and the night's own sounds are over. */
  function update({ nearness, speed, shelter, isHushed, isRadioOn, isSpeaking, isRunning, isEngineOn = true, isMorning = false }) {
    if (!context) return;
    const now = context.currentTime;
    const ease = (param, value, seconds) => param.setTargetAtTime(value, now, seconds / 3);
    ease(master.gain, isRunning ? VOLUME : VOLUME * 0.35, 0.4);
    ease(rest.gain, isSpeaking ? SPEECH.rest : 1, 0.4);
    ease(engine.gain.gain, (isSpeaking ? SPEECH.rest : 1) * (isHushed || now < deafUntil ? HUSH.engine : 1) * ENGINE.loudness * (isRunning ? 1 : 0.4) * Number(isEngineOn), 0.3);
    for (const { voice, times } of engine.voices) ease(voice.frequency, (ENGINE.idle + ENGINE.perSpeed * Math.abs(speed)) * times, 0.3);
    ease(echo.gain, lerp(0.5, CAVE.echo, shelter), 0.5);
    ease(wind.gain, lerp(1, CAVE.wind, shelter), 0.8);
    ease(cave.voices.gain, CAVE.voices * shelter, 0.5);
    ease(cave.engine.gain, CAVE.engine * shelter, 0.5);
    ease(crackle.gain, isRadioOn && !isHushed ? 0.07 : 0, 0.2);
    if (!isRunning) return;
    if (shelter > 0.5 && now >= nextDrip) { // in a hush too: there is nothing else to hear
      drip(now);
      nextDrip = now + randomIn(CAVE.drips);
    }
    if (isMorning) return birds(now);
    updateHush(now, isHushed || now < deafUntil, ease);
    if (isHushed) return;
    if (nearness > 0 && now >= nextStep) {
      nextStep = Math.max(nextStep, now); // after a quiet spell, from now, not a burst of missed steps
      payalStep(nextStep, 0.03 + 0.2 * nearness);
      nextStep += lerp(STEP_INTERVAL[0], STEP_INTERVAL[1], nearness);
    }
    if (now >= nextBeat) {
      nextBeat = Math.max(nextBeat, now);
      heartbeat(nextBeat, 0.1 + 0.55 * nearness);
      nextBeat += 60 / lerp(HEART_RATE[0], HEART_RATE[1], nearness);
    }
    if (now >= nextOwl) {
      owl(now);
      nextOwl = now + randomIn(OWL_EVERY);
    }
    if (now >= nextWhisper) {
      whisper(now);
      nextWhisper = now + randomIn(WHISPER.every);
    }
    if (nearness > BREATH.from && now >= nextBreath) {
      playRecording(isLeftEar ? 'breath-left' : 'breath-right');
      isLeftEar = !isLeftEar;
      nextBreath = now + randomIn(BREATH.every);
    }
  }

  /** share: 0 to 1, as the player has set it. */
  function setVolume(share) {
    wanted = share * share; // the ear hears half the sound energy as much more than half as loud
    chosen?.gain.setTargetAtTime(wanted, context.currentTime, 0.03);
  }

  function updateHush(now, isHushed, ease) {
    if (isHushed && hushedSince === null) {
      hushedSince = now;
      hasStepped = false;
      ease(around.gain, HUSH.level, HUSH.in);
    } else if (!isHushed && hushedSince !== null) {
      hushedSince = null;
      ease(around.gain, 1, HUSH.out);
    } else if (isHushed && !hasStepped && now > hushedSince + HUSH.payalAfter) {
      hasStepped = true; // one step, quite near, on the driver's side
      payalStep(now, 0.16, 0.8);
    }
  }

  const payal = (time, pan) => payalStep(time, 0.3, pan || -0.3);
  const sounds = { payal, locks, boneSnaps, hornSticks, drop, paperTurns, found, whoosh, thud, crack, sting, powerDown, powerUp, bulbDies, horn, smash, yelp, deerBark, bats, swarm, gust, paperSlap, paperFlaps, paperTear, stillness, wetStep, creak, collapse, rattle, cough, pumpRuns, cranks, engineStarts, rumble, brakeSnaps, deadPedal, gravel, scrape };
  /** pan: -1 left to 1 right. */
  function play(name, pan = 0) {
    if (!context) return;
    if (sounds[name]) sounds[name](context.currentTime, pan);
    else playRecording(name, pan);
  }

  // --- the recordings ---

  function playRecording(name, pan = 0) {
    const { loudness, part } = RECORDINGS[name];
    if (part === 'scare') {
      stopRecordings('lead');
      stopRecordings('speech');
      deafen(context.currentTime);
    }
    const gain = gainOf(loudness, pan ? panned(pan, voices) : voices);
    startRecording(name, gain, part).start();
  }

  /** from: seconds into it. */
  function speak(name, pan, from) {
    if (!context) return;
    stopRecordings('speech');
    startRecording(name, gainOf(SPEECH.loudness, pan ? panned(pan, speech) : speech), 'speech').start(0, from);
  }

  function startRecording(name, gain, part) {
    const source = context.createBufferSource();
    source.buffer = recordings.get(name) ?? null; // null plays nothing
    source.connect(gain);
    const one = { source, gain, part };
    playing.push(one);
    source.onended = () => (playing = playing.filter((other) => other !== one));
    return source;
  }

  /** part: only those of this part, or all of them. */
  function stopRecordings(part) {
    if (!context) return;
    for (const one of playing) {
      if (part && one.part !== part) continue;
      one.gain.gain.setTargetAtTime(0, context.currentTime, 0.015); // cut dead, but without a click
      one.source.stop(context.currentTime + 0.1);
    }
  }

  // a few words of hers from one side
  function whisper(time) {
    const length = recordings.get('whispers')?.duration ?? 0;
    if (length <= WHISPER.lasts) return;
    const out = envelope(time, WHISPER.loudness, 0.6, WHISPER.lasts - 0.6, panned(Math.random() < 0.5 ? -0.9 : 0.9, around, echo));
    startRecording('whispers', out, 'voice').start(time, Math.random() * (length - WHISPER.lasts), WHISPER.lasts);
  }

  function deafen(time) {
    deafUntil = time + DEAFENED.lasts;
    tone(time + 0.3, 'sine', [[0, DEAFENED.pitch]], DEAFENED.loudness, 0.4, DEAFENED.lasts + 1);
  }

  // --- what never stops ---

  function startWind() {
    wind = gainOf(1, around);
    const gusts = oscillator('sine', 0.12);
    const filter = filterOf('bandpass', 400, 0.6, gainOf(0.05, wind));
    gusts.connect(gainOf(250, filter.frequency));
    const howling = filterOf('bandpass', 760, 14, gainOf(0.06, wind)); // the wind in the rocks, almost a voice
    const wavers = oscillator('sine', 0.07);
    wavers.connect(gainOf(190, howling.frequency));
    const source = noiseSource(true);
    source.connect(filter);
    source.connect(howling);
    for (const one of [source, gusts, wavers]) one.start();
  }

  function startDrone() {
    const deep = filterOf('lowpass', 150, 1, gainOf(DRONE.loudness, around));
    for (const pitch of DRONE.notes) {
      const note = oscillator('triangle', pitch);
      note.connect(deep);
      note.start();
    }
  }

  function startEngine() {
    const gain = gainOf(0, master);
    const muffle = filterOf('lowpass', 210, 0.8, gain);
    const voices = [['sawtooth', 1], ['sawtooth', 1.505], ['square', 0.5]].map(([type, times]) => {
      const voice = oscillator(type, ENGINE.idle * times);
      voice.connect(gainOf(0.4, muffle));
      voice.start();
      return { voice, times };
    });
    const tyres = noiseSource(true);
    tyres.connect(filterOf('lowpass', 320, 0.5, gainOf(0.5, gain)));
    tyres.start();
    engine = { gain, voices };
  }

  function startCrackle() {
    crackle = gainOf(0, master);
    const source = noiseSource(true);
    source.playbackRate.value = 0.7;
    source.connect(filterOf('bandpass', 2300, 0.9, crackle));
    source.start();
  }

  // --- Naina ---

  // one step of the payal: a few small bells ringing at once
  function payalStep(time, loudness, pan = 0) {
    const out = panned(pan, echo, master);
    for (let i = 0; i < 5; i++) tone(time + i * 0.013 + Math.random() * 0.012, 'sine', [[0, 3100 + Math.random() * 3600]], loudness * 0.42, 0.002, 0.11, out);
  }

  // one of her things is found: her payal, close by, and two notes of a lullaby that does not go on
  function found(time) {
    for (const [after, share] of [[0, 1], [0.24, 0.8], [0.5, 0.55]]) payalStep(time + after, 0.75 * share, -0.4);
    const out = panned(-0.3, echo, master);
    for (const [after, pitch] of [[0.15, 587], [0.75, 494]]) tone(time + after, 'sine', [[0, pitch]], 0.32, 0.05, 1.6, out);
  }

  function heartbeat(time, loudness) {
    for (const [after, share] of [[0, 1], [0.17, 0.7]]) tone(time + after, 'sine', [[0, 62], [0.12, 38]], loudness * share, 0.01, 0.14);
  }

  // --- the night ---

  function owl(time) {
    const out = panned(Math.random() * 1.6 - 0.8, echo, around);
    for (const [after, lasts] of [[0, 0.16], [0.3, 0.14], [0.52, 0.55]]) tone(time + after, 'sine', [[0, 385], [lasts, 345]], 0.055, 0.04, lasts, out);
  }

  // the kakar's alarm: one hoarse bark
  function deerBark(time, pan) {
    const out = panned(pan, echo, shock);
    for (const after of [0, 0.34]) {
      const rasp = filterOf('bandpass', 900, 1.5, out);
      tone(time + after, 'sawtooth', [[0, 520], [0.05, 690], [0.2, 300]], 0.6, 0.01, 0.2, rasp);
      filteredNoise(time + after, 1300, 1, 0.3, 0.01, 0.16, out);
    }
  }

  // the first birds: short calls from here and there
  function birds(time) {
    if (time < nextBird) return;
    nextBird = time + randomIn(BIRDS.every);
    const out = panned(Math.random() * 1.8 - 0.9, echo, master);
    const pitch = BIRDS.pitch * (0.8 + Math.random() * 0.5);
    const calls = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < calls; i++) tone(time + i * 0.13, 'sine', [[0, pitch], [0.04, pitch * 1.28], [0.1, pitch * 0.92]], BIRDS.loudness, 0.012, 0.09, out);
  }

  function yelp(time) {
    for (const after of [0.02, 0.24, 0.42]) tone(time + after, 'sawtooth', [[0, 900], [0.05, 1500], [0.17, 620]], 0.26, 0.01, 0.16, filterOf('bandpass', 1500, 1.4, shock));
  }

  function bats(time) {
    screech(time, { cries: 34, wings: 26, lasts: 1.7, loudness: 0.05 });
  }
  function swarm(time) {
    screech(time, { cries: 110, wings: 44, lasts: 2.4, loudness: 0.085 });
  }

  function screech(time, { cries, wings, lasts, loudness }) {
    for (let i = 0; i < cries; i++) {
      const pitch = 3800 + Math.random() * 3800;
      tone(time + Math.random() * lasts, 'square', [[0, pitch], [0.05, pitch * 0.62]], loudness, 0.003, 0.05, panned(Math.random() * 2 - 1, shock));
    }
    for (let i = 0; i < wings; i++) flutter(time + 0.2 + i * 0.055, Math.random() * 2 - 1);
  }

  function flutter(time, pan) {
    filteredNoise(time, 500 + Math.random() * 500, 1, 0.22, 0.006, 0.045, panned(pan, shock));
  }

  // --- the shocks ---

  /** The jump: clashing high notes over a deep hit. */
  function sting(time) {
    for (const pitch of SIREN_OF_PITCHES) tone(time, 'sawtooth', [[0, pitch], [0.8, pitch * 1.06]], 0.17, 0.004, 0.95, shock); // rising: it does not let go
    tone(time, 'sine', [[0, 95], [0.45, 29]], 1, 0.003, 0.8, shock);
    filteredNoise(time, 1800, 0.8, 0.5, 0.002, 0.3, shock);
  }

  function thud(time) {
    tone(time, 'sine', [[0, 74], [0.5, 27]], 0.9, 0.004, 0.6, shock);
    filteredNoise(time, 300, 1, 0.4, 0.002, 0.17, shock);
  }

  /** The car hits something that gives way: metal, then something soft. */
  function smash(time) {
    thud(time);
    filteredNoise(time, 1100, 0.6, 0.9, 0.001, 0.16, shock);
    filteredNoise(time + 0.03, 420, 0.7, 0.7, 0.004, 0.28, shock);
    for (const pitch of [187, 311, 463]) tone(time, 'square', [[0, pitch], [0.3, pitch * 0.94]], 0.09, 0.002, 0.28, shock);
  }

  // glass: a sharp snap, then splinters
  function crack(time) {
    filteredNoise(time, 4500, 0.7, 0.7, 0.001, 0.09, shock);
    for (let i = 1; i <= 6; i++) filteredNoise(time + i * 0.045 + Math.random() * 0.03, 5500 + Math.random() * 3500, 3, 0.25, 0.001, 0.05, shock);
  }

  function whoosh(time, pan) {
    const filter = filterOf('bandpass', 200, 2, envelope(time, 0.5, 0.25, 0.55, panned(pan, shock)));
    sweep(filter.frequency, time, [[0, 200], [0.35, 2200], [0.8, 200]]);
    const source = noiseSource(false);
    source.connect(filter);
    runFor(source, time, 0.9);
  }

  // the headlights dying, and coming back: a relay's clunk, a hum that falls or returns
  function powerDown(time) {
    filteredNoise(time, 2600, 3, 0.5, 0.001, 0.03, shock);
    tone(time, 'sawtooth', [[0, 120], [0.7, 24]], 0.4, 0.01, 0.75, filterOf('lowpass', 500, 1, shock));
  }
  function powerUp(time) {
    filteredNoise(time, 3400, 3, 0.45, 0.001, 0.03, shock);
    tone(time, 'sawtooth', [[0, 100]], 0.12, 0.005, 0.18, filterOf('bandpass', 400, 1.5, shock));
  }

  // --- the tunnel ---

  // the wind comes down the tunnel, with a howl in it and the papers on it
  function gust(time) {
    const source = noiseSource(true);
    for (const [from, to, q, loudness] of [[180, 900, 0.8, 0.7], [420, 1150, 12, 0.6]]) {
      const filter = filterOf('bandpass', from, q, envelope(time, loudness, 0.8, 1, panned(0, shock, echo)));
      sweep(filter.frequency, time, [[0, from], [0.9, to], [1.8, from]]);
      source.connect(filter);
    }
    runFor(source, time, 1.9);
    for (let i = 0; i < 12; i++) flutter(time + 0.3 + i * 0.05, Math.random() * 2 - 1);
  }

  function paperSlap(time) {
    for (const after of [0, 0.07, 0.16]) filteredNoise(time + after, 1500, 0.6, 0.8, 0.001, 0.07, shock);
    tone(time, 'sine', [[0, 120], [0.15, 50]], 0.6, 0.002, 0.18, shock);
  }

  // its edges beat against the glass for as long as it stays there, harder and harder
  function paperFlaps(time) {
    for (let after = 0.2; after < GUST.sticks; after += 0.05 + Math.random() * 0.07) {
      filteredNoise(time + after, 1100 + Math.random() * 900, 1, 0.07 + 0.13 * (after / GUST.sticks), 0.003, 0.04, panned(Math.random() * 1.2 - 0.6, shock));
    }
  }

  function paperTear(time) {
    for (let i = 0; i < 14; i++) filteredNoise(time + i * 0.018, 2200 + i * 190, 1.2, 0.5, 0.001, 0.03, shock);
  }

  // everything stops for a moment, as if the danger were over
  function stillness(time) {
    deafUntil = Math.max(deafUntil, time + STILLNESS);
  }

  // an old bridge under the wheels: loose planks, and the iron that takes the weight
  function creak(time) {
    for (const after of [0, 0.11 + Math.random() * 0.05]) filteredNoise(time + after, 170 + Math.random() * 90, 2, 0.75, 0.004, 0.08, shock);
    const pitch = 95 + Math.random() * 70;
    const out = filterOf('bandpass', 620, 3, panned(Math.random() * 1.4 - 0.7, shock, echo));
    tone(time + 0.08, 'sawtooth', [[0, pitch], [0.25, pitch * 1.25], [0.6, pitch * 0.85]], 0.3, 0.12, 0.6, out);
  }

  // the iron tears, the planks snap
  function collapse(time) {
    smash(time);
    tone(time, 'sawtooth', [[0, 210], [0.5, 120], [1.6, 48]], 0.4, 0.02, 1.7, filterOf('bandpass', 700, 2, panned(0, shock, echo)));
    for (let k = 0; k < 9; k++) filteredNoise(time + Math.random() * 1.1, 700 + Math.random() * 1500, 2, 0.4, 0.002, 0.05, panned(Math.random() * 1.6 - 0.8, shock));
  }

  // --- the left town ---

  // fists on a steel shutter, from inside
  function rattle(time, pan) {
    const out = panned(pan, shock, echo);
    tone(time, 'sine', [[0, 105], [0.16, 48]], 0.5, 0.002, 0.18, out);
    for (let k = 0; k < 7; k++) {
      const after = k * 0.085 + Math.random() * 0.03;
      filteredNoise(time + after, 850 + Math.random() * 900, 2.5, 0.5 * (1 - k / 9), 0.001, 0.06, out);
      tone(time + after, 'square', [[0, 205 + Math.random() * 90]], 0.07 * (1 - k / 9), 0.001, 0.07, out);
    }
  }

  // the engine gets air instead of petrol
  function cough(time) {
    for (const after of [0, 0.16, 0.4]) {
      filteredNoise(time + after, 190, 1.4, 0.8, 0.004, 0.11, shock);
      tone(time + after, 'sawtooth', [[0, 62], [0.1, 34]], 0.45, 0.004, 0.12, filterOf('lowpass', 420, 1, shock));
    }
  }

  // an old pump: its motor, the petrol in the hose, and a bell for every litre
  function pumpRuns(time) {
    const lasts = 6.2;
    const out = panned(-0.6, shock);
    for (const pitch of [50, 100.6]) tone(time, 'sawtooth', [[0, pitch * 0.4], [0.5, pitch]], 0.16, 0.3, lasts, filterOf('lowpass', 380, 1, out));
    for (let after = 0.5; after < lasts; after += 0.12 + Math.random() * 0.1) filteredNoise(time + after, 300 + Math.random() * 420, 5, 0.22, 0.02, 0.09, out);
    for (let after = 0.9; after < lasts; after += 0.95) tone(time + after, 'sine', [[0, 2140]], 0.13, 0.001, 0.5, out);
  }

  // the starter turns, and turns, and the engine does not want to
  function cranks(time) {
    for (let k = 0; k < 11; k++) {
      const after = k * 0.145;
      tone(time + after, 'sawtooth', [[0, 88], [0.06, 128], [0.13, 72]], 0.42, 0.015, 0.11, filterOf('bandpass', 520, 1.3, shock));
      filteredNoise(time + after, 1250, 2, 0.16, 0.01, 0.07, shock);
    }
  }

  function engineStarts(time) {
    tone(time, 'sawtooth', [[0, 38], [0.28, 128], [0.9, 66]], 0.55, 0.03, 1, filterOf('lowpass', 620, 1, shock));
    filteredNoise(time, 240, 0.8, 0.6, 0.02, 0.5, shock);
  }

  // --- the endings ---

  // all four doors at once
  function locks(time) {
    for (const after of [0, 0.07]) {
      filteredNoise(time + after, 1500, 2, 0.9, 0.001, 0.05, shock);
      tone(time + after, 'square', [[0, 190], [0.06, 80]], 0.4, 0.002, 0.08, shock);
    }
    thud(time + 0.02);
  }

  // a wet crack, close to the ear
  function boneSnaps(time) {
    for (const [after, pitch] of [[0, 2300], [0.028, 1500], [0.05, 2900], [0.09, 1100]]) filteredNoise(time + after, pitch, 2.5, 1, 0.001, 0.035, shock);
    tone(time, 'triangle', [[0, 260], [0.07, 70]], 0.7, 0.001, 0.09, shock);
    filteredNoise(time + 0.05, 420, 1, 0.35, 0.01, 0.16, shock);
  }

  // his head lies on it
  function hornSticks(time) {
    for (const pitch of [349, 440]) tone(time, 'sawtooth', [[0, pitch]], 0.22, 0.02, 4, filterOf('lowpass', 1700, 0.7, shock));
  }

  // --- the last descent ---

  // a boulder on its way down the hillside
  function rumble(time, pan) {
    const out = panned(pan, shock, echo);
    for (let k = 0; k < 9; k++) {
      const after = k * 0.13 + Math.random() * 0.05;
      filteredNoise(time + after, 90 + Math.random() * 130, 1.2, 0.9, 0.006, 0.13, out);
      tone(time + after, 'sine', [[0, 70 + Math.random() * 25], [0.12, 34]], 0.6, 0.004, 0.15, out);
      if (k % 2) filteredNoise(time + after + 0.04, 1300 + Math.random() * 1400, 2, 0.22, 0.002, 0.05, out); // small stones with it
    }
  }

  // the cable parts under the floor, and the air goes out of it
  function brakeSnaps(time) {
    for (const pitch of [233, 349, 988, 1480]) tone(time, 'square', [[0, pitch], [0.5, pitch * 0.7]], 0.16, 0.001, 0.55, filterOf('bandpass', 1200, 0.8, shock));
    filteredNoise(time, 3200, 1.2, 0.9, 0.001, 0.07, shock);
    filteredNoise(time + 0.06, 5200, 0.8, 0.35, 0.02, 0.9, shock);
    tone(time, 'sine', [[0, 88], [0.3, 32]], 0.9, 0.003, 0.4, shock);
  }

  // the pedal goes to the floor, and nothing is there
  function deadPedal(time) {
    filteredNoise(time, 260, 1.5, 0.45, 0.003, 0.07, shock);
    tone(time, 'sine', [[0, 120], [0.07, 60]], 0.35, 0.002, 0.09, shock);
    filteredNoise(time + 0.05, 4200, 1.5, 0.07, 0.02, 0.2, shock);
  }

  // each of these two is a piece of a noise that goes on: they come one after the other for as long as it lasts
  function gravel(time, pan) {
    const out = panned(pan, shock);
    filteredNoise(time, 480, 0.6, 0.55, 0.03, 0.2, out);
    for (let k = 0; k < 6; k++) filteredNoise(time + Math.random() * 0.14, 1600 + Math.random() * 3200, 3, 0.3, 0.001, 0.025, out);
  }

  function scrape(time, pan) {
    const out = panned(pan, shock);
    filteredNoise(time, 2500, 1.4, 0.5, 0.02, 0.19, out);
    const pitch = 610 + Math.random() * 260;
    tone(time, 'sawtooth', [[0, pitch], [0.16, pitch * 1.2]], 0.2, 0.02, 0.18, filterOf('bandpass', 1900, 2.5, out));
  }

  // a bare wet foot on the road, close by
  function wetStep(time) {
    const out = panned(0, shock, echo);
    filteredNoise(time, 420 + Math.random() * 120, 1.2, 0.7, 0.004, 0.09, out);
    filteredNoise(time + 0.03, 1900 + Math.random() * 600, 1.5, 0.22, 0.005, 0.07, out);
  }

  function drip(time) {
    const pitch = 900 + Math.random() * 900;
    tone(time, 'sine', [[0, pitch], [0.05, pitch * 1.7]], 0.09, 0.002, 0.06, panned(Math.random() * 1.8 - 0.9, echo, around));
  }

  // from the seat into the water on the car's floor, close by in the silence
  function drop(time) {
    const out = panned(0.1, echo, master);
    tone(time, 'sine', [[0, 620], [0.07, 1480]], 0.4, 0.002, 0.09, out);
    tone(time + 0.05, 'sine', [[0, 1100], [0.05, 1900]], 0.14, 0.002, 0.06, out);
  }

  function paperTurns(time) {
    for (const after of [0, 0.09, 0.15, 0.31]) filteredNoise(time + after, 2600 + Math.random() * 1800, 0.8, 0.28, 0.012, 0.09);
  }

  function bulbDies(time) {
    const out = panned(0, shock, echo);
    filteredNoise(time, 2400, 3, 0.5, 0.001, 0.03, out);
    tone(time, 'sine', [[0, 88], [0.25, 34]], 0.5, 0.003, 0.3, out);
    tone(time + 0.02, 'sine', [[0, 5200], [0.2, 4700]], 0.05, 0.001, 0.2, out);
  }

  // an old car's horn: two notes that do not quite agree, and then the battery gives out
  function horn(time) {
    const out = filterOf('lowpass', 1900, 0.7, panned(-0.4, shock, echo));
    for (const pitch of [392, 494.5]) tone(time, 'sawtooth', [[0, pitch], [1.5, pitch * 0.98], [2.5, pitch * 0.55]], 0.3, 0.012, 2.6, out);
  }

  // --- the building blocks ---

  function tone(time, type, pitches, loudness, attack, release, output = master) {
    const voice = glide(type, time, pitches);
    voice.connect(envelope(time, loudness, attack, release, output));
    runFor(voice, time, attack + release + 0.05);
  }

  function glide(type, time, pitches) {
    const voice = context.createOscillator();
    voice.type = type;
    sweep(voice.frequency, time, pitches);
    return voice;
  }

  function sweep(param, time, values) {
    values.forEach(([after, value], i) => (i ? param.exponentialRampToValueAtTime(value, time + after) : param.setValueAtTime(value, time + after)));
  }

  function filteredNoise(time, frequency, q, loudness, attack, release, output = master) {
    const source = noiseSource(false);
    source.connect(filterOf('bandpass', frequency, q, envelope(time, loudness, attack, release, output)));
    source.start(time, Math.random());
    source.stop(time + attack + release + 0.05);
  }

  function runFor(source, time, seconds) {
    source.start(time);
    source.stop(time + seconds);
  }

  function oscillator(type, frequency) {
    const voice = context.createOscillator();
    voice.type = type;
    voice.frequency.value = frequency;
    return voice;
  }

  function filterOf(type, frequency, q, output) {
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    filter.connect(output);
    return filter;
  }

  function gainOf(value, output) {
    const gain = context.createGain();
    gain.gain.value = value;
    gain.connect(output);
    return gain;
  }

  function panned(pan, ...outputs) {
    const side = context.createStereoPanner();
    side.pan.value = pan;
    for (const output of outputs) side.connect(output);
    return side;
  }

  function noiseSource(isLooped) {
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = isLooped;
    return source;
  }

  // rises to peak in attack seconds and dies away over release seconds
  function envelope(time, peak, attack, release, output) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(peak, time + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + attack + release);
    gain.connect(output);
    return gain;
  }

  /** The player is away, on a call or in another app: no sound at all until wake(). */
  const sleep = () => context?.suspend();
  const wake = () => context?.resume();

  return { start, update, play, speak, stopRecordings, setVolume, sleep, wake };
}

function noiseBuffer(context) {
  const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
}

// the valley: noise that dies away over two seconds, different in each ear
function echoBuffer(context) {
  const length = context.sampleRate * 2;
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (const ear of [0, 1]) {
    const samples = buffer.getChannelData(ear);
    for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3.2;
  }
  return buffer;
}

const lerp = (from, to, share) => from + (to - from) * share;
const randomIn = ([from, to]) => lerp(from, to, Math.random());
