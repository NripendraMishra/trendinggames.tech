// Basti Se Bhaago 2: the player drives a ghat road by moonlight, level after level, and Naina comes after the car. This file
// loads everything, changes the levels and runs the frame.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { WINDSCREEN_VIEW, MIRROR_VIEW } from './stretches.js';
import { WORDS } from './words.js';
import { LEVELS } from './courses/index.js';
import { testRoad } from './courses/test-road.js';
import { createWorld } from './world.js';
import { createTrees } from './trees.js';
import { MIDDLE } from './fall.js';
import { isEngineDead } from './car.js';
import { lineNow } from './lines.js';
import { createInput } from './input.js';
import { createLook } from './look.js';
import { createTouch } from './touch.js';
import { goFullScreen, goFullScreenOnFirstTap } from './fullscreen.js';
import { createMessages } from './messages.js';
import { createMissionBoard } from './mission-board.js';
import { missionOf } from './mission.js';
import { createSky } from './sky.js';
import { createMoonlight, createHeadlights, isBlinkedOut } from './lights.js';
import { createCockpit, INTERIOR_LAYER } from './cockpit.js';
import { createDriverHead } from './driver-head.js';
import { createStare } from './stare.js';
import { createNaina } from './naina.js';
import { createBeasts } from './beasts.js';
import { createCollection } from './collection.js';
import { createKeepsakeFigures } from './keepsake-figures.js';
import { createFindCard } from './find-card.js';
import { createSparks } from './sparks.js';
import { createGlass } from './glass.js';
import { createPapers } from './papers.js';
import { createSound } from './sound.js';
import { RECORDINGS, loadRecordings } from './recordings.js';
import { voiceOf, sideOf, readingTime, isByRadio, linesIn } from './voices.js';
import { createTalk } from './talk.js';
import { PLOTS } from './plots.js';
import { createScares } from './scares.js';
import { huntOf, stakesOf, missingOf, findsOf } from './hunt.js';
import { createScreens } from './screens.js';
import { screenOf } from './screen-rules.js';
import { createVolume } from './volume.js';
import { createHuntBoard } from './hunt-board.js';
import { createGivePrompt } from './give-prompt.js';
import { createStuckHint } from './stuck-hint.js';
import { createFinale } from './finale.js';
import { finishOf } from './drive.js';
import { NIGHTS } from './nights.js';
import { createSharpness } from './sharpness.js';
import { QUALITY } from './quality.js';
import { createLoading } from './loading.js';
import { createProgress } from './progress.js';
import { createMenu } from './menu.js';
import { IS_ITCH, ITCH_LEVELS } from './itch.js';
import { goOnUrl, arrivalFrom, withoutArrival } from './arrival.js';
import { menuOf } from './menu-rules.js';
import { TITLE, createTitleScene } from './title-scene.js';

const PLAYED = IS_ITCH ? LEVELS.slice(0, ITCH_LEVELS) : LEVELS; // the others are only named
const LENS = 56; // degrees, vertical
const CLOSE_LENS = 32; // the camera study's normal lens
const LOOKS_BACK = 1.2; // radians: the driver has turned round far enough to see the back seat
const GLANCE = { yaw: 0.95, from: 0.1, to: 1.6 }; // radians to the passenger's seat, seconds after she is on it
const GLANCE_AT_SCREAM = { yaw: 1.05, from: 0, to: 1.5 }; // the same, when she screams from there
const GLANCE_ASIDE = { yaw: 0.3, from: 0.7, to: 2.6 }; // the same, when she runs beside the car
const GLANCE_AT_WINDOW = { yaw: -1.2, from: 0, to: 1.05 }; // the same, when she hits the driver's window
const GLANCE_AT_MIRROR = { yaw: 0.3, from: 0.5, to: 2.6 }; // the same, up to the mirror when she is on the back seat
const GLANCE_AT_RIDER = { yaw: 0.62, from: 3.2, to: 4.6 }; // the same, when she turns her head on that seat
const GLANCE_AT_WHEEL = { yaw: 0.45, from: 0, to: 1.2 }; // the same, when she grabs the wheel
const HEARD_FROM = 42; // metres behind the car: from there on Naina is heard coming
const SHELTER = { from: -4, to: 14 }; // metres inside a tunnel's mouth over which the moon and the sky are lost
const FOG_INSIDE = new THREE.Color('#040302'); // no sky in there to make it blue
const MIST_INSIDE = 0.1; // share of the mist that hangs in a tunnel too
const BEFORE_FINISH = 45; // metres: where the E and G keys jump to
const CHOICES = { // what the buttons of the screens do
  resume, back: tryAgain, menu: openMenu,
  again: () => start(world.course),
  replay: () => start(world.course),
  next: () => start(levelAfter(world.course)),
  level: (number) => start(LEVELS[number - 1]),
  full: () => window.open(goOnUrl(collection.has), '_blank', 'noopener'),
};
const NOBODY = { place: 'none', age: 0, flicker: 0, light: 1 }; // in the endings nothing of hers is a scare
const BEFORE_VISIT = 80; // metres before Naina's next visit: where the N key jumps to
const TEST_KEYS = /^(Digit\d|Key[EGK])$/; // for trying things out: these work over the menu and the screens too, where Enter and Space press the buttons
const asset = (path) => process.env.ASSETS + path; // see vite.config.js

