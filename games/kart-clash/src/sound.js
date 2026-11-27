// Kart Clash sounds, all made with WebAudio at run time (no audio files).
// Loops (main.js calls frame() every frame): the player's engine (pitch follows the speed, it growls on the throttle
// and whines on a boost; it revs on the grid too), the other karts as one engine voice made from the nearest ones,
// tyre squeal from slides and drifts, the floor under the wheels (rolling on asphalt / concrete / dirt / snow, mud
// squelch, ice hiss) and the crowd in the stands, which cheers at knockouts.
// One-shots from the sim's events (onEvents() after each sim step): bumps, wall hits, knockout blasts, shield blocks,
// item boxes (a roulette for the player), boost / shield / oil / shockwave, spin-outs, cones, bumpers, boost pads,
// drift boosts and the chimes when a drift charges. They are placed by where they happen: quieter and panned left or
// right the farther they are from the camera.
// Match cues: 3-2-1 beeps and GO, a tick every second in the last 10, the horn at the end. Menus: clicks, a tick when
// trying a paint on, a till for a buy, a "nope". Results: a win or lost phrase, coin ticks while the coins count, a
// chime for a new arena. Behind the menus the demo match plays quiet and muffled; a pause silences the match.
// Browsers only allow audio after a user gesture, so the audio context is made on the first key press or tap.
// Everything runs through a low-pass and a limiter so nothing is harsh.
// The horror page (HORROR) adds horror-sound.js: an echo, its own background and crowd, and its own cues.

import { P, chargeLevel, speed } from './sim.js';
import { HORROR } from './theme.js';
import * as NightSound from './horror-sound.js';

let ac = null;
let master = null; // mute
let bus = null; // everything
let world = null; // the match (muffled behind the menus, silent in a pause)
let muffle = null;
let uiBus = null; // menus, cues, results
let noiseBuf = null;
let loops = null;
let muted = false;
const VOLUME = 0.85;

function init() {
  if (ac) {
    if (ac.state === 'suspended') ac.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain();
  master.gain.value = muted ? 0 : VOLUME;
  bus = ac.createGain();
  world = ac.createGain();
  world.gain.value = 0;
  muffle = ac.createBiquadFilter();
  muffle.type = 'lowpass';
  muffle.frequency.value = 1000;
  muffle.Q.value = 0.5;
  uiBus = ac.createGain();
  const tame = ac.createBiquadFilter();
  tame.type = 'lowpass';
  tame.frequency.value = 9000;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.knee.value = 6;
  comp.ratio.value = 10;
  comp.attack.value = 0.002;
  comp.release.value = 0.15;
  world.connect(muffle);
  muffle.connect(bus);
  uiBus.connect(bus);
  bus.connect(master);
  master.connect(tame);
  tame.connect(comp);
  comp.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  loops = makeLoops();
  if (HORROR) NightSound.start({ ac, master, bus, uiBus, noiseBuf });
}
addEventListener('keydown', init);
addEventListener('pointerdown', init);
addEventListener('visibilitychange', () => {
  if (!ac) return;
  if (document.hidden) ac.suspend();
  else ac.resume();
});

export function setMuted(m) {
  muted = m;
  if (master) master.gain.setTargetAtTime(m ? 0 : VOLUME, ac.currentTime, 0.02);
}

// ---------- building blocks ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function noise(dur, type, freq, q, gain, dst, when = 0, f1 = null) {
  const t = ac.currentTime + when;
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  f.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + Math.min(0.015, dur * 0.3));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(dst);
  src.start(t, Math.random() * 1.5);
  src.stop(t + dur + 0.02);
}

