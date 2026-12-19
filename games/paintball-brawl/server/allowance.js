// How many messages a page may send: a real one needs about 31 a second, and after a hole in the line a whole bunch
// comes at once. Saved up to SAVED, refilled with REFILL a second; whoever uses it up is flooding the server.
const REFILL = 100;
const SAVED = 400;

/** now: milliseconds. */
export const createAllowance = (now) => ({ left: SAVED, at: now });

/** Takes one message off. */
export function isAllowed(allowance, now) {
  allowance.left = Math.min(SAVED, allowance.left + ((now - allowance.at) / 1000) * REFILL) - 1;
  allowance.at = now;
  return allowance.left >= 0;
}
