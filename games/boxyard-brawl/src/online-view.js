// The two online screens: the ways into a match (name, quick match, friends' room, code) and the room where the
// players wait for it. It knows nothing of the line to the server.
import { isTouch } from './input.js';
import { sendInvite } from './invite.js';
import { NAME_MAX } from './progress.js';
import { AT, cleanCode, CODE_LENGTH, SEATS } from './protocol.js';
import { THEME } from './theme.js';

const REASONS = {
  server: 'All rooms are taken right now. Try again in a minute.',
  code: 'There is no room with this code. Ask your friend for a new one.',
  full: 'This room is full: five players at most.',
  unreachable: 'The online server does not answer. Try again, or play against the bots.',
  lost: 'The connection was lost, and your seat with it. Try again.',
  invited: 'A friend has invited you! Choose your name, then press JOIN.',
  short: `A code has ${CODE_LENGTH} letters.`,
};
const WHERE = { [AT.ready]: '', [AT.playing]: 'still playing', [AT.result]: 'at the result', [AT.away]: 'connection lost' };
const COPIED_FOR = 2000; // milliseconds
const BOTS = 'Bots take the free seats.';

const find = (selector) => document.querySelector(selector);
const clockText = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

function makeSeat(className, name, note) {
  const seat = document.createElement('li');
  seat.className = className;
  for (const [tag, text] of [['i', ''], ['b', name], ['small', note]]) {
    const part = document.createElement(tag);
    part.textContent = text;
    seat.append(part);
  }
  return seat;
}

function makeTakenSeat([name, paint, where], marks) {
  const seat = makeSeat(where === AT.ready ? '' : 'away', name, [...marks, WHERE[where]].filter(Boolean).join(', '));
  seat.style.setProperty('--paint', THEME.carPaints[paint].paint);
  return seat;
}

/** Seconds from now → a function that tells how many are left. */
function countDown(seconds) {
  const end = performance.now() + seconds * 1000;
  return () => Math.max(0, Math.ceil((end - performance.now()) / 1000));
}

/** What a room waits for, as a function: some of it counts down. */
function describeWait({ people, you, host, isQuick, secondsLeft, matchLeft }) {
  if (isQuick) {
    const left = countDown(secondsLeft);
    return () => `Starting in ${left()} s. ${BOTS}`;
  }
  if (matchLeft !== null) {
    const left = countDown(matchLeft);
    return () => `A match is on. You are in the next one: ${left() > 0 ? `about ${clockText(left())} to go` : 'it can end any moment'}.`;
  }
  if (you !== host) return () => `Waiting for ${people[host][0]} to start.`;
  return () => `${people.length === 1 ? 'Send your friends the link or the code.' : 'Start when everybody is here.'} ${BOTS}`;
}

/** Each wish comes with the player's name: onQuick(name), onCreate(name), onJoin(code, name). onStart(): by the host. */
export function createOnlineView({ progress, onQuick, onCreate, onJoin, onStart }) {
  const name = find('#online [name=player]');
  const code = find('#online [name=code]');
  const notice = find('#online .notice');
  const status = find('#waiting .status');
  const invite = find('#waiting .invite');
  const inviteText = invite.textContent;
  let statusText = () => '';
  let shownCode = '';

  name.maxLength = NAME_MAX;
  name.value = progress.name || `Driver ${10 + Math.floor(Math.random() * 90)}`;

  function say(reason) {
    notice.textContent = REASONS[reason] ?? '';
    notice.hidden = !reason;
  }

  function join() {
    const typed = cleanCode(code.value);
    if (typed.length === CODE_LENGTH) onJoin(typed, name.value);
    else say('short');
  }

  /** Enter in a field belongs to the field, not to the screen's first button. */
  function onEnter(field, act) {
    field.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      event.stopPropagation();
      field.blur(); // also puts a phone's keyboard away
      act();
    });
  }

  find('#online .quick').addEventListener('click', () => onQuick(name.value));
  find('#online .create').addEventListener('click', () => onCreate(name.value));
  find('#online .join').addEventListener('click', join);
  onEnter(name, () => { if (code.value) join(); });
  onEnter(code, join);
  find('#waiting .start').addEventListener('click', () => onStart());
  invite.addEventListener('click', async () => {
    if (!await sendInvite(shownCode, isTouch())) return;
    invite.textContent = 'Link copied!';
    setTimeout(() => { invite.textContent = inviteText; }, COPIED_FOR);
  });

  function tick() {
    const text = statusText();
    if (status.textContent !== text) status.textContent = text;
  }

  function show({ title, roomCode = null, seats = [], canStart = false, text }) {
    find('#waiting h2').textContent = title;
    find('#waiting .code').hidden = roomCode === null;
    shownCode = roomCode ?? '';
    find('#waiting .code b').textContent = shownCode;
    find('#waiting .seats').replaceChildren(...seats);
    find('#waiting .start').hidden = !canStart;
    statusText = text;
    tick();
  }

  return {
    /** Why the player is here again instead of in a room: a key of REASONS, or null for nothing. */
    say,
    showConnecting() {
      show({ title: 'Connecting…', text: () => 'Looking for the online server.' });
    },
    /** The fields of 'room', see protocol.js. */
    showRoom([people, you, roomCode, host, secondsLeft, matchLeft]) {
      const isQuick = roomCode === null;
      show({
        title: isQuick ? 'Looking for players' : 'Friends’ room', roomCode,
        seats: Array.from({ length: SEATS }, (_, i) => (people[i]
          ? makeTakenSeat(people[i], [i === you && 'you', !isQuick && i === host && 'host'])
          : makeSeat('free', 'Free', 'or a bot'))),
        canStart: !isQuick && you === host && matchLeft === null,
        text: describeWait({ people, you, host, isQuick, secondsLeft, matchLeft }),
      });
    },
    /** For each frame while the room is open. */
    tick,
    /** A friend's link led here. */
    setCode(text) {
      code.value = cleanCode(text).slice(0, CODE_LENGTH);
    },
    /** A screen opens: what was said is only for the one it was said on. */
    refresh(id) {
      if (id !== 'online') say(null);
    },
  };
}
