// The pictures of the old tunnel: its stone walls with ribs, the mouths in the hillside, the LAPATA posters, the old car
// and the bulbs along the crown. What the lamps do is decided in lamps.js; here they only shine.
import * as THREE from 'three';
import { layStrip, rowsBetween } from './strips.js';
import { acrossTunnel, CROWN, TUNNEL } from './tunnel-shape.js';
import { BULB_EVERY } from './lamps.js';
import { createRandom } from './random.js';

const STONE_SIZE = 3; // metres of wall that the masonry texture covers
const RIB = { every: 11, wide: 0.8, from: 5.5 }; // metres; from: inside the mouth, so that every second one is between two bulbs
const POSTER = { wide: 1.05, tall: 1.48, up: 1.45, peels: 0.6, faces: 4 }; // metres; radians off the wall, towards the car: it hangs by one edge
const COVER = { reach: 30, columns: 7, beyond: 8.4, up: 8.7, climbs: 0.25 }; // the hill over a mouth: metres
const NAME_UP = 7.35; // metres: the stone with the tunnel's name
const LIGHT = { colour: '#ffb25e', intensity: 13, reach: 17, decay: 1.5, below: 1.05, ahead: 9 }; // ahead: metres before the car where light matters most
const GLASS = { on: new THREE.Color('#ffc98a').multiplyScalar(2.2), off: new THREE.Color('#15110c') };
const HALO = { bulb: 1.5, wreck: 3.4 }; // metres
const LAMPS_OF_WRECK = { aside: 0.56, up: 0.7, ahead: 2.2 };

