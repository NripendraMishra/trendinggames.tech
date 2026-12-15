// Soft shining spots of light, all in one draw call. A full-screen bloom would look alike but costs far more on a
// laptop's graphics chip.
import * as THREE from 'three';

const VERTEX = `
  attribute float size;
  uniform float screenHeight;
  varying vec3 shine;
  varying float closeness;
  void main() {
    shine = color;
    vec4 spot = modelViewMatrix * vec4(position, 1.0);
    spot.z += size * 0.25; // a little nearer, or the thing that shines would cut its own light in half
    gl_Position = projectionMatrix * spot;
    gl_PointSize = size * screenHeight * projectionMatrix[1][1] * 0.5 / max(0.1, -spot.z);
    closeness = smoothstep(2.0, 12.0, -spot.z); // right at the camera it would white out the screen
  }`;
const FRAGMENT = `
  varying vec3 shine;
  varying float closeness;
  void main() {
    float fade = max(0.0, 1.0 - length(gl_PointCoord - 0.5) * 2.0);
    gl_FragColor = vec4(shine * fade * fade * closeness, 1.0);
    #include <colorspace_fragment>
  }`;

export function createGlow(most = 80) {
  const geometry = new THREE.BufferGeometry();
  const makeList = (parts) => new THREE.BufferAttribute(new Float32Array(most * parts), parts).setUsage(THREE.DynamicDrawUsage);
  const [position, color, size] = [makeList(3), makeList(3), makeList(1)];
  geometry.setAttribute('position', position).setAttribute('color', color).setAttribute('size', size);
  const material = new THREE.ShaderMaterial({
    uniforms: { screenHeight: { value: 900 } }, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 5; // over the see-through things
  const screen = new THREE.Vector2();
  points.onBeforeRender = (renderer) => { material.uniforms.screenHeight.value = renderer.getDrawingBufferSize(screen).y; };
  const tint = new THREE.Color();
  let flashes = []; // { x, y, z, colour, size, strength, life, age }
  let used = 0;

  /** Shines in this frame only. size: metres across; strength: 1 = the full colour. */
  function shine({ x, y, z }, colour, across, strength = 1) {
    if (used === most) return;
    position.setXYZ(used, x, y, z);
    tint.set(colour).multiplyScalar(strength);
    color.setXYZ(used, tint.r, tint.g, tint.b);
    size.setX(used, across);
    used++;
  }

  return {
    points,
    shine,
    /** A flash that fades by itself. life: seconds. */
    flash({ x, y, z }, colour, across, strength, life) {
      flashes.push({ x, y, z, colour, size: across, strength, life, age: 0 });
    },
    /** After everything shone in this frame. */
    step(dt) {
      for (const flash of flashes) {
        flash.age += dt;
        const left = Math.max(0, 1 - flash.age / flash.life);
        if (left > 0) shine(flash, flash.colour, flash.size * (1.3 - left * 0.3), flash.strength * left);
      }
      flashes = flashes.filter(({ age, life }) => age < life);
      geometry.setDrawRange(0, used);
      for (const list of [position, color, size]) list.needsUpdate = true;
      used = 0;
    },
  };
}
