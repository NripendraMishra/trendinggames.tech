// For the test on a real phone only: takes the eyes from room to room by itself and writes on the screen how fast each one is drawn.
// Built with `npx vite build --mode tour --outDir <somewhere else>`; the game itself never has it, see the end of src/main.js.
import { roomsNearby } from '../src/nearby.js';
import { roomAt } from '../src/plan.js';

const PLACES = [[5.8, 14, 0.55], [-7.9, 12.7, 0.5], [11.5, 12.9, 0.35], [7.2, 6.4, -0.7], [5.6, 6.3, 0.6], [18.4, 9.8, 0.8]]; // x, z, yaw
const SECONDS = { settling: 1, watching: 4 }; // in each room
const LONGEST_WAIT = 20; // seconds for the things of a room
const TURN = 0.5; // radians to each side
const RUNNING = 'the-witchs-list:tour'; // still there on the next visit when the browser closed the page meanwhile

const nextFrame = () => new Promise((resolve) => { requestAnimationFrame(resolve); });

/** The parts of the game, see main.js. */
export async function goRound({ house, thief, night, renderer, quality }) {
  const isAllHere = (room) => roomsNearby(thief, room, night.doors).needed.every(house.isReady); // while rooms come, the menu gives them far more time a frame than a game does
  const board = document.createElement('pre');
  board.style.cssText = 'position:fixed;left:10px;top:6px;margin:0;z-index:9;font:13px/1.4 monospace;color:#fff;background:rgb(0 0 0/.6);padding:4px 8px';
  document.body.append(board);
  const write = (line) => { board.textContent += `${line}\n`; };
  Object.assign(night, { phase: 'free', scene: null }); // in the opening the witch has the candle
  document.getElementById('card').hidden = true;
  renderer.domElement.addEventListener('webglcontextlost', () => write('PICTURE LOST: no memory'));
  addEventListener('error', ({ message }) => write(`ERROR ${message}`));
  if (localStorage.getItem(RUNNING)) write('LAST TIME THE BROWSER CLOSED THE PAGE');
  localStorage.setItem(RUNNING, '1');
  write(`${innerWidth}x${innerHeight}, ${devicePixelRatio} pixels, halves ${matchMedia('(pointer: coarse)').matches}`);
  for (const place of PLACES) write(await watch(place));
  localStorage.removeItem(RUNNING);
  write('DONE');

  async function watch([x, z, yaw]) {
    const room = roomAt(x, z);
    Object.assign(thief, { x, z, yaw, pitch: -0.05 });
    night.room = room;
    const since = performance.now();
    const seconds = () => (performance.now() - since) / 1000;
    while (!isAllHere(room) && seconds() < LONGEST_WAIT) await nextFrame();
    const loaded = seconds();
    const times = [];
    for (let last = performance.now(); seconds() < loaded + SECONDS.settling + SECONDS.watching;) {
      await nextFrame();
      const now = performance.now();
      const isSettled = seconds() > loaded + SECONDS.settling;
      if (isSettled) times.push(now - last);
      if (isSettled) quality.note((now - last) / 1000);
      last = now;
      thief.yaw = yaw + TURN * Math.sin(seconds());
    }
    times.sort((a, b) => a - b);
    const middle = times[Math.floor(times.length / 2)];
    return `${room.id.padEnd(13)} ${(1000 / middle).toFixed(0).padStart(3)} pictures/s, slowest ${times.at(-1).toFixed(0)} ms, sharpness ${quality.most}, came in ${loaded.toFixed(1)} s`;
  }
}
