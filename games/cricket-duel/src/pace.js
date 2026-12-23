// How long things are shown, in seconds: the page shows them, and the room waits for them. No drawing here.
export const RUN_UP = 1.5; // of the run before the release
export const REPLAY_AFTER = 1.2; // from the pads to the replay of a leg before
const REPLAY = 3;
const LONG_ENOUGH = 1.9; // at least from knowing what a ball counts for to the next one
export const OVER_TOLD = 2.6; // for the batter to look at a new bowler and field

/** The second after the release at which nothing more is shown of a ball. */
export const restsAt = ({ endsAt, knownAt, decision }) => Math.max(endsAt, knownAt + LONG_ENOUGH) + (decision.out === 'lbw' ? REPLAY : 0);