/** model: the loaded tunnel.glb. course: { posters }. lamps: from createLamps. Returns { group (what is not in the stretches), update(carS, power) }. */
export function addTunnel(road, ground, model, textures, course, lamps, stretches) {
  const stone = new THREE.MeshStandardMaterial({ map: textures.masonry, normalMap: textures.masonryNormal, roughness: 0.72 }); // damp: it glints
  const soil = new THREE.MeshLambertMaterial({ map: textures.soil });
  for (const { from, to } of road.tunnels) {
    layWalls(from, to);
    for (let s = from + RIB.from; s < to - 2; s += RIB.every) layRib(s);
    for (const [s, turn] of [[from, 0], [to, Math.PI]]) buildMouth(s, turn);
    coverMouth(from, 1);
    coverMouth(to, -1);
  }
  hangPosters();

  function layWalls(from, to) {
    layAcross(rowsBetween(from, to), () => 0);
  }

  // from the wall out, along, and back into the wall
  function layRib(s) {
    const rows = [s, s + 0.04, s + RIB.wide - 0.04, s + RIB.wide];
    layAcross(rows, (at) => (at === rows[0] || at === rows[3] ? -0.05 : TUNNEL.rib));
  }

  function layAcross(rows, insetAt) {
    const points = (s) => acrossTunnel(road.halfWidthAt(s), insetAt(s));
    layStrip(stretches, rows, points(rows[0]).length, (s, c) => {
      const { offset, up } = points(s)[c];
      const at = road.at(s, offset);
      return { x: at.x, y: road.at(s).y + up, z: at.z };
    }, (s, c) => [s / STONE_SIZE, points(s)[c].along / STONE_SIZE], () => stone, true);
  }

  function buildMouth(s, turn) {
    place(model.getObjectByName('Portal'), s, 0, 0, turn, (part) => {
      part.geometry = withWallUv(part.geometry);
      part.material = stone;
    });
    if (turn) return;
    place(model.getObjectByName('Plate'), s - 0.12, 0, NAME_UP, 0);
    const name = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 0.85), new THREE.MeshStandardMaterial({ map: paintName(), roughness: 0.9 }));
    place(name, s - 0.2, 0, NAME_UP, 0);
  }

  // the hillside goes on above the mouth. way: 1 where the tunnel begins, -1 where it ends
  function coverMouth(mouth, way) {
    const rows = rowsBetween(...(way > 0 ? [mouth + 0.6, mouth + COVER.reach] : [mouth - COVER.reach, mouth - 0.6]));
    layStrip(stretches, rows, COVER.columns, (s, c) => {
      const across = (c / (COVER.columns - 1)) * 2 - 1;
      if (Math.abs(across) === 1) return ground.at(s, across, COVER.beyond);
      const at = road.at(s, across * (road.halfWidthAt(s) + COVER.beyond));
      at.y = road.at(s).y + COVER.up + Math.abs(s - mouth) * COVER.climbs;
      return at;
    }, (s, c) => [s / 4.5, (c * 4) / 4.5], () => soil);
  }

  function hangPosters() {
    const random = createRandom(77);
    const paper = new THREE.MeshStandardMaterial({ map: textures.posters, alphaTest: 0.5, roughness: 0.85, side: THREE.DoubleSide });
    for (const { from, to, every, sides, face } of course.posters ?? []) {
      for (const side of sides) {
        for (let s = from + (side > 0 ? every / 2 : 0); s < to; s += every * (0.85 + random() * 0.3)) {
          const sheet = new THREE.PlaneGeometry(POSTER.wide, POSTER.tall);
          const { uv } = sheet.attributes;
          for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + face) / POSTER.faces);
          const peels = POSTER.peels * (0.6 + random() * 0.7);
          const beyond = TUNNEL.beyond - 0.04 - (Math.sin(peels) * POSTER.wide) / 2;
          const poster = place(new THREE.Mesh(sheet, paper), s, side * (road.halfWidthAt(s) + beyond), POSTER.up + random() * 0.5, -side * (Math.PI / 2 - peels));
          poster.rotateZ((random() - 0.5) * 0.16);
        }
      }
    }
  }

  /** Puts a copy on the road, facing the oncoming car, and turned from that by 'turn'. change(part): for each of its meshes. */
  function place(object, s, offset, up, turn, change = () => {}) {
    const at = road.at(s, offset);
    const copy = object.clone();
    copy.position.set(at.x, at.y + up, at.z);
    copy.rotation.set(0, at.heading + turn, 0);
    copy.traverse((part) => {
      if (!part.isMesh) return;
      part.castShadow = part.receiveShadow = true;
      change(part);
    });
    stretches.add(s, copy);
    return copy;
  }

  const group = new THREE.Group();
  const crownOf = (s) => {
    const { x, y, z } = road.at(s);
    return new THREE.Vector3(x, y + CROWN + 0.02, z);
  };
  for (const { s } of lamps.bulbs) place(model.getObjectByName('LampHolder'), s, 0, CROWN + 0.02, 0);
  const bulb = model.getObjectByName('LampBulb');
  const glass = new THREE.InstancedMesh(bulb.geometry, new THREE.MeshBasicMaterial(), lamps.bulbs.length);
  lamps.bulbs.forEach(({ s }, i) => {
    glass.setMatrixAt(i, new THREE.Matrix4().setPosition(crownOf(s).add(bulb.position)));
    glass.setColorAt(i, GLASS.off);
  });
  glass.frustumCulled = false;

  const places = [
    ...lamps.bulbs.map(({ s }) => ({ at: crownOf(s).add(new THREE.Vector3(0, -0.83, 0)), size: HALO.bulb })),
    ...lamps.wrecks.flatMap(({ s, offset }) => [-1, 1].map((side) => {
      const { x, y, z } = road.at(s - LAMPS_OF_WRECK.ahead, offset + side * LAMPS_OF_WRECK.aside);
      return { at: new THREE.Vector3(x, y + LAMPS_OF_WRECK.up, z), size: HALO.wreck };
    })),
  ];
  const halo = createHalos(places);
  // two real lights are enough: each takes every second bulb, and is dark when it goes from one to the next
  const lights = [0, 1].map(() => new THREE.PointLight(LIGHT.colour, 0, LIGHT.reach, LIGHT.decay));
  group.add(glass, halo.points, ...lights);

  /** power: of every lamp, 0 to 1: Naina puts them out. */
  function update(carS, power) {
    lamps.bulbs.forEach(({ light }, i) => {
      glass.setColorAt(i, new THREE.Color().lerpColors(GLASS.off, GLASS.on, light * power));
      halo.set(i, light * power);
    });
    glass.instanceColor.needsUpdate = true;
    lamps.wrecks.forEach(({ light }, i) => [0, 1].forEach((k) => halo.set(lamps.bulbs.length + i * 2 + k, light)));
    lights.forEach((light, parity) => {
      let nearest = null;
      lamps.bulbs.forEach((bulb, i) => {
        const away = Math.abs(bulb.s - carS - LIGHT.ahead);
        if (i % 2 === parity && away < BULB_EVERY && (!nearest || away < nearest.away)) nearest = { bulb, away };
      });
      light.intensity = 0;
      if (!nearest) return;
      const { x, y, z } = road.at(nearest.bulb.s);
      light.position.set(x, y + CROWN - LIGHT.below, z);
      light.intensity = LIGHT.intensity * nearest.bulb.light * power * (1 - THREE.MathUtils.smoothstep(nearest.away, BULB_EVERY * 0.6, BULB_EVERY));
    });
  }

  return { group, update };
}

