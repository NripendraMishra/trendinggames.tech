// Puts the game together: the house, the thief, and what the player does.
import { ACESFilmicToneMapping, Color, PCFShadowMap, Scene, Vector3, WebGLRenderer } from 'three';
import { createAmbience } from './ambience.js';
import { createCards } from './cards.js';
import { WANTED } from './chain.js';
import { createEyes } from './eyes.js';
import { createFindsView } from './finds-view.js';
import { isStone, underfoot } from './floors.js';
import { createFullScreen } from './fullscreen.js';
import { createGiftsView } from './gifts-view.js';
import { hearingOf } from './hearing.js';
import { createHeldView } from './held-view.js';
import { createHouseView } from './house-view.js';
import { createInput } from './input.js';
import { arrivalFrom, furtherOf, goOnUrl, IS_ITCH, ITCH_THEFTS, SITE_URL } from './itch.js';
import { createLanguage } from './language.js';
import { createLanguageBar } from './language-bar.js';
import { createLights, likeInTheHouse } from './lights.js';
import { createLootView } from './loot-view.js';
import { VALUABLES } from './loot.js';
import { createMistressView } from './mistress-view.js';
import { roomsNearby } from './nearby.js';
import { createNight } from './night.js';
import { createNookView } from './nook-view.js';
import { createQuality } from './quality.js';
import { picturesOf } from './pictures.js';
import { floorAt, roomAt, roomOf, ROOMS, roomsRound, START } from './plan.js';
import { createPortal, IS_GAMEPIX } from './portal.js';
import { createRecords } from './records.js';
import { linesOf } from './result.js';
import { createSave } from './save.js';
import { createScreen } from './screen.js';
import { createSettings } from './settings.js';
import { createSettingsBar } from './settings-bar.js';
import { roomsInSight } from './sight.js';
import { gapAround, shareOfWay } from './solids.js';
import { createSounds } from './sounds.js';
import { createTension } from './tension.js';
import { createThings } from './things.js';
import { createTouch } from './touch.js';
import { createTurns } from './turns.js';
import { createUnease } from './unease.js';
import { EYES } from './walker.js';
import { createWitchView } from './witch-view.js';
import { LANGUAGES, setWords, withoutKeys, WORDS } from './words.js';
import { createWorkshop } from './workshop.js';
import { createWritingView } from './writing-view.js';

if (IS_GAMEPIX) await import('./upright.css'); // before anything is measured; the other builds have nothing of it

const LONGEST_STEP = 0.05; // seconds: a tab that slept goes on where it was
const FRAMES_TO_TIME = 4;
const MOST_TO_DRAW = { x: 5.8, z: 14, yaw: 0.55, pitch: 0, height: EYES, speed: 0, stride: 0, steps: 0 }; // the hall, seen from its corner
const FIRE = { radius: 0.09, soft: 14, wide: 1.3, dimmest: 0.12 }; // radius, metres: so near may it come to a wall; soft: how fast it draws back from one; nearer than wide to a wall it is dimmed, as eyes would do it
const DRAUGHT = 0.6;
const DREAD = 6; // metres: so near the flame feels her, even through a wall
const HER_SIZE = 0.6; // metres: gown and arms
const CAUGHT = { light: 0.12, dark: 1.45 }; // the candle's share while she screams; seconds until all is dark
const AFTER_HER_CRY = 2.4; // seconds until the witch can be heard again
const CARD_MUSIC = { menu: 'lullaby', over: 'lullaby', dead: 'breaks' }; // see card-music.js; the pause is silent
const PICTURES = matchMedia('(pointer: coarse)').matches ? 0.5 : 1; // a phone's browser closes a page that takes too much memory: whole pictures are more than 1,000 MB, halves about 300
const PORTION = { playing: 4, else: 25 }; // milliseconds a frame for getting the next rooms ready
const PARTS = 2.6; // seconds after the last theft of the itch.io build until it gets dark
const LOOKING_DOWN = 0.6; // radians: steeper than this one sees to the sides as well

