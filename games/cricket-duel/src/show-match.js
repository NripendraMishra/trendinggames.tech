// What goes on behind the menus: ball after ball, bowled and hit by the computer, seen from a new place each time; or, behind the result, the best
// shot of the match again and again. Nobody counts.
import { STYLES } from './bowling.js';
import { fieldersFor } from './fields.js';
import { newInnings } from './innings.js';
import { MIDDLE_OF_METER } from './meter.js';
import { afterBall, isOver, newOver } from './over.js';
import { RUN_UP, restsAt } from './pace.js';
import { pickBall, pickOver, pickShot } from './rival.js';
import { bowlFrom } from './room.js';
import { SHOTS } from './shots.js';

const VIEWS = ['ground', 'keeper', 'low']; // cameras.js, one after the other
const REPLAY_VIEWS = ['low', 'batting']; // the stroke from close by, then where the ball goes
const STROKE_SEEN = 1.1; // seconds after the hit at which the first of them ends: from there the ball is soon lost
const PLAYS = { level: 'hard', seen: [], random: Math.random };
const NEATLY = 0.5; // of its usual mistakes in timing: it is there to look good
const SLOW = { pace: 0.3, before: 0.3, after: 0.35 }; // the replay is slow from so many seconds before the bat meets the ball until so many after it

export function makeShowMatch(stage) {
  let best = null; // the shot that is shown again (match.js), or null while the computer plays
  let inPlay = null;
  let over = null;
  let field = 'balanced';
  let swing = null; // { shot, foot, second }, until it is played
  let since = 0; // seconds after the release, below 0 before it
  let clock = 0;
  let balls = 0;

  /** The computer bowls to itself. */
  function bowlAny() {
    if (!over || isOver(over)) {
      const next = pickOver({ ...PLAYS, last: over?.style });
      over = newOver(next.style);
      field = next.field;
    }
    const { shot, offset, footFor } = pickShot({ ...PLAYS, over, field, innings: newInnings(5) });
    const { picks } = pickBall({ ...PLAYS, over });
    inPlay = bowlFrom({ seed: Math.floor(Math.random() * 2 ** 31), over, field, isFreeHit: false, picks, meter: MIDDLE_OF_METER });
    over = afterBall(over, inPlay.ball);
    swing = { shot, foot: footFor(picks.length), second: inPlay.perfectAt + offset * NEATLY };
  }
  function bowlBest() {
    inPlay = bowlFrom(best.bowled);
    ({ over, field } = best.bowled);
    swing = { ...best.swing, shot: SHOTS[best.swing.shot] };
  }
  function next() {
    if (best) bowlBest();
    else bowlAny();
    since = -RUN_UP;
    stage.aim.hide();
    stage.bowler.take(inPlay.ball);
    stage.ready(inPlay.fate.at + 0.6);
    const views = best ? REPLAY_VIEWS : VIEWS;
    stage.useCamera(views[balls++ % views.length], { isBesideMenu: true });
  }
  const endsAt = () => (best && balls % REPLAY_VIEWS.length === 1 ? inPlay.playsAt + STROKE_SEEN : restsAt(inPlay));
  const isSlow = () => best && since > inPlay.perfectAt - SLOW.before && since < inPlay.perfectAt + SLOW.after;

  return {
    /** Every picture. passed: seconds since the last one. */
    update(passed) {
      if (!inPlay || since > endsAt()) next();
      const seconds = isSlow() ? passed * SLOW.pace : passed;
      clock += seconds;
      since += seconds;
      if (swing && since >= swing.second) {
        stage.batter.swing({ ...inPlay.press(swing), second: swing.second });
        swing = null;
      }
      stage.draw({ inPlay, since, clock, hasRing: false, standing: fieldersFor(field, STYLES[over.style]), isReplay: false }, seconds);
    },
    /** The best shot of a match from now on, until rest(). */
    replay(shot) {
      best = shot;
      inPlay = null;
      balls = 0;
      stage.setTeams(shot.side === 'you' ? 'blue' : 'red');
      stage.setBatters(shot.batters);
    },
    /** A real match has the ground, or the menu is back; it begins with a new ball. */
    rest() {
      best = null;
      over = null;
      inPlay = null;
    },
  };
}
