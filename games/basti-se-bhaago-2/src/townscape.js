// The pictures of the left hill station: its shops and their shutters, the hotel and who stands at its windows, the petrol
// pump. What moves and lights up is decided in shutters.js, rooms.js and tank.js; here it only shows.
import * as THREE from 'three';
import { HOUSES_BEYOND, PUMPS, findShops } from './roadside.js';
import { RATTLE } from './shutters.js';
import { createRandom } from './random.js';

const STONE_SIZE = 3; // metres of wall that the masonry texture covers
const WALLS = ['TownWall0', 'TownWall1', 'TownWall2', 'TownConcrete', 'TownStain']; // materials that get the texture
const WALL_SHADE = 2.6; // the texture itself is dark
const BOARD = { wide: 5.1, tall: 0.72, up: [3, 3.2, 3.2], ahead: 0.42 }; // metres: as in art/props.py
const NAMES = ['किराना स्टोर', 'पहाड़ी चाय', 'ऊन घर', 'फोटो स्टूडियो', 'दवाखाना', 'मिठाई वाला'];
const HOTEL_NAME = { wide: 9, tall: 1.1, up: 11.1, ahead: 0.36 };
// the hotel's windows as art/props.py sets them: two floors, without those that are boarded up
const WINDOW = { wide: 1.46, tall: 1.86, ahead: 0.045, from: -9.2, every: 3.68, floors: [5.1, 8.4], boarded: ['1 5.1', '4 8.4'] };
const ROOM_LIGHT = 1.9;
const MOONLIT = { colour: new THREE.Color('#5f7196'), share: 0.4 }; // the hotel's front, or it would be lost in the black
const SHAKE = { out: 0.07, up: 0.05, rate: 61 }; // metres, rad/s
const STATION_BEYOND = 0.7; // metres: its front
const ISLAND = 2.2; // metres behind it
const TUBE = { up: 4.1, colour: '#cfeaff', intensity: 26, reach: 19, decay: 1.5, on: new THREE.Color('#e8f6ff').multiplyScalar(2.4), off: new THREE.Color('#0c0f11') };
const SEEN = 150; // metres: what is not in the stretches is drawn from here on

