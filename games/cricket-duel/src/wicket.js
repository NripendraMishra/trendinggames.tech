// Three stumps and two bails, standing or knocked over by the ball.
import { CylinderGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { STUMP_HEIGHT, WICKET_WIDTH } from './field.js';

const GRAVITY = 9.81;
const RADIUS = 0.018;
const APART = WICKET_WIDTH / 2 - RADIUS;

export function makeWicket() {
  const wood = new MeshStandardMaterial({ color: '#f3c63f', roughness: 0.45 });
  const group = new Group();
  const add = (mesh) => {
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  const stumps = [-1, 0, 1].map((side) => {
    const stump = add(new Mesh(new CylinderGeometry(RADIUS, RADIUS, STUMP_HEIGHT, 12).translate(0, STUMP_HEIGHT / 2, 0), wood));
    return { stump, x: side * APART };
  });
  const bails = [-1, 1].map((side) => ({ bail: add(new Mesh(new CylinderGeometry(0.009, 0.009, 0.105, 8).rotateZ(Math.PI / 2), wood)), side }));

  /** since: seconds after a ball hit it at x (metres from its middle), or null while it stands. */
  function showAt(since, x = 0) {
    const t = since === null ? 0 : Math.max(0, since);
    const isDown = since !== null && since > 0;
    for (const { stump, x: home } of stumps) {
      const near = Math.max(0, 1 - Math.abs(x - home) / 0.16); // the one that is hit goes back most
      const lean = isDown ? Math.min(Math.PI / 2 - 0.02, (0.18 + near * 5) * t + (near > 0.35 ? 9 * t * t : 0)) : 0;
      stump.rotation.set(near > 0.35 ? -lean : -Math.min(lean, 0.16), 0, isDown ? (home - x) * Math.min(t * 6, 1) * 1.2 : 0);
      stump.position.set(home, RADIUS * Math.sin(lean), near > 0.6 ? -Math.min(t * 1.8, 0.8) : 0);
    }
    for (const { bail, side } of bails) {
      const fall = STUMP_HEIGHT + 0.008 + (isDown ? 2.6 * t - (GRAVITY * t * t) / 2 : 0);
      const low = 0.01;
      const flown = Math.min(t, (2.6 + Math.sqrt(2.6 ** 2 + 2 * GRAVITY * STUMP_HEIGHT)) / GRAVITY);
      bail.position.set((side * APART) / 2 + side * flown * 0.7, Math.max(low, fall), -flown * (1.6 + side * 0.4));
      bail.rotation.set(flown * 9, flown * 7 * side, flown * 11 * (fall > low ? 1 : 0));
    }
  }
  showAt(null);
  return { group, showAt };
}