const isUpright = matchMedia('(pointer: coarse) and (orientation: portrait)'); // the same as in upright.css

const canvas = document.getElementById('game');
const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.45;
renderer.debug.checkShaderErrors = import.meta.env.DEV; // asking takes time
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
const scene = new Scene();
scene.background = new Color(0x020203);

const wishes = import.meta.env.DEV ? asked() : {};
const isTrial = Object.keys(wishes).some((wish) => wish !== 'hasOpening'); // such a night is neither kept, nor does it go on with a real one, and it counts for no record
const night = createNight({ hasOpening: true, scares: 1, endsAfter: IS_ITCH ? ITCH_THEFTS : undefined, ...wishes });
const shelf = () => (isTrial ? null : localStorage);
const save = createSave(shelf);
const records = createRecords(shelf);
const { opening, doors, walls, thief, candle, chain, mistress, hiding, bag } = night;
const eyes = createEyes();
const lights = createLights(renderer, scene);
const sounds = createSounds();
const ambience = createAmbience();
const unease = createUnease();
const tension = createTension();
const portal = createPortal(IS_GAMEPIX ? window.GamePix : null, () => performance.now() / 1000);
const input = createInput(canvas, START.yaw, setPlaying);
const touch = createTouch(input);
const fullScreen = createFullScreen(input.stop);
const settings = createSettings(() => localStorage);
const language = createLanguage(() => localStorage, Object.keys(LANGUAGES));
const arrived = arrive();
speakAsChosen();
const settingsBar = createSettingsBar(settings, { onChange: applySettings, onSettled: (name) => { if (name === 'sound') sounds.sample(); } });
const languageBar = createLanguageBar(language, () => {
  speakAsChosen();
  settingsBar.write();
  cards.write();
});
const cards = createCards({ play: () => start(false), playAnew: () => portal.beforeNight(() => start(true)), opened: (kind) => sounds.card(CARD_MUSIC[kind === 'over' && night.isDead ? 'dead' : kind] ?? null), tellNight, fullGameUrl, settingsBar: settingsBar.bar, languageBar });
const screen = createScreen(() => input.isTouch);
const fire = { place: new Vector3(), strength: 1, reach: 1, dimmed: 1 }; // the light of candle or match, in the house
let isPlaying = false;
let isHeld = false; // by the portal, as while an ad is on
let isSilenced = false; // by the portal, while the game goes on
let isAnew = false; // the player has asked for a new night
let isRecord = false; // the night that is over
let hasBegun = false; // there is a night to go on with
let seen = new Set(); // the rooms in sight
let nearby = null; // see nearby.js
const quality = createQuality(resize);
const kept = furtherOf(save.kept(), arrived);
if (kept && kept === arrived) save.keep(kept);
let lastKept = kept; // the browser may refuse to keep it, above all in the frame on itch.io
if (kept) night.resume(kept);
hasBegun = kept !== null;
applySettings();

/** From the end of the itch.io build. Its night leaves the address, or a reload would bring it back. Returns its state, or null. */
function arrive() {
  const arrival = arrivalFrom(location.hash);
  if (!arrival) return null;
  history.replaceState(null, '', location.pathname + location.search);
  if (Object.hasOwn(LANGUAGES, arrival.language)) language.choose(arrival.language);
  return arrival.state;
}

function speakAsChosen() {
  setWords(language.name);
  document.documentElement.lang = WORDS.code;
  fullScreen.write();
}

/** Nothing is lost before the player really has the controls. */
function start(anew) {
  isAnew = anew;
  fullScreen.enter();
  return input.start();
}

/** The browser tells it, some time after it was asked: so only here is it decided which card comes. */
function setPlaying(isOn) {
  isPlaying = isOn;
  if (!isOn) {
    sounds.pause();
    return night.phase === 'over' ? showEnd() : cards.pause(chain.has);
  }
  if (isAnew) beginNight();
  hasBegun = true;
  portal.nightGoesOn();
  cards.close();
  scrollTo(0, 0);
  sounds.start();
}

