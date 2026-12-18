// Who speaks now. One voice at a time: a line waits until the one before it is over, and it stays on the screen until it has
// been spoken, however fast the car goes. In one try no line comes twice. Plain logic, no Three.js, DOM or sound.
const WAITS = 4; // seconds: a line that had to wait longer no longer fits what is going on

/** voice: { lengthOf(line) (seconds), speak(line, from (seconds into it)), stop() }. Returns { step(dt, wanted), pause(), reset(), line(), isSpeaking() }. */
export function createTalk(voice) {
  let line = null; // the last one spoken
  let age = 0;
  let wanted = null;
  let isHeld = false;
  let waiting = []; // [{ line, since (seconds) }]
  const said = new Set();

  const isSpeaking = () => !!line && age < voice.lengthOf(line);

  /** now: the line that belongs to this moment, or null. */
  function step(dt, now) {
    if (isHeld && isSpeaking()) voice.speak(line, age);
    isHeld = false;
    age += dt;
    for (const one of waiting) one.since += dt;
    waiting = waiting.filter(({ since }) => since < WAITS);
    wanted = now;
    if (now && !said.has(now)) {
      said.add(now);
      waiting.push({ line: now, since: 0 });
    }
    if (isSpeaking() || !waiting.length) return;
    line = waiting.shift().line;
    age = 0;
    voice.speak(line, 0);
  }

  /** The game stands still: the voice goes on from here with the next step. */
  function pause() {
    if (!isHeld && isSpeaking()) voice.stop();
    isHeld = true;
  }

  /** A new try, or the drive is over. */
  function reset() {
    if (isSpeaking()) voice.stop();
    line = wanted = null;
    waiting = [];
    said.clear();
  }

  /** What is on the screen: what is being said, and after that as long as it belongs there. */
  const shown = () => (isSpeaking() || line === wanted ? line : null);

  return { step, pause, reset, line: shown, isSpeaking };
}
