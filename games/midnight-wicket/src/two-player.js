// 2 Player online mode on the page (docs/MIDNIGHT_WICKET_2P_DESIGN.md): its screens one after another (menu, code,
// waiting, the duel, the finale, the result), what the buttons and keys do there, and the scares and the save at the
// end of a duel. No drawing (duel-screens.js) and no rules (online-duel.js / duel.js). The opponent is a real player
// through the server (online.js) or the computer ghost in the page (local-room.js): both look the same from here.
import { createOnlineDuel, quickMatch, createRoom, joinRoom, cancelWaiting, isBatting, canPick, pick, tap, askAgain, frame } from './online-duel.js';
import { connect, serverUrl } from './online.js';
import { connectGhost } from './local-room.js';
import { createStage, readBallEvents, updateStage } from './stage.js';
import { startDeath, startFinale, updateScares, isFinaleDone } from './scares.js';
import { playScareCue } from './scare-sound.js';
import { simRate } from './feel.js';
import { createInnings } from './sim.js';
import { endsDuel, currentInnings, targetOf, DUEL, TRICK_NAMES, LENGTH_NAMES } from './duel.js';
import { botChoice } from './duel-bot.js';
import { PICK_TIME, CODE_LENGTH, CODE_LETTERS, cleanCode } from './protocol.js';
import { BALLS_PER_OVER } from './match.js';
import { recordDuel, saveProgress } from './save.js';
import { sfx } from './sound.js';
import { TXT } from './theme.js';
import * as Track from './track.js';

const GHOST_OFFER_AFTER = 20; // seconds alone in a quick match before the computer ghost is offered (design Q2)
const W = TXT.duel;

export function createTwoPlayer(progress) {
  return {
    progress,
    screen: 'menu', // menu | code | waiting | notice | play | finale | result | exit (back to the title)
    od: null, // the duel copy (online-duel.js)
    conn: null, // its socket, or the computer ghost
    isComputer: false,
    clock: 0, // the duel's seconds: they run slower in the slow motion after a wicket, as in a solo match
    waitedFor: 0, // seconds on the waiting screen
    stage: createStage(),
    shown: idleInnings(), // the ball on screen; the last one stays there between balls
    codeText: '', // the code being typed
    notice: null, // the words of the notice screen
    isCopied: false,
    choice: botChoice(Math.random), // the bowler's pick, kept from ball to ball (Space bowls the same again)
    pickOpenFor: 0, // seconds the pick screen has been up
    isLeaveAsked: false,
    hasSwung: false, // the swing hint stays until the first swing
    hasAskedAgain: false,
    toss: null, // 'bat' | 'bowl': the toss card, until the first ball
    breakTarget: null, // the innings break card's target, until the next ball
    outcome: null, // { hasWon, isTie, reason }
  };
}

/** The letter pad of the code screen on a phone: the code's letters, then Del. */
export function letterPad() {
  return [...[...CODE_LETTERS].map((letter) => ({ label: letter, action: `duel:letter:${letter}` })), { label: W.del, action: 'duel:delete' }];
}

/** The shareable link that opens this page and joins the room. */
export function roomLink(code) {
  return `${location.origin}${location.pathname}?room=${code}`;
}

// ---------- each frame ----------

/** Moves the duel on by dt real seconds; time = the page's time (for the falling bails). */
export function updateTwoPlayer(tp, dt, time) {
  const { od, stage } = tp;
  if (od) {
    tp.clock += dt * simRate(stage.feel);
    if (tp.screen === 'waiting') tp.waitedFor += dt;
    frame(od, tp.clock);
    pickInTime(tp, dt);
    tp.conn.flush();
    if (od.ball) tp.shown = od.ball.innings;
    readBallEvents(stage, tp.shown, time, (event) => onBallResult(tp, event));
    for (const event of od.events.splice(0)) onDuelEvent(tp, event);
  }
  for (const cue of updateScares(stage.scares, dt)) playScareCue(cue);
  if (tp.screen === 'finale' && isFinaleDone(stage.scares)) {
    tp.screen = 'result';
    sfx.lost();
  }
  updateStage(stage, dt);
}

