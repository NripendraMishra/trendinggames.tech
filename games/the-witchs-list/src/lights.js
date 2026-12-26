// The light of the house: a faint blue night, and the one warm light of the thief's candle or match.
import { BackSide, Color, Float32BufferAttribute, HemisphereLight, Mesh, MeshBasicMaterial, PMREMGenerator, PointLight, Scene, SphereGeometry } from 'three';

const CARRIED = { colour: 0xffb26b, candela: 10, reach: 16, fading: 1.45 }; // fading: 2 would be nature, but then the far wall of a room is black
const NIGHT = { sky: 0x33476f, ground: 0x0b0d14, strength: 0.95, inTheDark: 7, hidden: 15, blind: 0.3 }; // by whose eyes, without a flame. hidden: who peeps through a crack sees nothing else; blind: the witch comes
const EYES = { open: 0.7, shut: 5 }; // how fast they get used to the dark, and to the light again
const SHINE = 0.5; // what metal and polished wood mirror

/** Returns { carried, night, step(dt, fire, eyes), letShine(material) }. fire: { place, strength }, in the house; eyes: 'inTheDark', 'hidden' or 'blind', see NIGHT. */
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
  const night = new HemisphereLight(NIGHT.sky, NIGHT.ground, NIGHT.strength);
  scene.add(carried, night);
  const mirrored = dimRoom(renderer);
  let isTurn = false;

  /** Every second time the light comes along and its shadows are drawn anew, both together: nobody sees it, and it saves a weak machine a sixth of its work. */
  function step(dt, { place, strength }, eyes = 'inTheDark') {
    carried.intensity = CARRIED.candela * strength; // never switched off: another number of lights would mean new shaders, and a halt
    const wanted = strength < 0.1 ? NIGHT[eyes] : NIGHT.strength;
    night.intensity += (wanted - night.intensity) * (1 - Math.exp(-dt * (wanted > night.intensity ? EYES.open : EYES.shut)));
    isTurn = !isTurn;
    if (!isTurn || strength < 0.01) return;
    carried.position.copy(place);
    carried.shadow.needsUpdate = true;
  }

  return {
    carried,
    night,
    step,
    /** For furniture and brass. On walls and floors nobody misses it, and on a weak machine it takes a fifth of the time. */
    letShine: (material) => Object.assign(material, { envMap: mirrored, envMapIntensity: SHINE }),
  };
}

/** Lights of the same kinds as those of the house, that shine on nothing: see workshop.js. */
export function likeInTheHouse() {
  const point = new PointLight();
  point.castShadow = true;
  point.shadow.mapSize.set(16, 16);
  return [point, new HemisphereLight()];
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
