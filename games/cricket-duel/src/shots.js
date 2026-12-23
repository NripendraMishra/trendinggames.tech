// The shots a batter can pick, the balls each is meant for and where it sends the ball. No drawing here.
// angle: degrees from straight, off side negative; speed: metres a second off the bat; lift: degrees up, 0 = along the ground.
// perfectLift: a perfect one may also go up, for six.
const NOT_SHORT = ['yorker', 'full', 'good'];
const DRIVEN = ['full', 'good'];

export const SHOTS = [
  { side: 'off', name: 'Defence', move: 'Defence', lengths: [...NOT_SHORT, 'short'], lines: ['off', 'middle'], angle: -12, speed: 3.6 },
  { side: 'off', name: 'Drive', move: 'DriveOff', lengths: DRIVEN, lines: ['outside', 'off'], angle: -37, speed: 31 },
  { side: 'off', name: 'Cut', move: 'Cut', lengths: ['short'], lines: ['outside'], angle: -84, speed: 31 },
  { side: 'off', name: 'Loft', move: 'LoftOff', lengths: DRIVEN, lines: ['outside', 'off'], angle: -24, speed: 27.6, lift: 41 },
  { side: 'leg', name: 'Defence', move: 'Defence', lengths: [...NOT_SHORT, 'short'], lines: ['middle', 'leg'], angle: 10, speed: 3.6 },
  { side: 'leg', name: 'Drive', move: 'DriveLeg', lengths: DRIVEN, lines: ['middle', 'leg'], angle: 24, speed: 30 },
  { side: 'leg', name: 'Pull', move: 'Pull', lengths: ['short'], lines: ['off', 'middle', 'leg'], angle: 62, speed: 30, perfectLift: 33 },
  { side: 'leg', name: 'Sweep', move: 'Sweep', lengths: DRIVEN, lines: ['middle', 'leg'], onlySpin: true, angle: 84, speed: 27 },
  { side: 'leg', name: 'Loft', move: 'LoftLeg', lengths: DRIVEN, lines: ['middle', 'leg'], angle: 27, speed: 27.6, lift: 41 },
];
export const FEET = ['front', 'back'];

export const shotsOf = (side) => SHOTS.filter((shot) => shot.side === side);

const LIKE_IT = { Cut: 'Pull', Pull: 'Cut' }; // both for short balls, off the back foot
/** The same shot to this side, or the one most like it. */
export function shotTowards(side, { name }) {
  const named = (wanted) => shotsOf(side).find((shot) => shot.name === wanted);
  return named(name) ?? named(LIKE_IT[name]) ?? named('Drive');
}

/** The foot for a batter who only picks a side: the one the shot is made for. The length of the ball matters only if the shot suits it, so
 *  that a wrong shot stays wrong. */
export function usualFoot(shot, length) {
  const meantFor = shot.lengths.includes(length) ? length : shot.lengths[0];
  return meantFor === 'short' ? 'back' : 'front';
}

/** The name of the move in player.glb (art/shots.py). */
export const moveOf = (shot, foot) => (foot === 'front' ? 'Front' : 'Back') + shot.move;
