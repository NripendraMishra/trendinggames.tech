// The mark on the car that a rocket will chase or a phone's throw has picked: four turning brackets
// round it, in white, so that they show on any ground.
import * as THREE from 'three';

const RING = { inner: 2.3, outer: 2.9, rim: 0.18, height: 0.12, turns: 1.6 }; // metres; radians per second
const COLOURS = { mark: '#ffffff', rim: '#1b2240' };

export function createTargetView() {
  const group = new THREE.Group();
  const addArc = (grow, colour, height, start) => {
    const pad = grow / RING.outer; // radians: the rim goes round the ends too
    const arc = new THREE.RingGeometry(RING.inner - grow, RING.outer + grow, 10, 1, start - pad, Math.PI / 3.2 + pad * 2).rotateX(-Math.PI / 2);
    arc.translate(0, height, 0);
    group.add(new THREE.Mesh(arc, new THREE.MeshBasicMaterial({ color: colour })));
  };
  for (let i = 0; i < 4; i++) {
    addArc(RING.rim, COLOURS.rim, 0, (i * Math.PI) / 2);
    addArc(0, COLOURS.mark, 0.03, (i * Math.PI) / 2);
  }
  group.visible = false;
  return {
    group,
    /** car: the one to mark, or null. */
    show(car, dt) {
      group.visible = Boolean(car);
      if (!car) return;
      group.position.set(car.x, car.y + RING.height, car.z);
      group.rotation.y += RING.turns * dt;
    },
  };
}
