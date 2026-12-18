// The shape of the hillside along a road: the cut rock and the forest slope above it, or low woodland; the gorge below it.
// Where the road turns back on itself, the ground of one stretch must not run over another stretch: each stays on its
// own side of the line halfway between them, and the two meet there at one height. Plain logic, no Three.js scene code.
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';

// across the ground, column by column: [metres beyond the road's edge, metres up, how rough (metres)].
// They all have the same number of columns, so one can melt into the other.
const HILL = [
  [0, -0.02, 0], [0.5, -0.16, 0.02], [0.9, -0.1, 0.06], [1.2, 0.35, 0.2], [1.4, 1, 0.4], [1.6, 1.7, 0.55],
  [1.8, 2.5, 0.65], [2.1, 3.3, 0.7], [2.4, 4.2, 0.75], [2.9, 5.1, 0.75], [3.6, 5.9, 0.6], [4.6, 6.5, 0.45],
  [6.2, 7.4, 0.6], [8.4, 9, 0.8], [11.4, 11.6, 1], [14.9, 15, 1.3], [18.9, 19.5, 1.6], [23.4, 25, 2], [28.4, 32, 2], [38.4, 43, 2.5], [52.4, 54, 3],
];
const WOODLAND = [ // a knee-high bank that stops the car, then ground one can run on
  [0, -0.02, 0], [0.5, -0.14, 0.02], [0.9, -0.1, 0.03], [1.2, 0.1, 0.05], [1.4, 0.35, 0.08], [1.6, 0.55, 0.1],
  [1.8, 0.7, 0.1], [2.1, 0.8, 0.1], [2.4, 0.85, 0.1], [2.9, 0.9, 0.12], [3.6, 1, 0.15], [4.6, 1.1, 0.15],
  [6.2, 1.3, 0.2], [8.4, 1.7, 0.3], [11.4, 2.3, 0.4], [14.9, 3.2, 0.6], [18.9, 4.5, 0.8], [23.4, 6.5, 1.1], [28.4, 9, 1.4], [38.4, 15, 2], [52.4, 24, 2.5],
];
const TOWN = [ // level enough for houses, and the hill goes on behind them
  [0, -0.02, 0], [0.5, -0.05, 0.01], [0.9, -0.04, 0.01], [1.2, -0.02, 0.02], [1.4, 0, 0.02], [1.6, 0, 0.02],
  [1.8, 0, 0.02], [2.1, 0, 0.02], [2.4, 0, 0.02], [2.9, 0, 0.02], [3.6, 0, 0.02], [4.6, 0, 0.02],
  [6.2, 0, 0.03], [8.4, 0, 0.05], [11.4, 0.1, 0.1], [14.9, 0.3, 0.2], [18.9, 1.2, 0.5], [23.4, 3.5, 1], [28.4, 7, 1.4], [38.4, 14, 2], [52.4, 24, 2.5],
];
const GORGE = [
  [0, -0.02, 0], [0.6, -0.05, 0.03], [1.4, -0.08, 0.06], [1.9, -0.5, 0.25], [2.2, -1, 0.35], [2.6, -1.7, 0.5],
  [3.1, -2.6, 0.65], [3.6, -3.6, 0.8], [4.4, -5, 0.9], [5.2, -6.5, 1], [6.5, -8.7, 1.15], [7.9, -11, 1.3],
  [11.9, -17.5, 1.6], [14.5, -21.5, 1.8], [17.4, -26, 2], [21, -31, 2.2], [25.4, -37, 2.5], [31, -44.5, 2.8], [36.4, -52, 3], [44, -61, 3], [52.4, -72, 3],
];
const CHASM = [ // under a bridge
  ...GORGE.map(([beyond, up, rough]) => [beyond, up * 0.3 - 26, rough]),
];
export const COLUMNS = HILL.length;
export const CUT_COLUMNS = 12; // the first ones: bare rock. Beyond them, the forest slope
const FARTHEST = 60; // metres from the centre line: no ground reaches further
const OVERLAP = 0.4; // metres past the halfway line, so no crack shows
const MEETING_EVERY = 1; // metres of road
const EVENS_OUT = 8; // metres before a tunnel's mouth: inside, the rough rock would come through the walls
const RUN_OUT = 70; // metres: towards both ends of the road the hill comes down, or it would end in a straight cut

