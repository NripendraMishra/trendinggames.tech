// For pictures and checks while the game is built; the finished page does not have it.
import { STYLES } from './bowling.js';
import { newMatch } from './match.js';
import { newOver } from './over.js';
import { BATS, HANDS } from './reach-table.js';
import { SHOTS, shotsOf } from './shots.js';

/** The numbers the rules use and the figures must agree, or the bat misses a ball that is hit. */
export function checkReach(stage) {
  const apart = (a, b) => Math.max(...a.map((value, i) => Math.abs(value - b[i])));
  const bats = Object.entries(stage.batter.measure()).flatMap(([move, { hands, down }]) => [[move, apart(hands, BATS[move].hands)], [move, apart(down, BATS[move].down)]]);
  const hands = Object.entries(stage.bowler.measure()).map(([move, place]) => [move, apart(place, HANDS[move])]);
  return [...bats, ...hands].filter(([, metres]) => metres > 0.001);
}

export function offerParts({ stage, play, useLight }) {
  window.__parts = Object.defineProperties({ stage, checkReach: () => checkReach(stage) }, Object.getOwnPropertyDescriptors(play.parts));
  /** One ball with these picks, pressed at an offset, stopped at a second after the release (or after it is hit). */
  window.__ball = ({ picks, meter = 0.5, field = 'balanced', shot: [side, number] = ['off', 1], foot, offset = 0, view = 'batting', light = 'day', as = 'bat', at, afterHit, seed = 1, isFreeHit = false }) => {
    stage.renderer.setAnimationLoop(null);
    useLight(light);
    document.getElementById('panel').hidden = true;
    document.getElementById('hud').classList.remove('menu');
    const match = newMatch({ overs: 2, sides: as === 'bat' ? ['you', 'rival'] : ['rival', 'you'] });
    match.innings[0].isFreeHit = isFreeHit;
    const { style, line, length, move = STYLES[style].moves[0], speed = 'normal' } = picks;
    const { result, fate, decision, play: played, knownAt, endsAt, playsAt } = play.showBall({
      match, over: newOver(style), field, view, ball: ['ball', 1, seed, line, length, move, speed, meter],
      swing: foot ? { shot: SHOTS.indexOf(shotsOf(side)[number]), foot, offset } : null, stopAt: (inPlay) => at ?? inPlay.playsAt + afterHit,
    });
    return { result: result && { ...result, shot: result.shot.name }, fate, decision, playsAt, knownAt, endsAt, play: played && { kind: played.kind, runs: played.runs, by: played.by, take: played.take, throws: played.throws } };
  };
}
