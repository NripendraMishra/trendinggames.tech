// The night round the road: sky with stars, the moon, rows of far ridges fading into moonlit haze, a few village
// lights deep in the valley. All of it stays centred on the car, so it never gets nearer.
import * as THREE from 'three';
import { createRandom } from './random.js';

// ahead and to the right, over the gorge: it lights her from behind, and the rock face on the left from the front
export const MOON_DIRECTION = new THREE.Vector3(0.34, 0.36, -0.87).normalize();

const HAZE = new THREE.Color('#2b3f60'); // low over the valley
const ZENITH = new THREE.Color('#050914');
// metres away, peak height, colour at the top: paler with distance
const RIDGES = [
  { distance: 1500, height: 300, colour: '#2a3c5a', seed: 5 },
  { distance: 950, height: 150, colour: '#1a2840', seed: 2 },
  { distance: 560, height: 48, colour: '#0f1a2c', seed: 9 },
];
const RIDGE_STEPS = 360;
const VILLAGE_LIGHTS = 46;

// the morning: what the sky turns into, and how much lighter the ridges get
const MORNING = { haze: new THREE.Color('#e6b493'), zenith: new THREE.Color('#5b83b5'), ridges: new THREE.Color(7.5, 4.6, 2.3) };

/** Returns { group, setStrength(share), setDawn(share, sun) }: how bright the night is, and how much of it has turned into morning. */
export function createSky() {
  const group = new THREE.Group();
  const [sky, moon] = [dome(), moonDisc()];
  sky.renderOrder = 1; // last of the solid things, so it is only worked out where it shows
  moon.renderOrder = 2;
  const ridges = RIDGES.map(ridge);
  const lights = villageLights();
  group.add(sky, moon, ...ridges, lights);
  group.traverse((object) => (object.frustumCulled = false));
  const painted = [];
  const gone = new THREE.Color(0, 0, 0); // the moon and the village's lamps, in the morning
  group.traverse((part) => part.material?.color && painted.push({ material: part.material, full: part.material.color.clone(), morning: ridges.includes(part) ? MORNING.ridges : gone }));
  let [strength, dawn] = [1, 0];
  function paint() {
    sky.material.uniforms.strength.value = strength;
    sky.material.uniforms.dawn.value = dawn;
    for (const { material, full, morning } of painted) material.color.copy(full).multiplyScalar(strength).lerp(morning, dawn);
  }
  function setStrength(share) {
    strength = share;
    paint();
  }
  /** sun: the way to it. */
  function setDawn(share, sun) {
    dawn = share;
    moon.visible = lights.visible = share < 0.5;
    sky.material.uniforms.sun.value.copy(sun);
    paint();
  }
  return { group, setStrength, setDawn };
}

