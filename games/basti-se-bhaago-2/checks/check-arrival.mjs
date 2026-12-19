// Headless check of the way from itch.io to our site: node checks/check-arrival.mjs
// What was found there comes along, nothing more does, and nobody loses what they already had here.
import { goOnUrl, arrivalFrom, withoutArrival } from '../src/arrival.js';
import { FULL_GAME_URL } from '../src/itch.js';

let failures = 0;
const expect = (isTrue, text) => {
  console.log(`${isTrue ? 'ok  ' : 'FAIL'} ${text}`);
  if (!isTrue) failures++;
};
const brings = (...kinds) => arrivalFrom(new URL(goOnUrl((kind) => kinds.includes(kind))).search)?.join();

expect(brings('payal', 'chunri') === 'payal,chunri' && brings('chunri') === 'chunri', 'what was found on itch.io is found here too');
expect(brings() === '', 'with nothing found the player still goes on from there');
expect(arrivalFrom('') === null && arrivalFrom(new URL(FULL_GAME_URL).search) === null, 'every other visit is an ordinary one');
expect(arrivalFrom('?found=photo.payal.x').join() === 'payal', 'things from later levels cannot be brought by the link');
expect(withoutArrival(goOnUrl(() => true)) === FULL_GAME_URL, 'afterwards the address is as without it, for the statistics too');
process.exitCode = failures ? 1 : 0;
