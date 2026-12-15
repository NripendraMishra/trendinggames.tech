// The player's own health on the page: the bar, red arrows to whoever hit them, and the wait for a new car.
import { FULL_HEALTH } from './health.js';

const ARROWS = 3; // at once, the oldest making way
const ARROW_TIME = 1.3; // seconds

export function createHealthHud(player) {
  const bar = document.getElementById('health');
  const amount = bar.querySelector('b');
  const wrecked = document.getElementById('wrecked');
  const wait = wrecked.querySelector('b');
  const layer = document.getElementById('arrows');
  const arrows = Array.from({ length: ARROWS }, () => {
    const element = document.createElement('i');
    layer.append(element);
    return { element, from: null, left: 0 };
  });
  let next = 0;

  function showArrow(arrow, cameraYaw, dt) {
    arrow.left = Math.max(0, arrow.left - dt);
    arrow.element.style.opacity = Math.min(1, arrow.left / 0.5);
    if (arrow.left === 0) return;
    const { car } = player;
    const angle = Math.atan2(arrow.from.x - car.x, arrow.from.z - car.z) - cameraYaw; // a growing yaw turns left
    arrow.element.style.transform = `rotate(${-angle}rad)`;
  }

  return {
    /** After every simulation step. */
    notice(events) {
      for (const { type, fighter, from } of events) {
        if (type !== 'hurt' || fighter !== player) continue;
        Object.assign(arrows[next], { from, left: ARROW_TIME });
        next = (next + 1) % ARROWS;
      }
    },
    show(cameraYaw, dt) {
      const health = player.health / FULL_HEALTH;
      bar.style.setProperty('--health', health);
      bar.style.setProperty('--soon', Math.min(1, health + player.healLeft / FULL_HEALTH));
      bar.classList.toggle('low', health > 0 && health < 0.3);
      amount.textContent = Math.ceil(player.health);
      wrecked.hidden = player.wreckTime <= 0;
      wait.textContent = Math.ceil(player.wreckTime);
      arrows.forEach((arrow) => showArrow(arrow, cameraYaw, dt));
    },
  };
}