/** model: the loaded town.glb. run: the level's, for its shutters, rooms and tank. Returns { group (what is not in the stretches), update(dt, carS, power) }. */
export function addTown(road, model, textures, course, run, stretches) {
  const { town: { hotel }, fuel } = course;
  const group = new THREE.Group();
  const materials = new Map();
  const random = createRandom(41);

  /** The front's middle at s, so far past the road's edge; it looks at the road, or turn radians towards whoever comes. */
  function place(object, s, side, beyond, turn = 0, into = null) {
    const { x, y, z, heading } = road.at(s, side * (road.halfWidthAt(s) + beyond));
    object.position.set(x, y, z);
    object.rotation.set(0, heading - side * (Math.PI / 2 - turn), 0);
    object.traverse((part) => (part.castShadow = part.receiveShadow = true));
    if (into) into.add(object);
    else stretches.add(s, object);
    return object;
  }

  function copyOf(name) {
    const copy = model.getObjectByName(name).clone();
    copy.traverse((part) => {
      if (!part.isMesh || !WALLS.includes(part.material.name)) return;
      part.geometry = withWallUv(part.geometry);
      if (!materials.has(part.material.name)) {
        const wall = part.material.clone();
        wall.map = textures.masonry;
        wall.color.multiplyScalar(WALL_SHADE);
        materials.set(part.material.name, wall);
      }
      part.material = materials.get(part.material.name);
    });
    return copy;
  }

  const names = new THREE.MeshStandardMaterial({ map: paintNames(), roughness: 0.85 });
  const moving = run.shutters.map((shutter) => {
    const object = place(copyOf('Shutter' + shutter.kind), shutter.s, shutter.side, HOUSES_BEYOND, 0, group);
    return { shutter, object, rest: object.position.clone(), out: new THREE.Vector3(0, 0, 1).applyQuaternion(object.quaternion) };
  });
  for (const { s, side, kind, name, rattles } of findShops(course)) {
    const shop = copyOf('Shop' + kind);
    const board = new THREE.Mesh(nameGeometry(name % NAMES.length), names);
    board.position.set(0, BOARD.up[kind], BOARD.ahead);
    board.rotation.z = (random() - 0.5) * 0.09; // few of them still hang straight
    shop.add(board);
    place(shop, s, side, HOUSES_BEYOND);
    if (!rattles) place(copyOf('Shutter' + kind), s, side, HOUSES_BEYOND);
  }

  const house = place(copyOf('Hotel'), hotel.s, hotel.side, hotel.beyond, hotel.turn);
  house.traverse((part) => {
    if (!part.isMesh) return;
    part.material = part.material.clone();
    part.material.emissive.copy(part.material.color).multiply(MOONLIT.colour);
    part.material.emissiveMap = part.material.map;
    part.material.emissiveIntensity = MOONLIT.share;
  });
  const nameOfHotel = new THREE.Mesh(new THREE.PlaneGeometry(HOTEL_NAME.wide, HOTEL_NAME.tall), new THREE.MeshStandardMaterial({ map: paintHotel(), roughness: 0.85 }));
  nameOfHotel.position.set(0, HOTEL_NAME.up, HOTEL_NAME.ahead);
  house.add(nameOfHotel);
  const windows = new THREE.Group();
  const room = new THREE.MeshBasicMaterial({ map: paintRoom() });
  room.color.setScalar(ROOM_LIGHT);
  const panes = WINDOW.floors.flatMap((up) => Array.from({ length: 6 }, (_, n) => n).filter((n) => !WINDOW.boarded.includes(`${n} ${up}`)).map((n) => {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(WINDOW.wide, WINDOW.tall), room);
    pane.position.set(WINDOW.from + n * WINDOW.every, up, WINDOW.ahead);
    windows.add(pane);
    return pane;
  }));
  place(windows, hotel.s, hotel.side, hotel.beyond, hotel.turn, group);

  place(copyOf('Station'), fuel.pump, fuel.side, STATION_BEYOND);
  for (const along of PUMPS.along) place(copyOf('Pump'), fuel.pump + along, fuel.side, PUMPS.beyond);
  const tube = place(copyOf('StationTube'), fuel.pump, fuel.side, STATION_BEYOND, 0, group);
  const glow = new THREE.MeshBasicMaterial();
  tube.traverse((part) => part.isMesh && (part.material = glow));
  const under = road.at(fuel.pump, fuel.side * (road.halfWidthAt(fuel.pump) + STATION_BEYOND + ISLAND / 2));
  const light = new THREE.PointLight(TUBE.colour, 0, TUBE.reach, TUBE.decay);
  light.position.set(under.x, under.y + TUBE.up, under.z);
  group.add(light);
  let time = 0;

  /** power: of every lamp, 0 to 1: Naina puts them out. */
  function update(dt, carS, power) {
    time += dt;
    for (const { shutter: { s, age }, object, rest, out } of moving) {
      object.visible = Math.abs(s - carS) < SEEN;
      const force = age === null ? 0 : Math.max(0, 1 - age / RATTLE);
      const beat = Math.abs(Math.sin(age * SHAKE.rate * 0.5)) * force;
      object.position.copy(rest).addScaledVector(out, force ? beat * SHAKE.out : 0);
      object.position.y += force ? Math.sin(age * SHAKE.rate) * force * SHAKE.up : 0;
    }
    windows.visible = Math.abs(hotel.s - carS) < SEEN;
    panes.forEach((pane, i) => (pane.visible = run.rooms[i]));
    tube.visible = Math.abs(fuel.pump - carS) < SEEN;
    // an old tube: it never quite comes on, until somebody is there to be served
    const contact = run.tank.isHolding() ? 1 : Math.sin(time * 2.7) + Math.sin(time * 6.1) > -0.9 ? 0.75 : 0.12;
    const strength = tube.visible ? contact * power : 0;
    light.intensity = TUBE.intensity * strength;
    glow.color.lerpColors(TUBE.off, TUBE.on, strength);
  }
  return { group, update };
}

