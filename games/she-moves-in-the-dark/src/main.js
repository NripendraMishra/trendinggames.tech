// Puts the game together: the picture, the night's rules, and what the player does.
import { ACESFilmicToneMapping, Color, HalfFloatType, PCFShadowMap, Scene, WebGLRenderer, WebGLRenderTarget } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { createCards } from './cards.js';
import { createChill } from './chill.js';
import { createEyes } from './eyes.js';
import { createGlow } from './glow.js';
import { createGrade } from './grade.js';
import { createHearing, soundsOf } from './heard.js';
import { createHouse } from './house.js';
import { arrivalFrom, goOnUrl, IS_ITCH, withoutArrival } from './itch.js';
import { createLanguage } from './language.js';
import { createLanguageBar } from './language-bar.js';
import { createLoading } from './loading.js';
import { DOOR_WITH_HER } from './mistress.js';
import { createNight, CUTS, MISTAKES } from './night.js';
import { nightAfter, NIGHTS } from './nights.js';
import { carePhone, isCovered, putUpTurnSign, writeTurnSign } from './phone.js';
import { createPortal, IS_GAMEPIX } from './portal.js';
import { createPower } from './power.js';
import { createProgress } from './progress.js';
import { createQuality } from './quality.js';
import { createScreen } from './screen.js';
import { createSounds } from './sounds.js';
import { listenForTaps } from './taps.js';
import { createVolume } from './volume.js';
import { createVolumeBar } from './volume-bar.js';
import { LANGUAGES, speak, WORDS } from './words.js';

const SWING = { tilt: 0.022, seconds: 3.1 }; // of the bulb: radians
const FRAMES_TO_TIME = 4;
const TIME_TO_READ = 1800; // milliseconds: which night it is, and in which room
const SIDE = 0.8; // how far to the left or right a thing at the edge of the picture is heard: 1 is only in one ear
const MUSIC = { comes: 6, goes: 0.8 }; // seconds, of the menu's
const ROUND = [0.5, 1].flatMap((far) => Array.from({ length: 8 }, (_, i) => [far * Math.cos((i * Math.PI) / 4), far * Math.sin((i * Math.PI) / 4)])); // the points a finger covers, from the middle outwards
const LONGEST_STEP = 0.1; // seconds: a tab that slept goes on where it was
const COVERED = 40; // pixels of the picture that the website's text may cover before the game stops

const language = createLanguage(() => localStorage, Object.keys(LANGUAGES));
speakIn(language.name);
putUpTurnSign();
const renderer = new WebGLRenderer({ canvas: document.getElementById('game'), powerPreference: 'high-performance' });
renderer.toneMapping = ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;

const scene = new Scene();
scene.background = new Color(0x020203);
const eyes = createEyes(IS_GAMEPIX); // there an upright window has the picture in a band
const progress = createProgress(() => localStorage, NIGHTS.length, CUTS);
goOnFromItch();
const asked = import.meta.env.DEV && new URLSearchParams(location.search).get('night');
let at = asked ? asked - 1 : progress.next; // the place of the night in NIGHTS
const portal = createPortal(IS_GAMEPIX ? window.GamePix : null, () => performance.now() / 1000);
const loading = createLoading();
const house = await createHouse(renderer, scene, NIGHTS[at].room, showLoading).catch(loading.fail);
await house.open(NIGHTS[at].room);

const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType }));
const corners = new GTAOPass(scene, eyes.camera, 1, 1);
corners.updateGtaoMaterial({ radius: 0.32, distanceExponent: 1.4, thickness: 0.6, scale: 1.15, samples: 8 });
composer.addPass(new RenderPass(scene, eyes.camera));
composer.addPass(corners);
const grade = createGrade();
composer.addPass(grade.pass);
const quality = createQuality(resize);

/** Whoever comes from the end of the itch.io build goes on after its nights. */
function goOnFromItch() {
  const best = arrivalFrom(location.search, CUTS);
  if (!best.length) return;
  best.forEach((found, place) => progress.win(place, found));
  history.replaceState(null, '', withoutArrival(location.href));
}

function showLoading(share) {
  loading.show(share);
  portal.loading(share);
}

function speakIn(name) {
  speak(name);
  document.documentElement.lang = WORDS.code;
}

function resize() {
  const { most, samples, corners: hasCorners } = quality.quality;
  const { clientWidth: width, clientHeight: height } = renderer.domElement;
  renderer.setPixelRatio(Math.min(devicePixelRatio, most));
  renderer.setSize(width, height, false);
  for (const target of [composer.renderTarget1, composer.renderTarget2]) target.samples = samples;
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(width, height);
  corners.enabled = hasCorners;
  corners.setSize(renderer.domElement.width / 2, renderer.domElement.height / 2); // soft dark corners need no sharp picture
  eyes.resize(width / height);
}
addEventListener('resize', resize);
resize();
eyes.step(0);
getReady();

/** Once for every room, before anyone looks. */
function getReady() {
  moveHer(MISTAKES); // the most there ever is to draw
  quality.settle(secondsAFrame);
  warmUp();
}

