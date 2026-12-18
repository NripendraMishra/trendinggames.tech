// What happens in each of the two endings, shot by shot: data for ending.js. Whoever brings Naina all of her things sees the secret
// one. Whoever does not is killed.
import { WORDS } from './words.js';

export const DROPS = { first: 0.68, every: 1.6, falls: 0.42 }; // seconds into 'seat': when a drop lets go, and how long it falls
const STEP = 0.583; // seconds: half of her WalkHome action (art/naina_anim.py)

// shots: one after the other. lasts: seconds. gives: at GIVES.at the shot waits until the player gives her this thing of hers
// lines: from, to: seconds after the shot begins. pan: -1 left to 1 right, if it is not where the speaker sits (voices.js)
// shocks: what is heard, and what else it does: red (0 to 1), jolt (m/s of impact), mark (on the glass), as in scares.js
// rolls: the car's ways: the first is how the drive ends. to: one of the course's home. from, lasts: seconds (the first takes what it needs)
// lightsOut, lightsOn, dawn, dusk, back (what she gets back from it), feet (how far they are round): from, to: seconds into that shot
// naina: where she is in which shots, see who() in ending.js; none = nowhere
export const GIVES = { at: 0.5, reaches: 1.3 }; // seconds into the shot: when it waits, and when she has it

const NORMAL = {
  isSecret: false,
  shots: [
    { name: 'arrives', lasts: 6 }, { name: 'dawn', lasts: 6 }, { name: 'mirror', lasts: 4.4 }, { name: 'seat', lasts: 5.4 }, { name: 'papers', lasts: 7.8 },
    { name: 'locks', lasts: 3.4 }, { name: 'radio', lasts: 6.4 }, { name: 'taken', lasts: 4.6 }, { name: 'behind', lasts: 2.6 }, { name: 'grab', lasts: 1.7 }, { name: 'dead', lasts: 4.2 },
  ],
  lines: [
    { shot: 'arrives', from: 1, to: 5, speaker: 'driver', text: WORDS.endings.normal.stopped },
    { shot: 'dawn', from: 2.4, to: 5.8, speaker: 'driver', text: WORDS.endings.normal.morning },
    { shot: 'mirror', from: 0.8, to: 4.1, speaker: 'driver', text: WORDS.endings.normal.nobodyBehind },
    { shot: 'seat', from: 1.2, to: 5.2, speaker: 'driver', text: WORDS.endings.normal.wetSeat },
    { shot: 'papers', from: 0.4, to: 3.2, speaker: 'driver', text: WORDS.endings.normal.papers },
    { shot: 'papers', from: 4, to: 7.6, speaker: 'driver', text: WORDS.endings.normal.address },
    { shot: 'locks', from: 0.8, to: 3.2, speaker: 'driver', text: WORDS.endings.normal.locked },
    { shot: 'radio', from: 0.6, to: 3.2, speaker: 'nainaOnRadio', text: WORDS.endings.normal.notBrought },
    { shot: 'radio', from: 3.6, to: 5.9, speaker: 'nainaOnRadio', text: WORDS.endings.normal.toBasti },
    { shot: 'taken', from: 1, to: 4.2, speaker: 'driver', text: WORDS.endings.normal.notDriving },
  ],
  shocks: [
    { shot: 'arrives', at: 5.2, name: 'powerDown' },
    { shot: 'mirror', at: 0, name: 'breath-left' },
    ...[0, 1, 2].map((k) => ({ shot: 'seat', at: DROPS.first + DROPS.falls + k * DROPS.every, name: 'drop' })),
    { shot: 'papers', at: 0.1, name: 'paperTurns' },
    { shot: 'papers', at: 3.5, name: 'thud' },
    { shot: 'papers', at: 6, name: 'giggle' },
    { shot: 'locks', at: 0.25, name: 'locks', jolt: 4 },
    { shot: 'locks', at: 1.9, name: 'locks', jolt: 2 },
    { shot: 'radio', at: 0.1, name: 'powerUp' },
    { shot: 'taken', at: 0.2, name: 'engineStarts', jolt: 3 },
    { shot: 'behind', at: 0.1, name: 'breath-right' },
    { shot: 'grab', at: 0, name: 'sting', red: 0.6, jolt: 11 },
    { shot: 'grab', at: 0.02, name: 'scream-caught' },
    { shot: 'grab', at: 1.1, name: 'boneSnaps', red: 1, mark: 'blood' },
    { shot: 'dead', at: 0.05, name: 'smash', red: 0.8 },
    { shot: 'dead', at: 0.15, name: 'hornSticks' },
    { shot: 'dead', at: 2.4, name: 'giggle' },
  ],
  rolls: [{ to: 'stop' }, { to: 'beyondHome', shot: 'taken', from: 0.5, lasts: 18 }],
  lightsOut: { shot: 'arrives', from: 5.2, to: 5.7 },
  lightsOn: { shot: 'taken', from: 0.3, to: 0.4 },
  dawn: { shot: 'dawn', from: 0.6, to: 5.4 },
  dusk: { shot: 'locks', from: 0.2, to: 3.2 }, // the morning was not true
  naina: {
    behind: { place: 'backSeat' },
    grab: { place: 'seatScream' },
    dead: { place: 'gloats' },
  },
  back: {},
};

const GIVING = { place: 'receives', left: 5.9 }; // metres before the end of her way

