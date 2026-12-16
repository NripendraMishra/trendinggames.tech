// Drawn on the page over the cars: a name and a small health bar above each rival and the health each hit costs.
// Only for cars in plain sight, or hiding behind a container would be pointless.
import * as THREE from 'three';
import { clearShare } from './collisions.js';
import { FULL_HEALTH } from './health.js';
import { isWrecked } from './fighter.js';

const BAR = { height: 2.7, range: 60 }; // metres above the wheels; metres from the camera
const NUMBER = { life: 0.9, rise: 1.6, height: 2.2 }; // seconds, metres, metres

export function createCarLabels(arena, camera, player, people) {
  const layer = document.getElementById('labels');
  const bars = new Map(); // rival → its element
  let numbers = []; // { element, x, y, z, age }
  const point = new THREE.Vector3();
  const page = { width: innerWidth, height: innerHeight }; // kept: asking between two changes makes the browser lay out the page again
  addEventListener('resize', () => Object.assign(page, { width: innerWidth, height: innerHeight }));

  const addElement = (className) => {
    const element = document.createElement('div');
    element.className = className;
    layer.append(element);
    return element;
  };

  /** Puts an element over a spot in the yard, or hides it when that is not on the screen. */
  function place(element, x, y, z) {
    point.set(x, y, z).project(camera);
    const isOnScreen = point.z < 1 && Math.abs(point.x) < 1.1 && Math.abs(point.y) < 1.1;
    element.hidden = !isOnScreen;
    if (isOnScreen) {
      element.style.transform = `translate(${((point.x + 1) / 2) * page.width}px, ${((1 - point.y) / 2) * page.height}px) translate(-50%, -50%)`;
    }
  }

  function isInSight({ x, y, z }) {
    return camera.position.distanceTo(point.set(x, y, z)) < BAR.range
      && clearShare(arena, camera.position, { x, y: y + 1.5, z }, 0) === 1;
  }

  function showBar(fighter, pose) {
    if (!bars.has(fighter)) bars.set(fighter, addElement('bar'));
    const bar = bars.get(fighter);
    const { name } = people[fighter.id];
    if (bar.dataset.name !== name) bar.dataset.name = name; // online it changes
    if (isWrecked(fighter) || !isInSight(pose)) {
      bar.hidden = true;
      return;
    }
    bar.style.setProperty('--health', fighter.health / FULL_HEALTH);
    place(bar, pose.x, pose.y + BAR.height, pose.z);
  }

  return {
    /** After every simulation step. */
    notice(events) {
      for (const { type, fighter, amount } of events) {
        if (type !== 'hurt' || Math.round(amount) < 1) continue;
        const { x, y, z } = fighter.car;
        if (fighter !== player && !isInSight(fighter.car)) continue;
        const element = addElement(fighter === player ? 'number own' : 'number');
        element.textContent = Math.round(amount);
        element.style.fontSize = `${Math.round(24 + amount * 0.7)}px`;
        numbers.push({ element, x, y: y + NUMBER.height, z, age: 0 });
      }
    },
    /** target: the car a phone's own aim has picked, if any; its name stands out. */
    show(fighters, poses, dt, target) {
      fighters.forEach((fighter, i) => {
        if (fighter === player) return;
        showBar(fighter, poses[i]);
        bars.get(fighter).classList.toggle('target', fighter.car === target);
      });
      for (const number of numbers) {
        number.age += dt;
        const share = Math.min(1, number.age / NUMBER.life);
        place(number.element, number.x, number.y + NUMBER.rise * Math.sqrt(share), number.z);
        number.element.style.opacity = Math.min(1, (1 - share) * 3);
        if (share === 1) number.element.remove();
      }
      numbers = numbers.filter(({ age }) => age < NUMBER.life);
    },
  };
}