const loading = createLoading();
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
renderer.info.autoReset = false;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(NIGHTS.moonlit.fog, NIGHTS.moonlit.haze);
const camera = new THREE.PerspectiveCamera(LENS, 1, 0.05, 2500);
camera.layers.enable(INTERIOR_LAYER);
const closeCamera = new THREE.PerspectiveCamera(CLOSE_LENS, 1, 0.05, 2500);

const sky = createSky();
scene.add(sky.group);
// reflections come from the sky alone: nothing else is in the scene yet
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(scene, 0, 1, 2500).texture;
const REFLECTIONS = 0.55;

const [textures, models] = await Promise.all([loadTextures(), loadModels()]).catch((error) => {
  loading.fail();
  throw error;
});
const recordings = new Map(); // name -> AudioBuffer, see loadSounds
const moonlight = createMoonlight(QUALITY.moon);
scene.add(moonlight.group);
const assets = { models, textures, trees: createTrees(renderer, models.deodars, textures.branch) };

const car = new THREE.Group(); // its origin is the car's middle, the point it turns about when it falls
const body = new THREE.Group(); // everything in it is measured from the ground
body.position.y = -MIDDLE;
car.add(body);
const cockpit = createCockpit(models.cockpit, QUALITY.mirror);
const headlights = createHeadlights(QUALITY.lamp);
body.add(cockpit.group, headlights.group, camera);
scene.add(car);
const driverHead = createDriverHead(camera);
const stare = createStare(camera);

const naina = createNaina(models.naina, scene, body);
const beasts = createBeasts(models, textures.rock, scene, body);
const sparks = createSparks();
scene.add(sparks.lines);
const keepsakes = createKeepsakeFigures(models.keepsakes, textures.keepsakes, scene, camera);
const collection = createCollection(window.localStorage);
const progress = createProgress(window.localStorage, PLAYED.length);
if (!IS_ITCH) goOnFromItch();
const updateFindCard = createFindCard();
const glass = createGlass();
const papers = createPapers(textures);
body.add(glass.group, papers.group);
const sound = createSound(recordings);
const talk = createTalk({
  lengthOf: (line) => recordings.get(voiceOf(line))?.duration ?? readingTime(line),
  speak: (line, from) => sound.speak(voiceOf(line), sideOf(line), from),
  stop: () => sound.stopRecordings('speech'),
});
const scares = createScares({ sound, glass, redScreen: document.getElementById('red'), jolt: driverHead.jolt });