const noise = new ImprovedNoise();
const fbm = (x, y, z) => noise.noise(x, y, z) + noise.noise(x * 2.1, y * 2.1, z * 2.1) * 0.5 + noise.noise(x * 4.3, y * 4.3, z * 4.3) * 0.25;
const clamp = (x) => Math.min(1, Math.max(0, x));
const mix = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * others: roads that leave this one, or that it leaves (ways.js): they meet as two stretches of one road do, and between them rises a wedge of rock.
 * In all of these, side is -1 (left) or 1 (right), and beyond is metres past the road's edge.
 */
export function createGround(road, others = []) {
  const meetings = { [-1]: findMeetings(road, -1, others), 1: findMeetings(road, 1, others) };
  /** Where another road leaves this one: the ground on that side ends there all at once. */
  const seams = others.map(({ from }) => from).filter((from) => from > road.from);
  for (const side of [-1, 1]) levelMeetings(road, side, meetings);

  const meetingAt = (s, side) => {
    const list = meetings[side];
    const at = Math.min(list.length - 1.001, Math.max(0, (s - road.start) / MEETING_EVERY));
    const i = Math.floor(at);
    if (seams.includes(road.start + i + 1)) return list[i];
    return { room: mix(list[i].room, list[i + 1].room, at - i), lift: mix(list[i].lift, list[i + 1].lift, at - i) };
  };
  /** Metres of ground beyond the road's edge before another stretch's ground begins. */
  const roomAt = (s, side) => meetingAt(s, side).room - road.halfWidthAt(s);

  function shaped(s, side, beyond, up, ownRough) {
    const { room, lift } = meetingAt(s, side);
    const edge = road.halfWidthAt(s);
    const farthest = room - edge + OVERLAP;
    const rough = beyond > farthest ? roughOf(profileAt(road, s, side), farthest) : ownRough;
    const flat = road.at(s, side * (edge + Math.min(beyond, farthest)));
    const bump = fbm(flat.x * 0.22, up * 0.3, flat.z * 0.22) * rough;
    const out = Math.min(Math.max(Math.min(beyond, 0), beyond - bump), farthest); // pushed in and out of the hillside
    const at = road.at(s, side * (edge + out));
    const height = beyond > farthest ? heightOf(profileAt(road, s, side), farthest) : up;
    at.y += height + bump * 0.5 + lift * smoothstep(3.5, Math.max(farthest, 6), out);
    return at;
  }

  return {
    seams,
    roomAt,
    /** How far the road itself reaches to this side: to its edge, or to the middle between it and the road that leaves it there. */
    reachAt: (s, side) => Math.min(road.halfWidthAt(s), meetingAt(s, side).room),
    /** The ground across, before its roughness: [[metres beyond the edge, metres up, roughness], ...]. */
    profile: (s, side) => profileAt(road, s, side),
    /** Its height at a distance beyond the edge, over the road's. */
    heightAt: (s, side, beyond) => heightOf(profileAt(road, s, side), beyond),
    column(s, side, c) {
      const [beyond, up, rough] = columnAt(road, s, side, c);
      return shaped(s, side, c || road.bridgeAt(s) === 0 ? beyond : -road.halfWidthAt(s), up, rough); // under a bridge the two sides meet
    },
    /** The ground at any distance beyond the road's edge. */
    at(s, side, beyond) {
      const profile = profileAt(road, s, side);
      return shaped(s, side, beyond, heightOf(profile, beyond), roughOf(profile, beyond));
    },
  };
}

