// The player's car on show for the garage, turning slowly on a container's roof with the harbour behind it.
import { CONTAINER } from './arena.js';
import { createCarView } from './car-view.js';

const SPOT = { x: 40, y: CONTAINER.height, z: 44 }; // the roof of a court's outer container
const TURN = 0.45; // radians per second

/** colours: as for createCarView. */
export function createGarageView(colours) {
  const view = createCarView(colours, 'You');
  const pose = { ...SPOT, yaw: 0.6, pitch: 0, roll: 0, steer: 0.5, driftSide: 0, vx: 0, vz: 0, turnRate: 0, boostTime: 0 };
  view.group.visible = false;
  return {
    group: view.group,
    spot: SPOT,
    repaint: view.repaint,
    hide() { view.group.visible = false; },
    show(dt) {
      view.group.visible = true;
      pose.yaw += TURN * dt;
      view.show(pose, dt);
    },
  };
}
