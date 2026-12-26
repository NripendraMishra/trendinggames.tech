// Gets things ready for the graphics card before anyone looks: their pictures, their shaders, their shapes. Else the picture
// would stop at each new door.
import { PerspectiveCamera, Scene } from 'three';
import { shrink } from './pictures.js';

/** lights: as many and of the same kinds as in the house, for they are part of every shader. inTurn: see turns.js. pictureShare: of the width and height of every picture, 1 is all.
 * Returns { upload(texture), warm(object) }: promises. */
export function createWorkshop(renderer, lights, inTurn, pictureShare) {
  const scene = new Scene();
  const eye = new PerspectiveCamera();
  scene.add(...lights);

  async function upload(texture) {
    if (pictureShare < 1) await shrink(texture, pictureShare);
    await inTurn(() => renderer.initTexture(texture));
  }

  /** Its shaders are made while the game goes on. Then it is drawn once on a single point, which the next frame covers. */
  async function warm(object) {
    await renderer.compileAsync(object, eye, scene);
    const parts = [];
    object.traverse((part) => part.isMesh && parts.push(part));
    await Promise.all(parts.map((part) => inTurn(() => draw(part))));
  }

  function draw(part) {
    const { width, height } = renderer.domElement;
    const [wasClearing, parent, wasCulled] = [renderer.autoClear, part.parent, part.frustumCulled];
    renderer.autoClear = false;
    part.frustumCulled = false;
    scene.add(part);
    renderer.setScissorTest(true);
    renderer.setScissor(0, 0, 1, 1);
    renderer.render(scene, eye);
    renderer.setScissorTest(false);
    parent?.add(part);
    [renderer.autoClear, part.frustumCulled] = [wasClearing, wasCulled];
  }

  return { upload, warm };
}
