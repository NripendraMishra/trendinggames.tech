// All that flashes, flies, smokes and shines in a fight, gathered in one place.
import * as THREE from 'three';
import { createBoostTrail } from './boost-trail.js';
import { createCarEffects } from './car-effects.js';
import { createComicWords } from './comic-words.js';
import { createDamageEffects } from './damage-effects.js';
import { createFightEffects } from './fight-effects.js';
import { createGlow } from './glow.js';
import { createRocketTrail } from './rocket-trail.js';
import { isWrecked } from './fighter.js';
import { ITEMS } from './items.js';
import { THEME } from './theme.js';

const above = ({ x, y, z }, height) => ({ x, y: y + height, z });

export function createEffects(world, camera, paintOf) {
  const glow = createGlow();
  const carEffects = world.fighters.map(createCarEffects);
  const fightEffects = createFightEffects(world.arena, glow);
  const damageEffects = createDamageEffects(paintOf);
  const words = createComicWords(camera);
  const trail = createBoostTrail();
  const rocketTrail = createRocketTrail();
  const group = new THREE.Group();
  group.add(...carEffects.map((effects) => effects.group), fightEffects.group, damageEffects.group, words.group, trail.mesh, rocketTrail.mesh, glow.points);
  let time = 0;

  /** The things that shine for as long as they are there. */
  function lightUp(poses) {
    const pulse = 1 + Math.sin(time * 6) * 0.12;
    for (const box of world.boxes) if (box.waits === 0) glow.shine(above(box, 1.25), THEME.items[box.item], 3.2 * pulse, 0.2);
    for (const thrown of world.thrown) glow.shine(thrown, THEME.items[thrown.item], ITEMS[thrown.item].radius * 5, 0.35);
    world.fighters.forEach((fighter, i) => {
      const pose = poses[i];
      const behind = { x: pose.x - Math.sin(pose.yaw) * 2.2, y: pose.y + 0.55, z: pose.z - Math.cos(pose.yaw) * 2.2 };
      if (isWrecked(fighter)) glow.shine(above(pose, 1), THEME.trail[1], 4.5 + Math.sin(time * 23 + i) * 0.7, 0.3);
      else if (pose.boostTime > 0) glow.shine(behind, THEME.trail[1], 2.4 + Math.sin(time * 50) * 0.3, 0.6);
      if (fighter.shieldTime > 0) glow.shine(above(pose, 1), THEME.shield, 6.5 * pulse, 0.12);
      if (fighter.healLeft > 0) glow.shine(above(pose, 1), THEME.healing[0], 5 * pulse, 0.16);
      if (fighter.pull) glow.shine(above(pose, 1), THEME.magnetBeam, 5 * pulse, 0.2);
    });
  }

  return {
    group,
    /** After every simulation step. */
    notice(events) {
      world.fighters.forEach(({ car }, i) => carEffects[i].notice(car));
      for (const watcher of [fightEffects, damageEffects, words]) watcher.notice(events);
      rocketTrail.notice(world.thrown);
    },
    step(poses, dt) {
      time += dt;
      carEffects.forEach((effects, i) => effects.step(poses[i], dt));
      fightEffects.step(dt);
      damageEffects.step(world.fighters, dt);
      words.step(dt);
      trail.step(world.fighters, dt);
      rocketTrail.step(dt);
      lightUp(poses);
      glow.step(dt);
    },
  };
}
