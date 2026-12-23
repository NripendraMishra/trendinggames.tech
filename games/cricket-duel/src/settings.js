// What the player has set, kept in this browser. It knows the values, not what they do.
const KEY = 'cricketDuel.settings';
export const VIEWS = ['own', 'batting']; // 'own': from the end the player plays at
export const LIGHTS = ['day', 'night'];
const DEFAULTS = { isMuted: false, volume: { all: 100, crowd: 100, middle: 100, umpire: 100 }, light: 'day', view: 'own' }; // volume: percent, by the parts in sounds.js

const oneOf = (values, value, usual) => (values.includes(value) ? value : usual);
const percent = (value, usual) => (Number.isFinite(value) && value >= 0 && value <= 100 ? value : usual);

function read(storage) {
  try {
    return JSON.parse(storage.getItem(KEY)) ?? {};
  } catch {
    return {}; // unreadable: as if nothing had been set
  }
}

/** What was kept; anything missing or senseless is as usual. */
export function loadSettings(storage) {
  const kept = read(storage);
  return {
    isMuted: kept.isMuted === true,
    volume: Object.fromEntries(Object.entries(DEFAULTS.volume).map(([part, usual]) => [part, percent(kept.volume?.[part], usual)])),
    light: oneOf(LIGHTS, kept.light, DEFAULTS.light),
    view: oneOf(VIEWS, kept.view, DEFAULTS.view),
  };
}

export const saveSettings = (storage, settings) => storage.setItem(KEY, JSON.stringify(settings));
