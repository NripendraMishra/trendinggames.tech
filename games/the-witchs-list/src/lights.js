// The light of the house: a faint blue night, and one warm light that the player carries.
// Step 1B turns the carried light into the witch's candle.
import { BackSide, Color, Float32BufferAttribute, HemisphereLight, Mesh, MeshBasicMaterial, PMREMGenerator, PointLight, Scene, SphereGeometry, Vector3 } from 'three';

const CARRIED = { colour: 0xffb26b, candela: 10, reach: 16, fading: 1.45, from: new Vector3(0.26, -0.22, -0.3) }; // fading: 2 would be nature, but then the far wall of a room is black. from: the eyes, to the right hand
const NIGHT = { sky: 0x33476f, ground: 0x0b0d14, strength: 0.95 };
const SHINE = 0.5; // what metal and polished wood mirror

/** Returns { carried, follow(camera), letShine(material) }. */
export function createLights(renderer, scene) {
  const carried = new PointLight(CARRIED.colour, CARRIED.candela, CARRIED.reach, CARRIED.fading);
  carried.castShadow = true;
  carried.shadow.mapSize.set(512, 512);
  carried.shadow.camera.near = 0.06;
  carried.shadow.camera.far = CARRIED.reach;
  carried.shadow.bias = -0.003;
  carried.shadow.normalBias = 0.03;
  carried.shadow.radius = 4;
  carried.shadow.autoUpdate = false; // see follow
  scene.add(carried, new HemisphereLight(NIGHT.sky, NIGHT.ground, NIGHT.strength));
  const mirrored = dimRoom(renderer);
  let isTurn = false;

  /** Every second time the light comes along and its shadows are drawn anew, both together: nobody sees it, and it saves a weak machine a sixth of its work. */
  function follow(camera) {
    isTurn = !isTurn;
    if (!isTurn) return;
    camera.localToWorld(carried.position.copy(CARRIED.from));
    carried.shadow.needsUpdate = true;
  }

  return {
    carried,
    follow,
    /** For furniture and brass. On walls and floors nobody misses it, and on a weak machine it takes a fifth of the time. */
    letShine: (material) => Object.assign(material, { envMap: mirrored, envMapIntensity: SHINE }),
  };
}

/** Something for the metal to mirror: a dim room, a little warmer below and colder above, without anything in it that a floor could show. */
function dimRoom(renderer) {
  const room = new Scene();
  const inside = new SphereGeometry(3, 16, 12);
  const colours = [...inside.attributes.position.array].flatMap((_, i, all) => (i % 3 ? [] : new Color(0x2a1c10).lerp(new Color(0x1a2233), (all[i + 1] / 3 + 1) / 2).toArray()));
  inside.setAttribute('color', new Float32BufferAttribute(colours, 3));
  room.add(new Mesh(inside, new MeshBasicMaterial({ vertexColors: true, side: BackSide })));
  const generator = new PMREMGenerator(renderer);
  const { texture } = generator.fromScene(room);
  generator.dispose();
  return texture;
}
