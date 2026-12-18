// The house at the end of the last level: the driver's, or Naina's in the secret ending. Its windows are lit at night, and go out
// as it gets light. Naina's door opens for her.
import * as THREE from 'three';
import { withWallUv } from './townscape.js';
import { haloTexture } from './halo.js';
import { placeOfHome } from './way-home.js';

const STONE = { name: 'HomeStone', brighter: 2.6 }; // it gets the masonry; that texture is dark
const PANE = { lit: new THREE.Color('#ffb45e').multiplyScalar(2.2), dark: new THREE.Color('#1c2a38') };
const WARMTH = { colour: new THREE.Color('#ffb070'), share: 0.05 }; // what its own lamps light of it
const GLOWS = [[-2.5, 1.9], [2.5, 1.9]]; // before the windows: metres across and up
// the same house in other colours: nobody who has seen both endings should take one for the other
const NAINAS = { HomeWall: '#b98a5e', HomeBand: '#3d6a55', HomeBlue: '#7a2c20' };
const DOOR = { opens: -1.75, light: new THREE.Color('#ffab5c'), shines: 0.85, halo: { at: [0, 1.5, 0.3], size: 4.2, strength: 0.5 } }; // radians
const HALO = { size: 3.6, strength: 0.34, ahead: 0.35 };

/** model: the loaded home.glb. home: the course's. Returns { group, setDawn(share), setNainas(isHers), setDoor(share, light) }: how far it is open, and how much light comes out of it. */
export function addHome(road, model, textures, home) {
  const group = model.clone();
  const { x, y, z, heading } = placeOfHome(road, home);
  group.position.set(x, y, z);
  group.rotation.y = heading;
  const materials = new Map();
  group.traverse((part) => {
    if (!part.isMesh) return;
    part.castShadow = part.receiveShadow = true;
    const { name } = part.material;
    if (name === STONE.name) part.geometry = withWallUv(part.geometry);
    if (!materials.has(name)) materials.set(name, dress(part.material, textures));
    part.material = materials.get(name);
  });
  const halo = new THREE.SpriteMaterial({ map: haloTexture(), color: '#ff9d45', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false });
  for (const [across, up] of GLOWS) {
    const glow = new THREE.Sprite(halo);
    glow.position.set(across, up, HALO.ahead);
    glow.scale.setScalar(HALO.size);
    group.add(glow);
  }

  function setDawn(share) {
    materials.get('HomePane').color.lerpColors(PANE.lit, PANE.dark, share);
    for (const material of materials.values()) if (material.emissive) material.emissiveIntensity = WARMTH.share * (1 - share);
    halo.opacity = HALO.strength * (1 - share);
  }

  const door = group.getObjectByName('Door');
  const doorway = materials.get('HomeDark');
  const shine = new THREE.Sprite(halo.clone());
  shine.position.set(...DOOR.halo.at);
  shine.scale.setScalar(DOOR.halo.size);
  group.add(shine);
  function setDoor(share, light) {
    door.rotation.y = DOOR.opens * share;
    doorway.emissive.copy(DOOR.light);
    doorway.emissiveIntensity = DOOR.shines * light;
    shine.material.opacity = DOOR.halo.strength * light;
    shine.visible = light > 0;
  }

  const own = new Map([...materials].map(([name, { color }]) => [name, color.clone()]));
  function setNainas(isHers) {
    for (const [name, colour] of Object.entries(NAINAS)) {
      const material = materials.get(name);
      if (isHers) material.color.set(colour);
      else material.color.copy(own.get(name));
      material.emissive.copy(material.color).multiply(WARMTH.colour);
    }
  }
  setDawn(0);
  setDoor(0, 0);
  return { group, setDawn, setNainas, setDoor };
}

function dress(material, textures) {
  if (material.name === 'HomePane') return new THREE.MeshBasicMaterial({ name: material.name });
  const own = material.clone();
  if (own.name === STONE.name) {
    own.map = own.emissiveMap = textures.masonry;
    own.color.multiplyScalar(STONE.brighter);
  }
  own.emissive.copy(own.color).multiply(WARMTH.colour);
  return own;
}
