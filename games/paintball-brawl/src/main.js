// The game at this screen: menus, one match at a time against bots or online, and what the player sees and hears of it.
// The simulation (match.js and below) runs in fixed steps and knows nothing of the screen; this file feeds it the
// keys, the mouse or the fingers and hands the result to the picture, the sound and the page.
import './style.css';
import { HELP, findAimHelp, pullLook } from './aim-help.js';
import { createArena } from './arena.js';
import { createBot } from './bot.js';
import { createConfetti } from './confetti.js';
import { connect } from './connection.js';
import { goFullScreen, goFullScreenOnFirstTap } from './fullscreen.js';
import { createHud } from './hud.js';
import { createHurtView } from './hurt-view.js';
import { isTouch, isZooming, listen, lookTo, onKey, readLook, setTurnPace, startControl, stopControl, takeControls } from './input.js';
import { takeInvite } from './invite.js';
import { createLineNotice } from './line-notice.js';
import { createMatch, pickStarts, stepMatch } from './match.js';
import { MEDICINE } from './medicine.js';
import { createMedicineMarker } from './medicine-marker.js';
import { BOT_NAMES } from './names.js';
import { createNavMap } from './nav-map.js';
import { createOnlineMatch } from './online-match.js';
import { createOnlineSession } from './online-session.js';
import { createOnlineView } from './online-view.js';
import { GUN, findAim } from './paint-gun.js';
import { createPicture } from './picture.js';
import { SEATS } from './protocol.js';
import { createResultCard } from './result-card.js';
import { countTeams, createRound, judge, stepRound } from './round.js';
import { recall, remember } from './save.js';
import { createScoreBoard } from './score-board.js';
import { createScreens } from './screens.js';
import { createShoulderCamera, dipCamera, stepShoulderCamera } from './shoulder-camera.js';
import { createSound } from './sound.js';
import { THEME } from './theme.js';
import { createTouchControls } from './touch.js';

const DT = 1 / 60; // the same game on every screen's frame rate
const LONGEST_FRAME = 0.1; // seconds: after a hitch the game slows rather than leaps
const RESULT_STAYS = 1200; // ms: the last clicks of the fight do not press a button of the result

const isPhone = matchMedia('(pointer: coarse)').matches; // or a tablet: a weaker chip

const arena = createArena();
const navMap = createNavMap(arena);
const canvas = document.getElementById('game');
const picture = createPicture(canvas, arena, SEATS, isPhone);
const hud = createHud();
const scoreBoard = createScoreBoard();
const medicineMarker = createMedicineMarker();
const resultCard = createResultCard();
const hurt = createHurtView();
const confetti = createConfetti();
const lineNotice = createLineNotice();
let isMuted = recall('muted', false);
const sound = createSound({ isMuted, isPaused: true });

// ---------- the match that is on ----------

let mode = 'title'; // 'title': the yard behind the menu, nothing moves; 'offline': against bots; 'online'
let hasControl = false;
let isLineBroken = false;
// new in every match, see setUp
let match;
let round;
let players;
let player; // the one at this screen
let playersBefore; // one simulation step ago
let names;
let bots; // offline: for all but the first player
let online; // online: the page's copy, see online-match.js
let shoulderCamera;
let isAimHelped = false; // on a touch screen, with a rival next to the crosshair

const copyPlayers = () => players.map((one) => ({ ...one }));

/** A fight against bots stops while the player is away; online it goes on. */
const isRunning = () => !round.result && (mode === 'online' || (mode === 'offline' && hasControl));

function setUp(newMode, seat, newNames) {
  mode = newMode;
  names = newNames;
  match = createMatch(arena, pickStarts(arena, SEATS));
  round = createRound(SEATS);
  players = match.players;
  player = players[seat];
  playersBefore = copyPlayers();
  shoulderCamera = createShoulderCamera(player);
  lookTo(player);
  picture.clean();
  confetti.stop();
  sound.start();
}

function setUpOffline(newMode) {
  setUp(newMode, 0, ['You', ...BOT_NAMES.slice(0, SEATS - 1)]);
  bots = players.slice(1).map(() => createBot(navMap, arena, Math.random));
}

function setUpOnline(seat, people) {
  setUp('online', seat, people.map(([name]) => name));
  online = createOnlineMatch({ match, round, seat, send: session.send });
}

