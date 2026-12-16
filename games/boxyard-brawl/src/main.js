// The menus and the three-minute match in the container yard, the player against four bots.
// The simulation (world.js and below) runs in fixed steps and knows nothing of the screen; this file feeds it
// the keys and the mouse and draws the result.
import './style.css';
import * as THREE from 'three';
import { createArena } from './arena.js';
import { createWorld, othersOf } from './world.js';
import { createMatch, isFighting, ranking, restartMatch, stepMatch } from './match.js';
import { createNav } from './nav.js';
import { createOnlineMatch } from './online-match.js';
import { connect } from './connection.js';
import { clearMind, controlBot, createBot } from './bot-brain.js';
import { SKILLS, STAND_IN, TRAITS } from './bot-traits.js';
import { isWrecked, rescueFighter } from './fighter.js';
import { forwardSpeed, CAR } from './car.js';
import { isHelpless } from './helpless.js';
import { isThrown } from './items.js';
import { autoTarget, helpAim, lockOn, previewPath } from './aim.js';
import { createChaseCamera, stepChaseCamera, shakeCamera } from './chase-camera.js';
import { createShowCamera, stepGarageCamera, stepTitleCamera } from './show-camera.js';
import { isTouch, listen, pressReset, readControls, readPointer, takeItemPresses, takeResetPress } from './input.js';
import { createTouchControls } from './touch.js';
import { hasPlayed, recordMatch } from './progress.js';
import { matchEnd, matchStart } from './track.js';
import { loadProgress, saveProgress } from './save.js';
import { createScreens } from './screens.js';
import { createMenu } from './menu.js';
import { fillResult } from './result-view.js';
import { createGarageView } from './garage-view.js';
import { createSceneryView } from './scenery-view.js';
import { createFighterView } from './fighter-view.js';
import { createEffects } from './effects.js';
import { createSlowMotion } from './slow-motion.js';
import { createConfetti } from './confetti.js';
import { createSound } from './sound.js';
import { createSharpness } from './sharpness.js';
import { createSpeedLines } from './speed-lines.js';
import { createBoxView } from './box-view.js';
import { createThrownView } from './thrown-view.js';
import { createAimView } from './aim-view.js';
import { createTargetView } from './target-view.js';
import { drawItemIcons } from './item-models.js';
import { createHud } from './hud.js';
import { createHealthHud } from './health-hud.js';
import { createRocketWarning } from './rocket-warning.js';
import { createCarLabels } from './car-labels.js';
import { createMatchHud } from './match-hud.js';
import { THEME } from './theme.js';

const DT = 1 / 60; // the same fight on every screen's frame rate
const LONGEST_FRAME = 0.1; // seconds: after a hitch the game slows rather than leaps
const SUN = new THREE.Vector3(34, 60, 22); // from the car
const SHADOW_REACH = 48; // metres round the car that have shadows
const isPhone = matchMedia('(pointer: coarse)').matches; // or a tablet: a weaker chip
const SHADOW_PIXELS = isPhone ? 1024 : 2048;
const SHARPNESS = isPhone ? { start: 0.6, least: 0.45 } : { start: 1, least: 0.75 };
const SHAKE = { perHit: 0.045, glancing: 0.4, perLanding: 0.05, softest: 4, blast: 0.9, blastFades: 30, hurtLeast: 0.3, perHealth: 0.018 }; // per m/s; m/s; metres
const WRECK_ORBIT = 0.08; // radians the camera keeps turning ahead: a slow walk round the player's wreck
const AIM_FAR = 60; // metres: the aim when the mouse points at the sky
const SHAKE_SHARE = { full: 1, low: 0.4, off: 0 }; // the player's setting
const RESULT_AFTER = 1.6; // seconds after the end: the last wreck is still worth a look
const ONLINE_RESULT_FOR = 5; // seconds after the end of an online match
const SHOW_AGAIN_AFTER = 4; // seconds after the end of a fight behind the menu
const HINT_TIME = 16; // seconds the keys are shown in the very first match
const SMOOTHED = ['x', 'y', 'z', 'yaw', 'pitch', 'roll'];
const SHOW_LEVEL = 'normal'; // of the bots that fight behind the menu

