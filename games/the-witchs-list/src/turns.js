// Work that would hold up the picture, done in small portions between the frames. Plain logic, no picture.

/** Returns { inTurn(work): a promise of what work() returns, step(most) }. step does what waits, one after the other, until so many milliseconds are over. */
export function createTurns(now = () => performance.now()) {
  const waiting = [];

  function inTurn(work) {
    return new Promise((resolve, reject) => {
      waiting.push(() => {
        try {
          resolve(work());
        } catch (error) { reject(error); }
      });
    });
  }

  function step(most) {
    const start = now();
    while (waiting.length && now() - start < most) waiting.shift()();
  }

  return { inTurn, step };
}
