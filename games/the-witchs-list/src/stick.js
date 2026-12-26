// The thumb's stick on a phone → walking, running and turning. Numbers only, so a check can prove what each push does.
const IDLE = 0.2; // of the full way: a resting thumb does nothing, and a thumb never pushes quite straight
const WALKS = 0.5; // half a push is the full walking pace
const RUNS = { from: 0.92, until: 0.8 }; // running is heard far away: only a thumb at the rim does it, and it does not flicker there
const AHEAD = 0.6; // so much of the push must go ahead for a run
const CURVE = 1.5; // small turns are finer

const beyond = (value, full) => Math.sign(value) * Math.min(1, Math.max(0, (Math.abs(value) - IDLE) / (full - IDLE)));

/** push: { x, y } in -1..1, right and up. wasRunning: at the last push. Returns { ahead, turn (1: to the right) in -1..1, isRunning }. */
export function readStick({ x, y }, wasRunning = false) {
  const way = Math.hypot(x, y);
  const isRunning = way >= (wasRunning ? RUNS.until : RUNS.from) && y >= way * AHEAD;
  const turn = beyond(x, 1);
  return { ahead: beyond(y, WALKS), turn: Math.sign(turn) * Math.abs(turn) ** CURVE, isRunning };
}