function beginNight() {
  save.forget();
  sounds.happen('gone'); // she may have been hunting in the night that was left
  sounds.endScene();
  night.begin();
  input.look(START.yaw);
  screen.dark(false);
  fallQuiet();
}

function showEnd() {
  if (night.end === 'part') return cards.part(fullGameUrl());
  const { title, text } = WORDS.ends[night.end];
  cards.over({ title, text: text(chain.wanted), isDead: night.isDead, score: bag.worth, isRecord, lines: linesOf(night, records) });
}

/** Of the night one can go on with. In the opening nothing would be lost yet, and from their death nobody goes on. */
function tellNight() {
  if (!hasBegun || night.isDead || night.phase === 'opening' || night.phase === 'over') return '';
  return WORDS.kept(chain.wanted, Math.floor(candle.secondsLeft / 60));
}

/** Where the itch.io build sends the player: with their night when they have come to its end. */
function fullGameUrl() {
  if (!IS_ITCH) return '';
  return night.end === 'part' ? goOnUrl(lastKept, language.name) : SITE_URL;
}

/** shall: the portal may say the same twice. */
function hold(shall) {
  isHeld = shall;
  if (isHeld && isPlaying) input.stop(); // afterwards the pause lies there: nobody is thrown back into the hunt
  hush();
}

function silence(shall) {
  isSilenced = shall;
  hush();
}

const hush = () => sounds.silence(isHeld || isSilenced);

function applySettings() {
  sounds.setLoudness(settings.loudness);
  input.turnBy(settings.turning);
}

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, quality.most));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  eyes.resize(canvas.clientWidth / canvas.clientHeight, IS_GAMEPIX && isUpright.matches);
}
addEventListener('resize', resize);
resize();

// A phone does it to a page behind another app. The pictures cannot be sent again, for only the graphics card had them (see things.js).
canvas.addEventListener('webglcontextlost', () => {
  cards.lost();
  if (isPlaying) input.stop();
  else sounds.pause();
});

const turns = createTurns();
const workshop = createWorkshop(renderer, likeInTheHouse(), turns.inTurn, PICTURES);
const things = createThings(lights.letShine, turns.inTurn, workshop);
const house = createHouseView(doors, things, lights.letShine, workshop);
const beforeFrames = setInterval(() => turns.step(PORTION.else));
const [held, her, witch, nook, loot] = await Promise.all([createHeldView(candle, lights.letShine, renderer), createMistressView(), createWitchView(lights.letShine), createNookView(), createLootView(things), openHouse()]).catch((error) => {
  cards.stuck();
  throw error;
});
await Promise.all([held.scene, her.figure, witch.figure].flatMap(picturesOf).map(workshop.upload)); // the things have been there already
const gifts = createGiftsView(things);
scene.add(house.group, her.figure, witch.figure, nook.group, loot.group, gifts.group);
const findsView = createFindsView(night.finds, chain, house);
const writingView = createWritingView(house, language);
warmUp();
quality.settle(secondsAFrame);
if (night.end === 'part') showEnd();
else cards.menu();
portal.ready(hold, silence);
sounds.load();
clearInterval(beforeFrames); // from here on the frames do it

/** For tests: ?candle=60&matches=2 is a candle of 60 seconds and two matches; ?unlocked=1: no door is locked; ?things=1: with all four things and the main key; ?opening=0: without it; ?scares=8: eight times as many small scares. */
function asked() {
  const query = new URLSearchParams(location.search);
  return Object.fromEntries([['seconds', 'candle'], ['matches', 'matches'], ['isUnlocked', 'unlocked'], ['hasAll', 'things'], ['hasOpening', 'opening'], ['scares', 'scares']].filter(([, name]) => query.has(name)).map(([key, name]) => [key, Number(query.get(name))]));
}

