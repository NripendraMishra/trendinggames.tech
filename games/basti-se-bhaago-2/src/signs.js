// Road signs: a warning before each hairpin, and black-and-yellow arrow boards round the outside of sharp bends.
// Both are on the far side of the road or ahead, where the headlights find them.
import * as THREE from 'three';
import { SIGN_BEYOND, findSharpBends } from './roadside.js';

const WEDGE_ROOM = 0.9; // metres of ground on each side: where the rock between two roads begins
const BOARD_BEYOND = 1.9; // metres: the wide boards
const BOARD_EVERY = 5.5; // metres

/** course.forks: where another road leaves this one, and on which side: [{ at, side, board: 'petrol' if that shows the right way, else both lead home }]. course.boards: [{ s, side, kind: 'town' or 'petrol' }]. */
export function addSigns(road, ground, stretches, { forks = [], boards: announced = [] }) {
  const post = new THREE.MeshStandardMaterial({ color: '#777a7d', metalness: 0.6, roughness: 0.5 });
  const bends = findSharpBends(road);
  const boards = { left: signFace(256, 256, (draw) => paintArrow(draw, false)), right: signFace(256, 256, (draw) => paintArrow(draw, true)) };
  const warnings = { left: signFace(256, 256, (draw) => paintWarning(draw, false)), right: signFace(256, 256, (draw) => paintWarning(draw, true)) };

  const stand = (s, side, face, size, height) => {
    const at = road.at(s, side * (road.halfWidthAt(s) + SIGN_BEYOND));
    const sign = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, height + 0.8, 8), post);
    pole.position.set(0, height / 2 - 0.4, -0.04);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(size, size), face);
    plate.position.y = height;
    sign.add(pole, plate);
    sign.position.set(at.x, at.y, at.z);
    sign.rotation.y = at.heading; // faces the car coming up to it
    sign.traverse((part) => (part.receiveShadow = true));
    stretches.add(s, sign);
    return sign;
  };

  for (const { s, side, kind } of announced) {
    const sign = stand(s, side, signFace(512, 256, { town: paintTown, petrol: paintPetrol }[kind]), 1, 1.75);
    sign.children[1].scale.set(2, 1, 1);
    const { x, z } = road.at(s, side * (road.halfWidthAt(s) + BOARD_BEYOND));
    Object.assign(sign.position, { x, z });
  }
  for (const { at, side, board } of forks) {
    let s = at;
    while (ground.roomAt(s, side) < WEDGE_ROOM) s++;
    const sign = stand(s, side, signFace(512, 256, board === 'petrol' ? paintPetrol : paintFork), 1, 1.75);
    sign.children[1].scale.set(2, 1, 1);
    const { x, z } = road.at(s, side * (road.halfWidthAt(s) + ground.roomAt(s, side)));
    Object.assign(sign.position, { x, z });
  }
  for (const { from, to, turn, warnAt } of bends) {
    const way = turn > 0 ? 'left' : 'right';
    const outside = turn > 0 ? 1 : -1;
    stand(warnAt, -1, warnings[way], 0.85, 2); // on the car's own side
    // turned a little back towards the car, which meets them one after the other
    for (let s = from + 3; s < to; s += BOARD_EVERY) stand(s, outside, boards[way], 0.62, 1.25).rotation.y -= turn > 0 ? 0.45 : -0.45;
  }
}

function paintTown(draw) {
  paintPanel(draw, '#4f5d4c', '#c9c2a4');
  draw.font = 'bold 74px "Nirmala UI", "Noto Sans Devanagari", sans-serif';
  draw.fillText('स्वागत है', 256, 108);
  draw.font = 'bold 44px system-ui, sans-serif';
  draw.fillText('HILL STATION', 256, 196);
  draw.strokeStyle = '#5d0d08'; // and somebody has thought better of it
  draw.lineWidth = 9;
  for (const [from, to] of [[84, 60], [62, 98]]) {
    draw.beginPath();
    draw.moveTo(104, from);
    draw.lineTo(412, to);
    draw.stroke();
  }
}

