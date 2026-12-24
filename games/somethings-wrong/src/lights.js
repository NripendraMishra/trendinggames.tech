// The room's light: the bulb on its wire, the moon through the window, and what the walls throw back of both.
import { AdditiveBlending, BufferGeometry, CanvasTexture, Color, CubeCamera, HalfFloatType, HemisphereLight, PerspectiveCamera, PMREMGenerator, PointLight, Points, PointsMaterial, Scene, SpotLight, Vector3, WebGLCubeRenderTarget } from 'three';

const BULB = { colour: 0xffb066, candela: 26 };
const MOON = { colour: 0x8fb4ff, candela: 420, to: [0.1, 0, 0.4] };
const BOUNCE = { burning: 1.5, dark: 3 }; // the walls' share: more in the dark, where the eyes get used to it
const NIGHT = { sky: 0x31456e, ground: 0x0a0d16, strength: 0.95 }; // so that the dark still has shapes in it
const HALO = { size: 0.95, strength: 0.42 };
const CHILL = { bulb: 0.16, bounce: 0.24 }; // what the coldest house takes from the bulb and from the walls
const HEAD = new Vector3(0, 1.4, 0.9); // where the walls' light is measured

/**
 * room: the scene of a room's walls. Returns { measure(renderer, scene), show(brightness, chill), redrawMoon(), dispose() };
 * measure once, with everything in its place; show once for every picture. chill: 0 as ever, 1 the coldest. */
export function createLights(scene, room, moonFrom) {
  const glass = room.getObjectByName('bulb_glass');
  glass.castShadow = false;

  const bulb = new PointLight(BULB.colour, BULB.candela, 0, 2);
  bulb.castShadow = true;
  bulb.shadow.mapSize.set(1024, 1024);
  bulb.shadow.camera.near = 0.08;
  bulb.shadow.camera.far = 9;
  bulb.shadow.bias = -0.002;
  bulb.shadow.normalBias = 0.02;
  bulb.shadow.radius = 5;
  bulb.shadow.autoUpdate = false; // or every drawing of the scene would make it anew, and there are two in a frame

  const hook = room.getObjectByName('bulb');
  glass.geometry.computeBoundingBox();
  bulb.position.copy(glass.geometry.boundingBox.getCenter(new Vector3()));
  hook.add(bulb);

  // A point, not a sprite: the pass that darkens the corners leaves points out and would take a sprite for a wall.
  const halo = new Points(new BufferGeometry().setFromPoints([new Vector3()]),
    new PointsMaterial({ map: haloPicture(), color: BULB.colour, size: HALO.size, transparent: true, blending: AdditiveBlending, depthWrite: false }));
  halo.position.copy(bulb.position);
  hook.add(halo);

  const moon = new SpotLight(MOON.colour, MOON.candela, 0, 0.3, 0.4, 2);
  moon.position.set(...moonFrom);
  moon.target.position.set(...MOON.to);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  moon.shadow.camera.near = 2;
  moon.shadow.camera.far = 16;
  moon.shadow.bias = -0.0006;
  moon.shadow.normalBias = 0.02;
  moon.shadow.radius = 3;
  moon.shadow.autoUpdate = false; // the moon stands still: call redrawMoon when something in its light has moved
  const night = new HemisphereLight(NIGHT.sky, NIGHT.ground, NIGHT.strength);
  scene.add(moon, moon.target, night);
  redrawMoon();

  const colour = new Color(BULB.colour);
  let isShadowOld = true;
  const bounce = {}; // burning, dark: what the walls throw back, as render targets

  function redrawMoon() {
    moon.shadow.needsUpdate = true;
  }

  function show(brightness, chill = 0) {
    halo.material.opacity = HALO.strength * brightness;
    bulb.intensity = BULB.candela * brightness * (1 - CHILL.bulb * chill);
    glass.material.emissive.copy(colour);
    glass.material.emissiveIntensity = 0.02 + 22 * brightness ** 2;
    const isBurning = brightness > 0.02;
    if (isBurning && isShadowOld) bulb.shadow.needsUpdate = true; // every second time: the bulb swings slowly, and its shadow is a third of the work
    isShadowOld = !isBurning || !isShadowOld; // things move in the dark
    scene.environment = (isBurning ? bounce.burning : bounce.dark)?.texture ?? null;
    scene.environmentIntensity = isBurning ? BOUNCE.burning * brightness * (1 - CHILL.bounce * chill) : BOUNCE.dark;
  }

  /** Two rounds: the second one sees the walls already lit by the first. */
  function measure(renderer, scene) {
    const generator = new PMREMGenerator(renderer);
    const nothing = generator.fromScene(new Scene()); // walls that throw back no light yet: without any, every material would be made twice
    bounce.burning = bounce.dark = nothing;
    makeMaterials(renderer, scene);
    for (const [name, brightness] of [['burning', 1], ['dark', 0]]) {
      for (let round = 0; round < 2; round++) {
        show(brightness);
        const target = new WebGLCubeRenderTarget(256, { type: HalfFloatType });
        const eye = new CubeCamera(0.05, 30, target);
        eye.position.copy(HEAD);
        eye.update(renderer, scene);
        const before = bounce[name];
        bounce[name] = generator.fromCubemap(target.texture);
        target.dispose();
        if (before !== nothing) before.dispose();
      }
    }
    nothing.dispose();
    generator.dispose();
  }

  /** All of them at once, which is much quicker than each when it is first seen. */
  function makeMaterials(renderer, scene) {
    const target = new WebGLCubeRenderTarget(1, { type: HalfFloatType }); // the kind of picture they are drawn into
    show(1);
    renderer.setRenderTarget(target);
    renderer.compile(scene, new PerspectiveCamera());
    renderer.setRenderTarget(null);
    target.dispose();
  }

  function dispose() {
    for (const thing of [bulb, moon, bounce.burning, bounce.dark]) thing?.dispose();
    scene.environment = null;
  }

  return { measure, show, redrawMoon, dispose };
}

function haloPicture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  const glow = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, strength] of [[0, 1], [0.08, 0.55], [0.25, 0.2], [0.55, 0.05], [1, 0]]) glow.addColorStop(at, `rgb(255 255 255 / ${strength})`);
  context.fillStyle = glow;
  context.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}