/** The chase on a knife edge: the last wicket in hand, or the last over. */
export function isDuelTense(tp) {
  const duel = tp.od?.duel;
  if (tp.screen !== 'play' || !duel || targetOf(duel) === null) return false;
  const innings = currentInnings(duel);
  return innings.wickets === DUEL.wickets - 1 || DUEL.overs * BALLS_PER_OVER - innings.balls <= BALLS_PER_OVER;
}

// ---------- buttons and keys ----------

/** The column of buttons for the screen on show (the first is the main one); the duel itself has none. */
export function duelItems(tp) {
  const item = (label, action) => ({ label, action: `duel:${action}` });
  const { screen, od } = tp;
  if (screen === 'menu') return [item(W.quick, 'quick'), item(W.friend, 'friend'), item(W.join, 'code'), item(W.back, 'exit')];
  if (screen === 'code') return [item(W.joinNow, 'joinNow'), item(W.back, 'menu')];
  if (screen === 'notice') return [item(W.ghost, 'ghost'), item(W.back, 'menu')];
  if (screen === 'waiting' && od?.code) {
    const send = canShareLink() ? W.share : tp.isCopied ? W.copied : W.copy;
    return [item(send, 'copy'), item(W.cancel, 'cancel')];
  }
  if (screen === 'waiting') {
    const ghost = tp.waitedFor >= GHOST_OFFER_AFTER ? [item(W.ghost, 'ghost')] : [];
    return [...ghost, item(W.invite, 'invite'), item(W.cancel, 'cancel')];
  }
  if (screen === 'play' && tp.isLeaveAsked) return [item(W.keepPlaying, 'stay'), item(W.leave, 'leave')];
  if (screen === 'result') {
    const canRematch = od.phase === 'over' && !od.isOpponentGone;
    const rematch = canRematch ? [item(tp.hasAskedAgain ? W.rematchWait : W.rematch, 'rematch')] : [];
    return [...rematch, item(W.toMenu, 'menu')];
  }
  return [];
}

/** The bowler's pick screen, when it is up: the five ghosts, the three lengths, the Bowl button. */
export function pickItems(tp) {
  if (tp.screen !== 'play' || tp.isLeaveAsked || !canPick(tp.od)) return null;
  const left = Math.max(0, Math.ceil(PICK_TIME - tp.pickOpenFor));
  return {
    tricks: TRICK_NAMES.map((trick) => ({ trick, isPicked: trick === tp.choice.trick, action: `duel:trick:${trick}` })),
    lengths: LENGTH_NAMES.map((length) => ({ length, isPicked: length === tp.choice.length, action: `duel:length:${length}` })),
    bowl: { label: left <= 5 ? W.bowlIn.replace('{s}', left) : W.bowl, action: 'duel:bowl' },
  };
}

/** A button was pressed: its action without the 'duel:' part. */
export function runDuelAction(tp, action) {
  const [name, value] = action.split(':');
  if (name === 'quick') return startOnline(tp, quickMatch);
  if (name === 'friend') return startOnline(tp, createRoom);
  if (name === 'code') return Object.assign(tp, { screen: 'code', codeText: '' });
  if (name === 'letter') return typeLetter(tp, value); // the letter pad on a phone
  if (name === 'delete') return deleteLetter(tp);
  if (name === 'joinNow') return joinWithCode(tp, tp.codeText);
  if (name === 'ghost') return startComputer(tp);
  if (name === 'invite') return inviteInstead(tp);
  if (name === 'copy') return sendLink(tp);
  if (name === 'cancel' || name === 'menu') return toMenu(tp);
  if (name === 'exit') return (tp.screen = 'exit');
  if (name === 'trick') tp.choice.trick = value;
  if (name === 'length') tp.choice.length = value;
  if (name === 'bowl') sendPick(tp);
  if (name === 'leaveAsk') tp.isLeaveAsked = true; // the icon in the corner
  if (name === 'stay') tp.isLeaveAsked = false;
  if (name === 'leave') return leaveDuel(tp);
  if (name === 'rematch') return rematch(tp);
}

