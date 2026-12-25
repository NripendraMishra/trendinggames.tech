// Puts the game together: the house, the thief, and what the player does.
import { ACESFilmicToneMapping, Color, PCFShadowMap, Scene, Vector3, WebGLRenderer } from 'three';
import { createCandle } from './candle.js';
import { createDoor } from './door.js';
import { createEyes } from './eyes.js';
import { createHeldView } from './held-view.js';
import { createHouseView } from './house-view.js';
import { createInput } from './input.js';
import { createLights } from './lights.js';
import { createQuality } from './quality.js';
import { DOORS, roomAt, ROOMS, START } from './plan.js';
import { doorInReach } from './reach.js';
import { createScreen } from './screen.js';
import { roomsInSight } from './sight.js';
import { gapAround, shareOfWay, solidsOfHouse } from './solids.js';
import { createSounds } from './sounds.js';
import { createWalker, PACE, RADIUS } from './walker.js';
import { WORDS } from './words.js';

const LONGEST_STEP = 0.05; // seconds: a tab that slept goes on where it was
const FRAMES_TO_TIME = 4;
const MOST_TO_DRAW = { x: 11.5, z: 12.9, yaw: 0.35, pitch: 0, speed: 0, stride: 0, steps: 0 }; // the sitting room, seen from its corner
const FIRE = { radius: 0.09, soft: 14, wide: 1.3, dimmest: 0.12 }; // radius, metres: so near may it come to a wall; soft: how fast it draws back from one; nearer than wide to a wall it is dimmed, as eyes would do it
const LOOKING_DOWN = 0.6; // radians: steeper than this one sees to the sides as well

const canvas = document.getElementById('game');
const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.45;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
const scene = new Scene();
scene.background = new Color(0x020203);

const doors = DOORS.map(createDoor);
const walls = solidsOfHouse();
const thief = createWalker(START);
const candle = createCandle(import.meta.env.DEV ? asked() : {});
const eyes = createEyes();
const lights = createLights(renderer, scene);
const sounds = createSounds();
const input = createInput(canvas, START.yaw, setPlaying);
const screen = createScreen(input.start);
let room = roomAt(thief.x, thief.z);
const fire = { place: new Vector3(), strength: 1, reach: 1, dimmed: 1 }; // the light of candle or match, in the house
let isPlaying = false;
const quality = createQuality(resize);

function setPlaying(isOn) {
  isPlaying = isOn;
  screen.setPlaying(isOn);
  if (isOn) sounds.start();
  else sounds.pause();
}

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, quality.most));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  eyes.resize(canvas.clientWidth / canvas.clientHeight);
}
addEventListener('resize', resize);
resize();

const [house, held] = await Promise.all([createHouseView(doors, lights.letShine, screen.loading), createHeldView(candle, lights.letShine)]).catch((error) => {
  screen.stuck();
  throw error;
});
scene.add(house.group);
warmUp();
quality.settle(secondsAFrame);
screen.ready();

/** For tests: ?candle=60&matches=2 is a candle of 60 seconds and two matches. */
function asked() {
  const query = new URLSearchParams(location.search);
  return Object.fromEntries([['seconds', 'candle'], ['matches', 'matches']].filter(([, name]) => query.has(name)).map(([key, name]) => [key, Number(query.get(name))]));
}

/** Every material and picture once, before anyone looks: else the picture would stop at each new door. */
function warmUp() {
  eyes.step(0, thief);
  house.show(new Set(ROOMS.map(({ id }) => id)));
  scene.traverse((part) => { part.frustumCulled = false; });
  renderer.render(scene, eyes.camera);
  scene.traverse((part) => { part.frustumCulled = true; });
  held.scene.traverse((part) => { [part.visible, part.frustumCulled] = [true, false]; }); // for good: it is always in sight, and step() hides what is not in use
  held.draw(renderer, eyes.camera);
}

/** Draws a few frames right now and waits for each of them. */
function secondsAFrame() {
  const context = renderer.getContext();
  const pixel = new Uint8Array(4);
  const drawAndWait = () => {
    draw(0, MOST_TO_DRAW, roomAt(MOST_TO_DRAW.x, MOST_TO_DRAW.z));
    context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, pixel); // comes back only when the picture is done
  };
  drawAndWait(); // the first one also gets things ready
  const start = performance.now();
  for (let i = 0; i < FRAMES_TO_TIME; i++) drawAndWait();
  return (performance.now() - start) / 1000 / FRAMES_TO_TIME;
}

function play(dt) {
  const steps = thief.steps;
  thief.step(dt, input.read(), [...walls, ...doors.map((door) => door.leaf())]);
  for (const door of doors) door.step(dt, [{ x: thief.x, z: thief.z, radius: RADIUS }]);
  room = roomAt(thief.x, thief.z, room);
  if (thief.steps !== steps) sounds.foot(thief.speed > (PACE.walk + PACE.run) / 2);

  const door = doorInReach(thief, doors);
  if (input.takeHand() && door) {
    door.push(thief);
    sounds.door(door.plan, thief);
  }
  sounds.candle(input.takeCandle() ? candle.use() : '');
  sounds.candle(candle.step(dt));
  screen.matches(candle.matches);
  screen.hint(door ? (door.isShut ? WORDS.open : WORDS.shut) : candleHint());
}

function candleHint() {
  if (candle.state === 'gone') return WORDS.burnedDown;
  if (candle.state !== 'out') return '';
  return candle.matches > 0 ? WORDS.strike : WORDS.noMatches;
}

/** Where the light is in the house: at the flame, but never inside a wall or a cupboard that the hand is drawn over. */
function carryFire(dt, body) {
  eyes.camera.localToWorld(fire.place.copy(held.fire.place));
  const solids = [...walls, ...doors.map((door) => door.leaf())];
  const soft = 1 - Math.exp(-FIRE.soft * dt);
  const free = shareOfWay(body, fire.place, fire.place.y, FIRE.radius, solids);
  fire.reach = Math.min(free, fire.reach + (free - fire.reach) * soft);
  fire.place.lerp(eyes.camera.position, 1 - fire.reach);
  const room = gapAround(fire.place, fire.place.y, FIRE.wide, solids) / FIRE.wide;
  fire.dimmed += (FIRE.dimmest + (1 - FIRE.dimmest) * room - fire.dimmed) * soft;
  fire.strength = held.fire.strength * fire.dimmed;
}

/** body: whose eyes, place: the room they are in. */
function draw(dt, body = thief, place = room) {
  eyes.step(dt, body);
  held.step(dt, body);
  carryFire(dt, body);
  lights.step(dt, fire);
  house.show(roomsInSight(body, place, doors, Math.abs(body.pitch) > LOOKING_DOWN ? Math.PI : eyes.halfWidth + 0.05));
  renderer.render(scene, eyes.camera);
  held.draw(renderer, eyes.camera);
}

let last = performance.now();
renderer.setAnimationLoop((now) => {
  const seconds = (now - last) / 1000;
  const dt = Math.min(seconds, LONGEST_STEP);
  last = now;
  if (isPlaying) {
    play(dt);
    quality.note(seconds);
  }
  draw(dt);
});

if (import.meta.env.DEV) window.game = { thief, candle, fire, held, quality, doors, eyes, lights, renderer, scene, house, play, draw, isReady: true }; // for the test tools
