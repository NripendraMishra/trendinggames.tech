// One innings ball by ball as this page sees it: the player picks, the room says what is bowled and what it counts for (room.js), and in between
// the ball is played here. Each message waits until what came before it has been shown.
import { LAST_PRESS } from './ball-in-play.js';
import { STYLES, makeDelivery, pathOf } from './bowling.js';
import { makeBowlingControls } from './bowling-controls.js';
import { makeControls } from './controls.js';
import { FIELDS, fieldersFor } from './fields.js';
import { playCues, verdictCues } from './heard.js';
import { afterBall as scoreBall, battingSide, inningsOf, isInningsOver } from './match.js';
import { BALLS_IN_OVER, afterBall, isOver, newOver } from './over.js';
import { OVER_TOLD, REPLAY_AFTER, RUN_UP, restsAt } from './pace.js';
import { releaseOf } from './reach.js';
import { bowlFrom } from './room.js';
import { makeScoreboard } from './scoreboard.js';
import { SHOTS, usualFoot } from './shots.js';
import { tellBatter, tellBowler } from './words.js';

const LATER = 0.5; // online the bowler sees every ball this much later than the batter, so that the batter's press is there in time
const HOLDS_AT = 0.2; // seconds after the perfect moment at which his picture stops if it is not

/** root: the element with the buttons and the score in it. send(message): to the room. onSound(name, loudness): something is heard. onInningsOver gets the match as it stands
 *  then; nothing goes on before start or resume is called. */
