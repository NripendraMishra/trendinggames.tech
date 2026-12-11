// The scares (user decisions 2026-12-08): every wicket but the last kills the batsman in a different way and a
// new one walks in; three sixes in a row make the bowler's ghost lunge at you in anger, and the match goes on;
// losing (all out, or out of overs) brings the finale: all five ghosts gather round the batsman, one bites his
// head off, then a jump scare, then the result screen. Plain logic, no DOM: which scare, how far through it,
// what it does to the batsman and the fires, and the sound cues to play. scare-draw.js draws them.

/** Each scare: how long it lasts (s), and its sound cues [seconds in, name in scare-sound.js]. */
export const SCARES = {
  hands: { time: 2.2, cues: [[0, 'rumble'], [0.35, 'grab'], [0.5, 'choke']] }, // dragged into the ground
  swoop: { time: 2.0, cues: [[0, 'rush'], [0.5, 'shriek']] }, // a ghost flies at the camera, then dark
  dark: { time: 2.6, cues: [[0, 'blowout'], [0.3, 'whispers'], [1.25, 'flare']] }, // the fires die, he turns to ash
  lift: { time: 2.4, cues: [[0, 'groan'], [1.1, 'scream']] }, // lifted into the dark
  angry: { time: 1.7, cues: [[0, 'roar']] }, // three sixes in a row
  finale: { time: 6.0, cues: [[0, 'gather'], [2.0, 'hiss'], [2.75, 'crunch'], [2.8, 'gush'], [4.3, 'scream']] },
};
const DEATHS = ['hands', 'swoop', 'dark', 'lift']; // in this order, wicket by wicket
const SIXES_TO_ANGER = 3;
const ANGER_DELAY = 0.6; // seconds, so the third six is seen flying before the ghost lunges

// the finale, seconds in
export const FINALE = { gathered: 2.0, open: 2.0, bite: 2.75, fall: [3.4, 3.9], dark: [3.9, 4.3], face: 4.3 };

export function createScares() {
  return { active: null, sixStreak: 0 }; // active = { kind, age, cue (next cue index) }
}

function start(scares, kind, delay = 0) {
  scares.active = { kind, age: -delay, cue: 0 };
}

/** A 'result' event from the sim. The last wicket starts no death: the finale follows once the match is lost. */
export function onResult(scares, event, match) {
  const { innings, format } = match;
  if (event.isOut && innings.wickets < format.wickets) startDeath(scares, innings.wickets);
  scares.sixStreak = event.kind === 'six' ? scares.sixStreak + 1 : 0;
  const isWinningHit = innings.runs >= match.target;
  if (scares.sixStreak >= SIXES_TO_ANGER && !isWinningHit) {
    start(scares, 'angry', ANGER_DELAY);
    scares.sixStreak = 0;
  }
}

/** The short death for wicket number n (1-based) of an innings: a different one each time. */
export function startDeath(scares, wicket) {
  start(scares, DEATHS[(wicket - 1) % DEATHS.length]);
}

export function startFinale(scares) {
  start(scares, 'finale');
}

/** Moves the scare on. Returns the names of the sound cues reached in this step. */
export function updateScares(scares, dt) {
  const scare = scares.active;
  if (!scare) return [];
  scare.age += dt;
  const { time, cues } = SCARES[scare.kind];
  const due = [];
  while (scare.cue < cues.length && scare.age >= cues[scare.cue][0]) due.push(cues[scare.cue++][1]);
  if (scare.age >= time && scare.kind !== 'finale') scares.active = null; // the finale stays until main moves on
  return due;
}

export const isFinaleDone = (scares) => scares.active?.kind === 'finale' && scares.active.age >= SCARES.finale.time;

/** The next ball waits until a scare is over (the ball still finishes its journey during it). */
export const isHolding = (scares) => scares.active !== null && scares.active.age >= 0;

/** How much the fires burn now (0 = out): the 'dark' death puts them out for a moment. */
export function fireOf(scares) {
  const scare = scares.active;
  if (scare?.kind !== 'dark') return 1;
  const s = scare.age;
  if (s < 0.15) return 1 - s / 0.15;
  if (s < 1.25) return 0;
  return Math.min(1, (s - 1.25) / 0.15) * (1 + 0.6 * Math.max(0, 1 - (s - 1.25) / 0.5)); // flares back up
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => x * x * (3 - 2 * x);

/** What the scare does to the batsman: { sink, lift, shake, fall, alpha, ash, crumble, isHeadless, isGone }. */
export function fateOf(scares) {
  const fate = { sink: 0, lift: 0, shake: 0, fall: 0, alpha: 1, ash: 0, crumble: 0, isHeadless: false, isGone: false };
  const scare = scares.active;
  if (!scare || scare.age < 0) return fate;
  const s = scare.age;
  const comeBack = (from, to) => clamp01((s - from) / (to - from)); // the next batsman fades in
  if (scare.kind === 'hands') {
    fate.sink = 2.1 * ease(clamp01((s - 0.45) / 0.95));
    fate.shake = s > 0.35 && s < 1.4 ? 0.03 : 0;
    if (s > 1.8) Object.assign(fate, { sink: 0, shake: 0, alpha: comeBack(1.8, 2.2) });
  } else if (scare.kind === 'swoop') {
    fate.isGone = s > 0.65 && s < 1.6;
    if (s >= 1.6) fate.alpha = comeBack(1.6, 2.0);
  } else if (scare.kind === 'dark') {
    fate.ash = s > 1.25 ? 1 : 0;
    fate.crumble = clamp01((s - 1.45) / 0.65);
    if (s > 2.2) Object.assign(fate, { ash: 0, crumble: 0, alpha: comeBack(2.2, 2.6) });
  } else if (scare.kind === 'lift') {
    fate.lift = s < 1.2 ? 2.5 * ease(clamp01((s - 0.1) / 1.1)) : 2.5 + 12 * clamp01((s - 1.2) / 0.25) ** 2;
    fate.shake = s > 0.1 && s < 1.3 ? 0.05 : 0;
    fate.fall = 0.35 * clamp01((s - 0.3) / 0.9);
    if (s > 2.0) Object.assign(fate, { lift: 0, shake: 0, fall: 0, alpha: comeBack(2.0, 2.4) });
  } else if (scare.kind === 'finale') {
    fate.isHeadless = s >= FINALE.bite;
    fate.fall = ease(clamp01((s - FINALE.fall[0]) / (FINALE.fall[1] - FINALE.fall[0])));
  }
  return fate;
}

/** The finale's bowler is not drawn as the bowler: he is one of the five ghosts round the batsman. */
export const hidesBowler = (scares) => scares.active?.kind === 'finale';