const progress = loadProgress();
const { settings } = progress;
const arena = createArena();
const world = createWorld(arena, arena.starts.slice(0, 1 + TRAITS.length));
const match = createMatch(world);
const player = world.fighters[0];
const onlineMatch = createOnlineMatch(match, (message) => connection?.send(message));
let carsBefore = world.fighters.map(({ car }) => ({ ...car })); // the cars one simulation step ago
const nav = createNav(arena);
const drivers = [STAND_IN, ...TRAITS].map((trait, i) => createBot(world.fighters[i], trait, SKILLS[SHOW_LEVEL], nav, Math.random));
const bots = drivers.slice(1); // without the one that drives the player's car behind the menu
let mode = 'title'; // → 'playing' ⇄ 'paused'
let connection = null; // to the server, while the player is online
let isOnline = false; // is the match on the screen the server's?
let wantsReset = false; // online: goes to the server with the next step
let reward = null; // what the match brought, once it is over
let hintLeft = 0; // seconds
let hasNoShadows = false;
let target = null; // the car that a phone's own aim or a rocket goes for
const showCamera = createShowCamera();
let chaseCamera = createChaseCamera(player.car);

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('game'), antialias: true });
const sharpness = createSharpness(renderer, { ...SHARPNESS, onStruggle: dropShadows });
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, 1, 0.2, 900);
const scenery = createSceneryView(arena);
const ownPaint = () => THEME.carPaints[progress.paint];
const paintOf = ({ id }) => (id === 0 ? ownPaint().paint : THEME.rivals[id - 1]);
const coloursOf = (fighter) => ({ ...THEME.car, ...(fighter === player ? ownPaint() : { paint: paintOf(fighter), accent: THEME.accents[fighter.id - 1] }) });
const people = world.fighters.map((fighter) => ({
  name: drivers[fighter.id].trait.name,
  get colour() { return paintOf(fighter); }, // the player's can change in the garage
}));
const fighterViews = world.fighters.map((fighter) => createFighterView(fighter, coloursOf(fighter), people[fighter.id].name));
const effects = createEffects(world, camera, paintOf);
const slowMotion = createSlowMotion();
const confetti = createConfetti();
const sound = createSound(match, player, soundLevels());
const garage = createGarageView(coloursOf(player));
const speedLines = createSpeedLines();
const boxView = createBoxView(world.boxes);
const thrownView = createThrownView(world);
const aimView = createAimView();
const targetView = createTargetView();
const icons = drawItemIcons();
const hud = createHud(icons);
const healthHud = createHealthHud(player);
const rocketWarning = createRocketWarning(world, player, sound.warn);
const carLabels = createCarLabels(arena, camera, player, people);
const matchHud = createMatchHud(match, player, people);
const hudLayer = document.getElementById('hud');
const keyHint = document.getElementById('keys');
const screens = createScreens({ resume, restart, reset: resetFromPause, quit: () => toTitle(), relevel: () => toTitle('levels') }, (id) => menu.refresh(id));
const menu = createMenu({
  progress, icons, onLevel: play, onSettings: changeSettings,
  onPaint: (paint) => garage.repaint(THEME.carPaints[paint]), onWear: wearPaint,
});
createTouchControls();
const sun = createSun();
scene.add(
  scenery.group, ...fighterViews.map((view) => view.group), garage.group,
  effects.group, boxView.group, thrownView.group, aimView.group, targetView.group,
  new THREE.HemisphereLight(THEME.skyLight, THEME.bounceLight, THEME.ambient), sun, sun.target, camera,
);
camera.add(speedLines.mesh); // the lines ride along with the view

function soundLevels() {
  return { ...settings, isFightHeard: mode === 'playing' };
}

function applySettings() {
  sound.setLevels(soundLevels());
  sharpness.setLow(settings.graphics === 'low');
  sun.castShadow = settings.graphics !== 'low' && !hasNoShadows;
}

/** A phone that is too slow even with the fewest pixels; a computer has the Low setting for that. */
function dropShadows() {
  if (!isPhone) return;
  hasNoShadows = true;
  applySettings();
}

function changeSettings(isSound) {
  applySettings();
  saveProgress(progress);
  if (isSound) sound.sample();
}

function wearPaint() {
  fighterViews[player.id].repaint(ownPaint());
  saveProgress(progress);
}

/** A match from the beginning, with bots of this level. */
function startOver(level) {
  for (const bot of drivers) bot.skill = SKILLS[level];
  drivers.forEach(clearMind);
  restartMatch(match);
  isOnline = false;
  clearScreen();
}

