// One run of the game, start screen to the end: plain logic, no Three.js or DOM (the view and the Node checks both
// use it).
//   start   - the start screen; the world waits
//   playing - driving; the clock runs
//   falling - over the bridge's edge, dropping to the river
//   lost    - she has the car, or it fell (reason: 'caught' | 'fell')
//   won     - out at the far end of the highway
export const RUN = {
  fallSeconds: 1, // from going over the edge to hitting the water
  finishBefore: 20, // metres before the course's end that count as out
};

/** isFromLevel: restarted from a level (after losing), not from the beginning: shown with the time on a win. */
export function createRun(isFromLevel) {
  return { state: 'start', stateAge: 0, time: 0, reason: null, isFromLevel, levelStarts: [] };
}

/** Leaves the start screen. */
export function beginRun(run) {
  if (run.state === 'start') changeState(run, 'playing');
}

/**
 * Notes the car's damage and battery charge as it first enters a level: a retry of that level starts with these.
 * charge: the battery's (1 by day).
 */
export function rememberLevelStart(run, levelIndex, damage, charge) {
  run.levelStarts[levelIndex] ??= { damage, charge };
}

/**
 * Moves the run on by dt seconds. events: { isCaught, isOffBridge, isAtEnd }, this step's facts about the car.
 * Returns the state it changed to this step (for its sounds), or null.
 */
export function stepRun(run, dt, events) {
  run.stateAge += dt;
  if (run.state === 'playing') return stepPlaying(run, dt, events);
  if (run.state === 'falling' && run.stateAge >= RUN.fallSeconds) return lose(run, 'fell');
  return null;
}

function stepPlaying(run, dt, { isCaught, isOffBridge, isAtEnd }) {
  run.time += dt;
  if (isOffBridge) return changeState(run, 'falling'); // first: once over the edge, nothing else matters
  if (isCaught) return lose(run, 'caught');
  if (isAtEnd) return changeState(run, 'won');
  return null;
}

function lose(run, reason) {
  run.reason = reason;
  return changeState(run, 'lost');
}

function changeState(run, state) {
  run.state = state;
  run.stateAge = 0;
  return state;
}
