// The brass stick with the wax in it. 0 is the middle of the thief's fist round the stick.
import { CanvasTexture, CylinderGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial, SphereGeometry, Vector2 } from 'three';

const ROUND = 28;
// radius and height, from the bottom to the top
const STICK = [[0, -0.1], [0.046, -0.1], [0.048, -0.096], [0.03, -0.088], [0.014, -0.078], [0.01, -0.06], [0.0105, 0.044], [0.015, 0.05], [0.012, 0.054],
  [0.034, 0.057], [0.037, 0.061], [0.036, 0.0625], [0.0145, 0.06], [0.0135, 0.066], [0.0155, 0.08], [0.0165, 0.082], [0.0125, 0.083], [0.012, 0.07], [0, 0.07]];
const WAX = { foot: 0.07, radius: 0.0112, whole: 0.115, stub: 0.022 }; // metres; stub: what stays when it has burned down
const WICK = 0.009;
const GLOW = { deep: 0.06, colour: 0xff7a26 }; // so far down the light shines through the wax
const DRIPS = [[0.4, 0.02, 0.0028], [1.9, 0.041, 0.0034], [3.1, 0.013, 0.003], [4.4, 0.03, 0.0026], [5.5, 0.052, 0.0032]]; // round it, how long, how thick

export const candleBrass = () => new MeshStandardMaterial({ color: 0xb8863c, roughness: 0.34, metalness: 1 });

/** brass: the material. Returns { group, wick (the place of the flame), burn(share), shine(strength), ember(strength) }. */
export function createCandlestick(brass) {
  const group = new Group();
  const wax = new MeshStandardMaterial({ color: 0xcdbb95, roughness: 0.5, emissive: GLOW.colour, emissiveMap: glowPicture() });
  const dripWax = new MeshStandardMaterial({ color: 0xcdbb95, roughness: 0.45, emissive: GLOW.colour });
  const pool = new MeshStandardMaterial({ color: 0xcdbb95, roughness: 0.2, emissive: GLOW.colour }); // molten, round the wick
  const wickBlack = new MeshStandardMaterial({ color: 0x14100d, roughness: 1, emissive: 0xff4a10 });
  const body = new Mesh(new CylinderGeometry(WAX.radius * 0.94, WAX.radius, 1, ROUND, 1).translate(0, -0.5, 0), [wax, pool, wax]); // hangs from its top, which sinks
  const top = new Group();
  const wick = new Mesh(new CylinderGeometry(0.0009, 0.0011, WICK, 6).translate(0, WICK / 2, 0), wickBlack);
  const drips = DRIPS.map(([round, long, thick]) => {
    const drip = new Mesh(new SphereGeometry(thick, 10, 8), dripWax);
    drip.scale.y = long / thick / 2;
    drip.position.set(Math.cos(round) * WAX.radius * 0.93, 0.001 - long / 2, Math.sin(round) * WAX.radius * 0.93);
    return { drip, long };
  });
  top.add(body, wick, ...drips.map(({ drip }) => drip));
  group.add(new Mesh(new LatheGeometry(STICK.map(([x, y]) => new Vector2(x, y)), ROUND), brass), top);

  function burn(share) {
    const long = WAX.stub + (WAX.whole - WAX.stub) * share;
    body.scale.y = long;
    wax.emissiveMap.repeat.y = long / GLOW.deep;
    wax.emissiveMap.offset.y = 1 - long / GLOW.deep;
    top.position.y = WAX.foot + long;
    for (const { drip, long: length } of drips) drip.visible = length < long - 0.012;
  }

  function shine(strength) {
    wax.emissiveIntensity = 0.75 * strength;
    pool.emissiveIntensity = 0.9 * strength;
    dripWax.emissiveIntensity = 0.28 * strength;
  }

  burn(1);
  return { group, wick, burn, shine, ember: (strength) => { wickBlack.emissiveIntensity = 2.5 * strength; } };
}

/** Bright at the top, black from GLOW.deep downwards. */
function glowPicture() {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [4, 64];
  const context = canvas.getContext('2d');
  const fade = context.createLinearGradient(0, 0, 0, 64);
  for (const [at, grey] of [[0, 255], [0.25, 130], [0.6, 40], [0.95, 0], [1, 0]]) fade.addColorStop(at, `rgb(${grey} ${grey} ${grey})`);
  context.fillStyle = fade;
  context.fillRect(0, 0, 4, 64);
  const texture = new CanvasTexture(canvas); // beyond its edges it goes on as at the edge, which is black
  texture.generateMipmaps = false;
  texture.minFilter = texture.magFilter;
  return texture;
}