/** Nothing of the last match stays on the screen; the cars are on their first spots. */
function clearScreen() {
  confetti.stop();
  matchHud.reset();
  reward = null;
  carsBefore = world.fighters.map(({ car }) => ({ ...car }));
  chaseCamera = createChaseCamera(player.car);
}

/** The keys and the mouse belong to the fight, or to the menus and the page. */
function giveControl(isToFight) {
  listen(isToFight);
  document.documentElement.classList.toggle('in-match', isToFight);
  if (isToFight) scrollTo(0, 0); // a page scrolled down a little would stay so
}

function enter(newMode) {
  mode = newMode;
  hudLayer.hidden = mode === 'title';
  giveControl(mode === 'playing');
  sound.setLevels(soundLevels());
}

function play(level) {
  hintLeft = hasPlayed(progress) ? 0 : HINT_TIME;
  progress.level = level;
  saveProgress(progress);
  garage.hide();
  startOver(level);
  sound.restart();
  enter('playing');
  screens.set();
  matchStart(level);
}

function goOnline() {
  connection = connect({ onMessage: hearServer, onClose: leaveOnline });
  connection.send(['quick', 'Player', progress.paint]);
}

function hearServer(message) {
  const [type, seat] = message;
  if (type === 'start') playOnline(seat);
  if (type === 's') onlineMatch.receive(message);
}

function playOnline(seat) {
  onlineMatch.start(seat);
  isOnline = true;
  garage.hide();
  clearScreen();
  sound.restart();
  enter('playing');
  screens.set();
}

function leaveOnline() {
  connection.hangUp();
  connection = null;
  if (isOnline) toTitle();
}

function restart() {
  play(progress.level);
}

function startShow() {
  startOver(SHOW_LEVEL);
  match.time = 0; // no countdown
}

/** The bots fight on behind the menu. then: a screen to open at once on top of the title. */
function toTitle(...then) {
  startShow();
  sound.restart();
  enter('title');
  screens.set('title', ...then);
}

function pause() {
  if (mode !== 'playing' || match.phase === 'over' || isOnline) return; // online nobody waits
  enter('paused');
  screens.set('pause');
}

function resume() {
  screens.set();
  enter('playing');
}

function resetFromPause() {
  resume();
  pressReset();
}

function finishMatch() {
  reward = recordMatch(progress, progress.level, { isWon: match.winner === player, wrecks: match.scores[player.id] });
  saveProgress(progress);
  matchEnd(progress.level, {
    place: ranking(match).indexOf(player) + 1, wrecks: match.scores[player.id], wrecked: match.wrecks[player.id],
  });
}

function showResult() {
  giveControl(false);
  fillResult(match, player, people, reward);
  screens.set('result');
}

