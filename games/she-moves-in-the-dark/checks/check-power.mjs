// The power goes, stays away long enough for a change, and always comes back.
import assert from 'node:assert/strict';
import { createPower } from '../src/power.js';

const DT = 1 / 60;
const power = createPower();
for (let t = 0; t < 5; t += DT) power.step(DT);
assert.equal(power.brightness, 1, 'it burns until it is cut');

power.cut();
let dark = 0;
let until = 0;
while (until < 20) {
  power.step(DT);
  until += DT;
  if (power.isDark) {
    dark += DT;
    assert.equal(power.brightness, 0, 'dark means no light at all');
  }
  if (until > 1 && until < 2) power.cut(); // a second cut in the dark changes nothing
  if (power.isBurning) break;
}
assert.ok(dark > 3 && dark < 4, `dark for ${dark.toFixed(2)} s`);
assert.ok(until < 6, `back after ${until.toFixed(2)} s`);
assert.equal(power.brightness, 1);

power.cut();
power.step(100); // a tab that slept
assert.ok(power.isBurning, 'one long step does not leave it stuck');
console.log(`power ok: dark ${dark.toFixed(2)} s, back after ${until.toFixed(2)} s`);
