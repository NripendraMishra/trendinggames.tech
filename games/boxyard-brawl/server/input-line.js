// A player's inputs, waiting in line: one is used in each step, whatever the network does. When none has come, the car
// drives on as before. A late bunch makes the line longer, which keeps it from running dry again; when it has been
// longer than it needs to be for a while, one is dropped, or the player would feel the delay for good.
const STANDING = { throttle: 0, steer: 0, isDrifting: false };
const LONGEST = 20; // inputs, a third of a second
const SPARE = 2; // inputs always left over are too many
const WATCHED = 180; // steps before it decides that
const GIVES_UP = 30; // steps without an input: the player is gone for the moment, and the car must not race on
const PRESSES = ['isUsing', 'isSwapping', 'isResetting'];

export const createInputLine = () => ({ inputs: [], answered: 0, newest: 0, held: STANDING, dryFor: 0, fewest: Infinity, watched: 0 });

export function addInputs(line, inputs) {
  for (const input of inputs) {
    if (input.number <= line.newest) continue; // seen already
    line.newest = input.number;
    line.inputs.push(input);
  }
  while (line.inputs.length > LONGEST) dropOldest(line);
}

/** Leaves one out, but not a press in it. */
function dropOldest({ inputs }) {
  const [old] = inputs.splice(0, 1);
  const [next] = inputs;
  if (old.isUsing && !next.isUsing) next.ahead = old.ahead;
  for (const press of PRESSES) next[press] ||= old[press];
}

function trim(line) {
  line.fewest = Math.min(line.fewest, line.inputs.length);
  if (++line.watched < WATCHED) return;
  if (line.fewest >= SPARE) dropOldest(line);
  Object.assign(line, { fewest: Infinity, watched: 0 });
}

/** The controls for this step. */
export function nextInput(line) {
  trim(line);
  if (line.inputs.length === 0) {
    if (++line.dryFor > GIVES_UP) line.held = STANDING;
    return line.held;
  }
  const input = line.inputs.shift();
  const { number, throttle, steer, isDrifting } = input;
  Object.assign(line, { answered: number, held: { throttle, steer, isDrifting }, dryFor: 0 });
  return input;
}