const finale = createFinale({ renderer, scene, sky, moonlight }, body, cockpit, { naina: naina.group, figureOf: keepsakes.figureOf }, textures, { sound, strike: scares.strike });
const look = createLook(canvas);
let world = null; // the level being played, see world.js
let night = null; // what of NIGHTS is needed later
let isLoading = true;
let soundsAreHere = null; // a promise, once they are being fetched
let isPaused = true; // until the first driving key
let isAsking = false; // the player has stopped the game: the paused screen is open
let isLit = true;
let isClose = false;
let title = null; // the scene behind the menu, while that is open
const messages = createMessages();
const missionBoard = createMissionBoard();
const updateHuntBoard = createHuntBoard();
const updateGivePrompt = createGivePrompt(LEVELS);
const updateStuckHint = createStuckHint();
const input = createInput(() => {
  if (isLoading || title || isAsking) return;
  isPaused = isClose = false;
  sound.start();
});
const menu = createMenu({
  onPlay(level) {
    goFullScreen();
    start(LEVELS[level - 1]);
  },
  onRestart() {
    goFullScreen();
    progress.clear();
    collection.clear();
    start(LEVELS[0]);
  },
  onTouch: sound.start,
});
const volume = createVolume(window.localStorage);
const onVolume = () => sound.setVolume(volume.share());
onVolume();
const screens = createScreens({ volume, onVolume, onChoice({ does, level }) {
  if (does !== 'full') goFullScreen(); // it would use up the click that a new tab needs
  CHOICES[does](level);
} });
let readControls = input.read;
const touch = createTouch({ ...input, taps: { pause, lights: switchLights, give, skip } });
goFullScreenOnFirstTap();
listen();
const sharpness = createSharpness(devicePixelRatio);
addEventListener('resize', resize);
resize();

const fps = document.getElementById('fps');
const clock = new THREE.Timer();
const eye = new THREE.Vector3();
let frames = 0;
let countedFrom = 0;
let isMirrorTurn = true;
await openMenu();
loading.end();
soundsAreHere = loadSounds(); // the menu needs none of them, so it does not wait
renderer.setAnimationLoop(frame);

/** Whoever comes from the end of the itch.io build goes on after its levels, with what was found there. */
function goOnFromItch() {
  const found = arrivalFrom(location.search);
  if (!found) return;
  progress.finish(ITCH_LEVELS); // closes nothing for a player who has come further here
  found.forEach(collection.add);
  history.replaceState(null, '', withoutArrival(location.href));
}

/** The menu over a still car on Level 1, with Naina in front of it. */
async function openMenu() {
  await start(LEVELS[0]);
  title = createTitleScene();
  document.documentElement.classList.remove('in-game');
  world.run.goTo(TITLE.carAt);
  setNight(NIGHTS[TITLE.night]);
  look.reset();
  menu.show(menuOf(LEVELS, progress.open(), collection.has, PLAYED.length));
}

/** Puts the car at the start of a course, in place of the level before. */
async function start(course) {
  menu.hide();
  document.documentElement.classList.add('in-game');
  scrollTo(0, 0); // a page scrolled down a little would stay so
  title = null;
  isLoading = isPaused = true;
  isAsking = false;
  screens.update(null);
  isClose = false;
  messages.showLoading(titleOf(course));
  missionBoard.update(null);
  updateHuntBoard(null);
  updateGivePrompt(null);
  updateStuckHint(false);
  touch.update(null);
  await new Promise((shown) => setTimeout(shown, 50)); // building blocks the page: the words must be on it first
  finale.clear();
  talk.reset();
  world?.dispose();
  world = createWorld(course, assets, collection.has);
  scene.add(world.group);
  naina.setPlace(world);
  beasts.setPlace(world);
  keepsakes.setPlace(world);
  papers.follow(world.run.gusts);
  scares.reset();
  setNight(NIGHTS[course.night ?? 'moonlit'], course.haze);
  await Promise.all([loadOntoGraphicsChip(), soundsAreHere]);
  isLoading = false;
}

function setNight({ moon, sky: skyShare, reflections, fog, haze, beam }, ownHaze) {
  sky.setStrength(skyShare);
  night = { moon, reflections, fog: new THREE.Color(fog) };
  scene.fog.density = ownHaze ?? haze;
  headlights.setBeam(beam);
}

/** outside: 1 under the open sky, 0 deep in a tunnel. */
function setShelter(outside) {
  moonlight.setStrength(night.moon * outside);
  scene.environmentIntensity = REFLECTIONS * night.reflections * outside;
  scene.fog.color.lerpColors(FOG_INSIDE, night.fog, outside);
}

function titleOf(course) {
  const number = LEVELS.indexOf(course) + 1;
  return number ? WORDS.levelTitle(number, course.name) : course.name;
}

function levelAfter(course) {
  return LEVELS[LEVELS.indexOf(course) + 1];
}

