// The pictures of the papers, posters or an old newspaper, that the gust (gust.js) throws onto the windscreen: they tumble towards the car, cling to
// the glass with their edges flapping, and are torn away over the roof. In the car's own space, outside the glass.
import * as THREE from 'three';
import { GUST } from './gust.js';

const PANE = { at: [0, 1.2, -0.715], turn: 0.868 }; // as in glass.js
const OFF_GLASS = 0.03; // metres
const LIT = 0.62; // the headlights on the paper; the tunnel itself is too dark to read in
const UNLIT = 0.06; // share of that without them
const FLAP = { reach: 0.05, rate: 23 }; // metres, rad/s
const TORN = [0, 3.4, 2.2]; // metres: up and over the roof
// at: across the pane and up it, metres. size: long, since the pane leans back and the driver sees it shortened.
// from: where it comes from, in the car's space. late: seconds. The first is the one to be read: right before the driver
const POSTERS = [
  { at: [0.3, -0.07], size: [0.4, 0.66], turn: 0.05, from: [2.6, 2.1, -20], late: 0 },
  { at: [-0.36, 0.12], size: [0.34, 0.66], turn: -0.42, from: [-3, 1.6, -24], late: 0.12 },
  { at: [-0.72, -0.12], size: [0.34, 0.66], turn: 0.5, from: [-2.6, 2.6, -18], late: -0.2 },
  { at: [0.72, 0.2], size: [0.3, 0.58], turn: -0.75, from: [3, 1.2, -22], late: 0.06 },
];
// the old newspaper: its front page, large, and a second copy that covers the passenger's side
const NEWS = [
  { at: [0.29, -0.09], size: [0.52, 0.76], turn: 0.04, from: [2.2, 2.4, -20], late: 0 },
  { at: [-0.48, 0.02], size: [0.46, 0.7], turn: -0.5, from: [-3, 1.8, -23], late: 0.14 },
];

/** textures: { posters, news }. Returns { group (put it into the car), follow(gusts), update(dt, light) }. light: how strong the headlights are, 0 to 1. */
export function createPapers({ posters, news }) {
  const group = new THREE.Group();
  group.position.set(...PANE.at);
  group.rotation.x = PANE.turn;
  group.visible = false;
  const toPane = group.quaternion.clone().invert();
  const inPane = (vector) => vector.applyQuaternion(toPane);
  const torn = inPane(new THREE.Vector3(...TORN));
  const kinds = { posters: createSheets(POSTERS, posters, 4), news: createSheets(NEWS, news, 1) };

  /** faces: pictures side by side in the texture; the first is the one shown (of the posters: the one on which she is alive). */
  function createSheets(list, texture, faces) {
    const paper = new THREE.MeshBasicMaterial({ map: texture, color: new THREE.Color().setScalar(LIT), alphaTest: 0.5, vertexColors: true, fog: false, side: THREE.DoubleSide });
    return list.map(({ at, size, turn, from, late }, i) => {
      const shape = new THREE.PlaneGeometry(...size, 8, 12);
      const { uv, position } = shape.attributes;
      for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) / faces);
      shape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(position.count * 3).fill(1), 3));
      const mesh = new THREE.Mesh(shape, paper);
      mesh.frustumCulled = false;
      group.add(mesh);
      const start = inPane(new THREE.Vector3(...from).sub(group.position));
      return { mesh, size, turn, late, start, end: new THREE.Vector3(...at, -OFF_GLASS - i * 0.006), phase: i * 1.9 };
    });
  }

  let gusts = [];
  let time = 0;

  function update(dt, light) {
    const gust = gusts.find(({ state }) => GUST[state]);
    group.visible = !!gust;
    if (!gust) return;
    time += dt;
    const sheets = kinds[gust.paper ?? 'posters'];
    for (const { mesh } of Object.values(kinds).flat()) {
      mesh.visible = false;
      mesh.material.color.setScalar(LIT * Math.max(UNLIT, light));
    }
    for (const sheet of sheets) {
      const { mesh, turn, late, start, end, phase } = sheet;
      mesh.visible = true;
      let loose = 0; // 0 flat on the glass, 1 free in the wind
      if (gust.state === 'flies') {
        loose = 1 - Math.min(1, gust.age / (GUST.flies + Math.min(0, late)));
        mesh.position.lerpVectors(end, start, loose);
      } else if (gust.state === 'sticks') {
        mesh.position.copy(end);
        loose = late > 0 ? Math.max(0, 1 - gust.age / late) * 0.2 : 0;
        mesh.position.lerp(start, loose);
      } else {
        const share = Math.max(0, gust.age - Math.abs(late)) / (GUST.tears - 0.25);
        loose = Math.min(1, share);
        mesh.position.copy(end).addScaledVector(torn, share * share);
        mesh.visible = share < 1.3;
      }
      mesh.rotation.set(Math.sin(phase + loose * 9) * loose * 2.2, Math.sin(phase * 2 + loose * 7) * loose * 2, turn + loose * 4);
      flap(sheet, gust, loose);
    }
  }

  /** The wind holds the middle down; the edges lift off the glass, more so the nearer it is to being torn away. */
  function flap({ mesh, size: [wide, tall], phase }, gust, loose) {
    const { position, color } = mesh.geometry.attributes;
    const held = gust.state === 'sticks' ? gust.age / GUST.sticks : 1;
    const reach = FLAP.reach * (0.5 + held ** 3 * 1.6 + loose * 2);
    for (let k = 0; k < position.count; k++) {
      const [across, up] = [(position.getX(k) / wide) * 2, (position.getY(k) / tall) * 2];
      const edge = Math.max(0, Math.hypot(across, up) - 0.55);
      const wave = 0.5 + 0.5 * Math.sin(time * FLAP.rate + phase + across * 2.1 + up * 3.3);
      position.setZ(k, -edge * reach * wave * 2);
      color.setXYZ(k, ...Array(3).fill(1 - edge * wave * 0.55));
    }
    position.needsUpdate = color.needsUpdate = true;
  }

  return { group, update, follow: (some) => (gusts = some) };
}
