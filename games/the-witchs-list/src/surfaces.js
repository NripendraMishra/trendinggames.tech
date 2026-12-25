// The materials of walls, floors and woodwork. A picture is brought once, however many rooms use it.
import { AdditiveBlending, CanvasTexture, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three';

const SHARPNESS = 8; // of pictures seen from the side
const BUMPY = new Set(['old_wooden_floor_02', 'floor_tiles_06', 'herringbone_parquet', 'monastery_stone_floor', 'castle_brick_07', 'old_planks_02', 'weathered_planks']); // they come with bumps and shine

/** Returns { wall(picture), floor(picture), carpet(picture), wood, ceiling, brass, cloth(colour), garden, moonlight, ready }. ready: a promise. */
export function createSurfaces() {
  const loader = new TextureLoader();
  const waiting = [];
  const made = new Map();

  function picture(name, isColour = true) {
    let texture;
    waiting.push(new Promise((resolve, reject) => {
      texture = loader.load(`./pictures/${name}.webp`, resolve, undefined, () => reject(new Error(`the picture ${name} did not come`)));
    }));
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.anisotropy = SHARPNESS;
    if (isColour) texture.colorSpace = SRGBColorSpace;
    return texture;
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
