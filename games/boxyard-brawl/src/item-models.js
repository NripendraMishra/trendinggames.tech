// A small toy model of each power-up, about a metre across. The same ones sit in the boxes, fly through the air
// and (as pictures) fill the two slots on the screen.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeMeshes } from './merge-meshes.js';
import { THEME } from './theme.js';

const makeMaterial = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, ...extra });

const BUILDERS = {
  tyre(add) {
    add(new THREE.TorusGeometry(0.34, 0.17, 12, 24).rotateY(Math.PI / 2), makeMaterial('#262936', { roughness: 0.9 }));
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.2, 6).rotateZ(Math.PI / 2), makeMaterial(THEME.items.tyre));
  },
  barrel(add) {
    add(new THREE.CylinderGeometry(0.36, 0.36, 0.95, 18), makeMaterial('#ff3b1f'));
    for (const y of [-0.46, 0, 0.46]) add(new THREE.CylinderGeometry(0.4, 0.4, 0.09, 18).translate(0, y, 0), makeMaterial('#ffd23f'));
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 10).translate(0.14, 0.52, 0), makeMaterial('#262936'));
  },
  paint(add) {
    add(new THREE.SphereGeometry(0.42, 18, 14), makeMaterial(THEME.items.paint, { roughness: 0.2 }));
    add(new THREE.CylinderGeometry(0.13, 0.13, 0.16, 10).translate(0, 0.44, 0), makeMaterial('#ffffff'));
    THEME.paints.slice(0, 4).forEach((colour, i) => {
      const angle = i * 1.57;
      add(new THREE.SphereGeometry(0.15, 10, 8).translate(Math.cos(angle) * 0.34, 0.06, Math.sin(angle) * 0.34), makeMaterial(colour));
    });
  },
  magnet(add) {
    add(new THREE.TorusGeometry(0.3, 0.13, 10, 18, Math.PI), makeMaterial('#ff2f55'));
    for (const x of [-0.3, 0.3]) {
      add(new THREE.CylinderGeometry(0.13, 0.13, 0.22, 12).translate(x, -0.11, 0), makeMaterial('#ff2f55'));
      add(new THREE.CylinderGeometry(0.135, 0.135, 0.18, 12).translate(x, -0.31, 0), makeMaterial('#eef2ff'));
    }
  },
  nitro(add) {
    const bolt = new THREE.Shape([[0.1, 0.55], [-0.32, -0.08], [-0.04, -0.08], [-0.12, -0.55], [0.32, 0.12], [0.03, 0.12]]
      .map(([x, y]) => new THREE.Vector2(x, y)));
    const geometry = new THREE.ExtrudeGeometry(bolt, { depth: 0.16, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
    add(geometry.translate(0, 0, -0.08), makeMaterial('#ffe03a', { emissive: '#ff9d00', emissiveIntensity: 0.35 }));
  },
  shield(add) {
    const plate = new THREE.Shape();
    plate.moveTo(0, 0.5);
    plate.quadraticCurveTo(0.2, 0.4, 0.42, 0.38);
    plate.quadraticCurveTo(0.44, -0.2, 0, -0.52);
    plate.quadraticCurveTo(-0.44, -0.2, -0.42, 0.38);
    plate.quadraticCurveTo(-0.2, 0.4, 0, 0.5);
    const extrude = (size, depth) =>
      new THREE.ExtrudeGeometry(plate, { depth, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }).translate(0, 0, -depth / 2).scale(size, size, 1);
    add(extrude(1, 0.14), makeMaterial('#ffffff'));
    add(extrude(0.76, 0.22), makeMaterial('#16b862'));
  },
  repair(add) {
    add(new RoundedBoxGeometry(0.95, 0.72, 0.42, 3, 0.1), makeMaterial('#ffffff'));
    add(new THREE.BoxGeometry(0.46, 0.15, 0.48), makeMaterial('#12b85c'));
    add(new THREE.BoxGeometry(0.15, 0.46, 0.48), makeMaterial('#12b85c'));
    add(new THREE.TorusGeometry(0.15, 0.045, 8, 14, Math.PI).translate(0, 0.35, 0), makeMaterial('#2b3350'));
  },
  jackpot(add) {
    add(new RoundedBoxGeometry(0.75, 0.62, 0.75, 3, 0.1), makeMaterial('#ffd23f', { metalness: 0.3, roughness: 0.3 }));
    add(new THREE.BoxGeometry(0.16, 0.64, 0.78), makeMaterial('#ff3d6e'));
    add(new THREE.BoxGeometry(0.78, 0.64, 0.16), makeMaterial('#ff3d6e'));
    for (const x of [-0.13, 0.13]) add(new THREE.TorusGeometry(0.12, 0.045, 8, 14).translate(x, 0.4, 0), makeMaterial('#ff3d6e'));
  },
};

const originals = {};

/** A new copy of an item's model; copies share their shapes and colours. */
export function createItemModel(item) {
  if (!originals[item]) {
    const model = new THREE.Group();
    BUILDERS[item]((geometry, material) => {
      model.add(new THREE.Mesh(geometry, material));
    });
    originals[item] = mergeMeshes(model);
  }
  return originals[item].clone();
}

/** Pictures of the items for the screen's slots: { tyre: 'data:image/png…', … }. */
export function drawItemIcons(size = 160) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(size, size);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#c8c0d8', 2.6));
  const light = new THREE.DirectionalLight('#ffffff', 2);
  light.position.set(1, 2, 3);
  scene.add(light);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 10);
  camera.position.set(0.9, 0.7, 2.2);
  camera.lookAt(0, 0, 0);
  const icons = {};
  for (const item of Object.keys(BUILDERS)) {
    const model = createItemModel(item);
    scene.add(model);
    renderer.render(scene, camera);
    icons[item] = renderer.domElement.toDataURL();
    scene.remove(model);
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return icons;
}