/** Brings the rooms that one sees at the start. The others come while the player reads the card, and while they walk. */
async function openHouse() {
  const first = [...roomsInSight(thief, night.room, doors, Math.PI)];
  const things = new Set(first.flatMap((id) => roomOf(id).things.map(({ prop }) => prop)));
  let here = 0;
  await Promise.all(first.map((id) => house.bring(id, () => {
    here += 1;
    const share = Math.min(1, here / things.size);
    cards.loading(share);
    portal.loading(share);
  })));
}

/** Every material and picture once, before anyone looks: else the picture would stop at each new door. */
function warmUp() {
  eyes.step(0, thief);
  house.show(new Set(ROOMS.map(({ id }) => id)));
  house.openMainDoor(0, 1);
  witch.step(0, { ...opening, door: 1 }, eyes.camera);
  loot.step(0, night, eyes.camera.position, 1, () => true);
  scene.traverse((part) => { part.frustumCulled = false; });
  renderer.render(scene, eyes.camera);
  scene.traverse((part) => { part.frustumCulled = true; });
  held.scene.traverse((part) => { [part.visible, part.frustumCulled] = [true, false]; }); // for good: it is always in sight, and step() hides what is not in use
  held.draw(renderer, eyes.camera);
  her.face.traverse((part) => { part.frustumCulled = false; });
  her.draw(renderer, eyes.camera);
  witch.face.scene.traverse((part) => { part.frustumCulled = false; });
  witch.face.draw(renderer, eyes.camera);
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

/** Brings what will be seen next. Who was caught wakes up in the hall. */
function prepare() {
  const isFree = night.phase !== 'caught' && night.phase !== 'over';
  nearby = roomsNearby(isFree ? thief : START, isFree ? night.room : roomAt(START.x, START.z), doors);
  house.step(nearby);
}

/** The next room is in sight, but its things have not come yet: then the night stands still. */
const isTooEarly = () => night.phase === 'free' && nearby.close.some((id) => seen.has(id) && !house.isReady(id));

function play(dt) {
  if (isTooEarly()) return screen.hint(WORDS.wait);
  for (const [what, detail] of night.step(dt, input.read(dt))) HAPPENS[what]?.(detail);
  screen.scene(night.scene !== null, night.isAsked);
  if (input.isTouch) touch.show(partsNow(), { skip: withoutKeys(WORDS.skip), give: withoutKeys(WORDS.giveThem), burn: withoutKeys(flameAnswer()) }, hasUse());
  if (night.phase === 'opening') screen.hint(WORDS.skip);
  if (night.phase === 'bargain' || night.phase === 'ending') screen.hint(night.isAsked ? answers() : '');
  listen(dt);
  if (night.phase !== 'free') return;
  if (hiding.nook) input.look(thief.yaw, thief.pitch); // in there one cannot look all round
  const { x, z, speed, mood } = mistress;
  sounds.step(dt, { distance: distanceToHer(), turn: Math.atan2(-(x - thief.x), -(z - thief.z)) - thief.yaw, speed, isApart: night.isApart, isHunting: mood === 'hunts' || mood === 'startled' });
  screen.matches(candle.matches);
  screen.bag(bag);
  screen.hint(hint());
}

/** The house round the thief, and the music: they are always heard, but the house stirs only while they are free to be afraid of it. */
function listen(dt) {
  ambience.step(dt, thief, doors);
  sounds.around(ambience.heard, { hasWindows: night.room.windows.length > 0, isBare: isStone(night.room) });
  tension.step(dt, night.phase === 'free' ? { mood: mistress.mood, distance: distanceToHer() } : { isAsked: night.isAsked });
  sounds.music(tension, chain.wanted);
  if (night.phase !== 'free') return;
  const noise = unease.step(dt, thief, doors, distanceToHer(), mistress.mood === 'hunts' || mistress.mood === 'startled');
  if (noise) sounds.noise(noise);
}

const floorHere = ({ x, z } = thief) => underfoot(x, z, roomAt(x, z, night.room));

const HAPPENS = {
  foot: (isRunning) => sounds.foot(isRunning, bag.fullness, floorHere()),
  door: (door) => sounds.door(door, hearingOf(door.plan, thief, doors)),
  opensItself: (door) => sounds.opensItself(door, hearingOf(door.plan, thief, doors)),
  vanishes: () => sounds.candle('flutters'),
  fellShut: (door) => sounds.fellShut(door, hearingOf(door.plan, thief, doors)),
  hide: ({ kind }) => sounds.nook(kind),
  candle: sounds.candle,
  line: (which) => speak([`opening-${which}`], WORDS.opening[which], 'door'),
  taken: () => sounds.took({ what: 'candlestick' }),
  slam: sounds.slam,
  dying: fallSilent,
  bargain() {
    fallSilent();
    gifts.bring();
  },
  opens: sounds.mainDoor,
  threat(which) {
    const line = WORDS.threats[night.end][which];
    if (night.end === 'candle') speak([`candle-${which}`], line, 'dark');
    else if (Array.isArray(line)) speak([`list-${which}-${chain.wanted}`], line[chain.wanted], 'door');
    else speak([`list-${which}`], line, 'door');
  },
  laugh: sounds.laugh,
  face() {
    fallQuiet();
    sounds.face();
  },
  bites: sounds.bite,
  says(which) {
    const [speaker, line] = WORDS.bargain[which];
    speak([which], line, speaker === 'witch' ? 'door' : night.end ? 'outside' : 'behind', speaker);
  },
  asked: fallQuiet,
  near: sounds.near,
  passes: sounds.passes,
  given: sounds.find,
  burns: sounds.burns,
  takes: sounds.takes,
  music: sounds.scene,
  begun(hasHeard) {
    input.look(START.yaw);
    if (hasHeard) speak(['begun-short'], WORDS.begunShort, 'flame');
    else speak(['opening-2', 'begun-key'], WORDS.begun, 'flame');
  },
  resumed(next) {
    input.look(START.yaw);
    HAPPENS.whisper(next);
  },
  keep(state) {
    lastKept = state;
    if (save.keep(state) && night.phase === 'free') screen.saved(); // not while she screams
  },
  forget: () => save.forget(),
  opened: sounds.find,
  found(id) {
    const { room } = night.finds.find((one) => one.id === id);
    held.showFound(house.named(room, id));
    sounds.find(id);
    screen.say(WORDS.found[id]);
  },
  took(thing) {
    held.showFound(loot.modelOf(thing));
    sounds.took(thing);
    screen.say(WORDS.took[thing.what]);
  },
  threw: () => sounds.throwing(),
  landed: (thing) => sounds.landed(thing, VALUABLES[thing.what].size, hearingOf(thing, thief, doors), floorHere(thing)),
  locked(lock) {
    sounds.find('locked');
    screen.say(WORDS.lockedOut[lock]);
  },
  unlocked() {
    sounds.find('unlocked');
    screen.say(WORDS.unlocked);
  },
  refused: (wanted) => screen.say(WORDS.refused[wanted]),
  whisper: (id) => speak([`whisper-${id}`], WORDS.whisper[id], 'flame'),
  worse(thefts) {
    sounds.cry(thefts);
    if (thefts < WANTED.length) return;
    screen.add(WORDS.worst);
    sounds.say(['worst'], 'flame', AFTER_HER_CRY);
    gifts.bring();
  },
  parts() {
    sounds.happen('gone');
    screen.hint('');
  },
  saw: () => sounds.happen('saw'),
  caught(foundIn) {
    if (foundIn) sounds.nook(foundIn.kind);
    sounds.happen('caught');
    screen.hint('');
    fallQuiet();
  },
  woke({ hasLostKey, hasLostBag }) {
    input.look(START.yaw);
    screen.dark(false);
    screen.say([night.foundIn && WORDS.foundIn, WORDS.caught[night.times], hasLostBag && WORDS.bagLost, hasLostKey && WORDS.keyBack].filter(Boolean).join(' '));
  },
  over() {
    portal.nightEnds(!night.isDead);
    isRecord = !night.isDead && night.end !== 'part' && records.add(night.end, bag.worth);
    screen.hint('');
    fallQuiet();
    input.stop(); // and then the last card comes, see setPlaying
  },
};

/** The witch, or the mistress, has the word now. */
function fallSilent() {
  sounds.happen('gone');
  screen.hint('');
  fallQuiet();
}

/** Nothing is said any more. */
function fallQuiet() {
  screen.say('');
  sounds.hush();
}

/** names: of the recordings, place: where the voice comes from, see voices.js. */
function speak(names, words, place, speaker = 'witch') {
  screen.say(words, speaker);
  sounds.say(names, place);
}

/** What the thief can do with the four things. While a match burns there is only the witch. */
function answers() {
  return `${WORDS.giveThem}\n${flameAnswer()}`;
}

function flameAnswer() {
  return { lit: WORDS.burnThem, out: candle.matches > 0 ? WORDS.strikeFirst : WORDS.noMatches }[candle.state] ?? '';
}

/** Is there anything that the hand would do? */
const hasUse = () => (hiding.nook ? hiding.isHidden : Boolean(night.find ?? night.reach ?? night.nook));

/** What there is for the fingers now, see touch.js. */
function partsNow() {
  if (night.phase === 'opening') return ['skip'];
  if (night.isAsked) return candle.state === 'lit' || candle.state === 'out' ? ['give', 'burn'] : ['give'];
  if (night.phase !== 'free') return [];
  if (hiding.nook) return ['stick', 'hand'];
  return ['stick', 'hand', 'candle', ...(bag.things.length ? ['throw'] : [])];
}

function distanceToHer() {
  return Math.hypot(mistress.x - thief.x, mistress.z - thief.z);
}

function hint() {
  if (hiding.nook) return hiding.isHidden ? WORDS.comeOut : '';
  if (night.isWarned && night.find?.kind === 'exit') return WORDS.goOut;
  if (night.find) return ['find', 'valuable', 'matches', 'sack'].includes(night.find.kind) ? WORDS.take : lockHint(night.find.kind === 'exit' ? 'main' : null) ?? WORDS.open;
  if (night.reach) return (night.reach.isLocked && lockHint(night.reach.plan.lock)) || (night.reach.isShut ? WORDS.open : WORDS.shut);
  return night.nook ? WORDS.hide : candleHint();
}

/** lock: its name, or null. Returns null when there is nothing to say about it. */
function lockHint(lock) {
  if (!lock) return null;
  return chain.hasKey(lock) ? WORDS.unlock : WORDS.locked;
}

function candleHint() {
  if (candle.state !== 'out') return '';
  return candle.matches > 0 ? WORDS.strike : WORDS.noMatches;
}

/** Where the light is in the house: at the flame, but never inside a wall or a cupboard that the hand is drawn over. */
function carryFire(dt, body) {
  eyes.camera.localToWorld(fire.place.copy(held.fire.place));
  const solids = [...walls, ...doors.map((door) => door.leaf())];
  const soft = 1 - Math.exp(-FIRE.soft * dt);
  const height = fire.place.y - floorAt(body.x, body.z);
  const free = shareOfWay(body, fire.place, height, FIRE.radius, solids);
  fire.reach = Math.min(free, fire.reach + (free - fire.reach) * soft);
  fire.place.lerp(eyes.camera.position, 1 - fire.reach);
  const room = gapAround(fire.place, height, FIRE.wide, solids) / FIRE.wide;
  fire.dimmed += (FIRE.dimmest + (1 - FIRE.dimmest) * room - fire.dimmed) * soft;
  fire.strength = held.fire.strength * fire.dimmed;
}

/** The house has one light only: at first it burns in the hand of the witch. back: how far the thief has it, door: how far that is open; its draught presses the flame down. */
function shareFire({ back: isMine, door }) {
  fire.place.lerp(witch.fire.place, 1 - isMine);
  fire.strength += (witch.fire.strength - fire.strength) * (1 - isMine);
  fire.strength *= 1 - DRAUGHT * 4 * door * (1 - door);
}

/** body: whose eyes, place: the room they are in. */
function draw(dt, body = thief, place = night.room) {
  const isCaught = night.phase === 'caught' || night.end === 'mistress';
  const { scene: shown } = night;
  const face = shown?.face ?? null;
  eyes.step(dt, body);
  witch.step(dt, shown, eyes.camera, sounds.mouth());
  held.step(dt, body, {
    dread: shown?.dread ?? (isCaught || shown ? 0 : Math.max(0, 1 - distanceToHer() / DREAD)),
    hidden: hiding.share,
    blaze: shown ? shown.blaze : night.flame - 1,
    taking: shown === opening ? { ...shown, from: eyes.camera.worldToLocal(witch.candle.clone()) } : null,
  });
  nook.step(isCaught ? {} : hiding);
  carryFire(dt, body);
  if (shown) shareFire(shown);
  if (isCaught) fire.strength *= CAUGHT.light;
  lights.step(dt, fire, night.isDead ? 'blind' : hiding.nook ? 'hidden' : 'inTheDark');
  const figure = shown?.her ?? night.ghost ?? mistress;
  her.step(dt, figure, body, !candle.isLit);
  gifts.step(shown, eyes.camera, witch.palm, eyes.camera.localToWorld(held.fire.place.clone()));
  seen = roomsInSight(body, place, doors, Math.abs(body.pitch) > LOOKING_DOWN ? Math.PI : eyes.halfWidth + 0.05);
  her.figure.visible = shown ? Boolean(shown.her) : !isCaught && roomsRound(figure.x, figure.z, HER_SIZE).some(({ id }) => seen.has(id));
  house.show(seen);
  house.openMainDoor(dt, shown?.door ?? 0);
  findsView.step();
  writingView.step();
  loot.step(dt, night, eyes.camera.position, candle.isLit ? fire.strength : 0, (id) => seen.has(id) && house.isReady(id));
  renderer.render(scene, eyes.camera);
  if (face) {
    witch.face.step(face);
    witch.face.draw(renderer, eyes.camera);
  } else if (!isCaught) held.draw(renderer, eyes.camera);
  if (shown) screen.dark(Boolean(shown.isDark));
  if (night.phase === 'parting') screen.dark(night.since > PARTS);
  if (!isCaught) return;
  her.scream(night.since);
  her.draw(renderer, eyes.camera);
  screen.dark(night.since > CAUGHT.dark);
}

/** On the website a text stands under the game (scripts/info-section.mjs) and slides over it as one scrolls down. */
const isCovered = () => scrollY >= innerHeight;

let last = performance.now();
renderer.setAnimationLoop((now) => {
  const seconds = Math.max(0, (now - last) / 1000); // the first frame may have begun before last was set
  const dt = Math.min(seconds, LONGEST_STEP);
  last = now;
  if (isHeld) return; // an ad lies over the picture
  prepare();
  if (isPlaying) {
    play(dt);
    quality.note(seconds);
  }
  turns.step(isPlaying ? PORTION.playing : PORTION.else); // right before the picture, see workshop.js
  if (!isCovered()) draw(dt);
});

if (import.meta.env.DEV) window.game = { night, opening, witch, gifts, chain, screen, cards, settings, input, sounds, her, mistress, hiding, thief, candle, fire, held, quality, doors, eyes, lights, renderer, scene, house, play, draw, isReady: true }; // for the test tools
if (import.meta.env.MODE === 'tour') import('../checks/phone-tour.js').then(({ goRound }) => goRound({ house, thief, night, renderer, quality })); // the test on a real phone
