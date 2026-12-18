// The car's papers, propped against the steering wheel. In the car's own space. The print: art/make_car_papers.py.
import * as THREE from 'three';

const SIZE = { wide: 0.25, tall: 0.333 };
const AT = new THREE.Vector3(0.35, 0.925, -0.292);
const LEANS = 0.42; // radians, as the wheel does
const ADDRESS = -0.066; // metres up from the paper's middle
const BENT = 0.011;
const LIT = 0.95;

/** Returns { mesh, update(time), placeOf(up, away) }: the last gives a point over the paper, from its address line, in the car's space. */
export function createCarPapers(texture) {
  const shape = new THREE.PlaneGeometry(SIZE.wide, SIZE.tall, 12, 1);
  const { position } = shape.attributes;
  for (let i = 0; i < position.count; i++) position.setZ(i, Math.cos((position.getX(i) / SIZE.wide) * Math.PI) * BENT);
  const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ map: texture, color: new THREE.Color().setScalar(LIT), fog: false, side: THREE.DoubleSide }));
  mesh.position.copy(AT);
  mesh.rotation.x = -LEANS;

  return {
    mesh,
    update: (time) => (mesh.rotation.z = Math.sin(time * 0.9) * 0.008),
    placeOf: (up, away) => new THREE.Vector3(0, ADDRESS + up, away).applyEuler(new THREE.Euler(-LEANS, 0, 0)).add(AT),
  };
}