/** Draws a few frames right now and waits for each of them. */
function secondsAFrame() {
  const context = renderer.getContext();
  const pixel = new Uint8Array(4);
  const draw = () => {
    house.room.lights.show(1); // as in the game, the shadows are part of the work
    composer.render();
    context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, pixel); // comes back only when the picture is done
  };
  draw(); // the first one also gets things ready
  const start = performance.now();
  for (let i = 0; i < FRAMES_TO_TIME; i++) draw();
  return (performance.now() - start) / 1000 / FRAMES_TO_TIME;
}

/** Puts her where so many mistakes bring her. */
function moveHer(mistakes) {
  house.room.mistress.standAt(mistakes);
  house.room.lights.redrawMoon();
}

/** Draws her once, veiled and not: the first picture with something new in it takes most of a second. */
function warmUp() {
  const { mistress, lights } = house.room;
  moveHer(MISTAKES);
  for (const brightness of [0, 1]) {
    lights.show(brightness);
    composer.render();
  }
  lights.show(0);
  mistress.scream(eyes.camera.position, 1);
  composer.render();
  moveHer(0);
}

const glow = createGlow();
const screen = createScreen({ onFine: () => night?.sayFine(), onPause: pause });
const volume = createVolume(() => localStorage);
const nightSounds = createSounds();
const cardSounds = createSounds(); // apart from the night's, which stand still while the game is paused
const volumeBar = createVolumeBar(volume, { onChange: setLoudness, onSettled: () => cardSounds.play('right') });
const cards = createCards({ onPlay: (place) => portal.beforeNight(() => play(place)), onResume: resume, onMenu: goToMenu, volumeBar: volumeBar.bar, languageBar: createLanguageBar(language, changeLanguage), fullGameUrl: IS_ITCH ? () => goOnUrl(progress.best) : null });
let power = createPower();
let chill = createChill();
let night = null;
let hearing = null; // what is heard of this night
let isPaused = false;
let isHeld = false; // by the portal, as while an ad is on
let isSilenced = false; // by the portal, while the game goes on
let phase = null; // of the night, in the frame before

/** place: of the night in NIGHTS. From any card. */
async function play(place) {
  at = place;
  leaveNight();
  const { room } = NIGHTS[at];
  nightSounds.load(soundsOf(room));
  if (house.room.place !== room) {
    cards.openRoom(at);
    house.prepare(room);
    await new Promise((done) => setTimeout(done, TIME_TO_READ)); // first: building stops the picture, and the card must be on it
    try {
      await house.open(room);
    } catch (error) {
      console.error(error);
      cards.openStuck(at);
      return;
    }
    getReady();
  }
  const { search, hiding } = NIGHTS[at];
  night = createNight({ power, changes: room.changes, search, hiding, onDark: changeRoom });
  hearing = createHearing({ night, power, room, search });
  cards.close();
  scrollTo(0, 0);
  portal.nightStarts();
  if (isCovered()) pause();
}

/** The room is as it was before anything happened, and its light is on. */
function leaveNight() {
  night = null;
  hearing = null;
  isPaused = false;
  phase = null;
  letSoundsRest();
  nightSounds.hush();
  glow.stop();
  house.room.stage.reset();
  moveHer(0);
  power = createPower();
  chill = createChill();
  screen.hide();
}

function goToMenu() {
  leaveNight();
  at = progress.next;
  cards.openMenu(at, progress.won);
}

/** Only from the menu: all other cards are gone by the time the player is there. */
function changeLanguage(name) {
  language.choose(name);
  speakIn(name);
  writeTurnSign();
  screen.write();
  volumeBar.write();
  cards.openMenu(at, progress.won);
}

function pause() {
  if (!night || cards.isOpen) return;
  isPaused = true;
  letSoundsRest();
  cards.openPause(night, at);
}

function resume() {
  isPaused = false;
  letSoundsRest();
  cards.close();
  scrollTo(0, 0);
}

/** shall: the portal may say the same twice. */
function hold(shall) {
  isHeld = shall;
  letSoundsRest();
}

/** On the website a text stands under the game (scripts/info-section.mjs) and slides over it as one scrolls down. */
const isReading = () => scrollY > COVERED;

function setLoudness() {
  for (const sounds of [nightSounds, cardSounds]) sounds.loudness = isSilenced ? 0 : volume.loudness;
}

/** Only the loudness: a clock that stood still while the night goes on would play it all at once afterwards. */
function silence(shall) {
  isSilenced = shall;
  setLoudness();
}

/** Nothing is heard of a night that is paused, nor of anything while the page is out of sight or the portal holds the game. */
function letSoundsRest() {
  nightSounds.rest(isPaused || isHeld || document.hidden);
  cardSounds.rest(isHeld || document.hidden);
}

