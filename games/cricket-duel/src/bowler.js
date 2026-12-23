// The bowler as he is seen: waits at his mark, runs in the way of his style, and lets the ball go at second 0.
import { FAR_CREASE } from './field.js';
import { OVERSTEPS, moveOfStyle } from './reach.js';

const RELEASE = 3.6; // the second of the moves at which the ball leaves the hand (art/moves.py)
const HAND = 'middle_02_r';
/** How fast the move of a style is played. The speed of a single ball changes nothing here, or the batter would see it coming. */
const PACE = {
  fast: 1, medium: 0.88, offSpin: 1, legSpin: 1,
};
const MARK = FAR_CREASE + 0.05;
const LANE = -0.62;

export function makeBowler(figure) {
  const { model } = figure;
  model.position.set(LANE, 0, MARK);
  model.rotation.y = Math.PI; // to the batter
  figure.play(moveOfStyle('fast'));
  let run = { move: moveOfStyle('fast'), pace: PACE.fast };
  let mark = MARK;
  return {
    figure,
    take({ style, isNoBall = false }) {
      run = { move: moveOfStyle(style), pace: PACE[style] };
      mark = MARK - (isNoBall ? OVERSTEPS : 0);
      model.rotation.y = Math.PI;
      figure.play(run.move);
    },
    /** Where the hand of every move lets go, read off the moves themselves: src/reach-table.js keeps these numbers. */
    measure() {
      model.position.set(LANE, 0, MARK);
      model.rotation.y = Math.PI;
      return Object.fromEntries(Object.keys(PACE).map((style) => {
        const move = moveOfStyle(style);
        figure.play(move);
        figure.showAt(RELEASE);
        model.updateMatrixWorld(true);
        return [move, figure.placeOf(HAND).toArray()];
      }));
    },
    waitAtMark() {
      model.position.x = LANE;
      model.position.z = MARK;
      model.rotation.y = Math.PI;
      figure.showAt(0);
      model.updateMatrixWorld(true);
    },
    /** since: seconds after the release, below 0 before it. Returns where he is; his run moves him along by itself. */
    showAt(since) {
      model.position.x = LANE;
      model.position.z = mark;
      figure.showAt(RELEASE + since * run.pace);
      model.updateMatrixWorld(true);
      return figure.placeOf('pelvis');
    },
    /** The same as a part of a mix of moves. */
    layerAt: (since) => ({ name: run.move, second: RELEASE + since * run.pace }),
    /** Puts his middle at { x, z }, whatever the moves do to it. */
    standAt({ x, z }) {
      model.updateMatrixWorld(true);
      const middle = figure.placeOf('pelvis');
      model.position.x += x - middle.x;
      model.position.z += z - middle.z;
      model.updateMatrixWorld(true);
    },
    hand: () => figure.placeOf(HAND),
  };
}
