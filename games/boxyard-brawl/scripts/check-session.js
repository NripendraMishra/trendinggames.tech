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
    const line = { said: [], isOpen: true, tell: onMessage, send: (message) => line.said.push(message[0]), hangUp: () => { line.isOpen = false; }, breakDown: onClose };
    lines.push(line);
    return line;
  };
  const listen = (name) => (...fields) => heard.push([name, ...fields]);
  const session = createOnlineSession(connect, { room: listen('room'), start: listen('start'), state: listen('state'), who: listen('who'), end: listen('end') });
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
  report('a wrong code, then the right one', wrong.ends() === 'code' && !wrong.lines[0].isOpen && wrong.lines[1].said.join() === 'join', 'a new line for each try');

  const cut = createTest();
  cut.session.quick('Ann', 0);
  cut.lines[0].tell(['start', 0, []]);
  cut.lines[0].breakDown();
  cut.session.send(['drive', 1]);
  report('a line cut in a match', cut.ends() === 'lost', 'told once, and nothing is sent after it');

  const late = createTest();
  late.session.quick('Ann', 0);
  late.lines[0].tell(['start', 0, []]);
  late.lines[0].tell(['over', 0, [], []]);
  late.lines[0].breakDown();
  const isQuiet = late.ends() === '';
  late.session.again();
  report('a line cut at the result', isQuiet && late.ends() === 'lost', 'the result stays up; told when the player wants to go on');

  const left = createTest();
  left.session.create('Ann', 0);
  left.lines[0].tell(['room', [], 0, 'ABCD', 0, null, null]);
  left.session.leave();
  left.session.leave();
  report('leaving is no accident', left.ends() === '' && !left.lines[0].isOpen, 'no message');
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
checkCast();
finish();
