// Behind the menu: the car stands on the ghat road, and Naina in its headlights. Each time they flicker she is nearer, then gone.
// Plain logic, no Three.js.
export const TITLE = {
  carAt: 738, // metres along Level 1, on a straight: not where she is first met, or the menu would give that away
  night: 'moonlit',
  offset: -0.9, // metres from the middle of the road: to the left is the menu
  yaw: 0.2, // radians the driver looks to the left of the road, so that she is in the right half of the picture
};
const GAPS = [24, 14, 7.5, null]; // metres from the car's middle to her; null: nobody there
const STAYS = 9; // seconds
const FLICKERS = 0.7; // seconds at the end of each stay: the lamps blink, see lights.js
const SWAPS = 0.11; // seconds before the end: in the dark of the last blink

/** Returns { view, step(dt) }. view: where she is, as haunting.js gives it. */
export function createTitleScene() {
  let time = 0;
  const view = { light: 1 };

  function step(dt) {
    time += dt;
    const turn = Math.floor((time + SWAPS) / STAYS);
    const gap = GAPS[turn % GAPS.length];
    const left = STAYS - (time % STAYS);
    Object.assign(view, {
      place: gap === null ? 'none' : 'standing', s: TITLE.carAt + (gap ?? 0), offset: TITLE.offset,
      age: time + SWAPS - turn * STAYS, flicker: left < FLICKERS ? left : 0,
    });
  }

  step(0);
  return { view, step };
}