function tone(type, f0, f1, dur, gain, dst, when = 0, attack = 0.005) {
  const t = ac.currentTime + when;
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(dst);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** A bright bell: a sine with a quieter octave and a high partial. */
function bell(f, gain, dst, when = 0, dur = 0.5) {
  tone('sine', f, f, dur, gain, dst, when, 0.003);
  tone('sine', f * 2.01, f * 2.01, dur * 0.6, gain * 0.3, dst, when, 0.003);
  tone('sine', f * 3.98, f * 3.98, dur * 0.3, gain * 0.1, dst, when, 0.003);
}

/** A panner on the match bus, for a sound at screen side pan (-1..1). */
function panned(pan) {
  if (Math.abs(pan) < 0.05) return world;
  const p = ac.createStereoPanner();
  p.pan.value = pan;
  p.connect(world);
  return p;
}

// ---------- where the camera is: one-shots get quieter and pan with distance ----------
const ear = { x: 0, y: 0, half: 640 };
const FAR = 650; // at this distance a sound is at half loudness
/** { g, dst } for a sound at (x, y), or null when it is too far away to bother. */
function at(x, y) {
  const dx = x - ear.x, dy = y - ear.y;
  const d = Math.hypot(dx, dy);
  if (!Number.isFinite(d)) return null;
  const g = 1 / (1 + (d / FAR) ** 2);
  if (g < 0.06) return null;
  return { g, dst: panned(clamp(dx / ear.half, -1, 1) * 0.75) };
}
const near = () => ({ g: 1, dst: world });

// a few sounds are rate-limited so 8 karts in a pile-up do not stack up dozens of voices
const lastAt = {};
function gate(name, gap) {
  const t = ac.currentTime;
  if (t - (lastAt[name] || -1) < gap) return false;
  lastAt[name] = t;
  return true;
}

// ---------- loops ----------
function loopNoise(type, freq, q, dst) {
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ac.createGain();
  g.gain.value = 0;
  src.connect(f);
  f.connect(g);
  g.connect(dst);
  src.start(0, Math.random() * 1.5);
  return { f, g };
}

/** An engine: a buzzy saw with a square an octave down, through a low-pass, with a rough flutter. */
function engine(a, b, detune) {
  const out = ac.createStereoPanner();
  out.connect(world);
  const g = ac.createGain();
  g.gain.value = 0;
  const f = ac.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 600;
  f.Q.value = 2;
  const o1 = ac.createOscillator();
  o1.type = a;
  o1.frequency.value = 60;
  const o2 = ac.createOscillator();
  o2.type = b;
  o2.frequency.value = 30;
  o2.detune.value = detune;
  const m2 = ac.createGain();
  m2.gain.value = 0.6;
  // flutter: the firing of a small engine, a fast wobble on the loudness
  const lfo = ac.createOscillator();
  lfo.type = 'triangle';
  lfo.frequency.value = 25;
  const lg = ac.createGain();
  lg.gain.value = 0.35;
  const amp = ac.createGain();
  amp.gain.value = 0.65;
  lfo.connect(lg);
  lg.connect(amp.gain);
  o1.connect(f);
  o2.connect(m2);
  m2.connect(f);
  f.connect(amp);
  amp.connect(g);
  g.connect(out);
  o1.start();
  o2.start();
  lfo.start();
  return { o1, o2, f, g, lfo, out };
}

function makeLoops() {
  const mine = engine('sawtooth', 'square', 0);
  // the boost whine on top of the player's engine
  const whine = ac.createOscillator();
  whine.type = 'sawtooth';
  const wf = ac.createBiquadFilter();
  wf.type = 'bandpass';
  wf.frequency.value = 1400;
  wf.Q.value = 3;
  const wg = ac.createGain();
  wg.gain.value = 0;
  whine.connect(wf);
  wf.connect(wg);
  wg.connect(world);
  whine.start();
  const crowdLo = loopNoise('bandpass', 600, 0.8, world);
  const crowdHi = loopNoise('bandpass', 1500, 1.2, world);
  return {
    mine,
    whine: { o: whine, f: wf, g: wg },
    others: engine('sawtooth', 'triangle', 14),
    squeal: loopNoise('bandpass', 1700, 5, world),
    floor: loopNoise('bandpass', 400, 0.8, world),
    crowdLo,
    crowdHi,
  };
}

// ---------- every frame ----------
const MODE = {
  // match bus loudness and how open its low-pass is
  game: { g: 1, f: 16000 },
  results: { g: 0.45, f: 1800 },
  menu: { g: 0.32, f: 1000 },
  pause: { g: 0, f: 600 },
};
const FLOOR = {
  asphalt: { type: 'bandpass', f: 380, q: 0.8, g: 0.03 },
  concrete: { type: 'bandpass', f: 520, q: 0.8, g: 0.03 },
  dirt: { type: 'bandpass', f: 760, q: 0.6, g: 0.045 },
  snow: { type: 'bandpass', f: 1900, q: 0.9, g: 0.035 },
  mud: { type: 'lowpass', f: 260, q: 4, g: 0.12 },
  ice: { type: 'highpass', f: 4200, q: 0.7, g: 0.03 },
};
let cheer = 0; // the crowd swells after a knockout and dies down
let crowdT = 0;
let lastCharge = 0;
let prevMode = '';

/**
 * s = { mode: 'game' | 'results' | 'menu' | 'pause', world, me (the player's kart), throttle (-1..1, the keys; also
 * before the start), cam: { x, y, z }, halfW (half the view width in world units) }.
 */
export function frame(dt, s) {
  if (!ac || ac.state !== 'running') return;
  const t = ac.currentTime;
  const L = loops;
  ear.x = s.cam.x;
  ear.y = s.cam.y;
  ear.half = s.halfW;
  const md = MODE[s.mode] || MODE.game;
  if (s.mode !== prevMode) {
    world.gain.setTargetAtTime(md.g, t, s.mode === 'pause' ? 0.04 : 0.15);
    muffle.frequency.setTargetAtTime(md.f, t, 0.12);
    prevMode = s.mode;
  }
  const me = s.me, w = s.world;
  const live = me.out <= 0;
  const sp = live ? speed(me) : 0;
  const spd = clamp(sp / P.maxSpeed, 0, 1.6);
  const thr = live ? clamp(s.throttle, -1, 1) : 0;
  const boosting = live && me.boost > 0;

  // the player's engine
  const pitch = 52 + 118 * Math.min(1.25, spd) + Math.max(0, thr) * 10 + (boosting ? 30 : 0);
  L.mine.o1.frequency.setTargetAtTime(pitch, t, 0.06);
  L.mine.o2.frequency.setTargetAtTime(pitch * 0.5, t, 0.06);
  L.mine.lfo.frequency.setTargetAtTime(18 + pitch * 0.22, t, 0.1);
  L.mine.f.frequency.setTargetAtTime(500 + 1400 * Math.max(0, thr) + 900 * Math.min(1, spd), t, 0.08);
  L.mine.g.gain.setTargetAtTime(live ? 0.05 + 0.05 * Math.max(0, thr) + 0.03 * Math.min(1, spd) : 0, t, live ? 0.08 : 0.2);
  L.whine.o.frequency.setTargetAtTime(pitch * 6, t, 0.08);
  L.whine.g.gain.setTargetAtTime(boosting ? 0.035 * Math.min(1, me.boost / 0.4) : 0, t, 0.08);

  // the other karts: one voice from the nearest, louder when several are close
  let sum = 0, panSum = 0, nearSp = 0, nearW = 0, slipOthers = 0;
  for (const k of w.karts) {
    if (k === me || k.out > 0) continue;
    const dx = k.x - ear.x, dy = k.y - ear.y;
    const wt = 1 / (1 + (Math.hypot(dx, dy) / 420) ** 2);
    sum += wt;
    panSum += wt * clamp(dx / ear.half, -1, 1);
    if (wt > nearW) {
      nearW = wt;
      nearSp = speed(k);
    }
    const slip = k.drift ? 0.7 : clamp((Math.abs(k.slip) - 110) / 260, 0, 1);
    slipOthers = Math.max(slipOthers, slip * wt);
  }
  const op = 60 + 105 * clamp(nearSp / P.maxSpeed, 0, 1.4);
  L.others.o1.frequency.setTargetAtTime(op, t, 0.12);
  L.others.o2.frequency.setTargetAtTime(op * 0.5, t, 0.12);
  L.others.lfo.frequency.setTargetAtTime(16 + op * 0.2, t, 0.15);
  L.others.f.frequency.setTargetAtTime(700, t, 0.2);
  L.others.g.gain.setTargetAtTime(0.045 * Math.min(1.4, sum), t, 0.15);
  L.others.out.pan.setTargetAtTime(sum > 0 ? clamp(panSum / sum, -1, 1) * 0.6 : 0, t, 0.15);

  // tyres: squeal in a slide or a drift, the floor under the wheels
  const slipMe = !live ? 0 : me.drift ? 0.55 + 0.45 * Math.min(1, Math.abs(me.slip) / 220) : clamp((Math.abs(me.slip) - 90) / 240, 0, 1);
  const onMud = live && me.surf === 'mud';
  const sq = onMud ? 0 : Math.max(slipMe, slipOthers * 0.45) * (me.surf === 'ice' ? 0.35 : 1);
  L.squeal.g.gain.setTargetAtTime(0.055 * sq, t, 0.05);
  L.squeal.f.frequency.setTargetAtTime(1500 + 500 * sq + 120 * Math.sin(t * 9), t, 0.05);
  const fl = FLOOR[live && me.surf ? me.surf : w.arena.floor] || FLOOR.asphalt;
  if (L.floor.f.type !== fl.type) L.floor.f.type = fl.type;
  L.floor.f.frequency.setTargetAtTime(fl.f * (0.8 + 0.4 * Math.min(1, spd)), t, 0.1);
  L.floor.f.Q.setTargetAtTime(fl.q, t, 0.1);
  L.floor.g.gain.setTargetAtTime(fl.g * Math.min(1, spd), t, 0.08);

  // the crowd: a murmur that rises and falls, a roar after a knockout
  crowdT += dt;
  cheer = Math.max(0, cheer - dt * 0.45);
  if (HORROR) NightSound.crowd(dt, cheer, md.g); // the dead crowd: whispers and a wailing choir
  else {
    const sway = 0.5 + 0.5 * Math.sin(crowdT * 0.37) * Math.sin(crowdT * 0.13 + 2);
    L.crowdLo.g.gain.setTargetAtTime(0.022 + 0.01 * sway + 0.07 * cheer, t, 0.25);
    L.crowdLo.f.frequency.setTargetAtTime(560 + 300 * cheer, t, 0.3);
    L.crowdHi.g.gain.setTargetAtTime(0.006 + 0.004 * sway + 0.05 * cheer, t, 0.2);
  }

  // drift charge chimes (the sparks turn blue, then orange)
  const lvl = live ? chargeLevel(me) : 0;
  if (lvl > lastCharge && s.mode === 'game') sfx.charge(lvl);
  lastCharge = lvl;
}

/** After each sim step: the step's events as sounds. demo = the match behind the menus (kart 0 is just one more bot). */
export function onEvents(w, demo = false) {
  if (!ac || ac.state !== 'running') return;
  let n = 0; // voices started this step
  for (const ev of w.events) {
    if (n > 6) break;
    // a few events (drift boosts) carry no position: use the kart's
    const k = w.karts[ev.kart];
    const e = ev.x === undefined && k ? { ...ev, x: k.x, y: k.y } : ev;
    const me = demo ? -1 : 0;
    const mine = e.kart === me || e.a === me || e.b === me;
    switch (e.type) {
      case 'bump': {
        if (e.v < 70 || !gate('bump', 0.04)) break;
        const p = mine ? near() : at(e.x, e.y);
        if (p) sfx.bump(e.v, p, mine), n++;
        break;
      }
      case 'wall': {
        if (e.v < 90 || !(mine || gate('wall', 0.05))) break;
        const p = mine ? near() : at(e.x, e.y);
        if (p) sfx.wall(e.v, p), n++;
        break;
      }
      case 'hit':
        if (e.kart === me && e.amount > 4) sfx.hurt(e.amount), n++;
        break;
      case 'ko': {
        const p = e.kart === me || e.by === me ? near() : at(e.x, e.y);
        sfx.blast(p || { g: 0.08, dst: world });
        if (e.by === me) sfx.koMine();
        if (e.kart === me) sfx.wrecked();
        cheer = Math.min(1, cheer + (e.by === me ? 1 : 0.45));
        n += 2;
        break;
      }
      case 'block': {
        const p = mine ? near() : at(e.x, e.y);
        if (p && gate('block', 0.08)) sfx.block(p), n++;
        break;
      }
      case 'spawn':
        if (e.kart === me) sfx.spawn(), n++;
        break;
      case 'pickup': {
        if (e.kart === me) sfx.roulette(), n++;
        else {
          const p = at(e.x, e.y);
          if (p) sfx.boxPop(p), n++;
        }
        break;
      }
      case 'item': {
        const p = e.kart === me ? near() : at(e.x, e.y);
        if (p) sfx[e.item](p), n++;
        break;
      }
      case 'spin': {
        const p = mine ? near() : at(e.x, e.y);
        if (p) sfx.spin(p), n++;
        break;
      }
      case 'cone': {
        if (!gate('cone', 0.05)) break;
        const p = mine ? near() : at(e.x, e.y);
        if (p) sfx.cone(p), n++;
        break;
      }
      case 'bumper': {
        if (!gate('bumper', 0.08)) break;
        const p = at(e.x, e.y);
        if (p) sfx.bumper(p), n++;
        break;
      }
      case 'pad': {
        const p = e.kart === me ? near() : at(e.x, e.y);
        if (p && (e.kart === me || gate('pad', 0.1))) sfx.pad(p), n++;
        break;
      }
      case 'boost': {
        const p = e.kart === me ? near() : at(e.x, e.y);
        if (p && (e.kart === me || gate('boostO', 0.1))) sfx.driftBoost(e.level, p), n++;
        break;
      }
    }
  }
}

// ---------- match cues: the countdown, the last 10 seconds, the horn ----------
let cue = { m: null, n: 0, phase: '', sec: 0 };
/** Called every frame during a real match (not the demo). */
export function matchCues(m) {
  if (!ac) return;
  if (cue.m !== m) cue = { m, n: 99, phase: m.phase, sec: 99 };
  if (m.phase === 'count') {
    const n = Math.ceil(m.count);
    if (n !== cue.n && n >= 1 && n <= 3) sfx.count(n);
    cue.n = n;
  } else if (m.phase === 'race') {
    if (cue.phase === 'count') sfx.go();
    const s = Math.ceil(m.time);
    if (s !== cue.sec && s >= 1 && s <= 10) sfx.lastTen(s);
    cue.sec = s;
  } else if (m.phase === 'end' && cue.phase === 'race') sfx.horn();
  cue.phase = m.phase;
}

// ---------- the results card: in step with its animation (ui.js drawResults) ----------
let rc = { r: null, t: -1 };
/** r = main.js's result, t = seconds since the card came up. */
export function resultCues(r, t) {
  if (!ac) return;
  if (rc.r !== r) {
    rc = { r, t: -1 };
    if (r.won) sfx.win();
    else sfx.lose();
  }
  const was = rc.t;
  rc.t = t;
  if (t > 0.7 && t < 1.3 && r.coins.total > 0 && ac.currentTime - lastTick >= 0.06) {
    lastTick = ac.currentTime;
    sfx.coinTick();
  }
  if (was < 1.3 && t >= 1.3 && (r.unlocked >= 0 || r.allWon)) sfx.unlock();
}

// ---------- one-shots ----------
// p = { g: loudness 0..1, dst: the (panned) node to play into }
const C5 = 523.25;
const semi = (f, n) => f * 2 ** (n / 12);
let lastTick = 0;
export const sfx = {
  /** Kart against kart: a rubbery thump and a clunk; the player's own hard hits get a metal crunch on top. */
  bump(v, p, mine) {
    const k = clamp(v / 600, 0.15, 1) * p.g;
    tone('sine', 140, 55, 0.15, 0.55 * k, p.dst);
    noise(0.09, 'bandpass', 1100, 1.2, 0.4 * k, p.dst);
    if (mine && v > 200) {
      tone('square', 220, 120, 0.08, 0.06 * k, p.dst);
      noise(0.12, 'bandpass', 2700, 3, 0.2 * k, p.dst);
    }
  },
  /** Into the tyre wall or a crate: a dull thoomp, a rattle when it was hard. */
  wall(v, p) {
    const k = clamp(v / 520, 0.15, 1) * p.g;
    tone('sine', 100, 46, 0.2, 0.55 * k, p.dst);
    noise(0.14, 'lowpass', 850, 0.8, 0.35 * k, p.dst);
    if (v > 300) noise(0.08, 'bandpass', 1900, 2, 0.12 * k, p.dst, 0.02);
  },
  /** The player takes damage: a short scrape of metal (louder for a bigger hit). */
  hurt(amount) {
    const k = clamp(amount / 30, 0.3, 1);
    noise(0.16, 'bandpass', 2300, 2.5, 0.16 * k, world, 0, 1200);
    tone('sawtooth', 160, 90, 0.12, 0.04 * k, world);
  },
  /** A kart is wrecked: a blast, a boom under it, debris clatter and a clang. */
  blast(p) {
    const k = p.g;
    noise(0.9, 'lowpass', 2200, 0.7, 0.6 * k, p.dst, 0, 110);
    tone('sine', 85, 28, 0.75, 0.7 * k, p.dst);
    for (let i = 0; i < 5; i++) noise(0.04, 'highpass', 2500 + Math.random() * 2000, 0.7, 0.09 * k, p.dst, 0.08 + Math.random() * 0.45);
    tone('triangle', 640, 610, 0.4, 0.05 * k, p.dst, 0.05);
    tone('triangle', 960, 930, 0.3, 0.03 * k, p.dst, 0.05);
  },
  /** The player knocked someone out: a bright reward on top of the blast. */
  koMine() {
    [0, 4, 7, 12].forEach((n, i) => bell(semi(C5 * 2, n), 0.11, uiBus, 0.05 + i * 0.06, 0.55));
  },
  /** The player is wrecked: a falling groan. */
  wrecked() {
    tone('sawtooth', 240, 50, 0.9, 0.05, uiBus, 0.1);
    tone('sine', 120, 40, 0.9, 0.12, uiBus, 0.1);
  },
  /** A shield stops a hit: a glassy ping. */
  block(p) {
    bell(1760, 0.12 * p.g, p.dst, 0, 0.35);
    noise(0.05, 'highpass', 4000, 0.7, 0.05 * p.g, p.dst);
  },
  /** The player is back in play: a rising whoosh. */
  spawn() {
    noise(0.5, 'bandpass', 400, 1.5, 0.16, world, 0, 2600);
    tone('sine', 300, 900, 0.4, 0.07, world);
  },
  /** The player hits an item box: the roulette ticks while the power-up is picked, then a ding. */
  roulette() {
    const steps = 8, span = P.itemDelay - 0.08;
    for (let i = 0; i < steps; i++) tone('square', i % 2 ? 1500 : 1200, i % 2 ? 1500 : 1200, 0.03, 0.03, uiBus, (i * span) / steps, 0.002);
    bell(1318.5, 0.1, uiBus, P.itemDelay, 0.4);
    bell(1760, 0.08, uiBus, P.itemDelay + 0.06, 0.45);
  },
  /** A bot takes an item box: a small pop. */
  boxPop(p) {
    tone('sine', 900, 1400, 0.07, 0.12 * p.g, p.dst);
    noise(0.04, 'highpass', 3000, 0.7, 0.05 * p.g, p.dst);
  },
  // the four power-ups, used
  boost(p) {
    noise(0.55, 'bandpass', 600, 1.4, 0.32 * p.g, p.dst, 0, 3200);
    tone('sawtooth', 160, 440, 0.45, 0.05 * p.g, p.dst);
    tone('sine', 90, 60, 0.2, 0.3 * p.g, p.dst);
  },
  shield(p) {
    bell(880, 0.09 * p.g, p.dst, 0, 0.6);
    bell(1318.5, 0.07 * p.g, p.dst, 0.05, 0.6);
    tone('sine', 440, 445, 0.7, 0.06 * p.g, p.dst, 0, 0.08);
  },
  oil(p) {
    noise(0.3, 'lowpass', 900, 1, 0.35 * p.g, p.dst, 0, 200);
    tone('sine', 190, 70, 0.22, 0.3 * p.g, p.dst);
    tone('sine', 300, 520, 0.08, 0.12 * p.g, p.dst, 0.13);
  },
  shock(p) {
    tone('sine', 150, 35, 0.65, 0.8 * p.g, p.dst);
    noise(0.6, 'lowpass', 3200, 0.8, 0.5 * p.g, p.dst, 0, 150);
    tone('sawtooth', 900, 80, 0.35, 0.05 * p.g, p.dst);
  },
  /** Spun out on oil: a wobbling screech. */
  spin(p) {
    noise(0.7, 'bandpass', 1900, 4, 0.14 * p.g, p.dst, 0, 800);
    tone('triangle', 520, 240, 0.55, 0.05 * p.g, p.dst);
  },
  /** A cone knocked about: a hollow plastic tok. */
  cone(p) {
    tone('triangle', 600 + Math.random() * 400, 380, 0.07, 0.15 * p.g, p.dst);
    noise(0.03, 'highpass', 2200, 0.7, 0.06 * p.g, p.dst);
  },
  /** A bumper kicks a kart back: a big rubber boing. */
  bumper(p) {
    tone('sine', 270, 120, 0.38, 0.45 * p.g, p.dst);
    tone('sine', 400, 180, 0.3, 0.15 * p.g, p.dst, 0.02);
    noise(0.08, 'lowpass', 700, 0.8, 0.25 * p.g, p.dst);
  },
  /** Over a boost pad: an electric zap. */
  pad(p) {
    tone('sawtooth', 280, 1400, 0.22, 0.06 * p.g, p.dst);
    noise(0.18, 'highpass', 2500, 0.8, 0.1 * p.g, p.dst);
  },
  /** A drift lets go into a boost: a whoosh and a pop, bigger for the big boost. */
  driftBoost(level, p) {
    const k = (level === 2 ? 1 : 0.7) * p.g;
    noise(level === 2 ? 0.5 : 0.35, 'bandpass', 800, 1.4, 0.3 * k, p.dst, 0, 2800);
    tone('sine', 620, 300, 0.06, 0.2 * k, p.dst);
    if (level === 2) tone('sawtooth', 200, 520, 0.4, 0.05 * k, p.dst);
  },
  /** The drift charged a level: blue sparks, then orange. */
  charge(lvl) {
    if (lvl === 1) bell(1318.5, 0.07, uiBus, 0, 0.3);
    else {
      bell(1760, 0.08, uiBus, 0, 0.3);
      bell(2349.3, 0.06, uiBus, 0.06, 0.35);
    }
  },
  // match cues
  count() {
    tone('square', C5, C5, 0.16, 0.06, uiBus, 0, 0.003);
    tone('sine', C5, C5, 0.2, 0.18, uiBus, 0, 0.003);
  },
  go() {
    tone('square', C5 * 2, C5 * 2, 0.5, 0.07, uiBus, 0, 0.003);
    tone('sine', C5 * 2, C5 * 2, 0.55, 0.2, uiBus, 0, 0.003);
    cheer = Math.min(1, cheer + 0.6);
  },
  /** The last 10 seconds: a wooden tick each second, sharper in the last 3. */
  lastTen(s) {
    const f = s <= 3 ? 1900 : 1400;
    tone('triangle', f, f * 0.9, 0.05, 0.16, uiBus, 0, 0.002);
    noise(0.03, 'highpass', 3000, 0.7, 0.05, uiBus);
  },
  /** Time is up: an air horn. */
  horn() {
    tone('sawtooth', 330, 322, 0.9, 0.06, uiBus, 0, 0.02);
    tone('sawtooth', 415, 405, 0.9, 0.05, uiBus, 0, 0.02);
    tone('square', 165, 160, 0.9, 0.03, uiBus, 0, 0.02);
    cheer = 1;
  },
  // results
  win() {
    [0, 4, 7, 12, 16].forEach((n, i) => bell(semi(C5, n), 0.12, uiBus, 0.05 + i * 0.08, 0.6));
    [0, 4, 7].forEach((n) => tone('triangle', semi(C5 / 2, n), semi(C5 / 2, n), 1.2, 0.06, uiBus, 0.45, 0.03));
  },
  lose() {
    [7, 5, 2, 0].forEach((n, i) => tone('triangle', semi(C5 / 2, n), semi(C5 / 2, n) * 0.98, 0.35, 0.18, uiBus, 0.05 + i * 0.17));
    tone('sine', 110, 70, 0.8, 0.14, uiBus, 0.7);
  },
  /** The coins count up (rate-limited). */
  coinTick() {
    tone('square', 2400 + Math.random() * 200, 2400, 0.025, 0.02, uiBus, 0, 0.002);
  },
  /** A new arena opens. */
  unlock() {
    [0, 4, 7, 12].forEach((n, i) => bell(semi(C5 * 2, n), 0.1, uiBus, i * 0.07, 0.5));
  },
  // menus
  click() {
    tone('sine', 780, 600, 0.07, 0.3, uiBus);
    noise(0.02, 'highpass', 3000, 0.7, 0.06, uiBus);
  },
  /** Moving the highlight with the arrow keys, or trying a paint / decal on. */
  tick() {
    tone('triangle', 1250, 1150, 0.035, 0.1, uiBus, 0, 0.002);
  },
  /** A locked arena, or not enough coins. */
  nope() {
    tone('triangle', 240, 200, 0.09, 0.2, uiBus);
    tone('triangle', 200, 170, 0.11, 0.18, uiBus, 0.09);
  },
  /** Bought in the garage: a till "ka-ching". */
  buy() {
    noise(0.06, 'bandpass', 2500, 2, 0.1, uiBus);
    bell(1568, 0.12, uiBus, 0.05, 0.5);
    bell(2093, 0.1, uiBus, 0.12, 0.6);
  },
  /** An owned paint / decal put on: a spanner clank. */
  equip() {
    tone('triangle', 900, 860, 0.12, 0.08, uiBus, 0, 0.002);
    tone('triangle', 1350, 1300, 0.09, 0.05, uiBus, 0.04, 0.002);
  },
  pause() {
    tone('sine', 640, 320, 0.14, 0.18, uiBus);
  },
  resume() {
    tone('sine', 320, 640, 0.14, 0.18, uiBus);
  },
};

/** Horror: thunder after a lightning flash (main.js, when horror.js says it struck). */
export function thunder() {
  if (HORROR && ac) NightSound.thunder();
}

/** DEV: the match bus loudness and the mode, for the tests. */
export const busState = () => (ac ? { world: world.gain.value, muffle: muffle.frequency.value, mode: prevMode, ui: uiBus.gain.value } : null);

// Every one-shot goes through this wrapper: the horror version on the horror page, and in DEV a log by name so the
// tests can check what played.
export const soundLog = [];
for (const k of Object.keys(sfx)) {
  const f = sfx[k];
  sfx[k] = (...a) => {
    if (!ac) return;
    if (import.meta.env.DEV) {
      soundLog.push(k);
      if (soundLog.length > 400) soundLog.shift();
    }
    // horror: its own version of the sound, or its own on top of the normal one ('both')
    if (HORROR && NightSound.sfx[k] && NightSound.sfx[k](...a) !== 'both') return;
    return f(...a);
  };
}
