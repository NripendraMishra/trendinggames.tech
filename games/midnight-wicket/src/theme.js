// The two looks of the game: normal (night cricket under floodlights) and horror (the same match at midnight on a
// cremation ground; its full look comes with horror.js). Gameplay is the same in both. The horror page
// (horror/index.html) sets <html data-theme="horror">; everything else is shared code.
// COL = colours, TXT = words. Both themes must have the same keys.

export const HORROR = typeof document !== 'undefined' && document.documentElement.dataset.theme === 'horror';

export const NORMAL = {
  col: {
    // night sky above the stands
    skyTop: '#060b18',
    skyBottom: '#1b2c4a',
    haze: 'rgba(170,200,255,', // floodlight haze near the horizon (alpha added in code)
    // stands round the ground, with the crowd in them
    stand: '#1f2a3c',
    standFace: '#2b384e',
    roof: '#151c29',
    crowd: ['#e8473a', '#2f7fe0', '#f6c531', '#4cb04a', '#f08a2c', '#ffffff', '#a35fd6', '#ff8fb1', '#20b6b0'],
    // floodlight towers
    pole: '#3a4352',
    lamp: '#fffbe6',
    lampGlow: 'rgba(255,250,225,',
    moth: 'rgba(255,250,225,0.8)',
    // the ground
    grassFar: '#2f6a2c',
    grassA: '#3f8c36',
    grassB: '#4a9a3f',
    rope: '#f4f4f4',
    pitch: '#c9b583',
    pitchDark: '#b29d6a',
    pitchWorn: 'rgba(140,115,70,0.35)',
    crease: 'rgba(255,255,255,0.92)',
    shadow: 'rgba(0,0,0,0.3)',
    // stumps and bails
    stump: '#f1e7cf',
    stumpDark: '#c9b993',
    bail: '#e9d9b0',
    // the batsman (seen from behind)
    shirt: '#1f5fbf',
    shirtDark: '#174a96',
    trousers: '#1f5fbf',
    trousersDark: '#163f80',
    pad: '#f4f4f2',
    padDark: '#cfd2d6',
    shoe: '#f0f0f0',
    glove: '#f4f4f2',
    skin: '#b87a4f',
    helmet: '#14305e',
    helmetDark: '#0c1f40',
    grill: '#c3c8d0',
    bat: '#e8cf98',
    batDark: '#c4a66a',
    batGrip: '#202226',
  },
  txt: {
    title: 'Midnight Wicket',
    saveKey: 'midnightWicket.progress.v1',
  },
};

// horror: first pass only (darker ground and sky); the cremation-ground look is built in step 6 (horror.js)
const NIGHT = {
  col: {
    ...NORMAL.col,
    skyTop: '#020203',
    skyBottom: '#0d0f12',
    haze: 'rgba(150,160,170,',
    stand: '#0f1012',
    standFace: '#16171a',
    roof: '#0a0b0c',
    crowd: ['#2a2a2c', '#232528', '#2c2a26', '#25292a'],
    pole: '#1c1d20',
    lamp: '#b8a070',
    lampGlow: 'rgba(160,130,80,',
    grassFar: '#121712',
    grassA: '#182019',
    grassB: '#1c251d',
    rope: '#6a6862',
    pitch: '#4a4234',
    pitchDark: '#3e372b',
    crease: 'rgba(190,180,160,0.5)',
    shirt: '#3a3d44',
    shirtDark: '#2a2c31',
    trousers: '#3a3d44',
    trousersDark: '#2a2c31',
    helmet: '#1e2026',
    helmetDark: '#121317',
  },
  txt: {
    ...NORMAL.txt,
    title: 'Midnight Wicket Horror',
    saveKey: 'midnightWicket.horror.progress.v1', // its own progress
  },
};

export const THEMES = { normal: NORMAL, horror: NIGHT };
const T = HORROR ? NIGHT : NORMAL;
export const COL = T.col;
export const TXT = T.txt;