function finishRound() {
  stopControl();
  const outcome = judge(round.result, player);
  resultCard.fill(round, players, player, names);
  const screen = document.getElementById('result');
  screen.inert = true;
  setTimeout(() => { screen.inert = false; }, RESULT_STAYS);
  screens.set('result');
  sound.end(outcome);
  if (outcome === 'won') confetti.start();
}

// ---------- menus ----------

const pauseTitle = document.querySelector('#pause h2');

function openPause(text) {
  pauseTitle.textContent = text;
  screens.set('pause');
}

function openTitle() {
  session.leave();
  setUpOffline('title');
  screens.set('title');
}

function playOffline() {
  goFullScreen();
  setUpOffline('offline');
  openPause('Ready?');
  startControl(canvas);
}

const screens = createScreens({
  offline: playOffline,
  resume() {
    goFullScreen();
    startControl(canvas);
  },
  sound: toggleSound,
  quit: openTitle,
  leaveRoom() {
    session.leave();
    screens.set('title', 'online');
  },
  again() {
    if (mode === 'offline') {
      playOffline();
      return;
    }
    waitForRoom();
    session.again();
  },
}, (id) => onlineView.refresh(id));

function waitForRoom() {
  onlineView.showConnecting();
  screens.set('title', 'online', 'waiting');
}

/** ask(name): tells the session what the player wants. */
function enterRoom(name, ask) {
  goFullScreen(); // now: the server starts the match without a tap
  remember('name', name);
  waitForRoom();
  ask(name);
}

const session = createOnlineSession(connect, {
  room: (fields) => onlineView.showRoom(fields),
  start(seat, people) {
    setUpOnline(seat, people);
    openPause('The match is on!');
    startControl(canvas); // a mouse: only right after a click, else the player clicks PLAY
  },
  state: (fields) => online.receive(fields),
  over(result) {
    if (round.result) return;
    online.catchUp(DT);
    round.result = result;
    finishRound();
  },
  who(people) { names = people.map(([name]) => name); },
  broken(isBroken) { isLineBroken = isBroken; },
  back: () => online?.resume(),
  end(reason) {
    stopControl();
    setUpOffline('title');
    screens.set('title', 'online');
    onlineView.say(reason);
  },
});

const onlineView = createOnlineView({
  name: recall('name', ''),
  onQuick: (name) => enterRoom(name, session.quick),
  onCreate: (name) => enterRoom(name, session.create),
  onJoin: (code, name) => enterRoom(name, () => session.join(code, name)),
  onStart: session.startMatch,
});

function showMuted() {
  document.getElementById('muted').hidden = !isMuted;
  document.querySelector('[data-action=sound]').textContent = isMuted ? 'Sound: off' : 'Sound: on';
}

function toggleSound() {
  isMuted = !isMuted;
  remember('muted', isMuted);
  showMuted();
  sound.setState({ isMuted });
}

showMuted();
onKey('KeyM', toggleSound);
createTouchControls();
goFullScreenOnFirstTap();

/** Fingers are never taken away as the mouse is, so the player's leaving has to be noticed. */
function stopTouchPlay() {
  if (isTouch()) stopControl();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) stopTouchPlay(); });
const uprightPhone = matchMedia('(orientation: portrait) and (pointer: coarse)'); // style.css asks to turn it
uprightPhone.addEventListener('change', () => { if (uprightPhone.matches) stopTouchPlay(); });

listen(canvas, (isOn) => {
  hasControl = isOn;
  document.documentElement.classList.toggle('in-match', isOn);
  if (isOn) scrollTo(0, 0); // on the website the page may be scrolled down to its text
  sound.setState({ isPaused: !isOn });
  if (isOn) screens.set();
  else if (mode !== 'title' && !round.result) openPause(mode === 'online' ? 'The fight goes on!' : 'Paused');
});

// ---------- what the player sees and hears ----------

/** Radians clockwise from where the player looks to somebody else. */
const angleTo = ({ x, z }) => readLook().yaw - Math.atan2(x - player.x, z - player.z);

