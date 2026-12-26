// What the player has set: how loud it is, and how fast mouse and fingers turn the head. Kept from one visit to the next. Plain logic.
import { createStore } from './store.js';

const PLACE = 'the-witchs-list:settings';
export const RANGES = { sound: { least: 0, most: 100, step: 5, usual: 100 }, mouse: { least: 20, most: 300, step: 10, usual: 100 } }; // percent

/** storage: see store.js. Returns { sound, mouse: in percent, loudness: 0 to 1, turning: 1 is the usual speed, set(name, percent) }. */
export function createSettings(storage) {
  const store = createStore(storage, PLACE);
  const kept = store.read();
  const now = Object.fromEntries(Object.entries(RANGES).map(([name, range]) => [name, isWithin(kept?.[name], range) ? kept[name] : range.usual]));

  return {
    get sound() { return now.sound; },
    get mouse() { return now.mouse; },
    get loudness() { return (now.sound / 100) ** 2; }, // squared, because the ear hears it so: at 50 percent it sounds about half as loud
    get turning() { return now.mouse / 100; },
    set(name, percent) {
      now[name] = percent;
      store.write(now);
    },
  };
}

const isWithin = (percent, { least, most }) => Number.isFinite(percent) && percent >= least && percent <= most;
