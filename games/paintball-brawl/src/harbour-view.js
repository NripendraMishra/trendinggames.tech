// What stands outside the yard: the dock, the sea, ships, tall cranes at work and a city far away.
// Only tall things matter: the yard's wall hides the rest.
import * as THREE from 'three';
import { CONTAINER, YARD_HALF } from './arena.js';
import { joinPainted, paintedBar, paintedBox } from './painted-parts.js';
import { THEME } from './theme.js';

const QUAY = YARD_HALF + 38; // metres from the yard's middle to the cranes
const BERTH = YARD_HALF + 84; // and to the ships
const CRANES = [{ x: -62, z: -QUAY, turn: 0 }, { x: 4, z: -QUAY, turn: 0 }, { x: 66, z: -QUAY, turn: 0 }, { x: QUAY, z: 34, turn: -Math.PI / 2 }];
const SHIPS = [{ x: -20, z: -BERTH, turn: 0 }, { x: BERTH, z: 20, turn: Math.PI / 2 }];
const CRANE = { halfX: 9, halfZ: 8, beam: 36, top: 54, front: 30, back: -24, leg: 1.8 }; // metres
const TROLLEY = { speed: 0.22, hangs: 13 }; // radians per second of its way to and fro; metres under the beam
const CITY = { buildings: 70, near: 235, far: 330, from: Math.PI * 0.02, to: Math.PI * 0.95 }; // an arc from the east to the west, over the south

const random = (seed) => { // the same harbour every time
  const value = Math.sin(seed * 127.1) * 43758.5453;
  return value - Math.floor(value);
};
const colourAt = (i) => THEME.containers[i % THEME.containers.length];

function createCrane({ x, z, turn }, index) {
  const { halfX, halfZ, beam, top, front, back, leg } = CRANE;
  const colour = THEME.cranes[index % THEME.cranes.length];
  const parts = [];
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) parts.push(paintedBox([leg, beam, leg], [side * halfX, beam / 2, end * halfZ], colour));
    parts.push(
      paintedBox([leg, leg, halfZ * 2], [side * halfX, beam * 0.4, 0], colour),
      paintedBar([side * halfX, beam * 0.4, -halfZ], [side * halfX, beam, halfZ], 0.9, colour),
      paintedBox([1.4, 2, front - back], [side * 3, beam, (front + back) / 2], colour),
      paintedBar([side * halfX, beam, 0], [side * 2, top, 0], 1.4, colour),
      paintedBar([side * 2.5, top, 0], [side * 3, beam, front - 2], 0.5, THEME.craneWhite),
      paintedBar([side * 2.5, top, 0], [side * 3, beam, back + 2], 0.5, THEME.craneWhite),
    );
  }
  for (const end of [-1, 1]) parts.push(paintedBox([halfX * 2, leg, leg], [0, beam, end * halfZ], colour));
  for (let i = 0; i < 5; i++) parts.push(paintedBox([6, 0.8, 0.8], [0, beam + 1, back + 4 + i * 11], i % 2 ? colour : THEME.craneWhite));
  parts.push(
    paintedBox([7, 5, 8], [0, beam + 4, back + 6], THEME.craneWhite), // machine house
    paintedBox([5, 1.4, 1.4], [0, top, 0], THEME.craneWhite),
  );
  const { length, width, height } = CONTAINER;
  const { hangs } = TROLLEY;
  const load = joinPainted([
    paintedBox([5, 1.2, 4], [0, 0, 0], THEME.craneWhite),
    ...[-2, 2].flatMap((side) => [-1.5, 1.5].map((end) => paintedBox([0.25, hangs, 0.25], [side, -hangs / 2, end], THEME.craneRope))),
    paintedBox([length, height, width], [0, -hangs - height / 2, 0], colourAt(index * 2 + 1)),
  ]);
  load.position.y = beam - 1.5;
  const crane = new THREE.Group();
  crane.add(joinPainted(parts), load);
  crane.position.set(x, 0, z);
  crane.rotation.y = turn;
  return { crane, load, phase: index * 1.9 };
}

