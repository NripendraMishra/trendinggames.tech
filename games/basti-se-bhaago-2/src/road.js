// A ghat road worked out from its course (see courses/): the centre line, slopes, width, banking, and on which side the
// hill and the gorge lie. Plain logic, no Three.js.
// Distance s in metres along the road (s = 0 is where the ride starts). Offsets are metres to the right of the centre
// line. Heading 0 = towards -z; a positive heading turns left (as in the first game).

export const HALF_WIDTH = 3.6;
export const LANE = -1.7; // the car keeps left (India): offset from the centre line
const BEHIND = 90; // metres of straight road behind the start, for the mirror
const STEP = 0.5;
const SEARCH = 8; // metres either side, when looking for a place near a known one
// metres over which one section's value melts into the next one's
const EASE = { bend: 14, slope: 36, sides: 34, bridge: 4 };
const WIDEN = { from: 1 / 34, full: 1 / 18, by: 1.2 }; // sharp bends are built wider (curvature, curvature, metres)
const BANK = { perCurvature: 1.3, most: 0.075 }; // the road leans into a bend: slope across

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/**
 * course: [{ length, turn (degrees, + left), rise (%), gorge: 'left' | 'right' | 'both' | 'none', edge, forest, tunnel, bridge, town }]. town: level ground on both sides, with houses. forest: where there is a hill, low woodland instead of cut rock. tunnel: the road runs through the hill.
 * from: where this road itself begins; what lies before belongs to the one it leaves (ways.js). breaksAt: where its bridge has come down.
 */
export function createRoad(course, { from = -BEHIND, breaksAt = Infinity } = {}) {
  const start = -BEHIND;
  const end = course.reduce((sum, section) => sum + section.length, 0);
  const count = Math.round((end - start) / STEP) + 1;
  const sectionOf = sectionFinder(course);
  const sample = (valueOf, ease) => {
    const sharp = Float64Array.from({ length: count }, (_, i) => valueOf(sectionOf(start + i * STEP), start + i * STEP));
    return smooth(smooth(sharp, ease), ease); // twice: the change itself starts and ends gently
  };
  const curvature = sample((section, s) => (s < 0 ? 0 : (section.turn * Math.PI) / 180 / section.length), EASE.bend / 2);
  const slope = sample((section) => section.rise / 100, EASE.slope / 2);
  const hillLeft = sample((section) => (isGorge(section, 'left') ? 0 : 1), EASE.sides / 2);
  const hillRight = sample((section) => (isGorge(section, 'right') ? 0 : 1), EASE.sides / 2);
  const forest = sample((section) => (section.forest ? 1 : 0), EASE.sides / 2);
  const town = sample((section) => (section.town ? 1 : 0), EASE.sides / 2);
  const overBridge = sample((section) => (section.bridge ? 1 : 0), EASE.bridge / 2);
  const line = centreLine(curvature, slope, start);
  const tunnels = findSpans(course, 'tunnel');

  const valueAt = (list, s) => {
    const at = clamp((s - start) / STEP, 0, count - 1.001);
    const i = Math.floor(at);
    return list[i] + (list[i + 1] - list[i]) * (at - i);
  };
  const halfWidthAt = (s) => HALF_WIDTH + WIDEN.by * clamp((Math.abs(valueAt(curvature, s)) - WIDEN.from) / (WIDEN.full - WIDEN.from), 0, 1);
  const bankAt = (s) => clamp(valueAt(curvature, s) * BANK.perCurvature, -BANK.most, BANK.most);

  return {
    start,
    from,
    end,
    breaksAt,
    halfWidthAt,
    /** + = the road's right side is the higher one. */
    bankAt,
    curvatureAt: (s) => valueAt(curvature, s),
    slopeAt: (s) => valueAt(slope, s),
    /** side: -1 left, 1 right. 1 = the hill rises there, 0 = the gorge falls away. */
    hillAt: (s, side) => valueAt(side < 0 ? hillLeft : hillRight, s),
    /** 1 = the hill is low woodland, 0 = cut rock. */
    forestAt: (s) => valueAt(forest, s),
    /** 1 = in the town. */
    townAt: (s) => valueAt(town, s),
    /** [{ from, to }]: metres along. */
    tunnels,
    /** The same, of its bridges. */
    bridges: findSpans(course, 'bridge'),
    /** 1 = on a bridge, with nothing but a gorge below; between its ends and 0 the ground falls away. */
    bridgeAt: (s) => valueAt(overBridge, s),
    /** Metres to the nearest tunnel mouth: above 0 inside, below 0 outside (-Infinity: there is no tunnel). */
    tunnelDepthAt: (s) => Math.max(...tunnels.map(({ from, to }) => Math.min(s - from, to - s))),
    /** What stands at the gorge's edge: 'parapet', 'barrier', 'bridge' or 'open' (nothing). */
    edgeAt: (s) => sectionOf(s).edge,
    /** The place at distance s: { x, y, z, heading }. */
    at(s, offset = 0) {
      const heading = valueAt(line.heading, s);
      const reach = halfWidthAt(s);
      return {
        x: valueAt(line.x, s) + Math.cos(heading) * offset,
        y: valueAt(line.y, s) + bankAt(s) * clamp(offset, -reach, reach),
        z: valueAt(line.z, s) - Math.sin(heading) * offset,
        heading,
      };
    },
    /**
     * The place on the road nearest to a point: { s, offset }. near: the s it was at a moment ago, and only the road
     * around that is searched (in a hairpin the other arm may be nearer); without it, the whole road.
     */
    locate(x, z, near) {
      const [first, last] = near === undefined ? [0, count - 1] : [near - SEARCH, near + SEARCH].map((s) => clamp(Math.round((s - start) / STEP), 0, count - 1));
      let best = first;
      let least = Infinity;
      for (let i = first; i <= last; i++) {
        const distance = (line.x[i] - x) ** 2 + (line.z[i] - z) ** 2;
        if (distance < least) [least, best] = [distance, i];
      }
      const [dx, dz, heading] = [x - line.x[best], z - line.z[best], line.heading[best]];
      const offset = dx * Math.cos(heading) - dz * Math.sin(heading);
      const ahead = -dx * Math.sin(heading) - dz * Math.cos(heading);
      // out on the inside of a bend, a step sideways covers more road than it does on the centre line
      const s = start + best * STEP + ahead / Math.max(0.3, 1 + offset * curvature[best]);
      return { s: clamp(s, start, end), offset };
    },
  };
}