// Draws the whole road once, unseen. Otherwise each stretch is sent to the graphics chip when it first comes into view,
// and the picture stops for a moment. The same goes for what is hidden until its scare.
async function loadOntoGraphicsChip() {
  const culled = [];
  const hidden = [];
  scene.traverse((part) => {
    if (part.frustumCulled) culled.push(part);
    if (!part.visible) hidden.push(part);
  });
  hidden.forEach((part) => (part.visible = true));
  culled.forEach((part) => (part.frustumCulled = false));
  // all shaders at once: many are built side by side, which takes far less time than each when it is first drawn
  await Promise.all([cockpit.prepareMirror(renderer, scene), renderer.compileAsync(scene, camera)]);
  for (const detailed of [0, Infinity]) {
    world.update(car.position, { seen: Infinity, detailed });
    renderer.render(scene, camera);
  }
  culled.forEach((part) => (part.frustumCulled = true));
  hidden.forEach((part) => (part.visible = false));
}

function frame(now) {
  clock.update(now);
  if (isLoading) return;
  step(Math.min(clock.getDelta(), 0.05), clock.getElapsed());
  draw();
  frames++;
  if (now - countedFrom < 500) return;
  const rate = (frames * 1000) / (now - countedFrom);
  fps.textContent = `${Math.round(rate)} FPS`;
  if (sharpness.adjust(rate)) {
    resize();
    draw(); // a new size empties the picture: it would be black for a moment
  }
  frames = 0;
  countedFrom = now;
}

function step(dt, time) {
  if (touch.isUpright()) stopForPlayer(); // the picture that asks to turn the phone hides the road
  const { run, mist } = world;
  const { course } = run;
  if (!isPaused && !finale.view) driverHead.jolt(run.step(dt, readControls(), Math.abs(look.yaw) > LOOKS_BACK));
  if (run.state() === 'finished' && course.home && !finale.view) finale.begin(world, collection.isComplete());
  if (finale.view && !isPaused) finale.step(dt);
  const ending = finale.view;
  const state = !ending ? run.state() : finale.isOver() ? 'ended' : 'ending';
  if (state === 'finished') progress.finish(LEVELS.indexOf(world.course) + 1);
  title?.step(dt);
  look.step(dt);
  const she = title ? title.view : ending ? ending.naina : run.naina;
  const power = ending ? ending.lights : she.light;
  const isGrabbed = state === 'grabbed';
  for (const { name, of } of run.events) if (name === 'takes') collection.add(of);
  speakUp(dt, state, ending ? ending.line : lineNow(run, course));
  const outside = 1 - THREE.MathUtils.smoothstep(world.road.tunnelDepthAt(run.car.s), SHELTER.from, SHELTER.to);
  setShelter(outside);
  world.updateTunnel?.(run.car.s, isBlinkedOut(run.naina.flicker) ? 0 : run.naina.light);
  world.updateTown?.(isPaused ? 0 : dt, run.car.s, isBlinkedOut(run.naina.flicker) ? 0 : run.naina.light);
  if (ending) finale.show(time);
  if (!isPaused) scares.update(ending ? { naina: NOBODY, events: [], car: run.car } : run, dt, ending ? [] : course.cues);
  sound.update({
    nearness: she.place === 'chasing' ? Math.max(0, 1 - (run.car.s - run.naina.s) / HEARD_FROM) : Number(isGrabbed),
    speed: run.car.speed,
    isHushed: she.place === 'dark' || course.hushes?.some(({ from, to }) => run.car.s > from && run.car.s < to) === true,
    shelter: 1 - outside,
    isEngineOn: ending ? ending.isEngineOn : run.tank.isRunning() && !isEngineDead(run.car),
    isMorning: ending?.dawn > 0.3,
    isRadioOn: talk.isSpeaking() && isByRadio(talk.line()),
    isSpeaking: talk.isSpeaking() && !isPaused,
    isRunning: !isPaused && ['driving', 'falling', 'grabbed', 'ending'].includes(state),
  });
  const { keepsake } = run;
  screens.update(title ? null : screenOf({
    state, isAsking, title: titleOf(world.course), isSecret: ending?.isSecret === true, missing: missingOf(LEVELS, collection.has), isLastHere: IS_ITCH && world.course === PLAYED.at(-1),
    thing: keepsake && { name: WORDS.things[keepsake.kind], isFound: keepsake.isTaken },
  }), findsOf(collection.has));
  touch.update(title || screens.isOpen() || !['driving', 'ending'].includes(state) ? null : state);
  messages.update({
    state, isPaused, isCovered: !!title || screens.isOpen(), isAtStart: run.car.s < 1,
    title: titleOf(world.course), line: talk.line(), mission: world.course.missions?.start, stakes: stakesOf(LEVELS, LEVELS.indexOf(world.course) + 1, collection.has), isTouch: touch.isUsed(),
  });
  missionBoard.update(!isPaused && state === 'driving' ? missionOf(world.course, run, world.main.road) : null);
  updateHuntBoard(!isPaused && state === 'driving' && LEVELS.includes(world.course) ? huntOf(run, course !== world.course, collection.has) : null);
  updateStuckHint(!isPaused && state === 'driving' && run.isStuck(), touch.isUsed());
  updateGivePrompt(ending?.isWaiting && !isPaused ? ending.gives : null, touch.isUsed());
  const moving = isPaused ? { ...run.car, speed: 0 } : run.car;
  car.position.set(moving.x, moving.y + MIDDLE, moving.z);
  car.rotation.set(moving.pitch, moving.heading, moving.roll, 'YXZ');
  cockpit.update(moving, time, dt);
  headlights.update(moving.steer, dt, she.flicker, power * run.tank.light());
  driverHead.update(moving, time, dt, look, glance());
  if (ending) turnNeck(finale.neck());
  car.updateMatrixWorld(true);
  stare.update(isStaring() ? naina.group.position : null, dt);
  camera.updateMatrixWorld(true);
  camera.getWorldPosition(eye);
  naina.update(she, run.car.s - (title ? she : run.naina).s, dt, camera, eye);
  world.updateFootprints();
  beasts.update(isPaused ? 0 : dt, run.car.s);
  keepsakes.update(dt, time);
  updateFindCard(run.keepsake, collection);
  papers.update(isPaused ? 0 : dt, power);
  sparks.update(isPaused ? 0 : dt, run.events, car, run.car);
  if (!['seat', 'radio'].includes(ending?.shot)) cockpit.setGlow(naina.lamp());
  moonlight.follow(car.position);
  mist.update(time, eye, moving.s, MIST_INSIDE + (1 - MIST_INSIDE) * outside);
  sky.group.position.copy(car.position);
  if (isClose) placeCloseCamera(time);
}

