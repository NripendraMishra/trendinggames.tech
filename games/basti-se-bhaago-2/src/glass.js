// What the scares leave on the car's glass, in the car's own space: blood thrown up by an animal, bloody hands dragged
// down, cracks. Blood runs and fades; a crack stays until the next try.
import * as THREE from 'three';
import { createRandom } from './random.js';

const PANES = {
  front: { size: [1.5, 0.81], at: [0, 1.2, -0.715], turn: [0.868, 0] }, // it leans back as the pillars do
  side: { size: [0.95, 0.62], at: [0.748, 1.2, 0.05], turn: [0, -Math.PI / 2] }, // the driver's window
};
const DRIVER = 0.733; // the driver's place across the front pane, 0 to 1
const KINDS = {
  blood: { pane: 'front', paint: paintBlood, lasts: 7 },
  hands: { pane: 'front', paint: paintHands, lasts: 9 },
  sideHands: { pane: 'side', paint: paintSideHands, lasts: 9 },
  dirt: { pane: 'front', paint: paintDirt, lasts: 5 },
  crack: { pane: 'front', paint: paintCrack, lasts: Infinity },
};
const RUNS_DOWN = 0.035; // share of the pane's height
const FADES_FOR = 2.5; // seconds

/** Returns { group, mark(kind), clear(), update(dt) }. */
export function createGlass() {
  const group = new THREE.Group();
  const marks = {};
  Object.entries(KINDS).forEach(([kind, { pane, paint }], i) => {
    const { size, at, turn } = PANES[pane];
    const pixels = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = pixels;
    canvas.height = Math.round((pixels * size[1]) / size[0]);
    paint(canvas.getContext('2d'), canvas.width, canvas.height, createRandom(31 + i));
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    mesh.position.set(...at);
    mesh.rotation.set(...turn, 0);
    mesh.renderOrder = 5 + i;
    mesh.visible = false;
    group.add(mesh);
    marks[kind] = { mesh, map, age: Infinity };
  });

  function mark(kind) {
    marks[kind].age = 0;
    marks[kind].mesh.visible = true;
  }

  function clear() {
    for (const one of Object.values(marks)) one.mesh.visible = false;
  }

  function update(dt) {
    for (const [kind, one] of Object.entries(marks)) {
      if (!one.mesh.visible) continue;
      one.age += dt;
      const { lasts } = KINDS[kind];
      one.mesh.material.opacity = Math.min(1, (lasts - one.age) / FADES_FOR);
      if (lasts !== Infinity) one.map.offset.y = RUNS_DOWN * (1 - Math.exp(-one.age / 2.5));
      if (one.age > lasts) one.mesh.visible = false;
    }
  }
  return { group, mark, clear, update };
}

const BLOOD = (alpha) => `rgba(${34 + Math.round(alpha * 14)},1,2,${alpha})`;

function drop(draw, x, y, r, alpha) {
  draw.fillStyle = BLOOD(alpha);
  draw.beginPath();
  draw.ellipse(x, y, r, r * 1.15, 0, 0, 7);
  draw.fill();
}

/** A trickle: wavers on its way down and ends in a drop. */
export function trickle(draw, random, x, y, length, wide) {
  for (let d = 0; d < length; d += 2) {
    x += (random() - 0.5) * 1.1;
    drop(draw, x, y + d, wide * (1 - 0.45 * (d / length)), 0.8);
  }
  drop(draw, x, y + length, wide * 1.25, 0.9);
}

function paintBlood(draw, w, h, random) {
  const [cx, cy] = [w * (DRIVER - 0.1), h * 0.78];
  for (let i = 0; i < 1100; i++) { // thrown up and out from where it hit
    const a = -Math.PI * random();
    const far = random() ** 1.6;
    const [x, y] = [cx + Math.cos(a) * far * w * 0.48, cy + Math.sin(a) * far * h * 0.85];
    drop(draw, x, y, 1.5 + (1 - far) * 20 * random() ** 3, 0.55 + 0.4 * random());
  }
  for (let i = 0; i < 11; i++) { // long splashes
    const a = -Math.PI * (0.08 + 0.84 * random());
    const reach = (0.35 + 0.6 * random()) * h;
    for (let d = 0; d < reach; d += 3) drop(draw, cx + Math.cos(a) * d * 1.3, cy + Math.sin(a) * d, (1 - d / reach) * (4 + random() * 5) + 1, 0.8);
  }
  for (let i = 0; i < 20; i++) trickle(draw, random, cx + (random() - 0.5) * w * 0.6, h * (0.15 + 0.4 * random()), h * (0.12 + 0.32 * random()), 2 + random() * 3);
}

