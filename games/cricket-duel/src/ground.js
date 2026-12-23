// The playing field: grass, pitch, creases, circle and rope.
import { BoxGeometry, CircleGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, MeshStandardMaterial, PlaneGeometry, TorusGeometry } from 'three';
import { BOUNDARY, CIRCLE, CREASE_TO_STUMPS, FAR_STUMPS, MIDDLE, NEAR_STUMPS, PITCH, PITCH_WIDTH, STANDS } from './field.js';
import { picture } from './picture.js';
import { seededRandom } from './random.js';

const GRASS_TILE = 3; // metres one grass picture covers
const STRIP = PITCH + 3; // the pitch goes on a little behind the stumps

function paintGrass(ctx, w, h) {
  const random = seededRandom(3);
  ctx.fillStyle = '#4d7034';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 26000; i++) {
    const x = random() * w;
    const y = random() * h;
    const length = 5 + random() * 11;
    const lean = (random() - 0.5) * 9;
    const light = 24 + random() * 22;
    ctx.strokeStyle = `hsl(${82 + random() * 20} ${32 + random() * 16}% ${light}% / 0.6)`;
    ctx.lineWidth = 0.8 + random() * 1.1;
    for (const [dx, dy] of [[0, 0], [w, 0], [0, h]]) {
      ctx.beginPath(); // drawn again past the edges, so that the tiles join
      ctx.moveTo(x - dx, y - dy);
      ctx.lineTo(x - dx + lean, y - dy - length);
      ctx.stroke();
    }
  }
}

