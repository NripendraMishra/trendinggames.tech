// npm run check-session: the page's side of playing online without a browser: what it tells the player when a line
// breaks, and who it puts in which car.
import { createOnlineSession } from '../src/online-session.js';
import { offlineCast, onlineCast } from '../src/cast.js';
import { THEME } from '../src/theme.js';
import { report, finish } from './report.js';

/** A session on lines that the check itself talks on. */
function createTest() {
  const lines = [];
  const heard = [];
  const connect = ({ onMessage, onClose }) => {
    const line = { said: [], isOpen: true, tell: onMessage, send: (message) => line.said.push(message.join(' ')), hangUp: () => { line.isOpen = false; }, breakDown: onClose };
    lines.push(line);
    return line;
  };
  const listen = (name) => (...fields) => heard.push([name, ...fields]);
  const session = createOnlineSession(connect, { room: listen('room'), start: listen('start'), state: listen('state'), who: listen('who'), end: listen('end'), broken: listen('broken'), back: listen('back') }, { retry: 5, giveUp: 60 });
  return { session, lines, heard, ends: () => heard.filter(([name]) => name === 'end').map(([, reason]) => reason).join() };
}

function checkEnds() {
  const dead = createTest();
  dead.session.quick('Ann', 0);
  dead.lines[0].breakDown();
  report('a server that is off', dead.ends() === 'unreachable', dead.ends());

  const wrong = createTest();
  wrong.session.join('XXXX', 'Ann', 0);
  wrong.lines[0].tell(['no', 'code']);
  wrong.session.join('ABCD', 'Ann', 0);
  report('a wrong code, then the right one', wrong.ends() === 'code' && !wrong.lines[0].isOpen && wrong.lines[1].said.join() === 'join ABCD Ann 0', 'a new line for each try');


  const left = createTest();
  left.session.create('Ann', 0);
  left.lines[0].tell(['room', [], 0, 'ABCD', 0, null, null]);
  left.session.leave();
  left.session.leave();
  report('leaving is no accident', left.ends() === '' && !left.lines[0].isOpen, 'no message');
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** A player in a quick match whose line has just broken. */
function cutInMatch(...then) {
  const test = createTest();
  test.session.quick('Ann', 2);
  test.lines[0].tell(['key', 'k1']);
  test.lines[0].tell(['start', 0, []]);
  for (const message of then) test.lines[0].tell(message);
  test.lines[0].breakDown();
  return test;
}
const OVER = ['over', 0, [], []];
const names = ({ heard }) => heard.map(([name, ...fields]) => (name === 'broken' ? `broken ${fields[0]}` : name)).join();

async function checkReturns() {
  const back = cutInMatch();
  back.session.send(['drive', 1]);
  const isAsking = back.lines[1].said.join() === 'back k1';
  back.lines[1].breakDown();
  await wait(20);
  back.lines[2].tell(['back']);
  back.lines[2].tell(['start', 0, []]);
  back.session.send(['drive', 2]);
  report('a line cut in a match is tied again', isAsking && names(back) === 'start,broken true,broken false,back,who' && back.lines[2].said.join() === 'back k1,drive 2', 'the second try worked; the match goes on where it was');

  const gone = cutInMatch();
  for (let i = 1; i < gone.lines.length + 1 && !gone.ends(); i++) {
    gone.lines[i].breakDown();
    await wait(12);
  }
  const { length } = gone.lines;
  await wait(20);
  report('a line cut for good', gone.ends() === 'lost' && length > 2 && gone.lines.length === length, `told once, after ${length - 1} tries`);

  const refused = cutInMatch();
  refused.lines[1].tell(['no', 'gone']);
  report('the seat is gone', refused.ends() === 'lost' && names(refused).endsWith('broken false,end'), 'no more tries');

  const quiet = cutInMatch(OVER);
  quiet.lines[1].tell(['no', 'gone']);
  const isQuiet = quiet.ends() === '';
  quiet.session.again();
  report('a line cut at the result', isQuiet && quiet.ends() === 'lost', 'the result stays up; told when the player wants to go on');

  const eager = cutInMatch(OVER);
  eager.session.again();
  eager.lines[1].tell(['back']);
  report('play again while the line is down', eager.lines[1].said.join() === 'back k1,again', 'said as soon as it is back');

  const slow = createTest();
  slow.session.create('Ann', 2);
  slow.lines[0].tell(['key', 'k1']);
  slow.lines[0].tell(['room', [], 0, 'ABCD', 0, null, null]);
  slow.lines[0].tell(['start', 0, []]);
  slow.lines[0].tell(OVER);
  slow.session.again();
  slow.lines[0].tell(['no', 'gone']);
  report('play again after a long look at the result', slow.ends() === '' && slow.lines[1].said.join() === 'join ABCD Ann 2', 'into the friends’ room anew');

  const left = cutInMatch();
  left.session.leave();
  await wait(20);
  report('leaving while the line is down', left.lines.length === 2 && !left.lines[1].isOpen && left.ends() === '', 'no more tries');
}

function checkCast() {
  const seats = [['Ann', 3, 0], ['Tank', 0, 0], ['Boomer', 0, 1], ['Shadow', 0, 1], ['Hawk', 0, 1]]; // the second is a player who calls himself Tank
  const cast = onlineCast(seats, 1);
  const isRight = cast.map(({ name }) => name).join() === 'You,Boomer,Shadow,Hawk,Ann';
  report('everybody is in the right car', isRight && cast[4].colour === THEME.carPaints[3].paint, cast.map(({ name }) => name).join(', '));
  report('a player named like a bot gets no bot’s car', onlineCast(seats, 0)[1].kit === 'You' && cast[1].kit === 'Boomer', 'the kit goes by who drives');
  const offline = offlineCast(2);
  report('bots look the same online and offline', cast[1].colour === offline[1].colour && offline[0].colour === THEME.carPaints[2].paint, 'Boomer');
}

checkEnds();
await checkReturns();
checkCast();
finish();
