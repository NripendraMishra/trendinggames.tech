// The shamshaan's air: ash flakes falling and drifting round the car (both versions), and at night sparks
// rising from the pyres. The flakes live in a box that moves with the car: a flake that leaves the box
// comes back in on the far side, so a few hundred flakes fill the whole level.
import * as THREE from 'three';
import { seededRandom } from './random.js';

const ASH = {
  count: 700,
  halfWidth: 15, // metres round the car, both ways
  height: 8,
  fallSpeed: 0.35, // m/s
  wind: [0.6, 0.25], // m/s along x and z
  sway: 0.4, // m/s of side-to-side flutter
  pixelsAtOneMetre: 12, // a flake's size on the 240-line screen, 1 m from the eye
  fadeRate: 0.5, // per second: the ash thickens or clears over a few seconds at the level's edges
};
const SPARK = { perPyre: 5, riseSpeed: 0.9, height: 4, spread: 0.5, pixelsAtOneMetre: 4 };
const ASH_COLOUR = { day: '#8a8580', night: '#77726a' };
const SPARK_COLOUR = '#ff6a20';

/**
 * pyres: the pyres' poses (layout.js), for the sparks; none by day. Returns { group, update(dt, centre, isOn) }:
 * centre = the car's { x, z }; isOn = the car is in the shamshaan.
 */
export function createAsh(pyres, isNight) {
  const group = new THREE.Group();
  const random = seededRandom(919);
  const flakes = createPoints(ASH.count, isNight ? ASH_COLOUR.night : ASH_COLOUR.day, true);
  const flakePositions = flakes.geometry.attributes.position.array;
  for (let i = 0; i < ASH.count; i++) {
    flakePositions[i * 3] = (random() * 2 - 1) * ASH.halfWidth;
    flakePositions[i * 3 + 1] = random() * ASH.height;
    flakePositions[i * 3 + 2] = (random() * 2 - 1) * ASH.halfWidth;
  }
  group.add(flakes);
  const sparks = isNight && pyres.length ? createPoints(pyres.length * SPARK.perPyre, SPARK_COLOUR, false) : null;
  const sparkStarts = sparks ? sparkStartsAt(pyres, random) : [];
  if (sparks) group.add(sparks);
  let amount = 0;
  let time = 0;

  function update(dt, centre, isOn) {
    time += dt;
    amount += ((isOn ? 1 : 0) - amount) * Math.min(1, ASH.fadeRate * dt);
    flakes.visible = amount > 0.01;
    flakes.material.opacity = amount;
    setPointSize(flakes, ASH.pixelsAtOneMetre);
    if (flakes.visible) driftFlakes(flakePositions, dt, time, centre);
    flakes.geometry.attributes.position.needsUpdate = true;
    if (!sparks) return;
    setPointSize(sparks, SPARK.pixelsAtOneMetre);
    riseSparks(sparks.geometry.attributes.position.array, sparkStarts, time);
    sparks.geometry.attributes.position.needsUpdate = true;
  }

  return { group, update };
}

function createPoints(count, colour, isTransparent) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const material = new THREE.PointsMaterial({ color: colour, transparent: isTransparent, depthWrite: !isTransparent });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false; // the points move every frame: the bounding sphere is never right
  return points;
}

// Three sizes points by the canvas's height, but they are drawn into the 240-line picture
function setPointSize(points, pixelsAtOneMetre) {
  points.material.size = (2 * pixelsAtOneMetre) / window.innerHeight;
}

function driftFlakes(positions, dt, time, centre) {
  const width = ASH.halfWidth * 2;
  for (let i = 0; i < positions.length; i += 3) {
    const flutter = Math.sin(time * 1.3 + i * 0.79) * ASH.sway;
    positions[i] = wrap(positions[i] + (ASH.wind[0] + flutter) * dt, centre.x, width);
    positions[i + 1] = (positions[i + 1] - ASH.fallSpeed * dt + ASH.height) % ASH.height;
    positions[i + 2] = wrap(positions[i + 2] + ASH.wind[1] * dt, centre.z, width);
  }
}

// back into the box round the centre, on the far side
function wrap(value, centre, width) {
  const offset = value - centre + width / 2;
  return centre - width / 2 + (((offset % width) + width) % width);
}

// each spark's pyre (its flame's top) and its own start in the climb
function sparkStartsAt(pyres, random) {
  return pyres.flatMap((pyre) =>
    Array.from({ length: SPARK.perPyre }, () => ({
      x: pyre.x + (random() - 0.5) * SPARK.spread,
      y: pyre.y + 1.8 * pyre.scale,
      z: pyre.z + (random() - 0.5) * SPARK.spread,
      phase: random(),
    })),
  );
}

function riseSparks(positions, starts, time) {
  starts.forEach((start, i) => {
    const climb = ((time * SPARK.riseSpeed) / SPARK.height + start.phase) % 1;
    positions[i * 3] = start.x + Math.sin(time * 2 + start.phase * 9) * 0.3 * climb;
    positions[i * 3 + 1] = start.y + climb * SPARK.height;
    positions[i * 3 + 2] = start.z + Math.cos(time * 1.7 + start.phase * 7) * 0.3 * climb;
  });
}
