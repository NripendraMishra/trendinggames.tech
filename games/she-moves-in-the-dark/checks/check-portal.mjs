// What GamePix is told and when it may show an ad, with a portal that only takes notes.
import assert from 'node:assert/strict';
import { createPortal } from '../src/portal.js';

function createFake({ hasFailed = false } = {}) {
  const told = [];
  const handlers = {};
  let endAd = null;
  const sdk = {
    lifecycle: { loading: (percent) => told.push(percent), loaded: () => told.push('loaded'), gameStart: () => told.push('start') },
    events: { on: (name, act) => { handlers[name] = act; } },
    ads: { interstitial: () => { told.push('ad'); return hasFailed ? Promise.reject(new Error('blocked')) : new Promise((done) => { endAd = done; }); } },
    happyMoment: () => told.push('happy'),
    sadMoment: () => told.push('sad'),
  };
  return { sdk, told, handlers, endAd: () => endAd() };
}
const settle = () => new Promise((done) => setTimeout(done));

{ // no portal: a night starts at once, within the same click
  const portal = createPortal(undefined, () => 1000);
  let started = 0;
  portal.loading(0.5);
  portal.ready(() => assert.fail('nobody holds the game'), () => assert.fail('nobody silences it'));
  portal.nightStarts();
  portal.nightEnds(true);
  portal.beforeNight(() => started++);
  assert.equal(started, 1);
}

{ // loading, holding and silencing
  const { sdk, told, handlers } = createFake();
  const held = [];
  const portal = createPortal(sdk, () => 0);
  portal.loading(0.456);
  const silenced = [];
  portal.ready((isHeld) => held.push(isHeld), (isSilent) => silenced.push(isSilent));
  assert.deepEqual(told, [46, 100, 'loaded']);
  handlers.pause();
  handlers.resume();
  assert.deepEqual([held, silenced], [[true, false], []]);
  sdk.soundOff();
  sdk.soundOn();
  assert.deepEqual([held, silenced], [[true, false], [true, false]], 'without sound the game goes on');
}

{ // ads: only after a night, never two within a minute, and one press starts one night
  const { sdk, told, endAd } = createFake();
  let now = 0;
  let started = 0;
  const portal = createPortal(sdk, () => now);
  const press = () => portal.beforeNight(() => started++);
  const ads = () => told.filter((word) => word === 'ad').length;
  now = 500;
  press();
  assert.deepEqual([ads(), started], [0, 1], 'no ad before the first night, however long the menu was open');
  portal.nightEnds(false);
  press();
  press();
  assert.deepEqual([ads(), started], [1, 1], 'the night waits for the ad, a second press does nothing');
  endAd();
  await settle();
  assert.equal(started, 2);
  now += 59;
  portal.nightEnds(true);
  press();
  assert.deepEqual([ads(), started], [1, 3], 'too early for another');
  now += 1;
  press();
  assert.equal(ads(), 2);
}

{ // an ad that fails does not stop the game
  const { sdk } = createFake({ hasFailed: true });
  let now = 0;
  let started = 0;
  const portal = createPortal(sdk, () => now);
  now = 60;
  portal.nightEnds(true);
  const { warn } = console;
  console.warn = () => {};
  portal.beforeNight(() => started++);
  await settle();
  console.warn = warn;
  assert.equal(started, 1);
}
console.log('portal: ok');