function createShip({ x, z, turn }, index) {
  const bow = new THREE.Shape([[-62, 0], [-66, 13], [72, 15], [60, 0]].map(([along, up]) => new THREE.Vector2(along, up)));
  const hull = new THREE.Mesh(
    new THREE.ExtrudeGeometry(bow, { depth: 22, bevelEnabled: false }).translate(0, -2, -11),
    new THREE.MeshLambertMaterial({ color: THEME.ships[index % THEME.ships.length] }),
  );
  const parts = [
    paintedBox([11, 26, 18], [-50, 25, 0], THEME.craneWhite),
    paintedBox([13, 3, 24], [-50, 38, 0], THEME.craneWhite),
    paintedBox([11.4, 1.6, 18.4], [-50, 34, 0], THEME.windows),
    paintedBox([5, 9, 6], [-57, 42, 0], THEME.ships[(index + 1) % THEME.ships.length]),
  ];
  const { length, width, height } = CONTAINER;
  for (let bay = 0; bay < 7; bay++) {
    for (let row = 0; row < 4; row++) {
      const levels = 2 + Math.floor(random(bay * 7 + row + index * 31) * 4);
      for (let level = 0; level < levels; level++) {
        parts.push(paintedBox([length - 0.4, height - 0.15, width - 0.2], [-34 + bay * (length + 1), 14.5 + level * height, (row - 1.5) * (width + 0.6)], colourAt(bay * 3 + row * 5 + level * 2)));
      }
    }
  }
  const ship = new THREE.Group();
  ship.add(hull, joinPainted(parts));
  ship.position.set(x, 0, z);
  ship.rotation.y = turn;
  return ship;
}

function windowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 64, 128);
  ctx.fillStyle = THEME.windowTint;
  for (let row = 0; row < 12; row++) for (let i = 0; i < 5; i++) ctx.fillRect(5 + i * 12, 6 + row * 10, 7, 5);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createCity() {
  const city = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    new THREE.MeshLambertMaterial({ map: windowTexture() }),
    CITY.buildings,
  );
  const haze = new THREE.Color(THEME.skyLow);
  const colour = new THREE.Color();
  const stand = new THREE.Object3D();
  for (let i = 0; i < CITY.buildings; i++) {
    const angle = CITY.from + ((i + random(i) * 0.7) / CITY.buildings) * (CITY.to - CITY.from);
    const farness = random(i + 50);
    const distance = CITY.near + farness * (CITY.far - CITY.near);
    stand.position.set(Math.cos(angle) * distance, 0, Math.sin(angle) * distance);
    stand.rotation.y = -angle;
    stand.scale.set(14 + random(i + 9) * 12, 34 + random(i + 20) ** 2 * 95, 14 + random(i + 70) * 14);
    stand.updateMatrix();
    city.setMatrixAt(i, stand.matrix);
    city.setColorAt(i, colour.set(THEME.city[i % THEME.city.length]).lerp(haze, 0.2 + farness * 0.35));
  }
  city.computeBoundingSphere();
  return city;
}

function createFloor(radius, y, colour) {
  const floor = new THREE.Mesh(new THREE.CircleGeometry(radius, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: colour }));
  floor.position.y = y;
  return floor;
}

export function createHarbourView() {
  const cranes = CRANES.map(createCrane);
  const group = new THREE.Group();
  group.add(createFloor(395, -2, THEME.sea), createFloor(QUAY + 20, -0.4, THEME.dock), createCity(), ...SHIPS.map(createShip), ...cranes.map(({ crane }) => crane));
  let time = 0;
  return {
    group,
    step(dt) {
      time += dt;
      for (const { load, phase } of cranes) load.position.z = 3 + Math.sin(time * TROLLEY.speed + phase) * 22;
    },
  };
}
