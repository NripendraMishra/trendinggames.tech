// How hard the music presses: while the mistress hunts, while she looks for the thief afterwards, and while the witch waits for an answer.
// It never tells of her what the thief cannot know: it is silent until she has seen them. Rules only, no sound.
const CHASE = { least: 0.55, near: 8, long: 20, comes: 0.35, goes: 2.2 }; // least: as soon as she hunts; it is full when she is upon them, or when it lasts so long; near: metres; long, comes, goes: seconds
const STALKS = { sought: 1, asked: 0.75, comes: 1.2, goes: 6 }; // it takes long to go, so that nobody knows the moment she gives up
const CUT = 0.12; // seconds: when she has them, or the witch comes
const SILENT = 0.01;

/** Returns { stalks, chase: 0 to 1 each, step(dt, { mood, distance }: of the mistress while the thief is free, { isAsked }: while the witch waits, or {}) }. */
export function createTension() {
  const tension = { stalks: 0, chase: 0, step };
  let hunted = 0; // seconds
  let isSought = false; // she has seen them, and has not given up yet

  function step(dt, { mood = '', distance = Infinity, isAsked = false }) {
    const isHunting = mood === 'hunts' || mood === 'startled';
    isSought = isHunting || (isSought && !['', 'stands', 'roams'].includes(mood));
    hunted = isHunting ? hunted + dt : 0;
    const danger = Math.max(1 - distance / CHASE.near, Math.min(1, hunted / CHASE.long), 0);
    const isOver = mood === '' && !isAsked;
    follow('chase', isHunting ? CHASE.least + (1 - CHASE.least) * danger : 0, CHASE, dt, isOver);
    follow('stalks', isAsked ? STALKS.asked : isSought ? STALKS.sought : 0, STALKS, dt, isOver);
  }

  function follow(name, wanted, { comes, goes }, dt, isOver) {
    const needs = isOver ? CUT : wanted > tension[name] ? comes : goes;
    tension[name] += (wanted - tension[name]) * (1 - Math.exp(-dt / needs));
    if (wanted === 0 && tension[name] < SILENT) tension[name] = 0;
  }

  return tension;
}
