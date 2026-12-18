// Headless check of every course: node checks/check-road.mjs [folder for maps]
// The road must not run into itself, jump, or be steeper or tighter than a car can take.
import { writeFileSync } from 'node:fs';
import { createWays } from '../src/ways.js';
import { COLUMNS } from '../src/ground.js';
import { testRoad } from '../src/courses/test-road.js';
import { LEVELS } from '../src/courses/index.js';

const LIMITS = { room: 6, slope: 0.09, radius: 12, step: 1.2 };
const PARTING = 60; // metres after a fork on which the two roads are still close
for (const course of [testRoad, ...LEVELS]) {
  const { list } = createWays(course);
  const forks = list.slice(1).map(({ road }) => road.from);
  list.forEach((way, i) => check(way, i ? `${course.name}, wrong road ${i}` : course.name, forks));
}

function check({ road, ground }, name, forks) {
  const isParting = (s) => forks.some((from) => s >= from && s < from + PARTING);
  const problems = [];
  const found = { room: Infinity, slope: 0, radius: Infinity, top: -Infinity };
  const path = [];
  let hairpins = 0;
  let wasSharp = false;

  for (let s = road.from; s < road.end; s++) {
    const [here, next] = [road.at(s), road.at(s + 1)];
    path.push(here);
    const radius = 1 / Math.max(1e-6, Math.abs(road.curvatureAt(s)));
    const isSharp = radius < 18;
    if (isSharp && !wasSharp) hairpins++;
    wasSharp = isSharp;
    found.radius = Math.min(found.radius, radius);
    found.slope = Math.max(found.slope, Math.abs(road.slopeAt(s)));
    found.top = Math.max(found.top, here.y);
    if (Math.hypot(next.x - here.x, next.y - here.y, next.z - here.z) > LIMITS.step) problems.push(`the road jumps at ${s} m`);
    for (const side of [-1, 1]) {
      const room = ground.roomAt(s, side);
      if (!isParting(s)) found.room = Math.min(found.room, room);
      if (!isParting(s) && room < LIMITS.room) problems.push(`only ${room.toFixed(1)} m of ground on side ${side} at ${s} m`);
      for (let c = 0; c < COLUMNS; c++) {
        const at = ground.column(s, side, c);
        if (![at.x, at.y, at.z].every(Number.isFinite)) problems.push(`broken ground at ${s} m, column ${c}`);
      }
    }
  }
  if (found.slope > LIMITS.slope) problems.push(`too steep: ${(found.slope * 100).toFixed(1)}%`);
  if (found.radius < LIMITS.radius) problems.push(`too tight: ${found.radius.toFixed(1)} m radius`);

  console.log(`${name}: ${road.end} m, ${hairpins} hairpins, tightest radius ${found.radius.toFixed(1)} m, steepest ${(found.slope * 100).toFixed(1)}%, top ${found.top.toFixed(0)} m, least room ${found.room.toFixed(1)} m`);
  if (process.argv[2]) writeFileSync(`${process.argv[2]}/${name}.svg`, map(path, road));
  problems.slice(0, 20).forEach((problem) => console.error(problem));
  if (problems.length) process.exitCode = 1;
}

function map(path, road) {
  const [xs, zs] = [path.map((p) => p.x), path.map((p) => p.z)];
  const [left, top] = [Math.min(...xs) - 70, Math.min(...zs) - 70];
  const line = path.map((p) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`).join(' ');
  const marks = path.filter((_, i) => (i + road.start) % 50 === 0).map((p, i) => `<text x="${p.x + 5}" y="${p.z}" font-size="11">${road.start + 40 + i * 50}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left} ${top} ${Math.max(...xs) - left + 70} ${Math.max(...zs) - top + 70}"><rect x="${left}" y="${top}" width="100%" height="100%" fill="#fff"/><polyline points="${line}" fill="none" stroke="#333" stroke-width="7"/>${marks}</svg>`;
}