const SECRET = {
  isSecret: true,
  shots: [
    { name: 'returns', lasts: 5 }, { name: 'asks', lasts: 5 }, { name: 'drives', lasts: 5.6 }, { name: 'backwards', lasts: 4.6 },
    { name: 'ticket', lasts: 4.2, gives: 'ticket' }, { name: 'chitthi', lasts: 3.6, gives: 'chitthi' }, { name: 'photo', lasts: 3.6, gives: 'photo' }, { name: 'chunri', lasts: 4.4, gives: 'chunri' },
    { name: 'payal', lasts: 5.4, gives: 'payal' }, { name: 'feet', lasts: 3.2 }, { name: 'door', lasts: 7.6 }, { name: 'papers', lasts: 7.8 },
  ],
  lines: [
    { shot: 'returns', from: 1.3, to: 4.7, speaker: 'driver', text: WORDS.endings.secret.whySoQuiet },
    { shot: 'asks', from: 1.6, to: 4.8, speaker: 'naina', text: WORDS.endings.secret.wantedToGoHome },
    { shot: 'drives', from: 0.4, to: 4.4, speaker: 'driver', text: WORDS.endings.secret.tonightIStopped },
    { shot: 'backwards', from: 0.5, to: 4.5, speaker: 'driver', text: WORDS.endings.secret.backwards },
    { shot: 'ticket', from: 1.1, to: 3.3, speaker: 'naina', pan: 0, text: WORDS.endings.secret.ticket },
    { shot: 'chitthi', from: 1.1, to: 3.1, speaker: 'naina', pan: 0, text: WORDS.endings.secret.chitthi },
    { shot: 'photo', from: 1.1, to: 3.3, speaker: 'naina', pan: 0, text: WORDS.endings.secret.photo },
    { shot: 'chunri', from: 1.1, to: 3.3, speaker: 'naina', pan: 0, text: WORDS.endings.secret.chunri },
    { shot: 'payal', from: 2.6, to: 5.2, speaker: 'naina', pan: 0, text: WORDS.endings.secret.payal },
    { shot: 'feet', from: 0.4, to: 3, speaker: 'driver', text: WORDS.endings.secret.herFeet },
    { shot: 'door', from: 4, to: 6.4, speaker: 'naina', pan: 0, text: WORDS.endings.secret.thanks },
    { shot: 'papers', from: 0.4, to: 3, speaker: 'driver', text: WORDS.endings.secret.whoseCar },
    { shot: 'papers', from: 5.2, to: 7.6, speaker: 'driver', text: WORDS.endings.secret.address },
  ],
  shocks: [
    { shot: 'returns', at: 0.1, name: 'breath-left' },
    ...[0, 1, 2, 3].map((k) => ({ shot: 'backwards', at: 0.5 + k * 1.05, name: 'wetStep' })),
    ...['ticket', 'chitthi', 'photo', 'chunri'].map((shot) => ({ shot, at: GIVES.reaches, name: 'found' })),
    { shot: 'payal', at: GIVES.reaches, name: 'payal' },
    { shot: 'payal', at: 1.7, name: 'boneSnaps' },
    { shot: 'payal', at: 2.15, name: 'boneSnaps' },
    { shot: 'payal', at: 2.6, name: 'boneSnaps' },
    { shot: 'payal', at: 3, name: 'found' },
    ...[0, 1, 2, 3, 4].map((k) => ({ shot: 'feet', at: 0.3 + k * STEP, name: 'payal' })),
    ...[0, 1, 2, 3, 4].map((k) => ({ shot: 'door', at: 0.3 + k * STEP, name: 'payal' })),
    { shot: 'door', at: 1.2, name: 'creak' },
    { shot: 'door', at: 5.9, name: 'found' },
    { shot: 'papers', at: 0.1, name: 'paperTurns' },
    { shot: 'papers', at: 3.5, name: 'thud' },
    { shot: 'papers', at: 6.4, name: 'whispers' },
  ],
  rolls: [{ to: 'stop' }, { to: 'gate', shot: 'drives', from: 0.2, lasts: 4.9 }],
  lightsOut: { shot: 'backwards', from: 0, to: 0.1 },
  dawn: { shot: 'drives', from: 0.2, to: 5.2 },
  naina: {
    returns: { place: 'quiet' },
    asks: { place: 'asks' },
    drives: { place: 'quiet' },
    backwards: { place: 'strays', left: 4.9, pace: -0.22 }, // metres a second: she steps forward, and it takes her back
    ticket: GIVING, chitthi: GIVING, photo: GIVING, chunri: GIVING, payal: GIVING,
    feet: { place: 'walksHome', left: 5.9 },
    door: { place: 'walksHome', left: 2.6, turns: 1.1, gone: { from: 5.9, to: 7.1 } }, // seconds
  },
  // in three jerks, see ending.js
  feet: { shot: 'payal', from: 1.7, to: 3 },
  back: { // what each thing gives her back
    eyes: { shot: 'ticket', from: GIVES.reaches, to: 2.4 },
    hair: { shot: 'chitthi', from: GIVES.reaches, to: 2.2 }, // it no longer hangs over her face
    face: { shot: 'photo', from: GIVES.reaches, to: 2.8 },
    dress: { shot: 'chunri', from: GIVES.reaches, to: 2.8 },
  },
};

export const PLOTS = { normal: NORMAL, secret: SECRET };
