// Everything round the field: advertising boards, sight screens, stands full of people, the roof and the floodlights.
import { AdditiveBlending, BufferGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Sprite, SpriteMaterial, Vector2 } from 'three';
import { BOARDS, MIDDLE, STANDS } from './field.js';
import { picture } from './picture.js';
import { seededRandom } from './random.js';

const LOWER = { rows: 22, from: STANDS, height: 1.7, deep: 0.85, rise: 0.46 };
const UPPER = { rows: 18, from: STANDS + 13, height: 14.5, deep: 0.82, rise: 0.62 };
const PEOPLE = 64; // across one picture of the crowd
const SEAT = 0.56; // metres each
const SHIRTS = ['#24489a', '#24489a', '#24489a', '#345fb5', '#1a3473', '#8f3038', '#a5484c', '#d5d3cb', '#c9c2b2', '#b98f3a', '#30333b', '#3b3f49', '#55685a', '#737b86', '#59616e'];
const SKINS = ['#8d5a3a', '#a86f48', '#c48a5e', '#6d432b', '#d9a77f'];

function paintCrowd(ctx, w, h) {
  const random = seededRandom(21);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const wide = w / PEOPLE;
  const tall = h / 4;
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < PEOPLE; i++) {
      if (random() < 0.07) continue; // an empty seat
      const x = (i + 0.5) * wide + (random() - 0.5) * 4;
      const base = (row + 1) * tall;
      const top = base - tall * (0.72 + random() * 0.14);
      const skin = pick(SKINS);
      const shirt = pick(SHIRTS);
      ctx.fillStyle = shirt;
      ctx.beginPath();
      ctx.roundRect(x - wide * 0.36, top + tall * 0.27, wide * 0.72, tall, wide * 0.2);
      ctx.fill();
      ctx.fillStyle = 'rgb(0 0 0 / 0.22)';
      ctx.fillRect(x - wide * 0.36, base - tall * 0.24, wide * 0.72, tall * 0.24);
      ctx.strokeStyle = random() < 0.5 ? shirt : skin;
      ctx.lineWidth = wide * 0.16;
      ctx.lineCap = 'round';
      if (random() < 0.2) { // arms up
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(x + side * wide * 0.28, top + tall * 0.36);
          ctx.lineTo(x + side * wide * (0.34 + random() * 0.1), top - tall * 0.02);
          ctx.stroke();
        }
      }
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.ellipse(x, top + tall * 0.15, wide * 0.19, tall * 0.125, 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = random() < 0.25 ? pick(SHIRTS) : '#1c1512';
      ctx.beginPath();
      ctx.ellipse(x, top + tall * 0.105, wide * 0.2, tall * 0.085, 0, Math.PI, 0);
      ctx.fill();
    }
  }
}