// the pump is on the left, says the arrow
function paintPetrol(draw) {
  paintPanel(draw, '#8e1c12', '#e2d9bb');
  draw.font = 'bold 84px "Nirmala UI", "Noto Sans Devanagari", sans-serif';
  draw.fillText('पेट्रोल', 300, 116);
  draw.font = 'bold 56px system-ui, sans-serif';
  draw.fillText('PETROL', 300, 206);
  draw.lineWidth = 24;
  draw.beginPath();
  draw.moveTo(146, 128);
  draw.lineTo(44, 128);
  draw.moveTo(86, 82);
  draw.lineTo(40, 128);
  draw.lineTo(86, 174);
  draw.stroke();
}

function paintPanel(draw, ground, ink) {
  draw.fillStyle = ground;
  draw.fillRect(0, 0, 512, 256);
  draw.strokeStyle = draw.fillStyle = ink;
  draw.lineWidth = 10;
  draw.strokeRect(10, 10, 492, 236);
  draw.textAlign = 'center';
}

// Both ways lead home, says the board between the two roads; somebody has scratched both out.
function paintFork(draw) {
  draw.fillStyle = '#a9a692';
  draw.fillRect(0, 0, 512, 256);
  draw.strokeStyle = draw.fillStyle = '#16140f';
  draw.lineWidth = 12;
  draw.strokeRect(10, 10, 492, 236);
  draw.font = 'bold 88px "Nirmala UI", "Noto Sans Devanagari", sans-serif';
  draw.textAlign = 'center';
  for (const way of [-1, 1]) {
    const x = 256 + way * 122;
    draw.fillText('घर', x, 112);
    draw.lineWidth = 22;
    draw.beginPath();
    draw.moveTo(x - way * 70, 190);
    draw.lineTo(x + way * 60, 190);
    draw.moveTo(x + way * 28, 156);
    draw.lineTo(x + way * 66, 190);
    draw.lineTo(x + way * 28, 224);
    draw.stroke();
  }
  draw.strokeStyle = '#5d0d08';
  draw.lineWidth = 7;
  for (const x of [134, 378]) {
    for (const lean of [-26, -6, 16, 34]) {
      draw.beginPath();
      draw.moveTo(x - 74, 70 + lean);
      draw.lineTo(x + 78, 94 - lean * 0.7);
      draw.stroke();
    }
  }
}

function signFace(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.6, side: THREE.DoubleSide });
}

function paintArrow(draw, isRight) {
  draw.fillStyle = '#b58a10';
  draw.fillRect(0, 0, 256, 256);
  if (isRight) draw.setTransform(-1, 0, 0, 1, 256, 0);
  draw.strokeStyle = '#0c0b09';
  draw.lineWidth = 62;
  draw.beginPath();
  draw.moveTo(180, 10);
  draw.lineTo(80, 128);
  draw.lineTo(180, 246);
  draw.stroke();
}

function paintWarning(draw, isRight) {
  if (isRight) draw.setTransform(-1, 0, 0, 1, 256, 0);
  draw.lineJoin = 'round';
  draw.beginPath();
  draw.moveTo(128, 30);
  draw.lineTo(236, 218);
  draw.lineTo(20, 218);
  draw.closePath();
  draw.fillStyle = '#b9b5a8';
  draw.fill();
  draw.strokeStyle = '#8e1710';
  draw.lineWidth = 24;
  draw.stroke();
  draw.strokeStyle = draw.fillStyle = '#100f0d';
  draw.lineWidth = 13; // the hairpin: up, round and back down
  draw.beginPath();
  draw.moveTo(152, 196);
  draw.lineTo(152, 130);
  draw.arc(130, 130, 22, 0, Math.PI, true);
  draw.lineTo(108, 160);
  draw.stroke();
  draw.beginPath();
  draw.moveTo(108, 190);
  draw.lineTo(90, 158);
  draw.lineTo(126, 158);
  draw.fill();
}