const REACTIONS = {
  shot: (event) => picture.kick(event.player),
  splash(event) {
    picture.splash(event);
    if (event.isStuck && event.target === player.id) hurt.hit(event.colour, angleTo(players[event.shooter]));
    if (event.shooter === player.id && event.target !== null) hud.showHit();
  },
  joined(event) {
    picture.soak(players[event.player], event.to);
    if (event.player === player.id) {
      hurt.joined(event.to);
      hud.tell(`${names[event.shooter]} got you: you are ${THEME.teamNames[event.to]} now!`, event.to);
    } else if (event.shooter === player.id) hud.tell(`${names[event.player]} joins you!`, event.to);
  },
  healed(event) {
    if (event.player === player.id) hud.tell(`Medicine! +${MEDICINE.heal}%`, player.paint.team);
  },
};

function readControls() {
  const own = takeControls();
  const { position } = picture.camera;
  const help = isTouch() ? findAimHelp(arena, players, player, position, own) : null;
  isAimHelped = help !== null;
  if (!help || !own.isFiring) return { ...own, aim: findAim(arena, players, player, position, own) };
  const look = pullLook(own, help, DT);
  lookTo(look);
  return { ...own, ...look, aim: help.aim };
}

function stepOffline() {
  const controls = [readControls(), ...bots.map((bot, i) => bot.control(players[i + 1], match, DT))];
  const events = stepMatch(match, controls, DT);
  stepRound(round, players, events, DT);
  return events;
}

function simulate() {
  if (mode === 'online') online.catchUp(DT);
  playersBefore = copyPlayers();
  const events = mode === 'online' ? online.step(readControls(), DT) : stepOffline();
  for (const event of events) REACTIONS[event.kind](event);
  sound.notice(events, players, playersBefore, player, round.timeLeft);
  for (const { id, landing } of players) if (landing > 0) picture.land(id, landing);
  if (player.landing > 0) dipCamera(shoulderCamera, player.landing);
  if (mode === 'online' && online.isStoodIn()) lookTo(player); // the bot's eyes
  if (round.result) finishRound(); // offline; online the server says so
}

/** A player between the last two steps, so it moves evenly on a 144 Hz screen too. */
function poseBetweenSteps(id, share) {
  const pose = { ...players[id] };
  const before = playersBefore[id];
  const glide = mode === 'online' ? online.glideOf(id) : { x: 0, y: 0, z: 0, yaw: 0 };
  for (const key of ['x', 'y', 'z']) pose[key] = before[key] + (pose[key] - before[key]) * share + glide[key];
  pose.yaw += glide.yaw;
  return pose;
}

function draw(share, dt) {
  const poses = players.map(({ id }) => poseBetweenSteps(id, share));
  const pose = Object.assign(poses[player.id], readLook()); // the look is the mouse's own, without a step's delay
  const view = stepShoulderCamera(shoulderCamera, pose, arena, isZooming(), dt);
  setTurnPace((isAimHelped ? HELP.pace : 1) / view.magnification);
  picture.draw({
    poses, own: player.id, view,
    balls: match.balls, rest: (1 - share) * GUN.speed * DT, medicines: match.medicines,
  }, dt, isRunning() ? dt : 0); // nobody runs on the spot while the fight waits
  hud.showPaint(player.paint);
  hud.showZoom(isZooming());
  scoreBoard.show(round.timeLeft, countTeams(players), player.paint.team, round.scores[player.id]);
  medicineMarker.show(player, isRunning() ? match.medicines : [], picture.camera);
  confetti.step(dt);
  sound.step(picture.camera, round.timeLeft);
}

setUpOffline('title');
const invite = takeInvite();
if (invite) {
  screens.set('title', 'online');
  onlineView.setCode(invite);
  onlineView.say('invited');
} else screens.set('title');

let lastTime = performance.now();
let unsimulated = 0;
picture.start((now) => {
  const realTime = Math.max(0, (now - lastTime) / 1000);
  lastTime = now;
  picture.watchPace(realTime);
  const dt = Math.min(LONGEST_FRAME, realTime);
  if (isRunning()) unsimulated += dt;
  for (; unsimulated >= DT && isRunning(); unsimulated -= DT) simulate();
  if (!isRunning()) unsimulated = 0;
  if (mode === 'online') online.fadeGlides(dt);
  lineNotice.show(isLineBroken, mode === 'online' && isRunning() && online.isStoodIn());
  if (screens.current() === 'waiting') onlineView.tick();
  draw(unsimulated / DT, dt);
});
