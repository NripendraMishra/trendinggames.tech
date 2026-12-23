// The page: puts the menu, the match and the settings together, and keeps the clock.
import { makeConfetti } from './confetti.js';
import { goFullScreen, goFullScreenOnFirstTap, isPhone, isSiteText } from './fullscreen.js';
import { makeMenu } from './menu.js';
import { goOnline, serverUrl } from './online.js';
import { makePanel } from './panel.js';
import { makePlay } from './play.js';
import { cleanCode } from './protocol.js';
import { makeSession } from './session.js';
import { loadSettings, saveSettings } from './settings.js';
import { makeShowMatch } from './show-match.js';
import { playComputer } from './solo.js';
import { createSounds } from './sounds.js';
import { makeStage } from './stage.js';
import { makeWakeLock } from './wake-lock.js';

const TITLE = document.title;
const TOKEN = 'cricketDuel.seat'; // for this tab only: two tabs may play each other

const byId = (id) => document.getElementById(id);
const stage = await makeStage(byId('game'), { isPhone });
const panel = makePanel(byId('panel')); // before the other keys, see there
const sounds = createSounds();
let session = null; // null in the menu
let isPaused = false; // only against the computer
const play = makePlay({ stage, root: byId('hud'), send: (message) => session?.send(message), onSound: sounds.play, onInningsOver: (match) => session?.onInningsOver(match) });
const showMatch = makeShowMatch(stage); // while no match has the ground
const confetti = makeConfetti(byId('confetti'));
const wakeLock = makeWakeLock();

let settings = loadSettings(localStorage);
const [menuButton, soundButton] = ['menu', 'sound'].map((name) => byId('bar').querySelector(`[data-${name}]`));
function useSettings() {
  const { isMuted, volume, light, view } = settings;
  sounds.setVolume(isMuted ? { ...volume, all: 0 } : volume);
  soundButton.textContent = isMuted ? 'Sound: off' : 'Sound: on';
  play.useView(view);
  if (light !== shownLight) stage.setLight(shownLight = light);
}
let shownLight = '';
function change(news) {
  settings = { ...settings, ...news };
  saveSettings(localStorage, settings);
  useSettings();
}

function leaveMatch() {
  session?.close();
  session = null;
  isPaused = false;
  wakeLock.letGo();
  clearGround();
}
/** Nothing of the last match is shown any more. */
function clearGround() {
  showMatch.rest();
  confetti.stop();
}
function onEnd({ isWon, best }) {
  if (best) showMatch.replay(best);
  if (isWon) confetti.start();
}
function begin(kind, makeLink) {
  leaveMatch();
  scrollTo(0, 0); // on the website the page may be scrolled down to its text
  goFullScreen();
  if (isPhone) wakeLock.hold();
  session = makeSession({ play, panel, status: byId('status'), kind, makeLink, linkFor, onSound: sounds.play, onMenu: goToMenu, onComputer: askComputer, onFound, onEnd });
}
const linkFor = (code) => `${location.origin}${location.pathname}?room=${code}`;
const keepToken = (token) => (token ? sessionStorage.setItem(TOKEN, token) : sessionStorage.removeItem(TOKEN));
const online = (first) => ({ onMessage }) => goOnline({ url: serverUrl(location, import.meta.env.DEV), first, onMessage, keepToken });
const join = (code) => begin('friend', online(['join', code]));
const menu = makeMenu({
  panel,
  settings: () => settings,
  change,
  onSample: (name) => sounds.play(name),
  isTouch: isPhone,
  onStart: {
    computer: ({ overs, level }) => begin('computer', ({ onMessage }) => playComputer({ overs, level, onMessage })),
    quick: () => begin('quick', online(['quick'])),
    openRoom: (overs) => begin('friend', online(['create', overs])),
    join,
  },
});
function goToMenu(trouble) {
  leaveMatch();
  menu.showMain(trouble);
}
function askComputer() {
  leaveMatch();
  menu.askComputer();
}
function pause() {
  if (panel.isOpen || !session?.isPlaying) return;
  isPaused = !session.isOnline;
  if (isPaused) play.pause();
  menu.showPause({ isOnline: session.isOnline, onGoOn: () => { isPaused = false; }, onLeave: () => goToMenu() });
}

menuButton.addEventListener('click', pause);
soundButton.addEventListener('click', () => change({ isMuted: !settings.isMuted }));
for (const button of [menuButton, soundButton]) button.addEventListener('click', () => button.blur()); // or the space bar would press it again
addEventListener('keydown', ({ key, repeat }) => {
  if (key === 'Escape' && !repeat) pause();
});
goFullScreenOnFirstTap(byId('turn-phone'));
matchMedia('(orientation: portrait)').addEventListener('change', ({ matches }) => { if (isPhone && matches) pause(); }); // the sign covers the game
if (isPhone) addEventListener('contextmenu', (event) => { if (!isSiteText(event.target)) event.preventDefault(); }); // a long press on a button
for (const kind of ['keydown', 'pointerdown', 'pointerup', 'touchend']) addEventListener(kind, sounds.wake, { capture: true });

/** A match begins while the player is in another tab: the room has to know, and he sees it in the name of this one. */
function onFound() {
  if (!document.hidden) return;
  session.send(['hidden']);
  document.title = '▶ Your opponent is here!';
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) document.title = TITLE;
  sounds.rest(document.hidden);
  session?.send([document.hidden ? 'hidden' : 'shown']);
});

useSettings();
const token = sessionStorage.getItem(TOKEN);
const invited = cleanCode(new URLSearchParams(location.search).get('room'));
if (invited) history.replaceState(null, '', location.pathname); // or loading the page anew would join again
if (invited) join(invited); // a new room comes before an old match
else if (token) {
  begin('friend', online(['back', token]));
  session.comeBack();
} else menu.showMain();
byId('loading').hidden = true;
byId('hud').hidden = false;

let last = performance.now();
stage.renderer.setAnimationLoop((now) => {
  const most = session?.isOnline ? 0.25 : 0.05; // online the clock may not fall behind the other one's
  const passed = isPaused ? 0 : Math.min((now - last) / 1000, most);
  stage.keepUp((now - last) / 1000);
  last = now;
  session?.update(passed);
  play.update(now, passed);
  byId('hud').classList.toggle('menu', !play.isOn);
  if (play.isOn) clearGround();
  else {
    showMatch.update(passed);
    confetti.update(passed);
  }
});

if (import.meta.env.DEV) (await import('./dev.js')).offerParts({ stage, play, useLight: stage.setLight });