// the masonry is laid on from the side that a wall looks to
export function withWallUv(geometry) {
  const laid = geometry.clone();
  const { position, normal } = laid.attributes;
  const uv = Array.from({ length: position.count }, (_, i) => {
    const isFront = Math.abs(normal.getZ(i)) > 0.5;
    const isTop = Math.abs(normal.getY(i)) > 0.5;
    return [(isFront || isTop ? position.getX(i) : position.getZ(i)) / STONE_SIZE, (isTop ? position.getZ(i) : position.getY(i)) / STONE_SIZE];
  });
  laid.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat(), 2));
  return laid;
}

/** The board that shows one row of the picture with all the names. */
function nameGeometry(row) {
  const plane = new THREE.PlaneGeometry(BOARD.wide, BOARD.tall);
  const { uv } = plane.attributes;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (row + 1 - uv.getY(i)) / NAMES.length);
  return plane;
}

function picture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** Years of rain over a painted board. */
function weather(draw, random, x, y, width, height) {
  for (let k = 0; k < 46; k++) {
    draw.fillStyle = `rgba(${random() < 0.5 ? '20,16,12' : '74,44,24'},${0.12 + random() * 0.3})`;
    const at = x + random() * width;
    draw.fillRect(at, y + random() * height * 0.5, 2 + random() * 9, height * random());
  }
}

function paintNames() {
  const [width, height] = [900, 128];
  const random = createRandom(9);
  return picture(width, height * NAMES.length, (draw) => NAMES.forEach((name, i) => {
    draw.fillStyle = ['#5c6f62', '#7a3d2c', '#86764a', '#3f5870', '#6f6f66', '#7a5a3a'][i];
    draw.fillRect(0, i * height, width, height);
    draw.fillStyle = '#d8ceb0';
    draw.textAlign = 'center';
    draw.font = 'bold 84px "Nirmala UI", "Noto Sans Devanagari", sans-serif';
    draw.fillText(name, width / 2, i * height + 92);
    weather(draw, random, 0, i * height, width, height);
  }));
}

function paintHotel() {
  return picture(1024, 128, (draw) => {
    draw.fillStyle = '#4c2a20';
    draw.fillRect(0, 0, 1024, 128);
    draw.fillStyle = '#d9c9a0';
    draw.textAlign = 'center';
    draw.font = 'bold 92px Georgia, serif';
    draw.fillText('HOTEL  DEODAR', 512, 98);
    weather(draw, createRandom(3), 0, 0, 1024, 128);
  });
}

// a lit room, and she is at the window: only her outline
function paintRoom() {
  return picture(256, 326, (draw) => {
    const lamp = draw.createRadialGradient(150, 90, 10, 128, 150, 240);
    lamp.addColorStop(0, '#ffd592');
    lamp.addColorStop(0.5, '#d98a3a');
    lamp.addColorStop(1, '#4a1f0c');
    draw.fillStyle = lamp;
    draw.fillRect(0, 0, 256, 326);
    draw.fillStyle = '#050302';
    const shape = (...points) => {
      draw.beginPath();
      draw.moveTo(...points[0]);
      for (const point of points.slice(1)) draw.quadraticCurveTo(...point);
      draw.fill();
    };
    draw.translate(118, 0);
    draw.rotate(0.05);
    draw.beginPath();
    draw.ellipse(0, 118, 30, 40, 0.28, 0, 7); // her head is to one side
    draw.fill();
    shape([-32, 108], [-52, 180, -44, 300], [0, 330, 46, 300], [56, 170, 32, 100], [0, 60, -32, 108]); // hair
    shape([-24, 170], [-78, 186, -74, 330], [0, 340, 78, 330], [80, 186, 24, 170], [0, 150, -24, 170]); // shoulders
    for (const side of [-1, 1]) { // both hands on the pane
      draw.lineCap = 'round';
      draw.strokeStyle = '#050302';
      draw.lineWidth = 15;
      draw.beginPath();
      draw.moveTo(side * 66, 260);
      draw.quadraticCurveTo(side * 98, 214, side * 84, 160);
      draw.stroke();
      draw.lineWidth = 6;
      for (let k = -2; k <= 2; k++) {
        draw.beginPath();
        draw.moveTo(side * 84, 160);
        draw.lineTo(side * 84 + k * 9, 124 + Math.abs(k) * 5);
        draw.stroke();
      }
    }
  });
}
