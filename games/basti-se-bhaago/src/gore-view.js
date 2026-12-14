// The blood and broken glass the scares and crashes leave on the car (night only), drawn on the glass in front
// of the driver and on the driver's window:
//   windscreen - after her face on the windscreen: blood sprayed over the glass, running down, two hand prints
//   crack      - after the car hit her: the glass cracked from where she struck. It stays: the car is damaged
//   animal     - an animal run over: its blood thrown up over the glass
//   window     - after her at the driver's window: a bloody hand print dragged down the glass
// Blood fades after a while (the wipers); the crack does not. Each mark is a small pixel texture, made once
// with a fixed seed, nearest-filtered like the rest of the PS1 look.
import * as THREE from 'three';
import { seededRandom } from './random.js';
import { INTERIOR_LAYER, DRIVER_X, DOOR_X } from './cockpit.js';

const BLOOD_LASTS = 18; // seconds a blood mark stays on the glass (it hides some of the road: a cost, not a wall)
const BLOOD_FADE = 8; // seconds it takes to fade away at the end
const BLOOD = [96, 6, 4]; // dark red: self-lit on the glass, a brighter red glares on the dark night screen
const GLASS_CRACK = [190, 196, 200];
const PAINT_SIZE = [64, 44]; // the marks are painted in these units...
const DETAIL = 2; // ...on a texture this many times finer, so cracks and runs are thin lines, not blocks
// where the marks sit, in the car's space: the windscreen in front of the driver (sloped back 45°, like the
// pillars) and the driver's window on the right
const WINDSCREEN = { at: [DRIVER_X - 0.05, 1.2, -0.72], size: [1.1, 0.75], rotation: [Math.PI / 4, 0, 0] };
// a little behind her face (which is ahead, at z -0.25), so the hand print sits beside it, not over it
const WINDOW = { at: [DOOR_X - 0.04, 1.15, 0.12], size: [0.5, 0.34], rotation: [0, -Math.PI / 2, 0] };

/** Returns { group (add to the car's rig), splash(mark name), update(dt) }. */
export function createGoreView() {
  const group = new THREE.Group();
  const marks = {
    windscreen: createMark(WINDSCREEN, paintWindscreenBlood, { seed: 11, lift: 0.004, fades: true }),
    animal: createMark(WINDSCREEN, paintAnimalBlood, { seed: 12, lift: 0.008, fades: true }),
    crack: createMark(WINDSCREEN, paintCrack, { seed: 13, lift: 0, fades: false }),
    window: createMark(WINDOW, paintWindowBlood, { seed: 14, lift: 0, fades: true }),
  };
  for (const mark of Object.values(marks)) group.add(mark.mesh);

  function splash(name) {
    marks[name].left = marks[name].fades ? BLOOD_LASTS : Infinity;
  }

  function update(dt) {
    for (const mark of Object.values(marks)) {
      mark.left = Math.max(0, mark.left - dt);
      mark.mesh.visible = mark.left > 0;
      mark.mesh.material.opacity = Math.min(1, mark.left / BLOOD_FADE);
    }
  }

  return { group, splash, update };
}

// lift: metres off the glass towards the driver, so the marks on one pane do not flicker through each other.
// fades: blood (true) fades away; a crack (false) stays.
function createMark(pane, paint, { seed, lift, fades }) {
  const [width, height] = PAINT_SIZE.map((size) => size * DETAIL);
  const pixels = new Uint8Array(width * height * 4);
  paint(pixelPainter(pixels, width, height, DETAIL), seededRandom(seed));
  const texture = new THREE.DataTexture(pixels, width, height);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...pane.size), material);
  mesh.position.set(...pane.at);
  mesh.rotation.set(...pane.rotation, 'YXZ');
  mesh.translateZ(lift);
  mesh.layers.set(INTERIOR_LAYER);
  mesh.visible = false;
  return { mesh, left: 0, fades };
}

// --- painting the marks: x, y in pixels from the top left ---

function paintWindscreenBlood(paint, random) {
  for (let i = 0; i < 9; i++) {
    const x = 8 + random() * 48;
    const y = 4 + random() * 20;
    const size = 0.8 + random() * 2.2;
    paint.disc(x, y, size, BLOOD, 0.9);
    if (random() < 0.7) paint.drip(x, y + size, 4 + random() * 16, BLOOD, 0.85); // running down the glass
  }
  for (let i = 0; i < 60; i++) paint.disc(4 + random() * 56, 2 + random() * 34, 0.6, BLOOD, 0.8); // the spray
  paint.hand(12, 14, 1, BLOOD, 0.9);
  paint.hand(46, 12, 1, BLOOD, 0.9);
}