function hear(dt) {
  if (hearing) {
    const cues = hearing.step(dt);
    if (cards.isOpen && cues.length) nightSounds.hush(); // the night is over: only its end is heard
    for (const { name, after, loudness, where } of cues) nightSounds.play(name, { after, loudness, side: where ? sideOf(where) : 0 });
    for (const [name, level] of Object.entries(hearing.air())) nightSounds.keep(name, level);
  }
  cardSounds.keep('menu', cards.isOpen ? 1 : 0, cards.isOpen ? MUSIC.comes : MUSIC.goes);
}

/** where: 'her' or the name of a thing. */
function sideOf(where) {
  const { mistress, stage } = house.room;
  return eyes.sideOf(where === 'her' ? mistress.figure : stage.things.get(where)) * SIDE;
}

function changeRoom(change, mistakes) {
  const { stage } = house.room;
  stage.apply(change);
  if (mistakes === MISTAKES - 1) stage.open('door', DOOR_WITH_HER);
  moveHer(mistakes);
}

function follow(night, before) {
  if (night.phase === before) return;
  if (before === 'answer') glow.stop();
  if (night.phase === 'answer' && night.change) glow.start(night.change.things.map((name) => house.room.stage.things.get(name)), night.verdict === 'right' ? 'right' : 'missed');
  if (night.phase === 'caught') nightSounds.hush(); // she stands there, and not a breath is heard
  if (night.phase === 'gone') moveHer(0);
  if (night.phase === 'black') moveHer(MISTAKES); // she still stands there when the light is back, behind the last card
  if (night.phase !== 'won' && night.phase !== 'lost') return;
  if (night.phase === 'won') progress.win(at, night.found);
  else progress.lose(at);
  portal.nightEnds(night.phase === 'won');
  cards.openEnd(night, at, progress);
  house.prepare(NIGHTS[nightAfter(at, night.phase)].room);
}

listenForTaps(renderer.domElement, ({ x, y, reach }) => {
  if (isHeld || night?.phase !== 'search') return;
  const round = reach ? ROUND.map(([right, down]) => [x + right * reach, y + down * reach]) : [];
  const { left, top, width, height } = renderer.domElement.getBoundingClientRect();
  const points = [[x, y], ...round].map(([right, down]) => ({ x: ((right - left) / width) * 2 - 1, y: 1 - ((down - top) / height) * 2 }));
  const name = house.room.stage.lookAt(points, eyes.camera);
  if (name) night.point(name); // a bare wall is no answer
});
addEventListener('keydown', (event) => {
  if (event.repeat || isHeld) return;
  if (event.code === 'Escape') {
    if (isPaused) resume();
    else pause();
  }
  if (event.code !== 'Space' || isReading() || event.target.closest('#card, .tg-info')) return; // a button of the card presses itself
  event.preventDefault(); // or a button of the night, clicked before, would press itself too
  if (cards.isOpen) cards.pressMain();
  else night?.sayFine();
});
for (const touch of ['pointerdown', 'pointerup', 'keydown']) addEventListener(touch, () => [nightSounds, cardSounds].forEach((sounds) => sounds.wake()), true);
document.addEventListener('click', ({ target }) => {
  if (target.closest('button')) cardSounds.play('button');
}, true);
document.addEventListener('visibilitychange', letSoundsRest);
addEventListener('scroll', () => isReading() && pause(), { passive: true });
carePhone(pause);
setLoudness();
loading.end();
portal.ready(hold, silence);
cardSounds.load(['menu', 'button', 'right']);
nightSounds.load(soundsOf(NIGHTS[at].room));
cards.openMenu(at, progress.won);

let last = performance.now();
let seconds = 0;
renderer.setAnimationLoop((now) => {
  quality.note((now - last) / 1000);
  const dt = Math.min((now - last) / 1000, LONGEST_STEP);
  last = now;
  if (isPaused || isHeld) return; // a black card or an ad lies over the picture
  seconds += dt;
  if (night) {
    night.step(dt);
    follow(night, phase);
    phase = night.phase;
    chill.step(dt, night.mistakes);
    screen.show(night, at);
  }
  hear(dt);
  glow.step(dt);
  const isScreaming = night?.phase === 'scream';
  const { mistress, lights } = house.room;
  lights.show(power.brightness, chill.share);
  grade.show(isScreaming ? 0 : chill.share); // her face has colours of its own
  if (!isScreaming) mistress.stir(seconds, power.brightness);
  const swing = (seconds * 2 * Math.PI) / SWING.seconds;
  house.room.bulb.rotation.set(SWING.tilt * Math.sin(swing), 0, SWING.tilt * 0.7 * Math.sin(swing * 0.83 + 1));
  eyes.step(seconds, isScreaming ? { at: mistress.scream(eyes.camera.position, night.screaming), seconds: night.screaming } : null);
  if (night?.phase !== 'black') composer.render(); // nobody sees it, and the pictures would pile up in the graphics chip
});

if (import.meta.env.DEV) window.game = { nightSounds, cardSounds, house, eyes, renderer, composer, corners, quality, changeRoom, get at() { return at; }, get night() { return night; }, get power() { return power; }, get chill() { return chill; } };
