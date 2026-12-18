// The shut shops: somebody beats against their shutters from inside, shop after shop, just as the car passes. Plain logic, no Three.js or DOM.
const COMES = 7; // metres before the shop
export const RATTLE = 0.9; // seconds

/** shops: findShops(course). Returns { list: [{ s, side, age (seconds it has rattled, or null) }], step(dt, carS), goTo(s) }. step answers: [{ name: 'rattles', kind: 'shutter', pan }]. */
export function createShutters(shops) {
  const list = shops.filter(({ rattles }) => rattles).map((shop) => ({ ...shop, age: null }));

  function goTo(s) {
    for (const shutter of list) shutter.age = shutter.s - COMES < s ? Infinity : null;
  }

  function step(dt, carS) {
    const events = [];
    for (const shutter of list) {
      if (shutter.age !== null) shutter.age += dt;
      else if (carS >= shutter.s - COMES) {
        shutter.age = 0;
        events.push({ name: 'rattles', kind: 'shutter', pan: shutter.side * 0.8 });
      }
    }
    return events;
  }
  return { list, step, goTo };
}