/** A palm with five fingers, dragged down the glass. */
function hand(draw, random, x, y, size, sign) {
  const fingers = [[-0.42, -0.5, -0.5], [-0.2, -0.95, -0.12], [0.03, -1.05, 0.02], [0.25, -0.95, 0.14], [0.5, -0.7, 0.3]];
  const smear = (px, py, r, length) => {
    for (let d = 0; d < length; d += 2) drop(draw, px + (random() - 0.5) * r * 0.5, py + d, r * (0.92 - 0.4 * (d / length)) * (0.7 + 0.4 * random()), 0.22 * (1 - d / length) + 0.05);
  };
  drop(draw, x, y, size * 0.4, 0.75);
  smear(x, y, size * 0.4, size * 3.2);
  for (const [fx, fy, lean] of fingers) {
    for (let d = 0.35; d <= 1; d += 0.06) drop(draw, x + sign * size * (fx * d + lean * d * 0.2), y + size * fy * d, size * 0.105, 0.7);
    smear(x + sign * size * (fx + lean * 0.2), y + size * fy, size * 0.095, size * (1.6 + random()));
  }
}

function paintHands(draw, w, h, random) {
  hand(draw, random, w * (DRIVER - 0.17), h * 0.33, h * 0.15, 1);
  hand(draw, random, w * (DRIVER + 0.15), h * 0.28, h * 0.15, -1);
  for (let i = 0; i < 9; i++) trickle(draw, random, w * (DRIVER + (random() - 0.5) * 0.4), h * (0.35 + 0.2 * random()), h * 0.3 * random(), 2 + random() * 2);
}

function paintSideHands(draw, w, h, random) {
  hand(draw, random, w * 0.3, h * 0.34, h * 0.2, 1);
  hand(draw, random, w * 0.74, h * 0.3, h * 0.2, -1);
  for (let i = 0; i < 8; i++) trickle(draw, random, w * (0.2 + 0.6 * random()), h * (0.4 + 0.2 * random()), h * 0.3 * random(), 2 + random() * 2);
}

function paintDirt(draw, w, h, random) {
  for (let i = 0; i < 9; i++) {
    const [x, y, r] = [w * (0.3 + 0.65 * random()), h * (0.15 + 0.65 * random()), 12 + random() * 26];
    for (let k = 0; k < 40; k++) drop(draw, x + (random() - 0.5) * r * 2.4, y + (random() - 0.5) * r * 2, 1 + random() * r * 0.2, 0.5);
    trickle(draw, random, x, y, h * 0.12 * random(), 2);
  }
}

function paintCrack(draw, w, h, random) {
  const [cx, cy] = [w * (DRIVER - 0.12), h * 0.42];
  const rays = Array.from({ length: 17 }, (_, i) => ({ a: ((i + random() * 0.8) / 17) * 6.28, reach: h * (0.25 + 0.75 * random()), points: [] }));
  const line = (points, alpha, wide) => {
    draw.strokeStyle = `rgba(190,208,222,${alpha})`;
    draw.lineWidth = wide;
    draw.beginPath();
    points.forEach(([x, y], i) => (i ? draw.lineTo(x, y) : draw.moveTo(x, y)));
    draw.stroke();
  };
  for (const ray of rays) {
    let { a } = ray;
    for (let d = 0; d <= ray.reach; d += h * 0.045) {
      ray.points.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d]);
      a += (random() - 0.5) * 0.14;
    }
    line(ray.points, 0.5, 1.7);
  }
  for (const ring of [1, 2, 4, 6]) {
    rays.forEach((ray, i) => {
      const other = rays[(i + 1) % rays.length];
      if (ray.points[ring] && other.points[ring] && random() < 0.8) line([ray.points[ring], other.points[ring]], 0.38, 1.3);
    });
  }
  const snow = draw.createRadialGradient(cx, cy, 0, cx, cy, h * 0.08);
  snow.addColorStop(0, 'rgba(205,220,230,0.5)');
  snow.addColorStop(1, 'rgba(205,220,230,0)');
  draw.fillStyle = snow;
  draw.fillRect(0, 0, w, h);
}