/** A tap that hit no button: during the duel, the batter's swing. */
export function duelTap(tp) {
  if (tp.screen !== 'play' || tp.isLeaveAsked || !isBatting(tp.od)) return;
  tap(tp.od);
  tp.hasSwung = true;
}

/** A key on the duel's screens. Returns true when the key was used. */
export function duelKey(tp, code, key) {
  if (tp.screen === 'code') return codeKey(tp, code, key);
  if (tp.screen !== 'play') {
    if (code !== 'Escape') return false;
    if (tp.screen === 'menu') tp.screen = 'exit';
    else if (tp.screen !== 'finale') toMenu(tp);
    return true;
  }
  if (code === 'Escape' || code === 'KeyP') {
    tp.isLeaveAsked = !tp.isLeaveAsked;
    return true;
  }
  if (tp.isLeaveAsked) return false; // Space / Enter press the menu's main button
  const trick = TRICK_NAMES[Number(key) - 1];
  const length = { KeyF: 'full', KeyG: 'good', KeyS: 'short' }[code];
  if (trick) tp.choice.trick = trick;
  if (length) tp.choice.length = length;
  if (code === 'Space' || code === 'Enter') {
    if (canPick(tp.od)) sendPick(tp);
    else duelTap(tp);
  }
  return Boolean(trick || length || code === 'Space' || code === 'Enter');
}

/** Opens the duel from a friend's link (?room=CODE). */
export function joinWithCode(tp, text) {
  const code = cleanCode(text);
  if (!code) return showNotice(tp, W.nocode);
  startOnline(tp, (od) => joinRoom(od, code));
}

/** Leaving the page or the mode: the socket closes (the server then counts a duel as lost, design Q3). */
export function closeDuel(tp) {
  tp.conn?.close();
  Object.assign(tp, { od: null, conn: null });
}

// ---------- inside ----------

function idleInnings() {
  return createInnings(1);
}

function startOnline(tp, ask) {
  closeDuel(tp);
  const od = createOnlineDuel();
  ask(od);
  Object.assign(tp, { od, isComputer: false, screen: 'waiting', waitedFor: 0, isCopied: false });
  tp.conn = connect(serverUrl(location), od, () => tp.clock);
}

function startComputer(tp) {
  closeDuel(tp);
  const od = createOnlineDuel();
  quickMatch(od);
  Object.assign(tp, { od, isComputer: true, screen: 'waiting', waitedFor: 0 });
  tp.conn = connectGhost(od, () => tp.clock);
}

function inviteInstead(tp) {
  cancelWaiting(tp.od);
  createRoom(tp.od);
  tp.isCopied = false;
}

/** A phone with a share sheet (WhatsApp and the rest) shares the link; anything else copies it. */
function canShareLink() {
  return Boolean(globalThis.navigator?.share) && Boolean(globalThis.matchMedia?.('(pointer: coarse)').matches);
}

function sendLink(tp) {
  if (!canShareLink()) return copyLink(tp);
  const { code } = tp.od;
  navigator.share({ title: TXT.title, text: W.shareText.replace('{code}', code), url: roomLink(code) }).catch((error) => {
    if (error.name !== 'AbortError') copyLink(tp); // closing the share sheet is not a failure
  });
}

function copyLink(tp) {
  const link = roomLink(tp.od.code);
  navigator.clipboard?.writeText(link).then(
    () => (tp.isCopied = true),
    () => {} // no clipboard (an old browser, no permission): the link and the code are on the screen
  );
}

function toMenu(tp) {
  if (tp.od?.phase === 'waiting') {
    cancelWaiting(tp.od);
    tp.conn.flush();
  }
  closeDuel(tp);
  Object.assign(tp, { screen: 'menu', isLeaveAsked: false, stage: createStage(), shown: idleInnings() });
}

function showNotice(tp, words) {
  closeDuel(tp);
  Object.assign(tp, { screen: 'notice', notice: words });
}

function codeKey(tp, code, key) {
  if (code === 'Escape') toMenu(tp);
  else if (code === 'Enter') joinWithCode(tp, tp.codeText);
  else if (code === 'Backspace') deleteLetter(tp);
  else if (/^[a-z]$/i.test(key)) typeLetter(tp, key.toUpperCase());
  else return false;
  return true;
}