function turnNeck({ roll, yaw }) {
  camera.rotation.z += roll;
  camera.rotation.y += yaw;
}

function speakUp(dt, state, line) {
  if (!['driving', 'ending'].includes(state)) talk.reset();
  else if (isPaused) talk.pause();
  else talk.step(dt, line);
}

function pause() {
  isPaused = isAsking = true;
}

/** The player cannot see the road just now. */
function stopForPlayer() {
  if (!title && !isPaused && !screens.isOpen()) pause();
}

/** A call, another app or another tab. */
function onVisibility() {
  if (!document.hidden) return sound.wake();
  stopForPlayer();
  sound.sleep();
}

function resume() {
  isPaused = isAsking = false;
}

function switchLights() {
  isLit = !isLit;
  headlights.setOn(isLit);
}

/** Hands Naina the thing that she is waiting for. */
function give() {
  if (finale.view?.isWaiting && !isPaused) finale.give();
}

function skip() {
  if (finale.view) finale.skip();
}

/** A little further back, after the car was lost. */
function tryAgain() {
  scares.reset();
  world.run.retry();
}

// Her coming onto the seat beside the driver, or up beside the car, makes the driver look there for a moment.
function glance() {
  if (title) return TITLE.yaw;
  if (finale.view) return finale.glance();
  const { place, age, offset } = world.run.naina;
  const isWithin = ({ from, to }) => age > from && age < to;
  if (place === 'sideSeat' && isWithin(GLANCE)) return GLANCE.yaw;
  if (place === 'seatScream' && isWithin(GLANCE_AT_SCREAM)) return GLANCE_AT_SCREAM.yaw;
  if (place === 'rides' && isWithin(GLANCE_AT_RIDER)) return GLANCE_AT_RIDER.yaw;
  if (place === 'wheel' && isWithin(GLANCE_AT_WHEEL)) return GLANCE_AT_WHEEL.yaw;
  if (place === 'backSeat' && isWithin(GLANCE_AT_MIRROR)) return GLANCE_AT_MIRROR.yaw;
  if (place === 'sideWindow' && isWithin(GLANCE_AT_WINDOW)) return GLANCE_AT_WINDOW.yaw;
  if (place === 'beside' && isWithin(GLANCE_ASIDE)) return -Math.sign(offset) * GLANCE_ASIDE.yaw;
  return 0;
}

