// Big sprayed pictures on the containers' sides, all from one painted sheet, so they cost one draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONTAINER, YARD_HALF } from './arena.js';
import { THEME } from './theme.js';

const CELL = { width: 512, height: 256 }; // pixels of one picture; two beside each other
const PICTURE = { width: 6, height: 3 }; // metres
const PROUD = 0.04; // metres in front of the ribs
const INK = '#1b2240';

/** Draws the current path the way a sprayer does: white rim, dark line, bright fill. */
function spray(ctx, colour) {
  ctx.lineJoin = 'round';
  ctx.lineWidth = 34;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.lineWidth = 18;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = colour;
  ctx.fill();
}

function shape(ctx, points, colour) {
  ctx.beginPath();
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  spray(ctx, colour);
}

const starPoints = (spikes, outer, inner, x = 0, y = 0, stretch = 1) => Array.from({ length: spikes * 2 }, (_, i) => {
  const angle = (i * Math.PI) / spikes - Math.PI / 2;
  const reach = i % 2 ? inner : outer;
  return [x + Math.cos(angle) * reach * stretch, y + Math.sin(angle) * reach];
});

function word(ctx, text, colour, size, tilt = -0.07) {
  ctx.save();
  ctx.rotate(tilt);
  ctx.font = `900 ${size}px "Arial Black", Impact, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const [width, ink] of [[36, '#ffffff'], [20, INK]]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = ink;
    ctx.strokeText(text, 0, 6);
  }
  ctx.fillStyle = colour;
  ctx.fillText(text, 0, 6);
  ctx.restore();
}

function drawEyes(ctx, y, isAngry) {
  for (const side of [-1, 1]) {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(side * 26, y, 10, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!isAngry) continue;
    ctx.lineWidth = 11;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(side * 48, y - 34);
    ctx.lineTo(side * 12, y - 18);
    ctx.stroke();
  }
}

/** Each picture is drawn round (0, 0) in a cell of 512 × 256 pixels. */
const PICTURES = [
  (ctx, [first]) => { shape(ctx, starPoints(5, 108, 56), first); drawEyes(ctx, 0, false); },
  (ctx, [, second]) => shape(ctx, [[20, -104], [-92, 16], [-18, 16], [-44, 104], [92, -26], [16, -26]], second),
  (ctx, [first, second]) => { shape(ctx, starPoints(13, 108, 72, 0, 0, 2.05), first); word(ctx, 'SPLAT!', second, 88); },
  (ctx, [, second]) => { // an angry face
    ctx.beginPath();
    ctx.arc(0, 0, 98, 0, Math.PI * 2);
    spray(ctx, second);
    drawEyes(ctx, -14, true);
    ctx.lineWidth = 13;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.arc(0, 78, 42, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  },
  (ctx, [first]) => word(ctx, 'ZOOM', first, 124),
  (ctx, [first, second]) => [-120, 0, 120].forEach((x, i) =>
    shape(ctx, [[x - 60, -84], [x, -84], [x + 62, 0], [x, 84], [x - 60, 84], [x + 2, 0]], i % 2 ? first : second)),
  (ctx, [first, second]) => { // a crown
    shape(ctx, [[-128, 80], [-150, -62], [-70, 4], [0, -96], [70, 4], [150, -62], [128, 80]], second);
    for (const x of [-70, 0, 70]) {
      ctx.fillStyle = first;
      ctx.beginPath();
      ctx.arc(x, 46, 15, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  (ctx, [first, second]) => { // a flame
    for (const [size, colour] of [[1, first], [0.52, second]]) {
      ctx.save();
      ctx.translate(0, (1 - size) * 84);
      ctx.scale(size, size);
      ctx.beginPath();
      ctx.moveTo(0, 104);
      ctx.bezierCurveTo(-130, 100, -110, -10, -62, -46);
      ctx.bezierCurveTo(-56, -10, -34, -4, -26, -14);
      ctx.bezierCurveTo(-40, -70, 6, -90, 22, -112);
      ctx.bezierCurveTo(22, -60, 120, 0, 92, 60);
      ctx.bezierCurveTo(76, 96, 40, 104, 0, 104);
      spray(ctx, colour);
      ctx.restore();
    }
  },
];
const COLUMNS = 2;
const ROWS = PICTURES.length / COLUMNS;

function paintSheet() {
  const canvas = document.createElement('canvas');
  canvas.width = CELL.width * COLUMNS;
  canvas.height = CELL.height * ROWS;
  const ctx = canvas.getContext('2d');
  PICTURES.forEach((draw, i) => {
    ctx.save();
    ctx.translate((i % COLUMNS + 0.5) * CELL.width, (Math.floor(i / COLUMNS) + 0.5) * CELL.height);
    draw(ctx, THEME.graffiti[i % THEME.graffiti.length]);
    ctx.restore();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** The sheet's picture number i on a flat card at { x, y, z }, facing yaw. */
function createCard(i, { x, y, z, yaw }) {
  const card = new THREE.PlaneGeometry(PICTURE.width, PICTURE.height);
  const { uv } = card.attributes;
  const column = i % COLUMNS;
  const row = ROWS - 1 - Math.floor(i / COLUMNS);
  for (let corner = 0; corner < uv.count; corner++) {
    uv.setXY(corner, (uv.getX(corner) + column) / COLUMNS, (uv.getY(corner) + row) / ROWS);
  }
  return card.rotateY(yaw).translate(x, y, z);
}

/** The long sides of the yard's containers and, here and there, the wall round it. */
function cardSpots(arena) {
  const out = CONTAINER.width / 2 + PROUD;
  const spots = [];
  for (const { x, z, yaw, levels } of arena.containers) {
    for (const turn of [0, Math.PI]) {
      const facing = yaw + turn;
      const level = levels - 1; // of a stack the upper one: it is seen over the others
      spots.push({ x: x + Math.sin(facing) * out, y: (level + 0.5) * CONTAINER.height, z: z + Math.cos(facing) * out, yaw: facing });
    }
  }
  for (let side = 0; side < 4; side++) {
    const yaw = (side * Math.PI) / 2;
    for (const along of [-0.8, -0.4, 0.4, 0.8].map((share) => share * YARD_HALF)) {
      spots.push({
        x: Math.sin(yaw) * (YARD_HALF - PROUD) + Math.cos(yaw) * along, y: CONTAINER.height * 1.5,
        z: Math.cos(yaw) * (YARD_HALF - PROUD) - Math.sin(yaw) * along, yaw: yaw + Math.PI,
      });
    }
  }
  return spots;
}

export function createGraffitiView(arena) {
  const cards = cardSpots(arena).map((spot, i) => createCard((i * 3 + Math.floor(i / 8)) % PICTURES.length, spot));
  const mesh = new THREE.Mesh(mergeGeometries(cards), new THREE.MeshLambertMaterial({ map: paintSheet(), alphaTest: 0.5 }));
  mesh.receiveShadow = true;
  return mesh;
}
