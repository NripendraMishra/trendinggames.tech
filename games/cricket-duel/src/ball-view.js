// The ball as it is drawn: never too small to follow with the eye, with a faint tail while it flies.
import { AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, Vector3 } from 'three';
import { BALL_RADIUS } from './field.js';
import { picture } from './picture.js';

const SMALLEST = 0.0052; // its radius as a part of the picture's height
const TAIL = 18;
const TAIL_STEP = 0.014; // seconds between its joints

export function makeBall() {
  const group = new Group();
  const ball = new Mesh(new SphereGeometry(BALL_RADIUS, 20, 14), new MeshStandardMaterial({
    roughness: 0.4,
    map: picture(128, 64, (ctx, w, h) => {
      ctx.fillStyle = '#f6f4ee';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#3c7a4a';
      for (const y of [h / 2 - 4, h / 2, h / 2 + 4]) ctx.fillRect(0, y, w, 1.4);
    }),
  }));
  ball.castShadow = true;
  const strip = new BufferGeometry();
  const places = new Float32BufferAttribute(new Float32Array(TAIL * 6), 3);
  const shades = [];
  const index = [];
  for (let i = 0; i < TAIL; i++) {
    const shade = 0.045 * (1 - i / (TAIL - 1)) ** 1.5;
    shades.push(shade, shade, shade, shade, shade, shade);
    if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  }
  strip.setAttribute('position', places);
  strip.setAttribute('color', new Float32BufferAttribute(shades, 3));
  strip.setIndex(index);
  const tail = new Mesh(strip, new MeshBasicMaterial({ vertexColors: true, blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false, side: DoubleSide }));
  tail.frustumCulled = false;
  group.add(ball, tail);
  const place = new Vector3();
  const before = new Vector3();
  const across = new Vector3();

  /** pathAt(second) gives its place; the tail is what lies up to `flown` seconds back. */
  group.show = (pathAt, second, flown, eye) => {
    const sizeAt = (p) => Math.max(1, (SMALLEST * 2 * Math.tan((eye.fov * Math.PI) / 360) * p.distanceTo(eye.position)) / BALL_RADIUS);
    ball.position.copy(pathAt(second));
    ball.scale.setScalar(sizeAt(ball.position));
    ball.rotation.x = second * 22;
    before.copy(pathAt(second + 0.004));
    for (let i = 0; i < TAIL; i++) { // a strip that always turns its flat side to the eye
      place.copy(pathAt(second - Math.min(i * TAIL_STEP, flown)));
      across.subVectors(before, place).cross(before.sub(eye.position)).normalize();
      const half = BALL_RADIUS * sizeAt(place) * (0.95 - (0.75 * i) / TAIL);
      places.setXYZ(2 * i, place.x + across.x * half, place.y + across.y * half, place.z + across.z * half);
      places.setXYZ(2 * i + 1, place.x - across.x * half, place.y - across.y * half, place.z - across.z * half);
      before.copy(place);
    }
    places.needsUpdate = true;
    tail.visible = flown > 0;
    return ball.position;
  };
  return group;
}
