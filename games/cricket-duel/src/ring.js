// The ring where the ball will land, and the one that closes on it: they meet at the perfect moment to press.
import { Group, Mesh, MeshBasicMaterial, RingGeometry } from 'three';

const RADIUS = 0.2;
const CLOSES = 1.5; // metres a second

export function makeRing() {
  const group = new Group();
  const flat = (inner, outer, color, opacity) => {
    const mesh = new Mesh(new RingGeometry(inner, outer, 48).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, toneMapped: false, fog: false }));
    mesh.renderOrder = 5;
    group.add(mesh);
    return mesh;
  };
  const spot = flat(RADIUS * 0.72, RADIUS, '#ffffff', 0.95);
  const closing = flat(0.93, 1, '#ffd23c', 0.95);
  group.position.y = 0.03;
  group.visible = false;
  return {
    group,
    /** untilPerfect: seconds to the perfect press, below 0 after it. */
    show(place, untilPerfect) {
      group.visible = true;
      group.position.x = place.x;
      group.position.z = place.z;
      closing.scale.setScalar(RADIUS + Math.max(0, untilPerfect) * CLOSES);
      spot.material.color.set(Math.abs(untilPerfect) < 0.05 ? '#5dff7a' : '#ffffff');
    },
    hide() {
      group.visible = false;
    },
  };
}
