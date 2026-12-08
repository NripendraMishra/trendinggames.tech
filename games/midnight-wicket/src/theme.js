// The look of the game: a cricket match at midnight. Horror only (no normal version, user decision 2026-12-08).
// COL = colours, TXT = words.

export const COL = {
  // night sky above the stands
  skyTop: '#020203',
  skyBottom: '#0d0f12',
  haze: 'rgba(150,160,170,', // haze near the horizon (alpha added in code)
  // stands round the ground, with the crowd in them
  stand: '#0f1012',
  standFace: '#16171a',
  roof: '#0a0b0c',
  crowd: ['#2a2a2c', '#232528', '#2c2a26', '#25292a'],
  // floodlight towers
  pole: '#1c1d20',
  lamp: '#b8a070',
  lampGlow: 'rgba(160,130,80,',
  moth: 'rgba(255,250,225,0.8)',
  // the ground
  grassFar: '#121712',
  grassA: '#182019',
  grassB: '#1c251d',
  rope: '#6a6862',
  pitch: '#4a4234',
  pitchDark: '#3e372b',
  pitchWorn: 'rgba(140,115,70,0.35)',
  crease: 'rgba(190,180,160,0.5)',
  shadow: 'rgba(0,0,0,0.3)',
  // stumps and bails
  stump: '#f1e7cf',
  stumpDark: '#c9b993',
  bail: '#e9d9b0',
  // the batsman (seen from behind)
  shirt: '#3a3d44',
  shirtDark: '#2a2c31',
  trousers: '#3a3d44',
  trousersDark: '#2a2c31',
  pad: '#f4f4f2',
  padDark: '#cfd2d6',
  shoe: '#f0f0f0',
  glove: '#f4f4f2',
  skin: '#b87a4f',
  helmet: '#1e2026',
  helmetDark: '#121317',
  grill: '#c3c8d0',
  bat: '#e8cf98',
  batDark: '#c4a66a',
  batGrip: '#202226',
  // the ball: an old, dark-red ball
  ball: '#7a1d18',
  ballSeam: '#d8c8a8',
  ballTrail: 'rgba(200,60,50,',
  fakeBall: '#b9c6d6', // Judwa's false twin
  fakeTrail: 'rgba(160,190,230,',
  clayHand: '#6e5038', // Mitti's hand out of the pitch
  // the ghost bowler
  ghost: '#c9cdc4',
  ghostDark: '#8d938a',
  ghostRag: '#a8ada3',
  ghostGlow: 'rgba(190,220,200,',
  // words on screen
  text: '#e8dfca',
  textDim: 'rgba(232,223,202,0.6)',
  textShadow: 'rgba(0,0,0,0.7)',
  blood: '#c0221a',
  boundary: '#e8d27a',
  win: '#9fe08a',
  // game feel: the flash on a six, the red edge after a wicket (alpha added in code)
  flash: 'rgba(255,250,235,',
  outEdge: 'rgba(120,0,0,',
  // menus: title, pause, result
  button: 'rgba(14,13,12,0.85)',
  buttonPrimary: '#5c1510',
  buttonEdge: 'rgba(232,223,202,0.35)',
};

export const TXT = {
  title: 'Midnight Wicket',
  saveKey: 'midnightWicket.progress.v1',
  tapHint: 'Tap, click or press Space to swing',
  overs: 'Overs',
  need: 'Need {runs} off {balls}',
  target: 'Target {n}',
  over: 'Over {n}',
  won: 'YOU SURVIVED',
  lost: 'LOST',
  allOut: 'All out',
  oversDone: 'Out of overs',
  tagline: 'The ghosts set the target. Chase it before they take you.',
  keys: 'Space swing  ·  Esc pause  ·  M sound',
  play: 'Play',
  resume: 'Resume',
  newMatch: 'New match',
  playAgain: 'Play again',
  toTitle: 'Main menu',
  soundOn: 'Sound: On',
  soundOff: 'Sound: Off',
  paused: 'Paused',
  chased: 'Chased {target} with {balls} balls to spare',
  short: 'Needed {runs} more',
  scored: 'You scored {runs}/{wickets} off {balls} balls',
  best: 'Best score {n}',
  newBest: 'New best score!',
  record: 'Survived {wins} of {played}',
  shot: { six: 'SIX!', four: 'FOUR!', two: '2 runs', one: '1 run', edge: 'Edged...', dot: 'Dot ball', bowled: 'BOWLED!', caught: 'CAUGHT!' },
};
