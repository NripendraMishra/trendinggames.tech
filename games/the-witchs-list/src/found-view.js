// What the thief has just found, held before their eyes for a moment, then put away. Part of what is in their hands: see held-view.js.
import { Box3, Group, PointLight, Vector3 } from 'three';

const PLACE = new Vector3(-0.075, -0.015, -0.46); // from the eyes
const SIZE = 0.15; // metres, the longest side: the doll is large and the ring is small, and one is to see both
const SECONDS = { comes: 0.45, stays: 1.9, goes: 0.4 };
const FROM = new Vector3(0.02, -0.16, -0.12); // where it comes from, and goes to
const TILT = { flat: 1.05, upright: 0.06 }; // radians: what lies on a table is turned up towards the eyes
const SWING = 0.35;
const LIGHT = { colour: 0xffc48a, candela: 0.2, dimmest: 0.2, reach: 1.2, place: new Vector3(0.1, 0.13, -0.16) }; // the candle's, thrown back by the thief's own face

const smooth = (t) => { const s = Math.max(0, Math.min(1, t)); return s * s * (3 - 2 * s); };

/** prepare(object): a promise, it can be drawn without a halt. Returns { group, light, show(thing), step(dt, fire) }; fire: 0 to 1, how bright it is. */
export function createFoundView(prepare) {
  const group = new Group();
  let time = Infinity;
  let tilt = 0;
  group.visible = false;
  const light = new PointLight(LIGHT.colour, 0, LIGHT.reach, 1.6); // always there: another number of lights would mean new shaders
  light.position.copy(LIGHT.place);

  /** thing: an object in the house; a copy of it is shown. */
  async function show(thing) {
    const copy = thing.clone();
    copy.visible = true;
    copy.position.set(0, 0, 0);
    copy.rotation.set(0, 0, 0);
    copy.scale.setScalar(1);
    const box = new Box3().setFromObject(copy);
    const size = box.getSize(new Vector3());
    copy.position.copy(box.getCenter(new Vector3())).negate();
    const holder = new Group().add(copy);
    holder.scale.setScalar(SIZE / Math.max(size.x, size.y, size.z));
    await prepare(holder);
    group.clear().add(holder);
    tilt = size.y < size.z ? TILT.flat : TILT.upright;
    time = 0;
  }

  function step(dt, fire) {
    time += dt;
    const leaves = time - SECONDS.comes - SECONDS.stays;
    group.visible = leaves < SECONDS.goes;
    light.intensity = group.visible ? LIGHT.candela * Math.max(LIGHT.dimmest, fire) : 0;
    if (!group.visible) return;
    const share = smooth(time / SECONDS.comes) * (1 - smooth(leaves / SECONDS.goes));
    group.position.copy(PLACE).addScaledVector(FROM, 1 - share);
    group.rotation.set(tilt, SWING * Math.sin(time * 1.7 - 0.8), 0);
    group.scale.setScalar(0.3 + 0.7 * share);
  }

  return { group, light, show, step };
}
