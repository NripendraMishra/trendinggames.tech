// The materials of walls, floors and woodwork. A picture is brought when the first room uses it, and stays.
import { AdditiveBlending, CanvasTexture, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Texture, ImageBitmapLoader } from 'three';

const SHARPNESS = 8; // of pictures seen from the side
const TRY_AGAIN = 2000; // milliseconds after a picture did not come
const BUMPY = new Set(['old_wooden_floor_02', 'floor_tiles_06', 'herringbone_parquet', 'monastery_stone_floor', 'castle_brick_07', 'old_planks_02', 'weathered_planks']); // they come with bumps and shine

/** upload(texture): a promise that the graphics card has it. Returns { wall(picture), floor(picture), carpet(picture), wood, ceiling, brass, cloth(colour), garden, moonlight, ready }.
 * ready: a promise of all the pictures that were asked for until now. */
export function createSurfaces(upload) {
  const loader = new ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const waiting = [];
  const made = new Map();

  function picture(name, isColour = true) {
    const texture = new Texture();
    texture.flipY = false; // the loader does it
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.anisotropy = SHARPNESS;
    if (isColour) texture.colorSpace = SRGBColorSpace;
    waiting.push(bring(name, texture));
    return texture;
  }

  async function bring(name, texture) {
    while (!texture.image) {
      try {
        texture.image = await loader.loadAsync(`./pictures/${name}.webp`);
      } catch {
        await new Promise((resolve) => { setTimeout(resolve, TRY_AGAIN); });
      }
    }
    texture.needsUpdate = true;
    await upload(texture);
    texture.image.close();
  }

  function once(name, make) {
    if (!made.has(name)) made.set(name, make());
    return made.get(name);
  }

  const bumpy = (name) => new MeshStandardMaterial({ map: picture(`${name}_diffuse`), normalMap: picture(`${name}_nor_gl`, false), roughnessMap: picture(`${name}_rough`, false) });
  const plain = (name, roughness) => new MeshStandardMaterial({ map: picture(name), roughness });
  return {
    wall: (name) => once(name, () => (BUMPY.has(name) ? bumpy(name) : plain(name, 0.86))),
    floor: (name) => once(name, () => bumpy(name)),
    carpet: (name) => once(name, () => plain(name, 0.97)),
    cloth: (colour) => once(`cloth ${colour}`, () => new MeshStandardMaterial({ color: colour, roughness: 0.95, side: DoubleSide })),
    wood: new MeshStandardMaterial({ map: picture('wood'), roughness: 0.42 }),
    ceiling: new MeshStandardMaterial({ color: 0xaca99f, roughness: 0.95 }),
    brass: new MeshStandardMaterial({ color: 0xce9a4a, roughness: 0.38, metalness: 1 }),
    garden: new MeshBasicMaterial({ map: picture('outside') }),
    moonlight: new MeshBasicMaterial({ map: moonPicture(), color: 0x7ea4ea, transparent: true, opacity: 0.2, blending: AdditiveBlending, depthWrite: false }),
    get ready() { return Promise.all(waiting); },
  };
}

/** The window as the moon draws it on the floor: eight soft panes. */
function moonPicture() {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [128, 256];
  const context = canvas.getContext('2d');
  context.filter = 'blur(5px)';
  context.fillStyle = '#fff';
  for (let row = 0; row < 4; row++) for (const x of [18, 69]) context.fillRect(x, 18 + row * 56, 41, 46);
  return new CanvasTexture(canvas);
}
