// The light of a day match and of a floodlit night: sky, sun or floodlights, and what shiny things mirror.
import { BackSide, Color, DirectionalLight, Fog, Group, HemisphereLight, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry } from 'three';
import { MIDDLE } from './field.js';

const REACH = 15; // metres round the middle of the pitch in which people cast a true shadow

const TIMES = {
  day: {
    top: '#2f78c8', low: '#bfdcf2', clouds: 0.75, fog: '#c4dbec', hemisphere: ['#c3d9f2', '#7d8455', 0.62], exposure: 0.9, mirror: 0.3,
    lamps: [{ from: [-56, 50, 14], color: '#ffeccb', power: 4.4 }],
  },
  night: {
    top: '#050a18', low: '#14233f', clouds: 0.12, fog: '#111c30', hemisphere: ['#8fb0e0', '#33502a', 0.42], exposure: 1.18, mirror: 0.3,
    lamps: [[-56, 52, -30, 1.35], [60, 52, -22, 0.95], [-58, 52, 48, 0.8], [52, 52, 52, 0.75]].map(([x, y, z, power], i) => ({ from: [x, y, z], color: '#eaf2ff', power, isSoft: i > 1 })),
  },
};

function makeSky() {
  const material = new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new Color() }, low: { value: new Color() }, clouds: { value: 0 } },
    vertexShader: 'varying vec3 way; void main() { way = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec3 way; uniform vec3 top, low; uniform float clouds;
      float spot(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(spot(i), spot(i + vec2(1, 0)), f.x), mix(spot(i + vec2(0, 1)), spot(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float up = max(way.y, 0.0);
        vec3 sky = mix(low, top, pow(up, 0.55));
        vec2 p = way.xz / (up + 0.18) * 1.6;
        float c = soft(p) * 0.5 + soft(p * 2.1) * 0.27 + soft(p * 4.3) * 0.15 + soft(p * 8.7) * 0.08;
        sky = mix(sky, vec3(1.0), smoothstep(0.52, 0.78, c) * clouds * smoothstep(0.02, 0.25, up));
        gl_FragColor = vec4(sky, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new Mesh(new SphereGeometry(400, 32, 20), material);
  sky.renderOrder = 1; // after everything solid: then only the bit of sky that is seen gets painted
  return sky;
}

/** shadowPixels: along each side of a shadow picture. */
export function makeLight(scene, renderer, shadowPixels) {
  const sky = makeSky();
  const hemisphere = new HemisphereLight();
  const lamps = new Group();
  scene.add(sky, hemisphere, lamps);
  const mirrors = new PMREMGenerator(renderer);

  return function set(name) {
    const time = TIMES[name];
    sky.material.uniforms.top.value.set(time.top);
    sky.material.uniforms.low.value.set(time.low);
    sky.material.uniforms.clouds.value = time.clouds;
    scene.fog = new Fog(time.fog, 90, 420);
    hemisphere.color.set(time.hemisphere[0]);
    hemisphere.groundColor.set(time.hemisphere[1]);
    hemisphere.intensity = time.hemisphere[2];
    renderer.toneMappingExposure = time.exposure;
    for (const lamp of [...lamps.children]) {
      lamps.remove(lamp);
      lamp.dispose?.();
    }
    for (const { from, color, power, isSoft } of time.lamps) {
      const lamp = new DirectionalLight(color, power);
      lamp.position.set(from[0], from[1], from[2] + MIDDLE);
      lamp.target.position.set(0, 0, MIDDLE);
      lamp.castShadow = !isSoft;
      lamp.shadow.mapSize.setScalar(shadowPixels);
      Object.assign(lamp.shadow.camera, { left: -REACH, right: REACH, top: REACH, bottom: -REACH, near: 10, far: 160 });
      lamp.shadow.bias = -0.0004;
      lamp.shadow.normalBias = 0.02;
      lamp.shadow.radius = 2.5;
      lamps.add(lamp, lamp.target);
    }
    const shown = new Scene(); // only the sky is mirrored: cheap, and enough for a helmet and a bat
    const copy = sky.clone();
    shown.add(copy);
    scene.environment = mirrors.fromScene(shown, 0, 1, 500).texture;
    scene.environmentIntensity = time.mirror;
  };
}
