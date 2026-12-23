// What is told after a ball, to the batter or to the bowler.
import { adviceOf } from './batting.js';
import { LENGTHS, LINES, MOVES, SPEEDS, STYLES } from './bowling.js';
import { PLACE_NAMES } from './fields.js';
import { oversOf } from './innings.js';
import { battingSide, inningsOf, needOf, nextInnings, resultOf } from './match.js';
import { SQUADS } from './players.js';

const TIMING = { perfect: 'Perfect timing', good: 'Good timing', poor: 'Poor timing' };

const capital = (text) => text && text[0].toUpperCase() + text.slice(1);
const whatBall = ({ style, line, length, move, speed }) => [
  `${speed === 'normal' ? '' : `${SPEEDS[speed].name.toLowerCase()} `}${STYLES[style].name.toLowerCase()}`, move === 'straight' ? '' : MOVES[move].name.toLowerCase(), LENGTHS[length].name, LINES[line].name,
].filter(Boolean).join(', ');
const whenOf = ({ timing, offset }) => (timing === 'perfect' ? '' : `${Math.abs(offset).toFixed(2)} s ${offset < 0 ? 'early' : 'late'}`);

const droppedBy = ({ play, isHit, fielders, decision }) => (isHit && play.drop && decision.runs ? `Dropped by ${PLACE_NAMES[fielders[play.by].name]}` : '');

const many = (count, what) => `${count} ${what}${count === 1 ? '' : 's'}`;

/** What came of the ball: { head, good: for the batter; true, false or null, why }. */
function outcomeOf({ ball, decision, fate, play, isHit, fielders }) {
  const { runs, out, wouldBeOut, lbw, by } = decision;
  if (out) return { head: { bowled: 'Bowled!', lbw: 'Out, LBW!', caught: `Caught by ${by}!` }[out], good: false };
  if (wouldBeOut) return { head: ball.isNoBall ? 'No-ball! Not out' : 'Free hit: not out', good: true };
  const call = ball.isNoBall ? 'No-ball! ' : '';
  if (runs >= 4) return { head: `${call}${runs === 6 ? 'SIX!' : 'FOUR!'}`, good: true };
  if (ball.isWide) return { head: 'Wide!', good: true };
  if (runs) return { head: `${call}${runs} run${runs > 1 ? 's' : ''}`, good: true };
  if (call) return { head: 'No-ball!', good: true };
  if (isHit) return { head: play.drop ? `Dropped by ${PLACE_NAMES[fielders[play.by].name]}!` : 'No run', good: null };
  if (fate.kind === 'pads') return { head: 'On the pads', good: null, why: `Not out: ${lbw}` };
  return { head: fate.kind === 'body' ? 'On the body' : 'Past the bat', good: null };
}

/** inPlay: the ball. isOver: whether it is known what it counts for; before that only the timing is told.
 *  Returns { head, tone, lines }: tone is 'best', 'fine' or 'bad' for the one who reads it. */
export function tellBatter(inPlay, isOver) {
  const { ball, result, isHit } = inPlay;
  const advice = result && !ball.isWide ? adviceOf({ ...result, ball }).map(capital) : [];
  const timing = result && !ball.isWide ? [TIMING[result.timing], whenOf(result)].filter(Boolean).join(', ') : '';
  const isPerfect = isHit && result.timing === 'perfect' && !advice.length;
  if (!isOver) return { head: result.kind === 'edge' ? 'Edge!' : TIMING[result.timing], tone: result.kind === 'edge' || result.timing === 'poor' ? 'bad' : isPerfect ? 'best' : 'fine', lines: [whenOf(result), ...advice].filter(Boolean) };
  const { head, good, why } = outcomeOf(inPlay);
  const lines = [why, droppedBy(inPlay), capital(timing), result?.kind === 'edge' ? 'Off the edge' : '', ...advice, result ? '' : 'No shot played', capital(whatBall(ball))];
  return { head, tone: good === false ? 'bad' : inPlay.decision.runs >= 4 ? 'best' : 'fine', lines: lines.filter(Boolean) };
}

