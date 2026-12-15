// "POW!", "BOOM!" and friends popping up where something hits.
import * as THREE from 'three';
import { ITEMS } from './items.js';
import { THEME } from './theme.js';

const LIFE = 0.6; // seconds
const POP = 0.12; // seconds to full size
const POOL = 8;
const FARTHEST = 60; // metres from the camera
const HARD_BUMP = 13; // m/s
const WIDEST = 0.26; // times its distance: a word beside the camera must not cover the fight
const LIFT = 4; // metres over the spot: the cars' names and the lost health stand below

function drawWord(text, [fill, burst]) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 288;
  const ctx = canvas.getContext('2d');
  ctx.translate(256, 144);
  ctx.lineJoin = 'round';
  for (const [size, colour] of [[1, '#1b2240'], [0.93, '#ffffff'], [0.84, burst]]) {
    ctx.beginPath();
    for (let i = 0; i < 28; i++) {
      const angle = (i / 28) * Math.PI * 2;
      const reach = (i % 2 ? 0.72 : 1 - (i % 4) * 0.06) * size;
      ctx.lineTo(Math.cos(angle) * 250 * reach, Math.sin(angle) * 138 * reach);
    }
    ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
  }
  ctx.rotate(-0.08);
  ctx.font = '900 92px "Arial Black", Impact, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 24;
  ctx.strokeStyle = '#1b2240';
  ctx.strokeText(text, 0, 6, 340);
  ctx.fillStyle = fill;
  ctx.fillText(text, 0, 6, 340);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** What to write for an event, if anything: [word, spot, size in metres]. */
function wordFor(event) {
  if (event.type === 'burst') return event.item === 'barrel' ? ['BOOM!', event, 7] : ['SPLAT!', event, 4.5];
  if (event.type === 'hit' && event.item === 'tyre') return ['POW!', event.fighter.car, 4.5];
  if (event.type === 'hit' && event.item === 'magnet') return ['ZAP!', event.fighter.car, 4.5];
  if (event.type === 'block') return ['BLOCK!', event.fighter.car, 4.5];
  if (event.type === 'bump' && event.strength > HARD_BUMP) return ['CRASH!', event.fighters[1].car, 4.5];
  return null;
}

export function createComicWords(camera) {
  const textures = Object.fromEntries(Object.entries(THEME.words).map(([text, colours]) => [text, drawWord(text, colours)]));
  const group = new THREE.Group();
  const words = Array.from({ length: POOL }, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures['POW!'], depthTest: false }));
    sprite.renderOrder = 8;
    sprite.visible = false;
    group.add(sprite);
    return { sprite, age: LIFE, size: 1 };
  });
  let next = 0;

  function write(text, { x, y, z }, size) {
    const lift = text === 'SPLAT!' || text === 'BOOM!' ? LIFT + ITEMS.barrel.radius : LIFT;
    const distance = camera.position.distanceTo({ x, y: y + lift, z });
    if (distance > FARTHEST) return;
    const word = words[next++ % POOL];
    word.sprite.position.set(x, y + lift, z);
    word.sprite.material.map = textures[text];
    word.sprite.material.rotation = (Math.random() - 0.5) * 0.35;
    Object.assign(word, { age: 0, size: Math.min(size, distance * WIDEST) });
  }

  return {
    group,
    /** After every simulation step. */
    notice(events) {
      for (const event of events) {
        const found = wordFor(event);
        if (found) write(...found);
      }
    },
    step(dt) {
      for (const word of words) {
        word.age += dt;
        const { sprite, age, size } = word;
        sprite.visible = age < LIFE;
        const grown = age < POP ? (age / POP) * 1.25 : 1 + 0.25 * Math.max(0, 1 - (age - POP) / 0.1);
        const left = Math.min(1, (LIFE - age) / 0.15);
        sprite.scale.set(size * grown * left, size * grown * left * 0.5625, 1);
        sprite.position.y += dt * 0.9;
      }
    },
  };
}