function typeLetter(tp, letter) {
  if (tp.codeText.length < CODE_LENGTH) tp.codeText += letter;
}

function deleteLetter(tp) {
  tp.codeText = tp.codeText.slice(0, -1);
}

function sendPick(tp) {
  if (!canPick(tp.od)) return;
  pick(tp.od, tp.choice.trick, tp.choice.length);
  tp.pickOpenFor = 0;
}

/** The pick screen has PICK_TIME seconds; then the ball goes with what is picked (the server would pick at random). */
function pickInTime(tp, dt) {
  if (!canPick(tp.od) || tp.screen !== 'play') return (tp.pickOpenFor = 0);
  tp.pickOpenFor += dt;
  if (tp.pickOpenFor >= PICK_TIME) sendPick(tp);
}

function leaveDuel(tp) {
  const isMidDuel = tp.od?.phase === 'playing';
  if (isMidDuel) Track.duelEnd(opponentOf(tp), false, 'quit', runsOf(tp.od));
  if (isMidDuel && !tp.isComputer) {
    recordDuel(tp.progress, false);
    saveProgress(tp.progress);
  }
  toMenu(tp);
}

function rematch(tp) {
  if (tp.hasAskedAgain) return;
  askAgain(tp.od);
  tp.hasAskedAgain = true;
}

/** A ball's result on screen: a short death scare for a wicket, unless it ends the duel (the finale or the result
 *  card comes then). */
function onBallResult(tp, event) {
  const duel = tp.od.duel;
  if (!event.isOut || !duel || endsDuel(duel, event)) return;
  startDeath(tp.stage.scares, currentInnings(duel).wickets + 1);
}

function onDuelEvent(tp, event) {
  const { od } = tp;
  if (event.type === 'waiting') tp.screen = 'waiting';
  else if (event.type === 'nocode') showNotice(tp, W.nocode);
  else if (event.type === 'full') {
    Track.duelUnavailable('full');
    showNotice(tp, W.full);
  } else if (event.type === 'start') {
    Track.duelStart(opponentOf(tp));
    Object.assign(tp, {
      screen: 'play',
      stage: createStage(),
      shown: idleInnings(),
      toss: event.you === event.firstBatter ? 'bat' : 'bowl',
      breakTarget: null,
      outcome: null,
      hasAskedAgain: false,
      isLeaveAsked: false,
    });
  } else if (event.type === 'ball') Object.assign(tp, { toss: null, breakTarget: null });
  else if (event.type === 'inningsBreak') tp.breakTarget = event.target;
  else if (event.type === 'duelOver') endDuel(tp, { hasWon: event.winner === od.you, isTie: event.winner === null, reason: event.reason });
  else if (event.type === 'lost') connectionLost(tp);
}

function endDuel(tp, outcome) {
  Track.duelEnd(opponentOf(tp), outcome.hasWon, outcome.reason, runsOf(tp.od));
  tp.outcome = outcome;
  tp.isLeaveAsked = false;
  if (!tp.isComputer) {
    recordDuel(tp.progress, outcome.hasWon);
    saveProgress(tp.progress);
  }
  const getsFinale = !outcome.hasWon && !outcome.isTie && outcome.reason !== 'lost';
  if (getsFinale) {
    tp.screen = 'finale';
    startFinale(tp.stage.scares);
  } else {
    tp.screen = 'result';
    if (outcome.hasWon) sfx.survived();
  }
}

/** The socket closed: mid-duel that is a lost duel (design Q3); while waiting, the server could not be reached. */
function connectionLost(tp) {
  if (tp.screen === 'play') endDuel(tp, { hasWon: false, isTie: false, reason: 'lost' });
  else if (tp.screen === 'waiting') {
    Track.duelUnavailable('no_server');
    showNotice(tp, W.noServer);
  }
}

function opponentOf(tp) {
  return tp.isComputer ? 'computer' : 'player';
}

/** [your runs, the opponent's runs] so far. */
function runsOf(od) {
  const runs = [0, 0];
  for (const innings of od.duel?.innings ?? []) runs[innings.batter === od.you ? 0 : 1] += innings.runs;
  return runs;
}
