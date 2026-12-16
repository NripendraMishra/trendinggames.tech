// Tells the player that a rocket is after them: a flashing word, an arrow to where it comes from, and beeps that
// get quicker as it nears.
const BEEPS = { near: 0.09, perMetre: 0.006 }; // seconds between two

/** The nearest rocket after this fighter: { x, z, distance }, or null. */
function nearestChaser(world, fighter) {
  let nearest = null;
  for (const { prey, x, z } of world.thrown) {
    if (prey !== fighter) continue;
    const distance = Math.hypot(x - fighter.car.x, z - fighter.car.z);
    if (!nearest || distance < nearest.distance) nearest = { x, z, distance };
  }
  return nearest;
}

/** beep(): plays one. */
export function createRocketWarning(world, player, beep) {
  const element = document.getElementById('rocket-warning');
  const arrow = element.querySelector('i');
  let wait = 0; // seconds to the next beep
  return {
    show(cameraYaw, dt) {
      const chaser = nearestChaser(world, player);
      element.hidden = !chaser;
      wait -= dt;
      if (!chaser) return;
      const angle = Math.atan2(chaser.x - player.car.x, chaser.z - player.car.z) - cameraYaw; // a growing yaw turns left
      arrow.style.transform = `rotate(${-angle}rad)`;
      if (wait > 0 || dt === 0) return;
      wait = BEEPS.near + chaser.distance * BEEPS.perMetre;
      beep();
    },
  };
}
