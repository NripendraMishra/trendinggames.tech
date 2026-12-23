// A batter as he is seen. Facing the ball he waits, lifts his bat, and swings so that the bat is there when the ball is; at the other
// end he looks on. Both run.
import { MathUtils, Vector3 } from 'three';
import { BATTER_X } from './batting.js';
import { FAR_CREASE } from './field.js';
import { batterAt } from './fielding.js';
import { FEET, SHOTS, moveOf } from './shots.js';
import { turnTowards } from './turning.js';

// seconds of every shot's move (art/shots.py): up to LIFTED all are the same, at CONTACT bat meets ball
const LIFTED = 0.7;
const CONTACT = 1.1;
const LIFTS_AFTER_RELEASE = 0.25;
const ALONG_FACE = 0.045;
const RUN_PACE = 6; // metres a second at which the RunBat move is made
const LANES = { facing: -1.35, watching: 1.35 }; // they run beside the pitch, each on his own side
const STANCE = moveOf(SHOTS[0], 'front');
const MOVES = [...new Set(SHOTS.flatMap((shot) => FEET.map((foot) => moveOf(shot, foot))))];

export function makeBatter(figure) {
  const { model } = figure;
  model.position.set(BATTER_X, 0, 0);
  model.rotation.y = 0;
  let swing = null;
  let releaseAt = 0;
  let restsAt = 0;
  let runShare = 0; // how much of what is seen is the run

  const waitingAt = (second) => {
    const lifting = LIFTED + second - releaseAt - LIFTS_AFTER_RELEASE;
    const lowering = LIFTED - (second - restsAt);
    return MathUtils.clamp(Math.min(lifting, lowering), 0, LIFTED);
  };
  const swingShare = (second) => MathUtils.clamp((second - swing.second) / (swing.meetsAt - swing.second), 0, 1);

  /** What he does while he faces the ball, as a move and its second. */
  function facingAt(second) {
    if (!swing) return { name: STANCE, second: waitingAt(second) };
    const share = swingShare(second);
    return { name: swing.move, second: share < 1 ? MathUtils.lerp(swing.from, CONTACT, share) : CONTACT + second - swing.meetsAt };
  }

  /** The run lies over what he did before. runs: so many the two have run by now. */
  function run({ runs, isRunning, seconds }, before, from, isFacing) {
    runShare = MathUtils.clamp(runShare + (isRunning ? seconds : -seconds) * 4, 0, 1);
    figure.mix([{ ...before, weight: 1 - runShare }, { name: 'RunBat', second: (runs * FAR_CREASE) / RUN_PACE, isLoop: true, weight: runShare }]);
    const z = isFacing ? batterAt(runs) : FAR_CREASE - batterAt(runs);
    model.position.x = MathUtils.lerp(from, isFacing ? LANES.facing : LANES.watching, MathUtils.smoothstep(runs, 0, 0.35));
    model.position.z = z;
    const goesUp = isRunning ? (runs % 2 < 1) === isFacing : z < FAR_CREASE / 2; // at rest he looks down the pitch
    turnTowards(model, goesUp ? 0 : Math.PI, seconds, 10);
    model.updateMatrixWorld(true);
  }

  return {
    figure,
    /** A new ball: he takes his stance again. */
    ready(release, rests) {
      swing = null;
      releaseAt = release;
      restsAt = rests;
      runShare = 0;
      model.rotation.y = 0;
      model.position.set(BATTER_X, 0, 0);
    },
    /** The same for the one at the other end. */
    watch() {
      swing = null;
      runShare = 0;
      model.rotation.y = Math.PI;
      model.position.set(LANES.watching, 0, FAR_CREASE - 0.35);
    },
    /** Where the bat of every move is at the moment of contact, read off the moves themselves: src/reach-table.js keeps these numbers. */
    measure() {
      model.position.set(BATTER_X, 0, 0);
      model.rotation.y = 0;
      return Object.fromEntries(MOVES.map((move) => {
        figure.play(move);
        figure.showAt(CONTACT);
        model.updateMatrixWorld(true);
        const turn = figure.turnOf('bat');
        const hands = figure.placeOf('bat').addScaledVector(new Vector3(0, 0, 1).applyQuaternion(turn), ALONG_FACE);
        const down = new Vector3(0, 1, 0).applyQuaternion(turn);
        return [move, { hands: hands.toArray(), down: down.toArray() }];
      }));
    },
    /** He swings from `second` on; the bat is at the ball at second `meetsAt`. */
    swing({ move, second, meetsAt, step = 0 }) {
      swing = { move, from: waitingAt(second), second, meetsAt, step };
    },
    /** The one who faces the ball. */
    showFacing(second, clock, running) {
      const x = BATTER_X + (swing ? swing.step * MathUtils.smoothstep(swingShare(second), 0, 1) : 0);
      const now = facingAt(second);
      if (running.runs > 0) {
        run(running, running.isRunning ? now : { name: STANCE, second: 0 }, x, true); // the shot ends, and he runs out of it
        return;
      }
      figure.mix([now]);
      model.position.x = x;
      figure.breathe(clock, swing && second < swing.meetsAt + 0.8 ? 0.2 : 1);
      model.updateMatrixWorld(true);
    },
    /** The one at the other end. */
    showWatching(clock, running) {
      if (running.runs > 0) {
        run(running, { name: STANCE, second: 0 }, LANES.watching, false);
        return;
      }
      figure.mix([{ name: 'Stand', second: clock, isLoop: true }]);
      model.updateMatrixWorld(true);
      const bat = figure.bone('bat'); // the Stand move has no bat in it: he holds his by the handle, toe down
      bat.position.copy(bat.parent.worldToLocal(figure.placeOf('middle_01_r')));
    },
  };
}
