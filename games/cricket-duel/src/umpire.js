// What a ball counts for: runs, extras and wickets. No drawing here.
import { BALL_RADIUS, NEAR_STUMPS, STUMP_HEIGHT, WICKET_WIDTH } from './field.js';
import { PLACE_NAMES } from './fields.js';

const IN_LINE = WICKET_WIDTH / 2 + BALL_RADIUS; // from the middle stump

/** Leg before wicket for a ball on the pads: 'out', or why it is not. */
export function lookAtLbw({ path, fate, hasShot }) {
  const { x, y } = path.at(path.timeAt(NEAR_STUMPS));
  if (path.bounce.x > IN_LINE) return 'landed outside leg';
  if (Math.abs(x) > WICKET_WIDTH / 2) return 'missing the stumps';
  if (y > STUMP_HEIGHT) return 'going over the stumps';
  if (fate.place.x > IN_LINE || (hasShot && fate.place.x < -IN_LINE)) return 'not in line';
  return 'out';
}

/** The umpire's word on one ball. play: from playField, or null when it was not hit. Returns { runs, extras, out, wouldBeOut, lbw, by }: runs off the
 *  bat; out: 'bowled', 'lbw', 'caught' or null. Nobody is out off a no-ball or on a free hit. */
export function decide({ ball, path, fate, result, play, fielders, isFreeHit }) {
  const isSafe = isFreeHit || ball.isNoBall;
  const extras = ball.isWide || ball.isNoBall ? 1 : 0;
  const lbw = fate?.kind === 'pads' ? lookAtLbw({ path, fate, hasShot: Boolean(result) }) : null;
  let out = null;
  if (play?.kind === 'caught') out = 'caught';
  else if (fate?.kind === 'bowled') out = 'bowled';
  else if (lbw === 'out') out = 'lbw';
  return { runs: play?.runs ?? 0, extras, out: isSafe ? null : out, wouldBeOut: isSafe ? out : null, lbw, by: play?.by == null ? '' : PLACE_NAMES[fielders[play.by].name] };
}
