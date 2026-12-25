// Puts the game together: the house, the thief, and what the player does.
import { ACESFilmicToneMapping, Color, PCFShadowMap, Scene, WebGLRenderer } from 'three';
import { createDoor } from './door.js';
import { createEyes } from './eyes.js';
import { createHouseView } from './house-view.js';
import { createInput } from './input.js';
import { createLights } from './lights.js';
import { createQuality } from './quality.js';
import { DOORS, roomAt, ROOMS, START } from './plan.js';
import { doorInReach } from './reach.js';
import { createScreen } from './screen.js';
import { roomsInSight } from './sight.js';
import { solidsOfHouse } from './solids.js';
import { createSounds } from './sounds.js';
import { createWalker, PACE, RADIUS } from './walker.js';
import { WORDS } from './words.js';

const LONGEST_STEP = 0.05; // seconds: a tab that slept goes on where it was
const FRAMES_TO_TIME = 4;
const MOST_TO_DRAW = { x: 11.5, z: 12.9, yaw: 0.35, pitch: 0, speed: 0, stride: 0, steps: 0 }; // the sitting room, seen from its corner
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
const eyes = createEyes();
const lights = createLights(renderer, scene);
const sounds = createSounds();
const input = createInput(canvas, START.yaw, setPlaying);
const screen = createScreen(input.start);
let room = roomAt(thief.x, thief.z);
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

const house = await createHouseView(doors, lights.letShine, screen.loading).catch((error) => {
  screen.stuck();
  throw error;
});
scene.add(house.group);
warmUp();
quality.settle(secondsAFrame);
screen.ready();

/** Every material and picture once, before anyone looks: else the picture would stop at each new door. */
function warmUp() {
  eyes.step(0, thief);
  lights.follow(eyes.camera);
  house.show(new Set(ROOMS.map(({ id }) => id)));
  scene.traverse((part) => { part.frustumCulled = false; });
  renderer.render(scene, eyes.camera);
  scene.traverse((part) => { part.frustumCulled = true; });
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
  screen.hint(door ? (door.isShut ? WORDS.open : WORDS.shut) : '');
}

/** body: whose eyes, place: the room they are in. */
function draw(dt, body = thief, place = room) {
  eyes.step(dt, body);
  lights.follow(eyes.camera);
  house.show(roomsInSight(body, place, doors, Math.abs(body.pitch) > LOOKING_DOWN ? Math.PI : eyes.halfWidth + 0.05));
  renderer.render(scene, eyes.camera);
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

if (import.meta.env.DEV) window.game = { thief, quality, doors, eyes, lights, renderer, scene, house, play, draw, isReady: true }; // for the test tools
