// How a thing flies that the thief throws, and where it comes to lie: on the floor, in front of whatever is in its way. Rules only, no picture.
import { roomAt } from './plan.js';
import { wayOut } from './solids.js';

const HAND = 1.35; // metres above the floor
const FALLS = 9.8; // metres a second, gained in a second
const LIFT = 0.28; // radians higher than the eyes look
const STEEPEST = 0.65; // radians, up and down: it is not to hit the ceiling, and not the own feet
const THIN = 0.08; // metres: so near it passes a wall
const LIES = 0.17; // metres to everything else, on the floor
const APART = 0.26; // metres between two that were thrown
const STEP = 0.05; // metres

/**
 * from: { x, z, yaw, pitch }, speed: metres a second, solids: see solids.js, taken: the places { x, z } of what lies on the floor.
 * Returns { end: { x, z, room }, seconds, at(time): { x, z, height } }; height: metres above the floor, which may be another one at the end.
 * end is null where there is no room for it.
 */
export function flightOf(from, speed, solids, taken) {
  const angle = Math.max(-STEEPEST, Math.min(STEEPEST, from.pitch + LIFT));
  const [level, up] = [speed * Math.cos(angle), speed * Math.sin(angle)];
  const seconds = (up + Math.sqrt(up * up + 2 * FALLS * HAND)) / FALLS;
  const heightAt = (time) => HAND + up * time - (FALLS / 2) * time * time;
  const placeAt = (far) => ({ x: from.x - Math.sin(from.yaw) * far, z: from.z - Math.cos(from.yaw) * far });
  const isFree = ({ x, z }, height, radius) => !solids.some((box) => box.top > height && wayOut(box, x, z, radius));

  const isTaken = ({ x, z }) => taken.some((one) => Math.hypot(one.x - x, one.z - z) < APART);

  let [end, long] = [null, 0];
  for (let far = 0; far <= level * seconds; far += STEP) {
    const place = placeAt(far);
    if (!isFree(place, heightAt(far / level), THIN)) break; // over a table it goes on, before a cupboard it does not
    const room = roomAt(place.x, place.z);
    if (room && isFree(place, 0, LIES) && !isTaken(place)) [end, long] = [{ ...place, room: room.id }, far];
  }
  const at = (time) => {
    const share = Math.min(1, time / seconds);
    return { ...placeAt(long * share), height: Math.max(0, heightAt(share * seconds)) };
  };
  return { end, seconds, at };
}