/** People on every row: standing strips, one ring per row, all in one mesh. They shift about a little, each in their own time. */
function crowd(clock) {
  const map = picture(2048, 512, paintCrowd, { repeat: true, anisotropy: 4 });
  const random = seededRandom(5);
  const places = [];
  const uvs = [];
  const index = [];
  const parts = 144;
  for (const tier of [LOWER, UPPER]) {
    for (let row = 0; row < tier.rows; row++) {
      const r = tier.from + (row + 0.55) * tier.deep;
      const y = tier.height + row * tier.rise;
      const turns = Math.round((2 * Math.PI * r) / (PEOPLE * SEAT));
      const shift = random();
      const band = Math.floor(random() * 4) / 4;
      const first = places.length / 3;
      for (let i = 0; i <= parts; i++) {
        const a = (i / parts) * Math.PI * 2;
        for (const up of [0, 1]) {
          places.push(Math.sin(a) * r, y + up * 1.12, Math.cos(a) * r);
          uvs.push((i / parts) * turns + shift, band + up * 0.249);
        }
        if (i < parts) index.push(first + i * 2, first + i * 2 + 1, first + i * 2 + 2, first + i * 2 + 1, first + i * 2 + 3, first + i * 2 + 2);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(places, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const material = new MeshLambertMaterial({ map, alphaTest: 0.5, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.clock = clock;
    // the back rows of each tier sit in the shade of what is above them
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float shade;').replace('#include <begin_vertex>', `#include <begin_vertex>
      float upper = step(${(UPPER.height - 0.5).toFixed(1)}, position.y);
      float rows = mix((position.y - ${LOWER.height.toFixed(1)}) / ${(LOWER.rows * LOWER.rise).toFixed(1)}, (position.y - ${UPPER.height.toFixed(1)}) / ${(UPPER.rows * UPPER.rise).toFixed(1)}, upper);
      shade = mix(1.25, 0.6, smoothstep(0.25, 1.0, rows));`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float clock;\nvarying float shade;').replace('#include <map_fragment>', `
      float seat = floor(vMapUv.x * ${PEOPLE}.0) + floor(vMapUv.y * 4.0) * 17.0;
      float mood = fract(sin(seat * 12.9898) * 43758.5);
      vec2 at = vMapUv;
      at.y = clamp(at.y - 0.012 * (0.5 + 0.5 * sin(clock * (1.5 + mood * 3.0) + mood * 40.0)) * step(0.45, mood), floor(vMapUv.y * 4.0) / 4.0 + 0.002, 1.0);
      diffuseColor *= texture2D(map, at);
      diffuseColor.rgb *= shade * (0.8 + 0.3 * mood);`);
  };
  return new Mesh(geometry, material);
}

function stairs(tier) {
  const points = [new Vector2(tier.from, 0)];
  for (let row = 0; row < tier.rows; row++) {
    const y = tier.height + row * tier.rise - 0.05;
    points.push(new Vector2(tier.from + row * tier.deep, y), new Vector2(tier.from + (row + 1) * tier.deep, y));
  }
  return points;
}

function building() {
  const concrete = new MeshLambertMaterial({ color: '#8b9099', side: DoubleSide });
  const steel = new MeshLambertMaterial({ color: '#dfe4ea', side: DoubleSide });
  const group = new Group();
  const lathe = (points, material) => group.add(new Mesh(new LatheGeometry(points, 96), material));
  lathe(stairs(LOWER), concrete);
  const upper = stairs(UPPER);
  upper[0] = new Vector2(UPPER.from, UPPER.height - 2.4);
  lathe(upper, concrete);
  const back = UPPER.from + UPPER.rows * UPPER.deep;
  const top = UPPER.height + UPPER.rows * UPPER.rise + 5.5;
  lathe([new Vector2(back, 0), new Vector2(back, top)], concrete);
  lathe([new Vector2(back + 1.5, top + 0.4), new Vector2(UPPER.from - 2, top + 2.6), new Vector2(UPPER.from - 2, top + 1.7), new Vector2(back + 1.5, top - 0.4)], steel);
  // a band with lights and words between the tiers
  const words = picture(2048, 96, (ctx, w, h) => {
    ctx.fillStyle = '#0c2350';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f4b400';
    ctx.font = '800 58px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('CRICKET DUEL     PLAY A FRIEND     TRENDINGGAMES.TECH', 90, h / 2 + 3);
  }, { repeat: true });
  words.repeat.x = 12;
  const band = new Mesh(new CylinderGeometry(UPPER.from - 0.1, UPPER.from - 0.1, 1.9, 96, 1, true), new MeshBasicMaterial({ map: words, side: DoubleSide }));
  flip(band.geometry);
  band.position.y = UPPER.height - 1.3;
  group.add(band);
  return group;
}

/** Pictures on a ring are seen from inside, so they are turned round. */
function flip(geometry) {
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
}

function boards() {
  const map = picture(4096, 128, (ctx, w, h) => {
    const signs = [['#0b3fa8', '#ffffff', 'TRENDINGGAMES.TECH'], ['#f4b400', '#14202e', 'CRICKET DUEL'], ['#b3202c', '#ffffff', 'PAINTBALL BRAWL'], ['#0f7a4d', '#ffffff', 'BOXYARD BRAWL']];
    signs.forEach(([back, front, text], i) => {
      ctx.fillStyle = back;
      ctx.fillRect((i * w) / 4, 0, w / 4, h);
      ctx.fillStyle = front;
      ctx.font = '900 78px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, ((i + 0.5) * w) / 4, h / 2 + 4, w / 4 - 60);
    });
  }, { repeat: true, anisotropy: 16 });
  map.repeat.x = 13;
  const ring = new Mesh(new CylinderGeometry(BOARDS, BOARDS, 0.95, 128, 1, true), new MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.25, side: DoubleSide }));
  flip(ring.geometry);
  ring.position.y = 0.5;
  return ring;
}

/** The floodlights: lamps glows only when they are on. */
function floodlights() {
  const group = new Group();
  const lamps = new MeshBasicMaterial({
    map: picture(256, 160, (ctx, w, h) => {
      ctx.fillStyle = '#39414c';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < 8; x++) {
        for (let y = 0; y < 5; y++) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc((x + 0.5) * 32, (y + 0.5) * 32, 12, 0, 7);
          ctx.fill();
        }
      }
    }),
    fog: false,
  });
  const halo = new SpriteMaterial({
    map: picture(128, 128, (ctx, w) => {
      const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      g.addColorStop(0, 'rgb(255 255 255 / 1)');
      g.addColorStop(0.16, 'rgb(235 243 255 / 0.55)');
      g.addColorStop(0.45, 'rgb(190 215 255 / 0.12)');
      g.addColorStop(1, 'rgb(170 200 255 / 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, w);
    }),
    blending: AdditiveBlending, depthWrite: false, transparent: true, fog: false,
  });
  const steel = new MeshLambertMaterial({ color: '#9aa3ad' });
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    const x = Math.sin(a) * 112;
    const z = Math.cos(a) * 112;
    const mast = new Mesh(new CylinderGeometry(0.7, 1.3, 54, 10), steel);
    mast.position.set(x, 27, z);
    const panel = new Mesh(new PlaneGeometry(15, 9.4), lamps);
    panel.position.set(x * 0.985, 55, z * 0.985);
    panel.lookAt(0, 0, 0);
    const glow = new Sprite(halo);
    glow.scale.setScalar(52);
    glow.position.set(x * 0.97, 55, z * 0.97);
    group.add(mast, panel, glow);
  }
  return { group, lamps, halo };
}

export function makeStands() {
  const clock = { value: 0 };
  const group = new Group();
  const { group: masts, lamps, halo } = floodlights();
  group.add(crowd(clock), building(), boards(), masts);
  const dark = new MeshLambertMaterial({ color: '#10233f' });
  for (const side of [-1, 1]) { // a dark sheet behind each bowler's arm, so that the white ball can be seen
    const screen = new Mesh(new PlaneGeometry(13, 5.4), dark);
    screen.position.set(0, 2.9, side * (BOARDS - 0.8));
    screen.rotation.y = side > 0 ? Math.PI : 0;
    group.add(screen);
  }
  group.position.z = MIDDLE;
  return {
    group,
    setLit(isLit) {
      lamps.color.set(isLit ? '#ffffff' : '#9fb0c4');
      halo.opacity = isLit ? 1 : 0;
    },
    update: (seconds) => { clock.value = seconds; },
  };
}
