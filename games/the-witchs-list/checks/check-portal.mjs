// What GamePix is told and when it may show an ad, with a portal that only takes notes.
import { createPortal } from '../src/portal.js';

const faults = [];
const expect = (isSo, what) => { console.log(`${isSo ? 'ok   ' : 'WRONG'} ${what}`); if (!isSo) faults.push(what); };
const settle = () => new Promise((done) => { setTimeout(done); });

function createFake(isBlocked = false) {
  const told = [];
  const handlers = {};
  let endAd = null;
  const sdk = {
    lifecycle: { loading: (percent) => told.push(percent), loaded: () => told.push('loaded'), gameStart: () => told.push('start') },
    events: { on: (name, act) => { handlers[name] = act; } },
    ads: { interstitial() { told.push('ad'); return isBlocked ? Promise.reject(new Error('blocked')) : new Promise((done) => { endAd = done; }); } },
    happyMoment: () => told.push('happy'),
    sadMoment: () => told.push('sad'),
  };
  return { sdk, told, handlers, endAd: () => endAd() };
}

{
  const portal = createPortal(undefined, () => 1000);
  const never = () => expect(false, 'without a portal nobody holds or silences the game');
  let started = 0;
  portal.loading(0.5);
  portal.ready(never, never);
  portal.nightGoesOn();
  portal.nightEnds(true);
  portal.beforeNight(() => { started += 1; });
  expect(started === 1, 'without a portal a night begins within the same click, for only then the browser hands over the mouse');
}

{
  const { sdk, told, handlers } = createFake();
  const [held, silenced] = [[], []];
  const portal = createPortal(sdk, () => 0);
  portal.loading(0.456);
  portal.ready((isHeld) => held.push(isHeld), (isSilent) => silenced.push(isSilent));
  expect(told.join() === '46,100,loaded', 'it hears how far the loading is, and when the menu can be seen');
  handlers.pause();
  handlers.resume();
  expect(held.join() === 'true,false' && !silenced.length, 'it holds the game and lets it go on');
  sdk.soundOff();
  sdk.soundOn();
  expect(silenced.join() === 'true,false' && held.length === 2, 'it silences the game without holding it');
  told.length = 0;
  portal.nightGoesOn();
  portal.nightGoesOn();
  portal.nightEnds(false);
  portal.nightGoesOn();
  portal.nightEnds(true);
  expect(told.join() === 'start,sad,start,happy', 'every night is told once, however often it is paused, and how it ends');
}

{
  const { sdk, told, endAd } = createFake();
  let now = 500;
  let started = 0;
  const portal = createPortal(sdk, () => now);
  const press = () => portal.beforeNight(() => { started += 1; });
  const isSo = (ads, nights) => told.filter((word) => word === 'ad').length === ads && started === nights;
  now += 500;
  press();
  expect(isSo(0, 1), 'no ad before the first night, however long the menu was open');
  press();
  expect(isSo(0, 2), 'and none for a night that was given up');
  portal.nightEnds(false);
  press();
  press();
  expect(isSo(1, 2), 'after a night comes an ad; the next one waits for it, and a second press does nothing');
  endAd();
  await settle();
  expect(isSo(1, 3), 'then one night begins');
  now += 59;
  portal.nightEnds(true);
  press();
  expect(isSo(1, 4), 'no two ads within a minute');
  now += 1;
  press();
  expect(isSo(2, 4), 'after it another');
}

{
  const { sdk } = createFake(true);
  let now = 0;
  let started = 0;
  const portal = createPortal(sdk, () => now);
  now = 60;
  portal.nightEnds(true);
  const { warn } = console;
  console.warn = () => {};
  portal.beforeNight(() => { started += 1; });
  await settle();
  console.warn = warn;
  expect(started === 1, 'an ad that does not come stops nobody');
}

if (faults.length) { console.error(`\n${faults.join('\n')}`); process.exit(1); }
console.log('GamePix is told what it wants to know, and shows ads only between nights.');
