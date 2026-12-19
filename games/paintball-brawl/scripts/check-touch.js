// npm run check-touch: proves the thumb stick and the aim help of the touch screens without a browser.
import { findAimHelp, pullLook } from '../src/aim-help.js';
import { createArena } from '../src/arena.js';
import { createBodyPaint } from '../src/body-paint.js';
import { createMatch, stepMatch } from '../src/match.js';
import { findAim } from '../src/paint-gun.js';
import { createShoulderCamera, stepShoulderCamera } from '../src/shoulder-camera.js';
import { readStick } from '../src/stick.js';
import { finish, report } from './report.js';

const DT = 1 / 60;
const arena = createArena();
const SHOOTER = { x: 48, z: 0, yaw: 0 };

function checkStick() {
  const isAt = (push, ahead, aside) => {
    const read = readStick(push);
    return Math.abs(read.ahead - ahead) < 0.01 && Math.abs(read.aside - aside) < 0.01;
  };
  report('a resting thumb does nothing', isAt({ x: 0.1, y: 0.1 }, 0, 0), '0.14 of the way');
  report('nearly straight is straight', isAt({ x: 0.1, y: 0.95 }, 1, 0) && isAt({ x: 1, y: -0.12 }, 0, 1), 'ahead and aside');
  const { ahead, aside } = readStick({ x: 0.45, y: 0.2 });
  report('half a push runs slower', Math.hypot(ahead, aside) > 0.3 && Math.hypot(ahead, aside) < 0.7, `${Math.hypot(ahead, aside).toFixed(2)} of the speed`);
}

/** A thumb that is off by error radians, with a rival at that distance. isRunning: to and fro. Returns the share of hits. */
function shareOfHits(distance, error, isHelped, isRunning = true) {
  const match = createMatch(arena, [SHOOTER, { x: isRunning ? 48 : 46, z: distance, yaw: 0 }]); // x 46: the lane that is clear to its end
  const [shooter, rival] = match.players;
  const camera = createShoulderCamera(shooter);
  let look = { yaw: 0, pitch: 0 };
  let shots = 0;
  let hits = 0;
  for (let step = 0; step < 60 * 12; step++) {
    const { position } = stepShoulderCamera(camera, shooter, arena, false, DT);
    if (step % 30 === 0) { // twice a second the thumb aims anew, always a little wrong
      const side = step % 60 === 0 ? 1 : -1;
      look = { yaw: Math.atan2(rival.x - position.x, rival.z - position.z) + side * error, pitch: Math.atan2(rival.y + 1 - position.y, distance + 4) };
    }
    const help = isHelped ? findAimHelp(arena, match.players, shooter, position, look) : null;
    if (help) look = pullLook(look, help, DT);
    const controls = [
      { ahead: 0, aside: 0, isJumping: false, isFiring: true, ...look, aim: help?.aim ?? findAim(arena, match.players, shooter, position, look) },
      { ahead: 0, aside: !isRunning ? 0 : step % 110 < 55 ? 1 : -1, isJumping: false, isFiring: false, yaw: 0, pitch: 0, aim: null },
    ];
    for (const { kind, target } of stepMatch(match, controls, DT)) {
      if (kind === 'shot') shots++;
      if (kind === 'splash' && target === 1) hits++;
    }
    rival.paint = createBodyPaint(1, 10); // it never joins, so every ball can hit
  }
  return hits / shots;
}

function checkHelp() {
  // at 32 m a ball flies 0.6 s: nobody hits a rival who keeps turning round, so that one stands
  for (const [distance, error, isRunning] of [[10, 0.07, true], [20, 0.06, true], [32, 0.05, false]]) {
    const [alone, helped] = [false, true].map((isHelped) => shareOfHits(distance, error, isHelped, isRunning));
    report(`help at ${distance} m, the rival ${isRunning ? 'runs' : 'stands'}`, helped > alone + 0.15 && (helped < 0.9 || !isRunning), `${Math.round(alone * 100)}% hits alone, ${Math.round(helped * 100)}% with help`);
  }
  const farOff = shareOfHits(20, 0.25, true);
  report('whoever aims wide still misses', farOff < 0.1, `${Math.round(farOff * 100)}% hits, 14° off`);

  const helpFor = (spot, change = () => {}) => {
    const { players } = createMatch(arena, [SHOOTER, { ...spot, yaw: 0 }]);
    const [shooter, rival] = players;
    rival.safe = 0;
    change(shooter, rival);
    const { position } = stepShoulderCamera(createShoulderCamera(shooter), shooter, arena, false, DT);
    const look = { yaw: Math.atan2(spot.x - position.x, spot.z - position.z), pitch: 0 };
    return findAimHelp(arena, players, shooter, position, look);
  };
  report('help for a rival in sight', helpFor({ x: 48, z: 15 }) !== null, '15 m');
  report('none through a container', helpFor({ x: 36, z: 4.5 }) === null, 'the rival is behind it');
  report('none for a team mate', helpFor({ x: 48, z: 15 }, (shooter, rival) => { rival.paint = createBodyPaint(shooter.paint.team, 10); }) === null, 'same colour');
  report('none in the safe moment', helpFor({ x: 48, z: 15 }, (shooter, rival) => { rival.safe = 1; }) === null, 'just joined');
}

checkStick();
checkHelp();
finish();
