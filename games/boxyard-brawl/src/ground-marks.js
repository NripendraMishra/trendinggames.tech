// Lumpy flat patches on the ground: paint splashes and the burnt spots blasts leave. The oldest makes way.
import * as THREE from 'three';

/** A lumpy round patch, one metre in radius, with drops round it. */
function splatShape() {
  const lumps = 26;
  const outline = Array.from({ length: lumps }, (_, i) => {
    const angle = (i / lumps) * Math.PI * 2;
    const reach = 0.62 + (i % 2) * 0.16 + Math.sin(i * 2.7) * 0.14;
    return new THREE.Vector2(Math.cos(angle) * reach, Math.sin(angle) * reach);
  });
  const blob = new THREE.Shape();
  blob.setFromPoints(new THREE.SplineCurve([...outline, outline[0]]).getPoints(90));
  const drops = [[0.95, 0.1, 0.09], [-0.8, 0.6, 0.11], [0.2, -1, 0.08], [0.55, 0.85, 0.07], [-0.95, -0.35, 0.07]].map(([x, y, size]) => {
    const drop = new THREE.Shape();
    drop.absarc(x, y, size, 0, Math.PI * 2);
    return drop;
  });
  return new THREE.ShapeGeometry([blob, ...drops]).rotateX(-Math.PI / 2);
}

/** lift: metres over the ground; two kinds of marks on one spot need different ones, or they flicker. */
export function createGroundMarks({ count, size, lift, opacity = 1, roughness = 0.25 }) {
  const shape = splatShape();
  const group = new THREE.Group();
  let next = 0;
  for (let i = 0; i < count; i++) {
    const mark = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({
      roughness, polygonOffset: true, polygonOffsetFactor: -3, transparent: opacity < 1, opacity, depthWrite: opacity === 1,
    }));
    mark.receiveShadow = true;
    mark.visible = false;
    group.add(mark);
  }
  return {
    group,
    add({ x, y, z }, colour) {
      const mark = group.children[next % count];
      mark.visible = true;
      mark.material.color.set(colour);
      mark.position.set(x, y + lift + (next % count) * 0.002, z);
      mark.rotation.y = Math.random() * 6;
      mark.scale.setScalar(size);
      next++;
    },
  };
}
