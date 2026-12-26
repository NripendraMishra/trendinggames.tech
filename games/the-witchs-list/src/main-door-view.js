// The main door as one sees it: its two leaves, which open into the hall, and behind them the porch in the night. Only one who looks out sees that.
import { DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { boxes, flats } from './boxes.js';
import { MAIN_DOOR, WALL } from './plan.js';
import { meshesOf, scaled } from './shell.js';

const WIDE_OPEN = (104 * Math.PI) / 180;
const LEAVES = { door_left: { side: -1 }, door_right: { side: 1 } }; // the materials of the model (see art/props.py), and on which side their hinges are
const PORCH = { half: 1.95, long: 2.1, high: 2.95, post: 0.09, rail: 0.82 }; // metres
const GARDEN = { half: 3.6, low: -1.1, high: 5.4, at: 2.5 }; // just before the pictures behind the windows, see shell.js
const MIST = `
  varying vec2 at;
  uniform float time;
  float wave(vec2 p) { return sin(p.x * 3.1 + sin(p.y * 4.3 + time * 0.21)) * sin(p.y * 5.7 + sin(p.x * 2.3 - time * 0.17)); }
  void main() {
    vec2 p = vec2(at.x * 3.0 + time * 0.06, at.y * 1.4);
    float thick = 0.5 + 0.28 * wave(p) + 0.16 * wave(p * 2.3 + 4.0) + 0.08 * wave(p * 4.9 - 2.0);
    float edge = smoothstep(0.0, 0.18, at.x) * smoothstep(1.0, 0.82, at.x) * smoothstep(1.0, 0.25, at.y);
    gl_FragColor = vec4(vec3(0.16, 0.21, 0.31), clamp(thick, 0.0, 1.0) * edge * 0.62);
  }`;

/** Built with 0 in the middle of the doorway, z to the outside. */
function buildPorch(surfaces) {
  const { half, long, high, post, rail } = PORCH;
  const deep = WALL + long;
  const [stone, brick] = [surfaces.floor('monastery_stone_floor'), surfaces.wall('castle_brick_07')];
  const jamb = MAIN_DOOR.width / 2 - 0.02;
  const posts = [-1, 1].flatMap((side) => [[side * (half - 0.45), deep - 0.25], [side * half, 0.4]]);
  const shapes = new Map([
    [stone, [scaled(new PlaneGeometry(2 * half + 0.4, deep), half, deep / 2).rotateX(-Math.PI / 2).translate(0, -0.015, deep / 2)]],
    [brick, [boxes([[-half - 0.2, -0.25, deep, half + 0.2, -0.02, deep + 0.02], ...[-1, 1].map((side) => [side * jamb, 0, 0, side * (jamb + 0.14), high, WALL + 0.06])])]],
    [surfaces.wood, [boxes([
      ...posts.map(([x, z]) => [x - post, 0, z - post, x + post, high, z + post]),
      ...posts.map(([x, z]) => [x - post - 0.03, high - 0.3, z - post - 0.03, x + post + 0.03, high - 0.18, z + post + 0.03]),
      [-half - 0.1, high - 0.18, deep - 0.36, half + 0.1, high, deep - 0.14],
      ...[-1, 1].flatMap((side) => [[side * (half - 0.45), rail - 0.09, deep - 0.29, side * half, rail, deep - 0.2], [side * half - 0.045, rail - 0.09, 0.4, side * half + 0.045, rail, deep - 0.25]]),
      ...[-1, 1].flatMap((side) => [0.75, 1.1, 1.45, 1.8].map((z) => [side * half - 0.025, 0, z - 0.025, side * half + 0.025, rail - 0.09, z + 0.025])),
      ...[-1.6, -0.8, 0, 0.8, 1.6].map((x) => [x - 0.05, high - 0.02, 0, x + 0.05, high + 0.1, deep]),
      [-half - 0.2, high + 0.1, 0, half + 0.2, high + 0.13, deep + 0.15],
    ])]],
    [surfaces.garden, [flats([[-GARDEN.half, GARDEN.low, GARDEN.half, GARDEN.high]], 0, (x, y) => [(x + GARDEN.half) / (2 * GARDEN.half), (y - GARDEN.low) / (GARDEN.high - GARDEN.low)]).rotateY(Math.PI).translate(0, 0, GARDEN.at)]],
  ]);
  return meshesOf(shapes, surfaces);
}

function buildMist() {
  const material = new ShaderMaterial({ uniforms: { time: { value: 0 } }, vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: MIST, transparent: true, depthWrite: false, toneMapped: false, side: DoubleSide });
  const mist = new Mesh(new PlaneGeometry(2 * GARDEN.half, 2.6), material);
  mist.position.set(0, 0.75, WALL + PORCH.long + 0.1);
  return mist;
}

/** modelOf(): the door that stands in the hall, or undefined while the hall is not there. Returns { group (the porch), step(dt, open) }; open: 0 to 1. */
export function createMainDoorView(modelOf, surfaces) {
  const group = buildPorch(surfaces);
  const mist = buildMist();
  group.add(mist);
  group.position.set(MAIN_DOOR.x, 0, MAIN_DOOR.z);

  function step(dt, open) {
    group.visible = open > 0;
    mist.material.uniforms.time.value += dt;
    modelOf()?.traverse((part) => {
      const leaf = LEAVES[part.material?.name];
      if (leaf) swing(part, leaf.side, open * WIDE_OPEN);
    });
  }

  return { group, step };
}

/** Round its hinges, which are at its outer edge. */
function swing(leaf, side, angle) {
  leaf.geometry.boundingBox ?? leaf.geometry.computeBoundingBox();
  const { min, max } = leaf.geometry.boundingBox;
  const [x, z] = [side < 0 ? min.x : max.x, (min.z + max.z) / 2];
  const turn = side * angle;
  leaf.rotation.y = turn;
  leaf.position.set(x - x * Math.cos(turn) - z * Math.sin(turn), 0, z + x * Math.sin(turn) - z * Math.cos(turn));
}