/** Grass cut in light and dark stripes, straight along the pitch, and never quite even. */
function grassMaterial() {
  const map = picture(1024, 1024, paintGrass, { repeat: true, anisotropy: 4 });
  const material = new MeshLambertMaterial({ map });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vField;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvField = (modelMatrix * vec4(position, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vField;
`)
      .replace('#include <map_fragment>', `
        float farAway = smoothstep(12.0, 55.0, length(vViewPosition));
        vec3 near = texture2D(map, vMapUv).rgb;
        vec3 wide = texture2D(map, vMapUv * 0.23).rgb;
        diffuseColor.rgb *= mix(near, wide, 0.35 + 0.4 * farAway);
        float band = smoothstep(-0.12, 0.12, sin(vField.x * 3.14159 / 4.6));
        float ring = smoothstep(-0.12, 0.12, sin((length(vField - vec2(0.0, ${MIDDLE.toFixed(3)}))) * 3.14159 / 4.6));
        float inside = step(length(vField - vec2(0.0, ${MIDDLE.toFixed(3)})), 45.0);
        diffuseColor.rgb *= mix(0.84, 1.16, mix(ring, band, inside));
        diffuseColor.rgb *= 0.72 + 1.5 * texture2D(map, vField * 0.021).g;`);
  };
  return material;
}

function paintPitch(ctx, w, h) {
  const random = seededRandom(11);
  const metre = h / STRIP;
  const base = ctx.createLinearGradient(0, 0, w, 0);
  base.addColorStop(0, '#a99a66');
  base.addColorStop(0.18, '#c8b183');
  base.addColorStop(0.5, '#d2bc8f');
  base.addColorStop(0.82, '#c8b183');
  base.addColorStop(1, '#a99a66');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 24000; i++) {
    const shade = random();
    ctx.fillStyle = shade > 0.55 ? `rgb(238 220 178 / ${0.05 + random() * 0.14})` : `rgb(112 88 48 / ${0.04 + random() * 0.13})`;
    const size = 1 + random() * 5;
    ctx.fillRect(random() * w, random() * h, size, size * (1 + random() * 3));
  }
  for (let i = 0; i < 5200; i++) { // what is left of the grass, more of it at the edges
    const edge = random() ** 2.2 * 0.5;
    const x = (random() < 0.5 ? edge : 1 - edge) * w;
    ctx.strokeStyle = `rgb(96 120 58 / ${0.12 + random() * 0.25})`;
    ctx.beginPath();
    const y = random() * h;
    ctx.moveTo(x, y);
    ctx.lineTo(x + (random() - 0.5) * 5, y - 4 - random() * 8);
    ctx.stroke();
  }
  ctx.lineCap = 'round';
  for (let i = 0; i < 150; i++) { // fine cracks
    let x = random() * w;
    let y = random() * h;
    ctx.strokeStyle = `rgb(92 70 38 / ${0.12 + random() * 0.2})`;
    ctx.lineWidth = 0.7 + random();
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 7; k++) ctx.lineTo((x += (random() - 0.5) * 34), (y += (random() - 0.35) * 30));
    ctx.stroke();
  }
  for (const end of [1.5 * metre, h - 1.5 * metre]) { // scuffed earth where the bowlers land
    for (let i = 0; i < 260; i++) {
      const inward = end < h / 2 ? 1 : -1;
      const x = w / 2 + (random() - 0.5) * w * 0.75;
      const y = end + inward * (0.2 + random() * 2) * metre;
      const r = (0.04 + random() * 0.13) * metre;
      const blot = ctx.createRadialGradient(x, y, 0, x, y, r);
      blot.addColorStop(0, `rgb(150 118 70 / ${0.1 + random() * 0.12})`);
      blot.addColorStop(1, 'rgb(150 118 70 / 0)');
      ctx.fillStyle = blot;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  }
}

function lines() {
  const white = new MeshStandardMaterial({ color: '#f4f2ea', roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const group = new Group();
  const line = (x, z, width, length) => {
    const mesh = new Mesh(new PlaneGeometry(width, length).rotateX(-Math.PI / 2), white);
    mesh.position.set(x, 0.011, z);
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  for (const [stumps, inward] of [[NEAR_STUMPS, 1], [FAR_STUMPS, -1]]) {
    line(0, stumps, 2.64, 0.05); // bowling crease
    line(0, stumps + inward * CREASE_TO_STUMPS, 3.66, 0.05); // popping crease
    for (const x of [-1.32, 1.32]) line(x, stumps + inward * 0.0, 0.05, 2.44); // return creases
    for (const x of [-0.89, 0.89]) line(x, stumps + inward * (CREASE_TO_STUMPS - 0.2), 0.03, 0.34); // wide lines
  }
  return group;
}

export function makeGround() {
  const ground = new Group();
  const grass = new CircleGeometry(STANDS + 4, 96).rotateX(-Math.PI / 2);
  const { position, uv } = grass.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / GRASS_TILE, position.getZ(i) / GRASS_TILE);
  const outfield = new Mesh(grass, grassMaterial());
  outfield.position.z = MIDDLE;
  outfield.receiveShadow = true;
  ground.add(outfield);

  const strip = new Mesh(new PlaneGeometry(PITCH_WIDTH, STRIP).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map: picture(512, 4096, paintPitch, { anisotropy: 8 }) }));
  strip.position.set(0, 0.006, MIDDLE);
  strip.receiveShadow = true;
  ground.add(strip, lines());

  const rope = new Mesh(new TorusGeometry(BOUNDARY, 0.09, 8, 160).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: '#f5f5f5', roughness: 0.7 }));
  rope.position.set(0, 0.07, MIDDLE);
  ground.add(rope);
  // the 30-yard circle: white discs, half a circle round each wicket joined by straight sides
  const spots = [];
  for (let a = 0; a <= 180; a += 9) {
    const t = (a * Math.PI) / 180;
    spots.push([Math.cos(t) * CIRCLE, FAR_STUMPS + Math.sin(t) * CIRCLE], [Math.cos(t) * CIRCLE, NEAR_STUMPS - Math.sin(t) * CIRCLE]);
  }
  for (let z = NEAR_STUMPS + 4; z < FAR_STUMPS; z += 4) spots.push([-CIRCLE, z], [CIRCLE, z]);
  const discs = new InstancedMesh(new BoxGeometry(0.22, 0.02, 0.22), new MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }), spots.length);
  spots.forEach(([x, z], i) => discs.setMatrixAt(i, new Matrix4().makeTranslation(x, 0.012, z)));
  ground.add(discs);
  return ground;
}
