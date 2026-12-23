// The way of a ball as dots, and a ring where it lands: what the bowler sees of his aim, and the replay of a leg before. Then a mark
// where it did land.
import { CircleGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, RingGeometry, SphereGeometry } from 'three';

const DOTS = 34;
const AIM = '#e3202c'; // stands out on the pale pitch and on the grass
const flat = (geometry, color, opacity) => {
  const mesh = new Mesh(geometry.rotateX(-Math.PI / 2), new MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, toneMapped: false, fog: false }));
  mesh.renderOrder = 5;
  mesh.position.y = 0.03;
  mesh.visible = false;
  return mesh;
};

export function makeAim() {
  const group = new Group();
  const target = flat(new RingGeometry(0.17, 0.23, 40), AIM, 0.95);
  const landed = flat(new CircleGeometry(0.085, 24), '#ffffff', 0.95);
  const dots = new InstancedMesh(new SphereGeometry(0.034, 8, 6), new MeshBasicMaterial({ color: AIM, toneMapped: false, fog: false, depthTest: false }), DOTS);
  dots.renderOrder = 6;
  dots.frustumCulled = false;
  dots.visible = false;
  group.add(target, landed, dots);
  const at = new Matrix4();
  const put = (mesh, { x, z }) => {
    mesh.visible = true;
    mesh.position.x = x;
    mesh.position.z = z;
  };
  return {
    group,
    show(path) {
      put(target, path.bounce);
      landed.visible = false;
      dots.visible = true;
      for (let i = 0; i < DOTS; i++) {
        const { x, y, z } = path.at((path.time * (i + 0.5)) / DOTS);
        dots.setMatrixAt(i, at.makeTranslation(x, y, z));
      }
      dots.instanceMatrix.needsUpdate = true;
    },
    /** He runs in: only the ring stays. */
    hideWay() {
      dots.visible = false;
    },
    land: (place) => put(landed, place),
    hide() {
      for (const mesh of [target, landed, dots]) mesh.visible = false;
    },
  };
}