const profileAt = (road, s, side) => HILL.map((_, c) => columnAt(road, s, side, c));
function columnAt(road, s, side, c) {
  const hill = road.hillAt(s, side);
  const standing = smoothstep(0, RUN_OUT, Math.min(s - road.start, road.end - s));
  const [forest, town] = [road.forestAt(s), road.townAt(s)];
  const [beyond, up, rough] = HILL[c].map((value, k) => mix(mix(value, WOODLAND[c][k], forest), TOWN[c][k], town));
  const land = [mix(GORGE[c][0], beyond, hill), mix(GORGE[c][1], up * standing, hill), mix(GORGE[c][2], rough, hill) * (1 - smoothstep(-EVENS_OUT, 0, road.tunnelDepthAt(s)))];
  return land.map((value, k) => mix(value, CHASM[c][k], road.bridgeAt(s)));
}

const heightOf = (profile, beyond) => along(profile, beyond, 1);
const roughOf = (profile, beyond) => along(profile, beyond, 2);
function along(profile, beyond, k) {
  let i = 0;
  while (i < profile.length - 2 && profile[i + 1][0] < beyond) i++;
  const t = clamp((beyond - profile[i][0]) / (profile[i + 1][0] - profile[i][0]));
  return mix(profile[i][k], profile[i + 1][k], t);
}

/**
 * For each metre of road: how far out (room) the halfway line to the nearest other piece of road is, and the place s
 * of that piece, on its own road (partner: { road, s }). A circle that touches the road here and passes through the other place has its middle there.
 */
function findMeetings(road, side, others) {
  const placesOf = (one, from) => Array.from({ length: Math.round((one.end - from) / MEETING_EVERY) + 1 }, (_, i) => ({ road: one, s: from + i * MEETING_EVERY, at: one.at(from + i * MEETING_EVERY) }));
  const own = placesOf(road, road.start);
  const elsewhere = others.map((other) => placesOf(other, other.from));
  return own.map(({ s, at: here }) => {
    const out = { x: Math.cos(here.heading) * side, z: -Math.sin(here.heading) * side };
    const meeting = { room: FARTHEST, partner: null, lift: 0 };
    // a road that leaves this one further on has no say yet
    const places = [own, ...elsewhere.filter(([first]) => s >= first.s)].flat();
    for (const there of places) {
      if (there.road === road && Math.abs(there.s - s) < 3) continue; // too near for a steady answer
      const [dx, dz] = [there.at.x - here.x, there.at.z - here.z];
      const outward = dx * out.x + dz * out.z;
      if (outward <= 0) continue;
      const radius = (dx * dx + dz * dz) / (2 * outward);
      if (radius >= meeting.room) continue;
      meeting.room = radius;
      meeting.partner = there;
    }
    return meeting;
  });
}

/** Sets lift: what brings each piece of ground to the height it shares with its partner's. */
function levelMeetings(road, side, meetings) {
  const placeOf = (i) => road.start + i * MEETING_EVERY;
  const heightAt = (one, s, towards, room) => one.at(s).y + heightOf(profileAt(one, s, towards), room - one.halfWidthAt(s));
  const list = meetings[side];
  const lifts = list.map(({ room, partner }, i) => {
    if (partner === null) return 0;
    const [here, there] = [road.at(placeOf(i)), partner.at];
    const isOnItsRight = (here.x - there.x) * Math.cos(there.heading) - (here.z - there.z) * Math.sin(there.heading) > 0;
    return (heightAt(partner.road, partner.s, isOnItsRight ? 1 : -1, room) - heightAt(road, placeOf(i), side, room)) / 2;
  });
  const reach = 4; // metres: evens out the jump where the nearest other piece changes
  list.forEach((meeting, i) => {
    const near = lifts.slice(Math.max(0, i - reach), i + reach + 1);
    meeting.lift = near.reduce((sum, lift) => sum + lift, 0) / near.length;
  });
}