/** Her feet are where the figure's origin is. A driver who is looking round by mouse is left alone. */
function isStaring() {
  const { run } = world;
  const { course } = run;
  const isThere = course.stare && run.car.s > course.stare.from && run.car.s < course.stare.to;
  return isThere && run.naina.place === 'standing' && look.yaw === 0 && look.pitch === 0;
}

function draw() {
  renderer.info.reset();
  if (finale.hasMirror() || (isMirrorTurn && !isClose && !finale.hasOwnCamera())) { // every second frame is enough for a small mirror
    world.update(car.position, inHaze(MIRROR_VIEW));
    cockpit.renderMirror(renderer, scene);
  }
  world.update(car.position, inHaze(WINDSCREEN_VIEW));
  isMirrorTurn = !isMirrorTurn;
  renderer.shadowMap.needsUpdate = true; // once a frame, for the main picture; the mirror uses the last ones
  renderer.render(scene, isClose ? closeCamera : finale.hasOwnCamera() ? finale.camera : camera);
}

/** Thicker haze swallows things sooner, so less has to be drawn. */
function inHaze({ seen, detailed }) {
  const share = Math.min(1, NIGHTS.moonlit.haze / scene.fog.density);
  return { seen: seen * share, detailed: detailed * share };
}

// Camera study: low angle = threat; a slow sideways drift, so the shot is not fully still
function placeCloseCamera(time) {
  const angle = naina.group.rotation.y + 0.35 + Math.sin(time * 0.25) * 0.12;
  const at = naina.group.position;
  closeCamera.position.set(at.x + Math.sin(angle) * 3.6, at.y + 0.95, at.z + Math.cos(angle) * 3.6);
  closeCamera.lookAt(at.x, at.y + 0.9, at.z);
}

function listen() {
  const onKey = {
    Space: () => {
      if (finale.view?.isWaiting && !isPaused) give();
      else if (isPaused) resume();
      else pause();
    },
    Escape: () => (isAsking ? resume() : pause()),
    Enter: skip,
    KeyL: switchLights,
  };
  if (import.meta.env.DEV) { // written inside, so that the player's build does not carry them
    Object.assign(onKey, {
      Digit0: () => start(testRoad),
      KeyC: () => {
        isClose = !isClose;
        if (!isClose) return;
        isPaused = true;
        world.run.goTo(world.course.naina.visits.find(({ kind }) => kind === 'stand').at - 34);
        world.run.step(1 / 60, readControls()); // now she stands in the headlights
      },
      KeyJ: () => {
        isClose = false;
        jumpTo(world.course.sights);
      },
      KeyN: () => jumpTo(scarePlaces().map((at) => Math.max(0, at - BEFORE_VISIT))),
      KeyK: () => {
        collection.clear();
        world.run.keepsake?.putBack();
      },
      KeyE: toEnding,
      KeyG: () => {
        collection.addAll();
        toEnding();
      },
      KeyH: () => document.getElementById('help').toggleAttribute('hidden'),
    });
    LEVELS.forEach((course, i) => (onKey['Digit' + (i + 1)] = () => start(course)));
  }
  document.addEventListener('visibilitychange', onVisibility);
  addEventListener('keydown', (event) => {
    if (!onKey[event.code] || event.repeat || isLoading) return;
    const isItsOwn = (import.meta.env.DEV && TEST_KEYS.test(event.code)) || (event.code === 'Escape' && isAsking);
    if ((title || screens.isOpen()) && !isItsOwn) return;
    event.preventDefault();
    onKey[event.code]();
  });
}

/** To just before the end of the last level. */
async function toEnding() {
  isAsking = false;
  const last = LEVELS.at(-1);
  if (world.course !== last || finale.view) await start(last);
  talk.reset();
  world.run.goTo(finishOf(last, world.road) - BEFORE_FINISH);
}