function dome() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { strength: { value: 1 }, dawn: { value: 0 }, sun: { value: new THREE.Vector3(0, 1, 0) }, dayHaze: { value: MORNING.haze }, dayZenith: { value: MORNING.zenith }, haze: { value: HAZE }, zenith: { value: ZENITH }, moon: { value: MOON_DIRECTION } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 haze, zenith, moon, sun, dayHaze, dayZenith;
      uniform float strength, dawn;
      varying vec3 vDir;
      float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise(vec3 p) {
        vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      void main() {
        vec3 d = normalize(vDir);
        float up = clamp(d.y, 0.0, 1.0);
        vec3 colour = mix(haze, zenith, pow(up, 0.42));
        float toMoon = max(dot(d, moon), 0.0);
        colour += vec3(0.30, 0.38, 0.52) * (pow(toMoon, 40.0) * 0.35 + pow(toMoon, 900.0) * 0.9);
        // thin cloud, brighter near the moon
        vec3 c = vec3(d.x, d.y * 3.2, d.z) * 4.0;
        float cloud = noise(c) * 0.55 + noise(c * 2.3) * 0.3 + noise(c * 5.1) * 0.15;
        cloud = smoothstep(0.5, 0.85, cloud) * smoothstep(0.02, 0.2, d.y);
        colour += vec3(0.16, 0.2, 0.28) * cloud * (0.25 + 1.3 * pow(toMoon, 10.0));
        // stars: a few cells of a fine grid, each a round dot
        vec3 g = d * 210.0;
        vec3 cell = floor(g);
        float star = step(0.9965, hash(cell)) * smoothstep(0.45, 0.0, length(fract(g) - 0.5));
        colour += vec3(0.8, 0.87, 1.0) * star * (0.3 + hash(cell + 3.0)) * smoothstep(0.06, 0.3, d.y) * (1.0 - cloud);
        // the morning, reddest round the sun; the cloud catches it from below
        float toSun = max(dot(d, sun), 0.0);
        vec3 day = mix(dayHaze, dayZenith, pow(up, 0.5));
        day += vec3(1.0, 0.46, 0.16) * (pow(toSun, 5.0) * 0.35 + pow(toSun, 60.0) * 0.8) + vec3(1.0, 0.85, 0.6) * pow(toSun, 2600.0) * 14.0;
        day = mix(day, vec3(1.0, 0.66, 0.5), cloud * (0.25 + 0.5 * pow(toSun, 3.0)));
        gl_FragColor = vec4(mix(colour * strength, day, dawn), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(1900, 48, 32), material);
}

function moonDisc() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const draw = canvas.getContext('2d');
  draw.beginPath();
  draw.arc(128, 128, 128, 0, 7);
  draw.clip();
  draw.fillStyle = '#f3f1e6';
  draw.fillRect(0, 0, 256, 256);
  const random = createRandom(21);
  for (let i = 0; i < 34; i++) { // the dark seas
    const x = 40 + random() * 160;
    const y = 30 + random() * 150;
    const r = 12 + random() * 34;
    const blur = draw.createRadialGradient(x, y, 0, x, y, r);
    blur.addColorStop(0, 'rgba(120,124,135,0.3)');
    blur.addColorStop(1, 'rgba(120,124,135,0)');
    draw.fillStyle = blur;
    draw.fillRect(0, 0, 256, 256);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(42, 48),
    new THREE.MeshBasicMaterial({ map, fog: false, color: new THREE.Color(1.7, 1.7, 1.7), depthWrite: false }),
  );
  disc.position.copy(MOON_DIRECTION).multiplyScalar(1800);
  disc.lookAt(0, 0, 0);
  return disc;
}

function ridge({ distance, height, colour, seed }) {
  const random = createRandom(seed);
  const waves = Array.from({ length: 9 }, (_, k) => ({ turns: 2 * Math.round(1.75 ** (k + 1)), size: 1 / 1.62 ** k, phase: random() * 6.28 }));
  const positions = [];
  const colours = [];
  const index = [];
  const top = new THREE.Color(colour);
  for (let i = 0; i <= RIDGE_STEPS; i++) {
    const a = (i / RIDGE_STEPS) * Math.PI * 2;
    const shape = waves.reduce((sum, w) => sum + (1 - Math.abs(Math.sin((a * w.turns) / 2 + w.phase))) * w.size, 0);
    const peak = height * (shape / 1.6 - 0.25);
    // the foot of every ridge melts into the haze
    for (const [y, tone] of [[-700, HAZE], [peak - distance * 0.16, HAZE], [peak, top]]) {
      positions.push(Math.sin(a) * distance, y, Math.cos(a) * distance);
      colours.push(tone.r, tone.g, tone.b);
    }
    if (i === RIDGE_STEPS) continue;
    for (const row of [0, 1]) {
      const p = i * 3 + row;
      index.push(p, p + 1, p + 3, p + 1, p + 4, p + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(index);
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
}

function villageLights() {
  const random = createRandom(4);
  const positions = [];
  for (let i = 0; i < VILLAGE_LIGHTS; i++) {
    const village = Math.floor(random() * 3); // three clusters on the far slope
    const a = Math.PI - 0.35 - village * 0.42 + (random() - 0.5) * 0.12;
    const distance = 540 - random() * 60;
    positions.push(Math.sin(a) * distance, -70 - village * 18 + random() * 22, Math.cos(a) * distance);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ color: '#ffb765', size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 });
  return new THREE.Points(geometry, material);
}
