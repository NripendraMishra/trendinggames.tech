// The look's colours in one place.
export const THEME = {
  skyTop: '#0a78ff', skyLow: '#b5ecff', cloud: '#ffffff',
  sun: '#fff1d6', sunLight: 2.9, skyLight: '#dff3ff', bounceLight: '#e6d3cc', ambient: 2.2,
  ground: '#7d8fc4', groundPatch: '#8799cd', zones: ['#ff8a5c', '#3ccfa0', '#ffd24a', '#a97bff'], edge: ['#ff4b4b', '#ffffff'], line: '#ffffff', laneLine: '#ffd23f', middle: '#ff7eb6', middleStar: '#ffe45c',
  containers: ['#ff4b4b', '#ffc928', '#2f9bff', '#27c46b', '#ff8a1f', '#ff6fb5'],
  // the harbour outside, the flags and the sprayed pictures (fill, second fill)
  sea: '#1fa6e8', dock: '#9aa6c4', cranes: ['#ff4b4b', '#ffb31f', '#2f7dff', '#ff5fa8'], craneWhite: '#f6f8ff', craneRope: '#3a4160',
  ships: ['#e8364a', '#1c63d6'], windows: '#27395c', windowTint: '#9fc4e8', city: ['#ffb7a1', '#ffe09a', '#a9d8ff', '#c9b8ff', '#a6ecd0', '#ffc2de'],
  mast: '#3b4468', lamp: '#fff3b0', flags: ['#ff3d6e', '#ffd23f', '#35d0ff', '#3df08a', '#ff8a1f', '#b45cff'], banner: ['#1b2240', '#ffd23f', '#ffffff'],
  graffiti: [['#ffd23f', '#ff3d6e'], ['#ff4fa3', '#ffe45c'], ['#ff3d2e', '#ffe45c'], ['#35d0ff', '#8dff3a'], ['#35d0ff', '#ff4fa3']],
  ramp: '#ffcf1f', rampStripe: '#2b2f45', rampBody: '#ff6a2b',
  smoke: '#ffffff', driftSparks: ['#35c8ff', '#ff7a18'], hitSparks: ['#fff3a0', '#ffc928', '#ff8a1f'], boostFlame: ['#ff8a1f', '#fff2a0'], trail: ['#fff2a0', '#ff8a1f', '#ff4b2a', '#35c8ff'],
  items: { tyre: '#3fd0ff', magnet: '#ff3d6e', rocket: '#ff8a1f', boom: '#ff8a1f', sky: '#8ff5ff', flip: '#ff6fe0', turbo: '#ffe22e', paint: '#b45cff', nitro: '#2563ff', shield: '#3df08a', repair: '#ff9ec7', jackpot: '#ffd23f' },
  paints: ['#ff4fa3', '#35d0ff', '#8dff3a', '#ffb31f', '#a25cff'],
  // letters, burst behind them
  words: { 'BOOM!': ['#ffe45c', '#ff3d2e'], 'POW!': ['#ffffff', '#ff8a1f'], 'ZAP!': ['#ffe45c', '#b43cff'], 'SPLAT!': ['#ffffff', '#1fc8a0'], 'CRASH!': ['#ff4b4b', '#ffe45c'], 'BLOCK!': ['#ffffff', '#12b85c'],
    'WHEEE!': ['#ffffff', '#17b4e8'], 'FLIP!': ['#ffffff', '#e83cc0'], 'TURBO!': ['#ff3d2e', '#ffe22e'] },
  blast: ['#fff3a0', '#ffb31f', '#ff6a2b', '#4a4658'], shield: '#6dffb0', magnetBeam: '#ff3d6e',
  healing: ['#2fe07a', '#b8ffd4'], soot: '#1d1a22', bareMetal: '#aab2c4',
  // the player's colours in the garage, in the order they open (progress.js); none looks like a rival's
  carPaints: [
    { name: 'Cherry Red', paint: '#ff3d2e', stripe: '#ffffff' }, { name: 'Bubblegum', paint: '#ff5fb8', stripe: '#ffffff' },
    { name: 'Turquoise', paint: '#12cfc4', stripe: '#ffffff' }, { name: 'Snow White', paint: '#f4f6ff', stripe: '#ff3d2e' },
    { name: 'Toxic Lime', paint: '#c2f01f', stripe: '#1b2240' }, { name: 'Midnight', paint: '#262b45', stripe: '#ffd23f' },
  ],
  rivals: ['#2f7dff', '#22c55e', '#a855f7', '#ffb020'],
  accents: ['#ff3d2e', '#b6ff3a', '#ffe45c', '#e8ecf8'], // the rivals' bolted-on parts
  car: { stripe: '#ffffff', accent: '#ffe45c', glass: '#27395c', tyre: '#23252f', hub: '#ffd23f', trim: '#30364a' },
};