export function tellBowler(inPlay, isOver) {
  const { ball, result } = inPlay;
  if (!isOver) return { head: result.kind === 'edge' ? 'Edge!' : 'Hit!', tone: 'fine', lines: [] };
  const { head, good, why } = outcomeOf(inPlay);
  const { aimed } = ball;
  const shot = result && !ball.isWide ? `Batter: ${[`${result.shot.name.toLowerCase()}, ${result.foot} foot`, whenOf(result)].filter(Boolean).join(', ')}` : '';
  const lines = [why, droppedBy(inPlay), `It was: ${whatBall(ball)}`, ball.isStray ? `Aimed: ${LENGTHS[aimed.length].name}, ${LINES[aimed.line].name}` : 'Right where you aimed', shot, ball.reading ? 'Batter was reading you' : ''];
  return { head, tone: good === false ? 'best' : inPlay.decision.runs >= 4 || inPlay.decision.extras ? 'bad' : 'fine', lines: lines.filter(Boolean) };
}

const scoreOf = (name, innings) => `${name}: ${innings.runs}/${innings.wickets} (${oversOf(innings)} overs)`;

/** names: { you, rival }, what the two sides are called. Between the two innings: { head, lines }. */
export function tellBreak(match, names) {
  const chase = nextInnings(match);
  const { runs, balls } = needOf(inningsOf(chase));
  return { head: `Target: ${runs}`, lines: [scoreOf(names[battingSide(match)], inningsOf(match)), `${battingSide(chase) === 'you' ? 'You need' : `${names.rival} needs`} ${many(runs, 'run')} from ${balls} balls`] };
}

/** After the match: { head, tone, lines }. */
export function tellResult(match, names) {
  const { winner, by, margin, ballsLeft } = resultOf(match);
  if (!winner) return { head: 'It’s a tie!', tone: 'fine', lines: [`Both made ${many(inningsOf(match).runs, 'run')}`] };
  const isMine = winner === 'you';
  const how = `${many(margin, by.slice(0, -1))}${ballsLeft ? `, with ${many(ballsLeft, 'ball')} left` : ''}`;
  return { head: isMine ? 'You win!' : 'You lose', tone: isMine ? 'best' : 'bad', lines: [`${isMine ? 'By' : `${names.rival} wins by`} ${how}`] };
}

const TEAM_OF = { you: 'blue', rival: 'red' }; // the shirts, as in play.js
const nameOf = (side, number) => capital(SQUADS[TEAM_OF[side]][number].name.toLowerCase());
const howOut = ({ out, by }) => ({ bowled: 'bowled', lbw: 'LBW', caught: `caught by ${by}` }[out] ?? 'not out');

/** Only a four or a six is worth it; else null. */
export function tellBestShot({ best }, names) {
  if (!(best?.runs >= 4)) return null;
  return `${best.runs === 6 ? 'SIX' : 'FOUR'} ${best.isEdge ? 'off the edge' : `with the ${best.shot.toLowerCase()}`} by ${nameOf(best.side, best.batters[0])} (${names[best.side]})`;
}

/** The scorecards, first innings first: [{ name, score, overs, extras, isWinner, batters: [{ name, how, isOut, runs, balls, fours, sixes }] }]. */
export function tellScorecards(match, names) {
  const { winner } = resultOf(match);
  return match.innings.map((innings, i) => {
    const side = match.sides[i];
    const batters = innings.scores.map((score, number) => ({ ...score, name: nameOf(side, number), how: howOut(score), isOut: Boolean(score.out) }));
    return {
      name: names[side], score: `${innings.runs}/${innings.wickets}`, overs: `${oversOf(innings)} overs`, isWinner: side === winner, batters,
      extras: innings.runs - batters.reduce((sum, { runs }) => sum + runs, 0),
    };
  });
}
