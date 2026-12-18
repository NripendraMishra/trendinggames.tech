// Far-off deodars as two crossed pictures each: a real one has over a thousand triangles, a card has four. The pictures
// are taken of the real trees once, at the start, and every level uses them.
import * as THREE from 'three';

const PICTURE = { width: 256, height: 512 };

/** deodars: the loaded scene. Returns { needles (a material), kinds: [{ trunk, crown (meshes), card: { geometry, material } }] }. */
export function createTrees(renderer, deodars, branchTexture) {
  const needles = new THREE.MeshLambertMaterial({ map: branchTexture, alphaTest: 0.35, side: THREE.DoubleSide });
  const kinds = [0, 1, 2].map((k) => {
    const [trunk, crown] = ['Trunk', 'Needles'].map((name) => deodars.getObjectByName(name + k));
    const bounds = new THREE.Box3().union(boundsOf(trunk)).union(boundsOf(crown));
    const reach = Math.max(-bounds.min.x, bounds.max.x, -bounds.min.z, bounds.max.z);
    const map = photograph(renderer, [[trunk.geometry, trunk.material], [crown.geometry, needles]], bounds, reach);
    const material = new THREE.MeshLambertMaterial({ map, alphaTest: 0.3, side: THREE.DoubleSide });
    return { trunk, crown, card: { geometry: crossedCards(bounds, reach), material } };
  });
  return { needles, kinds };
}

function boundsOf({ geometry }) {
  geometry.computeBoundingBox();
  return geometry.boundingBox;
}

function photograph(renderer, parts, bounds, reach) {
  const studio = new THREE.Scene();
  for (const [geometry, { map, color, vertexColors, alphaTest, side }] of parts) {
    // the colours alone: the light is added where the card stands
    studio.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, color, vertexColors, alphaTest, side })));
  }
  const camera = new THREE.OrthographicCamera(-reach, reach, bounds.max.y, bounds.min.y, 0, reach * 4);
  camera.position.z = reach * 2;
  const target = new THREE.WebGLRenderTarget(PICTURE.width, PICTURE.height, {
    type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  });
  renderer.setRenderTarget(target);
  renderer.setClearColor('#0a120c', 0); // dark green behind the needles, so their edges do not turn pale
  renderer.clear();
  renderer.render(studio, camera);
  renderer.setRenderTarget(null);
  return target.texture;
}

function crossedCards(bounds, reach) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const index = [];
  for (const [x, z] of [[1, 0], [0, 1]]) {
    const first = positions.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const out = (u * 2 - 1) * reach;
      positions.push(x * out, bounds.min.y + (bounds.max.y - bounds.min.y) * v, z * out);
      normals.push(0, 1, 0); // lit from above like the branches, whichever way the card faces
      uvs.push(u, v);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}
