// The game's sounds: which there are, how loud each is, and playing them. The files are made by art/sounds.py.
// from: 'middle' - what happens on the pitch. The player can set how loud each of the three parts is.
//       'umpire'
//       'crowd'  - one at a time: a new one takes over from the one before
// Which is heard when is in heard.js.
const SOUNDS = {
  'bat-hard': { loudness: 0.9, from: 'middle' },
  'bat-soft': { loudness: 0.65, from: 'middle' },
  edge: { loudness: 1, from: 'middle' },
  bounce: { loudness: 0.7, from: 'middle' },
  pads: { loudness: 0.65, from: 'middle' },
  catch: { loudness: 0.9, from: 'middle' },
  stumps: { loudness: 0.8, from: 'middle' },
  appeal: { loudness: 0.6, from: 'middle' },
  out: { loudness: 0.65, from: 'umpire' },
  'no-ball': { loudness: 0.65, from: 'umpire' },
  wide: { loudness: 0.65, from: 'umpire' },
  four: { loudness: 0.5, from: 'crowd' },
  six: { loudness: 0.7, from: 'crowd' },
  wicket: { loudness: 0.65, from: 'crowd' },
  ohhh: { loudness: 0.5, from: 'crowd' },
  applause: { loudness: 0.35, from: 'crowd' },
  win: { loudness: 0.7, from: 'crowd' },
};
const MURMUR = { name: 'murmur', loudness: 0.45, spare: 0.2 }; // spare: seconds repeated at either end of the file (SPARE in art/sounds.py)
export const PARTS = ['middle', 'umpire', 'crowd'];
const LET_GO = 0.25; // seconds in which a crowd sound makes room for the next

/** Nothing is heard before wake(), which has to be called from a click or a key press: browsers allow no sound before one. */
export function createSounds() {
  const buffers = new Map();
  const context = new AudioContext();
  const output = context.createGain();
  const limiter = context.createDynamicsCompressor(); // a bat, a roar and the umpire at once stay clean
  Object.entries({ threshold: -8, knee: 6, ratio: 12, attack: 0.002, release: 0.2 }).forEach(([name, value]) => { limiter[name].value = value; });
  output.connect(limiter).connect(context.destination);
  const parts = Object.fromEntries(PARTS.map((part) => [part, context.createGain()]));
  for (const part of Object.values(parts)) part.connect(output);
  let crowd = null; // { source, gain }, the one that is heard
  let isAwake = false; // whether the player has touched anything yet

  Object.keys(SOUNDS).forEach(load);
  load(MURMUR.name).then(startMurmur);

  async function load(name) {
    try {
      const answer = await fetch(`sounds/${name}.mp3`);
      if (!answer.ok) throw new Error(`${answer.status}`);
      buffers.set(name, await context.decodeAudioData(await answer.arrayBuffer()));
    } catch (error) {
      console.warn(`Sound ${name} is missing: ${error.message}`); // the game is played without it
    }
  }

  function start(name, loudness, from) {
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffers.get(name);
    gain.gain.value = loudness;
    source.connect(gain).connect(parts[from]);
    source.start();
    return { source, gain };
  }

  /** All the time, under everything else. */
  function startMurmur() {
    if (!buffers.has(MURMUR.name)) return;
    const { source } = start(MURMUR.name, MURMUR.loudness, 'crowd');
    Object.assign(source, { loop: true, loopStart: MURMUR.spare, loopEnd: source.buffer.duration - MURMUR.spare });
  }

  /** Squared, because the ear hears it so: at 50 percent it sounds about half as loud. */
  function turn({ gain }, percent) {
    const loudness = (percent / 100) ** 2;
    if (context.state === 'running') gain.setTargetAtTime(loudness, context.currentTime, 0.03); // no click
    else gain.value = loudness;
  }

  function letGo({ source, gain }) {
    gain.gain.setTargetAtTime(0, context.currentTime, LET_GO / 3);
    source.stop(context.currentTime + LET_GO * 2);
  }

  return {
    wake() {
      isAwake = true;
      if (context.state !== 'running') context.resume();
    },
    /** Quiet while the page is out of sight. */
    rest(isHidden) {
      if (isHidden) context.suspend();
      else if (isAwake) context.resume();
    },
    /** loudness: times its usual one. */
    play(name, loudness = 1) {
      if (context.state !== 'running' || !buffers.has(name)) return; // while it sleeps they would pile up and all be heard at once
      const { loudness: usual, from } = SOUNDS[name];
      if (from === 'crowd' && crowd) letGo(crowd);
      const playing = start(name, usual * loudness, from);
      if (from === 'crowd') crowd = playing;
    },
    /** all: percent for everything; the others for one part each. */
    setVolume({ all, ...each }) {
      turn(output, all);
      for (const part of PARTS) turn(parts[part], each[part]);
    },
  };
}