/** Soft glows round the lamps, drawn in one go. places: [{ at, size (metres) }]. */
function createHalos(places) {
  const geometry = new THREE.BufferGeometry().setFromPoints(places.map(({ at }) => at));
  const strength = new THREE.Float32BufferAttribute(places.map(() => 0), 1);
  geometry.setAttribute('strength', strength);
  geometry.setAttribute('size', new THREE.Float32BufferAttribute(places.map(({ size }) => size), 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    // gl_PointSize is in pixels: the projection's scale times half the picture's height
    vertexShader: `attribute float strength, size; uniform float halfHeight; varying float vStrength;
      void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vStrength = strength * exp(p.z * 0.02); gl_Position = projectionMatrix * p; gl_PointSize = size * projectionMatrix[1][1] * halfHeight / max(0.5, -p.z); }`,
    fragmentShader: `varying float vStrength;
      void main() { float away = length(gl_PointCoord - 0.5) * 2.0; float soft = pow(max(0.0, 1.0 - away), 2.6); gl_FragColor = vec4(vec3(1.0, 0.72, 0.4) * soft * vStrength * 0.8, 1.0); }`,
    uniforms: { halfHeight: { value: 400 } },
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  const viewport = new THREE.Vector4();
  points.onBeforeRender = (renderer) => (material.uniforms.halfHeight.value = renderer.getCurrentViewport(viewport).w / 2);
  return {
    points,
    set(i, value) {
      strength.setX(i, value);
      strength.needsUpdate = true;
    },
  };
}

// the masonry is laid on from the front, and from the side where the stone looks that way
function withWallUv(geometry) {
  const laid = geometry.clone();
  const { position, normal } = laid.attributes;
  const uv = Array.from({ length: position.count }, (_, i) => {
    const isFront = Math.abs(normal.getZ(i)) > 0.5;
    return [(isFront ? position.getX(i) : position.getZ(i)) / STONE_SIZE, position.getY(i) / STONE_SIZE];
  });
  laid.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat(), 2));
  return laid;
}

function paintName() {
  const canvas = document.createElement('canvas');
  canvas.width = 870;
  canvas.height = 255;
  const draw = canvas.getContext('2d');
  draw.fillStyle = '#6d675a';
  draw.fillRect(0, 0, 870, 255);
  draw.fillStyle = '#1b1814';
  draw.textAlign = 'center';
  draw.font = 'bold 104px "Nirmala UI", "Noto Sans Devanagari", sans-serif';
  draw.fillText('पुरानी सुरंग', 435, 118);
  draw.font = 'bold 78px system-ui, sans-serif';
  draw.fillText('1908', 435, 222);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
