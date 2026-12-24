// With every mistake the house grows colder. It does so while the answer is shown, never in the dark: whoever looks for
// what has changed sees the room in the same light before and after. Plain logic, no picture.
const AFTER = [0, 0.5, 0.85, 1]; // the cold after so many mistakes
const SPEED = 0.25; // a second: the largest step takes 2 seconds, and an answer after a mistake is shown for 3.4

/** Returns { share (0 as ever, 1 coldest), step(dt, mistakes) }. */
export function createChill() {
  const chill = { share: 0, step };

  function step(dt, mistakes) {
    chill.share = Math.min(chill.share + SPEED * dt, AFTER[mistakes]);
  }

  return chill;
}
