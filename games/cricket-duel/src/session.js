// A match from the first message to the result: opens the panels, hands the balls to play.js, and says who is waited for.
import { battingSide, isMatchOver, newMatch, nextInnings, resultOf } from './match.js';
import { TIMES } from './room.js';
import { makeScorecards } from './scorecard.js';
import { canShare, sendLink } from './send-link.js';
import { tellBestShot, tellBreak, tellResult, tellScorecards } from './words.js';

const READ = 3; // seconds the other one's toss is shown online
const BREAK_READ = 5; // seconds the target is shown online
const OFFERS_COMPUTER = 20; // seconds without an opponent
const SHOWS_CLOCK = { over: 10, aim: 6 }; // seconds left from which the time is shown in red

/** makeLink({ onMessage }) gives the line to the room (solo.js, online.js). kind: 'computer', 'friend' or 'quick'. onSound(name): something is heard. onMenu(why): the player is done, or
 *  the room is not there; onEnd({ isWon, best }): a match is over; isWon only the first time it is shown, best: its best shot if that is worth another look, else null.
 *  onFound(): an opponent is there; onComputer: he would rather play the computer. linkFor(code): the address for a friend. */
export function makeSession({ play, panel, status, kind, makeLink, linkFor, onSound, onMenu, onComputer, onFound, onEnd }) {
  const isOnline = kind !== 'computer';
  let rival = { computer: 'Computer', friend: 'Friend', quick: 'Opponent' }[kind];
  let names = { you: 'You', rival };
  let overs = 2;
  let isOver = false; // whether the match is finished
  let ended = null; // the match whose result is shown
  let awayUntil = null; // milliseconds: the other one is waited for until then
  let lostUntil = null; // the same for this page's own line
  let hasLeft = false;
  let wantsAgain = false; // the other one
  let hasAsked = false; // this one, for another match
  let isMissing = false; // after coming back, until the room has told how things stand
  let offer = null;

  const menu = { name: 'Menu', key: 'm', onPress: () => onMenu() };
  const askAgain = { name: 'Play again', key: ' ', onPress: () => {
    hasAsked = true;
    if (isOnline) showResult();
    link.send(['again']);
  } };

  const does = {
    waiting([, code]) {
      isMissing = false;
      const cancel = { name: 'Cancel', key: 'escape', onPress: () => onMenu() };
      if (code) {
        const give = { name: canShare ? 'Send the link' : 'Copy the link', key: ' ', stays: true, onPress: async (_, button) => {
          const said = await sendLink(linkFor(code));
          if (button) button.lastChild.textContent = said;
        } };
        panel.show({ head: 'Your room', big: code, lines: ['Send this code or the link to your friend.', 'The match starts when they join.'], buttons: [give, cancel] });
        return;
      }
      const looking = { head: 'Looking for an opponent', lines: ['Quick match: 2 overs'], buttons: [cancel] };
      panel.show(looking);
      offer = setTimeout(() => panel.show({ ...looking, lines: ['Nobody is here yet. You can wait, or play the computer.'], buttons: [{ name: 'Play the computer', key: ' ', onPress: onComputer }, { ...cancel, name: 'Menu' }] }), OFFERS_COMPUTER * 1000);
    },
    seat([, , isFriend]) {
      if (!isFriend && rival === 'Friend') rival = 'Opponent'; // back in a quick match after the page was loaded anew
      names = { you: 'You', rival };
    },
    nocode: () => onMenu('nocode'),
    full: () => onMenu('full'),
    offline: () => onMenu('offline'),
    toss([, newOvers, isYours]) {
      clearTimeout(offer);
      overs = newOvers;
      isOver = false;
      wantsAgain = false;
      hasAsked = false;
      play.stop();
      play.meet(names, isOnline);
      if (isOnline) onFound();
      if (isYours) askToss();
      else if (isOnline) panel.show({ head: `${rival} won the toss`, lines: ['Bat or bowl first? Your opponent is choosing.'] });
    },
    begin([, youBat, wasYourToss]) {
      const match = newMatch({ overs, sides: youBat ? ['you', 'rival'] : ['rival', 'you'] });
      const start = () => play.start(match);
      if (wasYourToss) {
        panel.close();
        start();
      } else panel.show({ head: `${rival} won the toss`, lines: [`They want to ${youBat ? 'bowl' : 'bat'}, so you ${youBat ? 'bat' : 'bowl'} first.`], closesIn: isOnline ? READ : null, buttons: [{ name: youBat ? 'Bat' : 'Bowl', key: ' ', onPress: start }] });
    },
    over: (message) => play.hear(message),
    ball: (message) => play.hear(message),
    result: (message) => play.hear(message),
    away([, seconds]) { awayUntil = performance.now() + seconds * 1000; },
    here() {
      awayUntil = null;
      play.giveTime(); // the room does the same
    },
    lost([, seconds]) { lostUntil = performance.now() + seconds * 1000; },
    found() {
      lostUntil = null;
      isMissing = true;
    },
    gone: () => finish('You were away too long', 'The match went on without you, so it is lost.'),
    idle: () => finish('You are out of the match', 'You did nothing for three turns, so the other one wins.'),
    left([, wasPlaying]) {
      hasLeft = true;
      awayUntil = null;
      if (wasPlaying && !isOver) finish('You win!', `${rival} has left the match.`, 'best');
      else if (ended && isOver) showResult();
    },
    wants() { wantsAgain = true; },
    state([, { you, overs: newOvers, phase, isChooser, match, over, field }]) {
      isMissing = false;
      overs = newOvers;
      play.meet(names, isOnline);
      if (phase === 'toss') {
        play.stop();
        if (isChooser) askToss();
        else panel.show({ head: `${rival} won the toss`, lines: ['Bat or bowl first? Your opponent is choosing.'] });
        return;
      }
      const side = (one) => (one === you ? 'you' : 'rival');
      const mine = { ...match, sides: match.sides.map(side), best: match.best && { ...match.best, side: side(match.best.side) } };
      if (phase === 'done') {
        endMatch(mine);
        return;
      }
      panel.close();
      play.resume({ match: mine, over, field });
    },
  };

  const askToss = () => panel.show({ head: 'You won the toss', tone: 'best', lines: ['What do you want to do first?'], buttons: [['Bat', '1'], ['Bowl', '2']].map(([name, key]) => ({ name, key, onPress: () => link.send(['toss', name.toLowerCase()]) })) });
  function finish(head, line, tone = 'bad') {
    isOver = true;
    lostUntil = null;
    isMissing = false;
    play.stop();
    ended = null;
    if (tone === 'best') onSound('win');
    onEnd({ isWon: tone === 'best', best: null });
    panel.show({ head, tone, lines: [line], buttons: [{ ...menu, key: ' ' }] });
  }
  function endMatch(match) {
    const isNews = play.isOn; // not after the page was loaded anew
    const { winner } = resultOf(match);
    const bestShot = tellBestShot(match, names);
    isOver = true;
    ended = match;
    play.stop();
    if (isNews) onSound(winner === 'you' ? 'win' : 'applause');
    onEnd({ isWon: isNews && winner === 'you', best: bestShot && match.best });
    showResult();
  }
  function showResult() {
    const { head, tone, lines } = tellResult(ended, names);
    const others = isOnline ? [menu] : [{ name: 'Overs and level', key: 'c', onPress: onComputer }, menu];
    panel.show({
      head,
      tone: `result ${tone}`,
      lines: hasLeft ? [...lines, `${rival} has left.`] : lines,
      card: makeScorecards(tellScorecards(ended, names), tellBestShot(ended, names)),
      buttons: hasLeft ? [{ ...menu, key: ' ' }] : [...(hasAsked ? [] : [askAgain]), ...others],
    });
  }

  const link = makeLink({ onMessage: (message) => does[message[0]]?.(message) });

  /** What is waited for: { text, isHurry }, or null. */
  function whatNow() {
    const left = (until) => Math.max(0, Math.ceil((until - performance.now()) / 1000));
    if (lostUntil !== null) return { text: `Your connection is gone. Trying again: ${left(lostUntil)} s`, isHurry: true };
    if (isMissing) return { text: 'Coming back…' };
    if (awayUntil !== null) return { text: `${rival} is away. Waiting: ${left(awayUntil)} s` };
    if (!isOnline) return null;
    if (isOver && !hasLeft && wantsAgain !== hasAsked) return { text: hasAsked ? `Waiting for ${rival.toLowerCase()} to play again…` : `${rival} wants to play again` };
    if (isOver) return null;
    const { waiting } = play;
    if (!waiting) return null;
    const { isYours, what, seconds } = waiting;
    if (!isYours) return seconds < 1 ? null : { text: `${rival} is choosing ${what === 'over' ? 'a bowler and a field' : 'a ball'}…` };
    const time = Math.max(0, Math.ceil(TIMES[what] - seconds));
    return time > SHOWS_CLOCK[what] ? null : { text: `${time} s`, isHurry: time <= 5 };
  }

  return {
    isOnline,
    /** Whether leaving now would end a match. */
    get isPlaying() { return !isOver && Boolean(play.parts.match); },
    onInningsOver(match) {
      if (isMatchOver(match)) {
        endMatch(match);
        return;
      }
      const chase = nextInnings(match);
      panel.show({ ...tellBreak(match, names), closesIn: isOnline ? BREAK_READ : null, buttons: [{ name: battingSide(chase) === 'you' ? 'Bat' : 'Bowl', key: ' ', onPress: () => play.start(chase) }] });
    },
    send: (message) => link.send(message),
    /** After the page was loaded anew. */
    comeBack() { isMissing = true; },
    update(passed) {
      link.update(passed);
      const now = whatNow();
      status.hidden = !now;
      if (now && status.textContent !== now.text) status.textContent = now.text;
      status.className = now?.isHurry ? 'hurry' : '';
    },
    close() {
      clearTimeout(offer);
      link.close();
      status.hidden = true;
      play.stop();
    },
  };
}