function sectionFinder(course) {
  let from = 0;
  const ends = course.map((section) => (from += section.length));
  return (s) => course[ends.findIndex((sectionEnd) => s < sectionEnd)] ?? course.at(-1);
}

const isGorge = ({ gorge }, side) => gorge === side || gorge === 'both';

/** kind: 'tunnel' or 'bridge'. Sections of it that follow each other make one. */
function findSpans(course, kind) {
  const spans = [];
  let at = 0;
  for (const section of course) {
    const { length } = section;
    if (section[kind] && spans.at(-1)?.to === at) spans.at(-1).to += length;
    else if (section[kind]) spans.push({ from: at, to: at + length });
    at += length;
  }
  return spans;
}

/** A moving average over the given metres. */
function smooth(list, metres) {
  const reach = Math.round(metres / STEP / 2);
  return list.map((_, i) => {
    let sum = 0;
    for (let k = i - reach; k <= i + reach; k++) sum += list[clamp(k, 0, list.length - 1)];
    return sum / (2 * reach + 1);
  });
}

function centreLine(curvature, slope, start) {
  const [x, y, z, heading] = [0, 1, 2, 3].map(() => new Float64Array(curvature.length));
  z[0] = -start; // straight back along +z, so s = 0 is the origin
  for (let i = 1; i < curvature.length; i++) {
    heading[i] = heading[i - 1] + curvature[i - 1] * STEP;
    x[i] = x[i - 1] - Math.sin(heading[i]) * STEP;
    z[i] = z[i - 1] - Math.cos(heading[i]) * STEP;
    y[i] = y[i - 1] + slope[i] * STEP;
  }
  const yAtOrigin = y[Math.round(-start / STEP)];
  return { x, y: y.map((value) => value - yAtOrigin), z, heading };
}