export function makePlay({ stage, root, send, onSound, onInningsOver }) {
  const part = (id) => root.querySelector(`#${id}`);
  const message = part('message');
  const scoreboard = makeScoreboard(root);
  let match = null; // null while nobody plays
  let names = { you: 'You', rival: '' };
  let later = 0;
  let role = 'bat'; // what the player does
  let over = null; // see over.js
  let field = 'balanced'; // of this over
  let coming = []; // messages of the room that are not shown yet
  let isHeld = true; // nothing new begins: a panel is open
  let inPlay = null; // the ball, or null while the bowler makes up his mind
  let no = 0; // its number
  let verdict = null; // { swing, decision }: what the room says of it
  let early = null; // a result whose ball has not begun here yet
  let isSent = false; // whether the batter's press, or that there was none, has gone out
  let isAwake = false; // whether he has touched anything since the last ball
  let wish = 'own'; // see useView
  let view = 'batting'; // the camera while a ball is on its way
  let since = 0; // seconds after the release, below 0 before it
  let clock = 0;
  let quietSince = 0; // the second on the clock since which somebody is making up his mind
  let startsIn = 0; // seconds until the first ball of an over
  let lag = () => 0; // seconds since the last picture, as the ball counts them
  let told = 0; // 0 nothing yet, 1 how it was hit, 2 what it counts for
  let heard = new Set(); // the sounds of this ball that have been played

  const controls = makeControls(part('controls'), {
    /** The press counts from when the key went down, not from the next picture. */
    onPlay: (shot, foot, timeStamp) => role === 'bat' && Boolean(inPlay) && press(shot, foot ?? usualFoot(shot, inPlay.ball.length), since + lag(timeStamp)),
  });
  const bowlingControls = makeBowlingControls(part('bowling'), {
    onAim(picks) {
      const ball = makeDelivery({ picks, meter: 0.5, random: () => 0 });
      stage.bowler.take(ball);
      stage.aim.show(pathOf(ball, releaseOf(ball)));
    },
    onBowl({ picks: { line, length, move, speed }, meter }) {
      stage.aim.hideWay();
      send(['ball', line, length, move, speed, meter]);
    },
  });
  for (const kind of ['keydown', 'pointerdown']) addEventListener(kind, () => { isAwake = true; }, { capture: true });

  const isLbwShown = () => told === 2 && inPlay.decision.out === 'lbw' && since > inPlay.knownAt + REPLAY_AFTER;
  const showScore = () => scoreboard.show({ name: names[battingSide(match)], innings: inningsOf(match), over: over && { style: over.style, field }, isFromBowler: role === 'bowl' });
  function say({ head, tone, lines }) {
    message.className = tone;
    message.replaceChildren(...[head, ...lines].map((text, i) => Object.assign(document.createElement(i ? 'span' : 'strong'), { textContent: text })));
  }

  function bowl([, newNo, seed, line, length, move, speed, meter]) {
    bowlingControls.close(); // still open if the room has picked for a bowler who took too long
    inPlay = bowlFrom({ seed, over, field, isFreeHit: inningsOf(match).isFreeHit, picks: { style: over.style, line, length, move, speed }, meter });
    over = afterBall(over, inPlay.ball);
    no = newNo;
    verdict = early?.no === no ? early : null;
    early = null;
    isSent = false;
    since = -RUN_UP - (role === 'bowl' ? later : 0);
    told = 0;
    heard = new Set();
    stage.aim.hideWay();
    stage.bowler.take(inPlay.ball);
    stage.ready(inPlay.fate.at + 0.6);
    stage.useCamera(view);
  }
  /** Returns whether it counted. */
  function press(shot, foot, second) {
    const swing = inPlay.press({ second, shot, foot });
    if (!swing) return false;
    stage.batter.swing({ ...swing, second });
    if (role === 'bat') tellRoom([SHOTS.indexOf(shot), foot, second]);
    return true;
  }
  function tellRoom(swing) {
    send(['swing', no, swing, isAwake]);
    isSent = true;
    isAwake = false;
  }

  function beginOver([, style, newField]) {
    bowlingControls.close();
    over = newOver(style);
    field = newField;
    if (role === 'bat') {
      const { overs, balls } = inningsOf(match);
      stage.bowler.take({ style });
      say({ head: `Over ${balls / BALLS_IN_OVER + 1} of ${overs}`, tone: 'fine', lines: [`${names.rival} bowls: ${STYLES[style].name.toLowerCase()}`, `Field: ${FIELDS[field].name.toLowerCase()}`] });
      startsIn = OVER_TOLD;
    } else bowlingControls.open(over);
    quietSince = clock;
    showScore();
  }
  /** Nobody has bowled yet: the bowler picks, for the over or for the ball. */
  function next() {
    inPlay = null;
    told = 0;
    since = -RUN_UP;
    quietSince = clock;
    stage.aim.hide();
    stage.setBatters(inningsOf(match).batters);
    stage.ready(0);
    if (role === 'bowl') {
      stage.useCamera('aim');
      if (!over || isOver(over)) bowlingControls.askOver(over?.style, ({ style, field: picked }) => send(['over', style, picked]));
      else bowlingControls.open(over);
    } else stage.useCamera(view);
    showScore();
  }

  /** First how it was hit, then what it counts for. */
  function tell(stageOfIt) {
    if (told >= stageOfIt) return;
    told = stageOfIt;
    say((role === 'bat' ? tellBatter : tellBowler)(inPlay, told === 2));
    if (told < 2) return;
    match = scoreBall(match, inPlay);
    showScore();
  }
  function makeHeard() {
    for (const { name, at, loudness } of [...playCues(inPlay), ...(told === 2 ? verdictCues(inPlay) : [])]) {
      if (since < at || heard.has(name)) continue;
      heard.add(name);
      onSound(name, loudness);
    }
  }
  /** The ball goes on by so many seconds. */
  function step(seconds) {
    startsIn = Math.max(0, startsIn - seconds);
    if (!inPlay) {
      if (coming.length && !isHeld && !startsIn) take(coming.shift());
      return;
    }
    since += seconds;
    if (role === 'bowl') {
      if (!verdict) since = Math.min(since, inPlay.perfectAt + HOLDS_AT);
      const swing = !inPlay.result && verdict?.swing;
      if (swing && since >= swing[2]) press(SHOTS[swing[0]], swing[1], swing[2]);
      if (since > inPlay.path.landsAt) stage.aim.land(inPlay.path.bounce);
    } else if (!isSent && since > inPlay.perfectAt + LAST_PRESS) tellRoom(null);
    if (since > inPlay.knownAt && verdict && (role === 'bat' || !verdict.swing || inPlay.result)) {
      if (verdict.decision) inPlay.settle(verdict.decision);
      tell(2);
    } else if (inPlay.isHit && since > inPlay.playsAt) tell(1);
    makeHeard();
    if (isLbwShown()) {
      stage.useCamera('replay');
      stage.aim.show(inPlay.path);
    }
  }
  function take(one) {
    if (one[0] === 'over') beginOver(one);
    else bowl(one);
  }

  function clear() {
    inPlay = null;
    since = -RUN_UP;
    told = 0;
    startsIn = 0;
    stage.aim.hide();
    stage.ready(0);
    controls.turnOn(false);
    bowlingControls.close();
    part('bowling').hidden = true;
  }
  function draw(seconds) {
    stage.draw({ inPlay, since, clock, hasRing: role === 'bat', isReplay: Boolean(inPlay) && isLbwShown(), standing: fieldersFor(field, STYLES[over?.style ?? 'fast']) }, seconds);
  }
  const viewNow = () => (wish === 'own' ? { bat: 'batting', bowl: 'bowling' }[role] : wish);
  function takeSides() {
    role = battingSide(match) === 'you' ? 'bat' : 'bowl';
    stage.setTeams(role === 'bat' ? 'blue' : 'red'); // the player's side is always the blue one
    controls.turnOn(role === 'bat');
    part('bowling').hidden = role === 'bat';
    view = viewNow();
    stage.useCamera(view);
    part('score').hidden = false;
  }
  clear();

  return {
    /** A new match: names of the two sides, and whether the other one is somewhere else. */
    meet(newNames, isOnline) {
      names = newNames;
      later = isOnline ? LATER : 0;
      coming = [];
      early = null;
    },
    /** The next innings of a match begins. */
    start(newMatch) {
      match = newMatch;
      over = null;
      clear();
      takeSides();
      isHeld = false;
      next();
    },
    /** In the middle of a match, as the room has it. */
    resume({ match: given, over: givenOver, field: givenField }) {
      match = given;
      coming = [];
      clear();
      takeSides();
      over = givenOver;
      field = givenField ?? field;
      isHeld = isInningsOver(match);
      if (!isHeld) next();
      showScore();
    },
    /** A message of the room: over, ball or result. */
    hear(one) {
      if (one[0] !== 'result') {
        coming.push(one);
        return;
      }
      const result = { no: one[1], swing: one[2], decision: one[3] };
      if (inPlay && result.no === no) verdict = result;
      else early = result;
    },
    /** Nobody plays any more. */
    stop() {
      match = null;
      over = null;
      coming = [];
      isHeld = true;
      clear();
      part('score').hidden = true;
      message.hidden = true;
      scoreboard.hideField();
      stage.useCamera('batting');
    },
    /** Another camera: 'own' stands at the end the player plays at, any other name is that of the camera. */
    useView(name) {
      wish = name;
      view = viewNow();
      if (inPlay) stage.useCamera(view);
    },
    /** Whether there is a match on the ground; without one nothing is drawn here. */
    get isOn() { return match !== null; },
    /** The next pictures come with no time passed. */
    pause: () => bowlingControls.interrupt(),
    /** Whose turn it is while no ball is bowled: { isYours, what: 'over' | 'aim', seconds: for so long }, else null. */
    get waiting() {
      if (!match || isHeld || inPlay || startsIn || coming.length) return null;
      return { isYours: role === 'bowl', what: !over || isOver(over) ? 'over' : 'aim', seconds: clock - quietSince };
    },
    /** Whoever is choosing has his whole time again. */
    giveTime() { quietSince = clock; },
    /** Every picture. now: as the timeStamp of an event; passed: seconds since the last one, 0 while the game stands still. */
    update(now, passed) {
      clock += passed;
      lag = (timeStamp) => Math.min(0.05, Math.max(0, (timeStamp - now) / 1000));
      bowlingControls.update(now);
      step(passed);
      if (inPlay && told === 2 && since > restsAt(inPlay)) {
        if (isInningsOver(match)) {
          clear();
          isHeld = true;
          onInningsOver(match);
        } else next();
      }
      controls.lock(Boolean(inPlay) && since > 0);
      message.hidden = !told && !startsIn;
      if (match) draw(passed);
    },
    /** For pictures and checks (window.__ball in dev.js): one ball of a match, its press known before, stopped at a second. */
    showBall({ match: given, over: givenOver, field: givenField, ball, view: name, swing, stopAt }) {
      match = given;
      coming = [];
      clear();
      takeSides();
      over = givenOver;
      field = givenField;
      view = name;
      if (role === 'bowl') bowlingControls.open(over);
      stage.setBatters(inningsOf(match).batters);
      bowl(ball);
      showScore();
      const second = swing && inPlay.perfectAt + swing.offset;
      verdict = { swing: role === 'bowl' && swing ? [swing.shot, swing.foot, second] : null, decision: null };
      clock = 3;
      since = -0.6;
      const small = 1 / 60;
      while (since < stopAt(inPlay)) {
        clock += small;
        if (role === 'bat' && swing && !inPlay.result && since + small > second) press(SHOTS[swing.shot], swing.foot, second);
        step(small);
        draw(small);
      }
      message.hidden = !told;
      return inPlay;
    },
    parts: { get inPlay() { return inPlay; }, get over() { return over; }, get field() { return field; }, get match() { return match; }, get role() { return role; }, sinceRelease: () => since },
  };
}
