// The five ready-made fields: where the nine fielders stand, besides the wicketkeeper and the bowler. No drawing here.
// Places are [x, z] in metres (field.js): off side -x, bowler's end +z.
import { FAR_CREASE } from './field.js';

const PLACES = {
  slip: [-1.8, -11.4], secondSlip: [-3.4, -11], gully: [-7.4, -8], point: [-22, 0.5], cover: [-20.5, 13], extraCover: [-16, 21], midOff: [-9, 27],
  midOn: [9.5, 25], midwicket: [21, 11], squareLeg: [21, -1.5], shortFineLeg: [14, -16],
  thirdMan: [-28, -44], deepCover: [-52, 30], longOff: [-22, 62], longOn: [22, 62], deepMidwicket: [48, 38], deepSquareLeg: [56, -4],
};
export const FIELDS = {
  attacking: { name: 'Attacking', hint: 'More catches, open boundaries', places: ['slip', 'secondSlip', 'gully', 'point', 'cover', 'midOff', 'midOn', 'midwicket', 'squareLeg'] },
  balanced: { name: 'Balanced', hint: 'A bit of everything', places: ['slip', 'point', 'cover', 'midOff', 'midOn', 'midwicket', 'thirdMan', 'deepCover', 'deepSquareLeg'] },
  defensive: { name: 'Defensive', hint: 'Few fours, easy singles', places: ['point', 'cover', 'midwicket', 'shortFineLeg', 'deepCover', 'longOff', 'longOn', 'deepMidwicket', 'deepSquareLeg'] },
  offSide: { name: 'Off side heavy', hint: 'For balls outside off', places: ['slip', 'point', 'cover', 'extraCover', 'midOff', 'midOn', 'deepCover', 'longOff', 'deepSquareLeg'] },
  legSide: { name: 'On side heavy', hint: 'For balls at the legs', places: ['point', 'cover', 'midOff', 'squareLeg', 'midwicket', 'midOn', 'deepCover', 'deepMidwicket', 'deepSquareLeg'] },
};
export const KEEPER = 9; // his place in the list of fielders; the bowler comes after him
export const BOWLER = 10;
const FOLLOW_THROUGH = 1.35; // seconds after the release at which the bowler can field
const BEHIND = { slip: true, secondSlip: true, gully: true };
const SPIN_CLOSER = 0.8; // those behind the wicket stand nearer for spin

/** All eleven for a ball: { x, z, name, free: the second after the release from which he can move }. */
export function fieldersFor(field, { isSpin = false }) {
  const near = isSpin ? SPIN_CLOSER : 1;
  return [
    ...FIELDS[field].places.map((name) => ({ name, x: PLACES[name][0] * (BEHIND[name] ? near : 1), z: PLACES[name][1] * (BEHIND[name] ? near : 1), free: 0 })),
    { name: 'keeper', x: -0.25, z: -10.8 * near, free: 0 },
    { name: 'bowler', x: -0.55, z: FAR_CREASE - (isSpin ? 1.1 : 2.95), free: FOLLOW_THROUGH },
  ];
}

export const PLACE_NAMES = {
  slip: 'first slip', secondSlip: 'second slip', gully: 'gully', point: 'point', cover: 'cover', extraCover: 'extra cover', midOff: 'mid-off', midOn: 'mid-on',
  midwicket: 'midwicket', squareLeg: 'square leg', shortFineLeg: 'short fine leg', thirdMan: 'third man', deepCover: 'deep cover', longOff: 'long-off', longOn: 'long-on',
  deepMidwicket: 'deep midwicket', deepSquareLeg: 'deep square leg', keeper: 'the wicketkeeper', bowler: 'the bowler',
};