function scarePlaces() {
  const { naina: { visits }, animals = [], town, fuel, brakes } = world.course;
  const ofTown = town ? [...town.rattles.map(({ from }) => from), town.hotel.wakesAt, fuel.pump] : [];
  return [...[...visits, ...animals].map(({ at }) => at), ...ofTown, ...(brakes ? [brakes.failAt] : [])].sort((a, b) => a - b);
}

/** To the first of these places that is still ahead, or else back to the first of all. */
function jumpTo(places) {
  scares.reset();
  talk.reset();
  world.run.goTo(places.find((s) => s > world.run.car.s + 1) ?? places[0]);
}

function resize() {
  renderer.setPixelRatio(sharpness.ratio());
  renderer.setSize(innerWidth, innerHeight, false);
  for (const lens of [camera, closeCamera, finale.camera]) {
    lens.aspect = innerWidth / innerHeight;
    lens.updateProjectionMatrix();
  }
}

function loadSounds() {
  const voices = new Set(WORDS.isSpoken ? linesIn(IS_ITCH ? PLAYED : [LEVELS, PLOTS]).map(voiceOf) : []);
  return Promise.all([
    loadRecordings(Object.keys(RECORDINGS), (name) => asset(`sounds/${name}.mp3`), recordings),
    loadRecordings([...voices], (name) => asset(`voices/${WORDS.folder}${name}.mp3`), recordings),
  ]);
}

async function loadTextures() {
  const loader = new THREE.TextureLoader();
  const load = async (name, { isColour = true, isTiled = true } = {}) => {
    const texture = await loading.track(loader.loadAsync(asset(`textures/${name}.webp`)));
    if (isColour) texture.colorSpace = THREE.SRGBColorSpace;
    if (isTiled) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    else texture.flipY = false; // the trees' UVs come from glTF
    texture.anisotropy = 8;
    return texture;
  };
  const [asphalt, asphaltNormal, rock, rockNormal, soil, branch, masonry, masonryNormal, posters, news, keepsakes, carPapers] = await Promise.all([
    load('asphalt'), load('asphalt_n', { isColour: false }), load('rock'), load('rock_n', { isColour: false }), load('soil'),
    load('deodar_branch', { isTiled: false }), load('masonry'), load('masonry_n', { isColour: false }), load(`${WORDS.folder}posters`), load(`${WORDS.folder}news`), load(`${WORDS.folder}keepsakes`), load(`${WORDS.folder}car_papers`),
  ]);
  return { asphalt, asphaltNormal, rock, rockNormal, soil, branch, masonry, masonryNormal, posters, news, keepsakes, carPapers };
}

async function loadModels() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // packed by art/shrink_models.mjs
  const load = (name) => loading.track(loader.loadAsync(asset(`models/${name}.glb`)));
  const [cabin, deodars, rocks, roadside, fallen, tunnel, bridge, town, figure, dog, kakar, things, house] = await Promise.all(['cockpit', 'deodars', 'rocks', 'roadside', 'fallen', 'tunnel', 'bridge', 'town', 'naina', 'dog', 'kakar', 'keepsakes', 'home'].map(load));
  return { cockpit: cabin.scene, deodars: deodars.scene, rocks: rocks.scene, roadside: roadside.scene, fallen: fallen.scene, tunnel: tunnel.scene, bridge: bridge.scene, town: town.scene, naina: figure, dog, kakar, keepsakes: things.scene, home: house.scene };
}

// for checks and screenshots from the browser console (dev server only)
if (import.meta.env.DEV) {
  const help = document.getElementById('help');
  help.textContent = 'TEST: 1-6: level \u00a0 0: test road \u00a0 N: agla scare \u00a0 J: agla mod \u00a0 C: Naina paas se \u00a0 E: ending \u00a0 G: secret ending \u00a0 K: cheezein wapas rakho \u00a0 H: ye text chhupao';
  help.hidden = fps.hidden = false;
  window.lookTest = {
    renderer, scene, camera, look, finale, naina, glass, collection, start, LEVELS, testRoad,
    get road() { return world.road; },
    get course() { return world.course; },
    get run() { return world.run; },
    get isLoading() { return isLoading; },
    get title() { return title; },
    progress,
    hold(s) { isPaused = true; world.run.goTo(s); },
    /** controlsAt(): someone else drives, such as checks/bot-driver.mjs. */
    driveWith(controlsAt) { readControls = controlsAt; isPaused = false; },
    close(on) { isClose = on; },
  };
}
