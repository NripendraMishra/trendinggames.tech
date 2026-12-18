// What flies up beside the car: sparks where it scrapes along rock or steel, grit out of a heap of gravel. The run's events
// say when (brakes.js).
import * as THREE from 'three';

const COUNT = 320;
const GRAVITY = 9;
const UNLIT = new THREE.Color(0, 0, 0);
// how many at once, how they fly off (m/s: along with the car as a share of its speed, outwards, up), how long they last, how long a streak each draws (seconds of its flight)
const KINDS = {
  scrapes: { count: 70, along: 0.35, aside: 2.2, up: 4.6, lasts: 0.5, streak: 0.03, colour: new THREE.Color(5, 1.7, 0.3), at: [1, 0.95, -2.1] },
  ploughs: { count: 20, along: 0.8, aside: 1.6, up: 4, lasts: 0.8, streak: 0.008, colour: new THREE.Color(0.2, 0.17, 0.13), at: [0.8, 0.25, -2] },
};

/** Returns { lines, update(dt, events, carGroup, car) }. lines belong into the scene, not into the car: they stay behind. */
export function createSparks() {
  const geometry = new THREE.BufferGeometry();
  const [places, colours] = [0, 1].map(() => new THREE.BufferAttribute(new Float32Array(COUNT * 2 * 3), 3));
  geometry.setAttribute('position', places);
  geometry.setAttribute('color', colours);
  const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  lines.frustumCulled = false;
  const list = Array.from({ length: COUNT }, () => ({ at: new THREE.Vector3(), way: new THREE.Vector3(), left: 0, lasts: 1, streak: 0, colour: null }));
  let next = 0;

  function burst({ count, along, aside, up, lasts, streak, colour, at }, side, carGroup, speed) {
    const any = () => Math.random() * 2 - 1;
    for (let i = 0; i < count; i++) {
      const one = list[next++ % COUNT];
      one.at.set(side * at[0], at[1] + any() * 0.3 - 1, at[2] + any() * 0.9).applyMatrix4(carGroup.matrixWorld);
      one.way.set(side * -aside * Math.random(), up * (0.3 + Math.random()), -speed * (along + any() * 0.2)).transformDirection(carGroup.matrixWorld)
        .multiplyScalar(Math.hypot(aside, up, speed * along));
      one.left = one.lasts = lasts * (0.5 + Math.random());
      one.streak = streak;
      one.colour = colour;
    }
  }

  function update(dt, events, carGroup, car) {
    for (const { name, pan } of events) if (dt && KINDS[name]) burst(KINDS[name], Math.sign(pan), carGroup, car.speed);
    let isAny = false;
    list.forEach((one, i) => {
      one.left = Math.max(0, one.left - dt);
      isAny ||= one.left > 0;
      one.way.y -= GRAVITY * dt;
      one.at.addScaledVector(one.way, dt);
      const { at, way, streak } = one;
      places.setXYZ(i * 2, at.x, at.y, at.z);
      places.setXYZ(i * 2 + 1, at.x - way.x * streak, at.y - way.y * streak, at.z - way.z * streak);
      const strength = one.left / one.lasts;
      const { r, g, b } = one.colour ?? UNLIT;
      colours.setXYZ(i * 2, r * strength, g * strength, b * strength);
      colours.setXYZ(i * 2 + 1, 0, 0, 0); // the tail fades out
    });
    lines.visible = isAny;
    places.needsUpdate = colours.needsUpdate = isAny;
  }
  return { lines, update };
}
