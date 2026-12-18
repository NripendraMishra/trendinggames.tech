// The recorded sounds: which there are, how each is played, and loading them. They are made by art/sounds.py.
// loudness: times the recording's own.
// part: 'scare'   - as loud as it gets. It cuts off whatever was leading up to it
//       'lead'    - builds up to a scare, and stops dead when that comes
//       'voice'   - Naina, somewhere near
//       'animal'
export const RECORDINGS = {
  'scream-window': { loudness: 1.9, part: 'scare' },
  'scream-ahead': { loudness: 1.8, part: 'scare' },
  'scream-glass': { loudness: 1.7, part: 'scare' },
  'scream-caught': { loudness: 1.8, part: 'scare' },
  dogs: { loudness: 1.1, part: 'animal' },
  bell: { loudness: 1.1, part: 'lead' },
  'false-alarm': { loudness: 0.7, part: 'lead' },
  cry: { loudness: 1.3, part: 'lead' },
  knock: { loudness: 1.5, part: 'lead' },
  'drawn-in': { loudness: 1.4, part: 'lead' },
  'drawn-in-dark': { loudness: 1.4, part: 'lead' },
  'laugh-far': { loudness: 1.3, part: 'voice' },
  giggle: { loudness: 1, part: 'voice' },
  whispers: { loudness: 1.8, part: 'voice' },
  'breath-left': { loudness: 0.9, part: 'voice' },
  'breath-right': { loudness: 0.9, part: 'voice' },
};

/** names: of the files. Puts each into the Map loaded: name -> AudioBuffer. One that fails to load is left out, with a warning: the game is played without it. */
export async function loadRecordings(names, urlOf, loaded) {
  const decoder = new OfflineAudioContext(2, 1, 44100); // needs no key press, unlike the context that plays them
  await Promise.all(names.map(load));

  async function load(name) {
    try {
      const response = await fetch(urlOf(name));
      if (!response.ok) throw new Error(`${response.status}`);
      loaded.set(name, await decoder.decodeAudioData(await response.arrayBuffer()));
    } catch (error) {
      console.warn(`Sound ${name} is missing: ${error.message}`);
    }
  }
}