function paintAnimalBlood(paint, random) {
  const [x, y] = [18 + random() * 28, 30 + random() * 8]; // thrown up from the bonnet
  paint.disc(x, y, 4, BLOOD, 0.9);
  for (let i = 0; i < 40; i++) {
    const angle = -Math.PI * random(); // upwards
    const reach = 3 + random() * 22;
    paint.disc(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, 0.6 + random() * 1.4, BLOOD, 0.85);
  }
  for (let i = 0; i < 5; i++) paint.drip(x - 8 + random() * 16, y, 3 + random() * 6, BLOOD, 0.8);
}

function paintCrack(paint, random) {
  const [x, y] = [30, 18]; // where she struck, in front of the driver
  paint.disc(x, y, 2, GLASS_CRACK, 0.7);
  for (let i = 0; i < 9; i++) {
    let angle = (i / 9) * Math.PI * 2 + random() * 0.4;
    let [cx, cy] = [x, y];
    for (let step = 0; step < 8; step++) { // each crack runs out in short, bending pieces
      angle += (random() - 0.5) * 0.7;
      const length = 2 + random() * 4;
      paint.line(cx, cy, cx + Math.cos(angle) * length, cy + Math.sin(angle) * length, GLASS_CRACK, 0.75);
      cx += Math.cos(angle) * length;
      cy += Math.sin(angle) * length;
    }
  }
  for (let ring = 6; ring <= 12; ring += 6) { // the rings round the strike
    for (let a = 0; a < Math.PI * 2; a += 0.25) paint.disc(x + Math.cos(a) * ring, y + Math.sin(a) * ring * 0.8, 0.5, GLASS_CRACK, 0.5);
  }
  paint.disc(x, y, 3, BLOOD, 0.85); // and her blood where her head hit
  paint.drip(x, y + 3, 14, BLOOD, 0.85);
}

function paintWindowBlood(paint, random) {
  paint.hand(30, 10, 1.2, BLOOD, 0.9);
  for (let finger = 0; finger < 4; finger++) paint.drip(26 + finger * 3, 12, 26 + random() * 6, BLOOD, 0.75); // dragged down
  for (let i = 0; i < 20; i++) paint.disc(14 + random() * 36, 4 + random() * 20, 0.6, BLOOD, 0.8);
}

// x, y and sizes in paint units; a line is one texture pixel wide whatever the detail
function pixelPainter(pixels, width, height, detail) {
  function dot(x, y, colour, alpha) {
    const [px, py] = [Math.round(x * detail), height - 1 - Math.round(y * detail)]; // a texture's first row is its bottom
    if (px < 0 || py < 0 || px >= width || py >= height) return;
    const i = (py * width + px) * 4;
    pixels.set(colour, i);
    pixels[i + 3] = Math.max(pixels[i + 3], Math.round(alpha * 255));
  }
  function disc(x, y, radius, colour, alpha) {
    const step = 1 / detail;
    for (let dy = -radius; dy <= radius; dy += step) {
      for (let dx = -radius; dx <= radius; dx += step) if (dx * dx + dy * dy <= radius * radius + 0.25) dot(x + dx, y + dy, colour, alpha);
    }
  }
  function line(fromX, fromY, toX, toY, colour, alpha) {
    const steps = Math.ceil(Math.hypot(toX - fromX, toY - fromY) * detail) + 1;
    for (let i = 0; i <= steps; i++) dot(fromX + ((toX - fromX) * i) / steps, fromY + ((toY - fromY) * i) / steps, colour, alpha);
  }
  // a thin run of blood, a drop at its end
  function drip(x, y, length, colour, alpha) {
    line(x, y, x, y + length, colour, alpha);
    disc(x, y + length, 0.8, colour, alpha);
  }
  // a hand print: palm and four long fingers, about 9 by 12 pixels at scale 1
  function hand(x, y, scale, colour, alpha) {
    disc(x, y + 6 * scale, 3.5 * scale, colour, alpha);
    for (let finger = 0; finger < 4; finger++) {
      const fingerX = x + (finger - 1.5) * 2.2 * scale;
      line(fingerX, y + 4 * scale, fingerX + (finger - 1.5) * 0.6, y - (4 + (finger % 3)) * scale, colour, alpha);
    }
    line(x - 4 * scale, y + 7 * scale, x - 7 * scale, y + 3 * scale, colour, alpha); // the thumb
  }
  return { disc, line, drip, hand };
}