addEventListener('keydown', ({ code, repeat }) => {
  if (repeat) return;
  if (code === 'KeyM') {
    settings.isMuted = !settings.isMuted;
    changeSettings(false);
    menu.refresh(screens.current());
  }
  if (code !== 'Escape' && code !== 'KeyP') return;
  if (mode === 'playing') pause();
  else if (!screens.back() && mode === 'paused') resume();
});
document.getElementById('pause-button').addEventListener('click', pause);
const uprightPhone = matchMedia('(orientation: portrait) and (pointer: coarse)'); // style.css asks to turn it
uprightPhone.addEventListener('change', () => { if (uprightPhone.matches) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

function createSun() {
  const light = new THREE.DirectionalLight(THEME.sun, THEME.sunLight);
  light.castShadow = true;
  light.shadow.mapSize.set(SHADOW_PIXELS, SHADOW_PIXELS);
  Object.assign(light.shadow.camera, {
    left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 1, far: 160,
  });
  light.shadow.normalBias = 0.06;
  return light;
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const aimRay = new THREE.Raycaster();
const yardFloor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

/** The spot on the yard's floor under the mouse; null on a touch screen, where the aim picks a car itself. */
function aimedSpot() {
  if (isTouch()) return null;
  aimRay.setFromCamera(readPointer(), camera);
  const { origin, direction } = aimRay.ray;
  const spot = aimRay.ray.intersectPlane(yardFloor, new THREE.Vector3());
  if (spot && origin.distanceTo(spot) < AIM_FAR) return { x: spot.x, z: spot.z };
  const flat = Math.hypot(direction.x, direction.z) || 1;
  return { x: origin.x + (direction.x / flat) * AIM_FAR, z: origin.z + (direction.z / flat) * AIM_FAR };
}

function knockView(strength) {
  shakeCamera(chaseCamera, strength * SHAKE_SHARE[settings.shake]);
}

function shakeFromStep() {
  const { hit, landing, x, z } = player.car;
  if (hit && hit.strength > SHAKE.softest) knockView(hit.strength * SHAKE.perHit * (hit.isGlancing ? SHAKE.glancing : 1));
  if (landing > SHAKE.softest) knockView(landing * SHAKE.perLanding);
  for (const event of world.events) {
    if (event.type === 'burst' && event.item === 'boom') {
      knockView(SHAKE.blast * Math.max(0, 1 - Math.hypot(event.x - x, event.z - z) / SHAKE.blastFades));
    }
    if (event.type === 'hurt' && event.fighter === player) knockView(SHAKE.hurtLeast + event.amount * SHAKE.perHealth);
    if ((event.type === 'wreck' || event.type === 'crash') && event.fighter === player) knockView(1);
  }
}

function everyonesControls(playerControls) {
  return [playerControls, ...bots.map((bot) => controlBot(bot, bots, world, DT))];
}

/** New cars stand somewhere else: nothing may glide there from the wreck. */
function noticeNewCars(moved) {
  const returned = world.events.filter(({ type }) => type === 'return').map(({ fighter }) => fighter);
  for (const fighter of isOnline ? moved : returned) {
    carsBefore[fighter.id] = { ...fighter.car };
    if (fighter === player) chaseCamera = createChaseCamera(player.car);
  }
}

/** The player's own big moments, and the end. */
function noticeMoments() {
  for (const event of match.events) {
    if (event.type === 'wrecked' && event.isPoint && event.by === player && !isOnline) slowMotion.start(); // online the clock is everyone's
    if (event.type !== 'phase' || event.phase !== 'over') continue;
    if (!isOnline) finishMatch();
    if (match.winner === player) confetti.start();
  }
}

function simulate() {
  const moved = isOnline ? onlineMatch.catchUp(DT) : [];
  carsBefore = world.fighters.map(({ car }) => ({ ...car }));
  if (mode === 'title') {
    stepMatch(match, () => drivers.map((bot) => controlBot(bot, drivers, world, DT)), DT);
  } else {
    const playerControls = { ...readControls(), ...takeItemPresses(), aim: aimedSpot(), isResetting: wantsReset }; // read in every phase: a click before GO is no throw
    wantsReset = false;
    if (isOnline) onlineMatch.step(playerControls, DT);
    else stepMatch(match, () => everyonesControls(playerControls), DT);
    showOnPage();
  }
  effects.notice(world.events);
  noticeNewCars(moved);
  world.fighters.forEach(({ car }, i) => { if (car.landing > 0) fighterViews[i].land(car.landing); });
}

/** What the player sees, hears and feels of the last step, apart from the yard itself. */
function showOnPage() {
  matchHud.notice(match.events);
  noticeMoments();
  sound.notice(world.events, match.events);
  for (const watcher of [healthHud, carLabels]) watcher.notice(world.events);
  if (world.events.some(({ type, fighter }) => type === 'refuse' && fighter === player)) hud.refuse();
  shakeFromStep();
}

/** A car between its last two steps, so it moves evenly on a 144 Hz screen too. */
function poseBetweenSteps(i, share) {
  const { car } = world.fighters[i];
  const pose = { ...car, boostTime: world.fighters[i].dash ? 1 : car.boostTime }; // a dash looks like a boost
  for (const key of SMOOTHED) pose[key] = carsBefore[i][key] + (car[key] - carsBefore[i][key]) * share;
  if (isOnline) addGlide(pose, onlineMatch.glideOf(world.fighters[i]));
  return pose;
}

function addGlide(pose, glide) {
  for (const key of SMOOTHED) pose[key] += glide[key];
}

function placeSun(pose) {
  // moved in whole shadow pixels, or the shadows' edges shimmer as the car drives
  const pixel = ((SHADOW_REACH * 2) / SHADOW_PIXELS) * 8;
  sun.target.position.set(Math.round(pose.x / pixel) * pixel, 0, Math.round(pose.z / pixel) * pixel);
  sun.position.copy(sun.target.position).add(SUN);
}

/** The wreck lies still for the camera, which circles it slowly instead of spinning along. */
const wreckPose = (pose) => ({ ...pose, yaw: chaseCamera.yaw + WRECK_ORBIT, turnRate: 0, vx: 0, vz: 0 });

function chasePlayer(pose, dt) {
  placeCamera(stepChaseCamera(chaseCamera, isWrecked(player) ? wreckPose(pose) : pose, arena, dt));
}

function placeCamera(view) {
  camera.position.copy(view.position);
  camera.lookAt(view.target.x, view.target.y, view.target.z);
  camera.rotateZ(view.roll ?? 0);
  if (Math.abs(camera.fov - view.fov) > 0.01) {
    camera.fov = view.fov;
    camera.updateProjectionMatrix();
  }
  camera.updateMatrixWorld(); // the aim is read from it before the next drawing
}

function showAim(pose, dt) {
  const [item] = player.items;
  target = null;
  if (!isThrown(item) || isHelpless(player)) {
    aimView.hide();
    targetView.show(null);
    return;
  }
  const others = othersOf(world, player);
  const aim = aimedSpot();
  const locked = lockOn(arena, item, pose, others, aim);
  target = aim ? locked : autoTarget(arena, item, pose, others)?.car;
  targetView.show(target, dt);
  const spot = helpAim(arena, item, pose, others, aim);
  aimView.show(item, previewPath(arena, item, pose, spot, locked), dt);
}

/** 0 up to near top speed, 1 in a boost. */
function airStrength(pose) {
  const overTown = (forwardSpeed(pose) / CAR.topSpeed - 0.85) / 0.3;
  return pose.boostTime > 0 ? 1 : Math.min(0.5, Math.max(0, overTown));
}

function draw(share, dt) {
  const poses = world.fighters.map((_, i) => poseBetweenSteps(i, share));
  fighterViews.forEach((view, i) => view.show(poses[i], dt));
  effects.step(poses, dt);
  boxView.step(dt);
  thrownView.show(share, dt);
  scenery.step(dt);
  if (mode === 'title') drawBehindMenu(poses, dt);
  else drawMatch(poses, dt);
  confetti.step(dt);
  sound.step(camera, mode !== 'title');
  renderer.render(scene, camera);
}

function drawMatch(poses, dt) {
  const pose = poses[player.id];
  speedLines.step(airStrength(pose), dt);
  placeSun(pose);
  chasePlayer(pose, dt);
  showAim(pose, dt);
  hud.show(player);
  healthHud.show(chaseCamera.yaw, dt);
  rocketWarning.show(chaseCamera.yaw, dt);
  matchHud.show(dt);
  carLabels.show(world.fighters, poses, dt, target);
  hintLeft -= dt;
  keyHint.hidden = hintLeft <= 0;
}

function drawBehindMenu(poses, dt) {
  speedLines.step(0, dt);
  aimView.hide();
  targetView.show(null);
  if (screens.current() === 'garage') {
    garage.show(dt);
    placeSun(garage.spot);
    placeCamera(stepGarageCamera(showCamera, garage.spot, dt));
  } else {
    garage.hide();
    placeCamera(stepTitleCamera(showCamera, poses, dt));
    placeSun(showCamera);
  }
}

applySettings();
toTitle();
if (import.meta.env.DEV && new URLSearchParams(location.search).has('online')) goOnline(); // until step 8C brings the button
renderer.compile(scene, camera); // hidden things too: the first blast or dent must not make the game stutter

let lastTime = performance.now();
let unsimulated = 0;
renderer.setAnimationLoop((now) => {
  const realTime = Math.max(0, (now - lastTime) / 1000);
  lastTime = now;
  sharpness.step(realTime);
  const dt = mode === 'paused' ? 0 : slowMotion.step(Math.min(LONGEST_FRAME, realTime));
  if (isOnline) onlineMatch.fadeGlides(dt);
  if (takeResetPress()) resetIfStuck();
  for (unsimulated += dt; unsimulated >= DT; unsimulated -= DT) simulate();
  if (match.phase === 'over') leaveOldMatch();
  draw(unsimulated / DT, dt);
});

function resetIfStuck() {
  if (isOnline) {
    wantsReset = true;
    return;
  }
  if (!isFighting(match) || !rescueFighter(player, arena)) return;
  carsBefore[0] = { ...player.car };
  chaseCamera = createChaseCamera(player.car);
}

function leaveOldMatch() {
  if (isOnline) {
    if (match.time > ONLINE_RESULT_FOR) leaveOnline();
    return;
  }
  if (mode === 'title' && match.time > SHOW_AGAIN_AFTER) startShow();
  if (mode === 'playing' && match.time > RESULT_AFTER && !screens.current()) showResult();
}
