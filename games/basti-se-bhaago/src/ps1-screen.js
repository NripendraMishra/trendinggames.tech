// The PS1 picture: the scene is drawn into a small 240-line image, then shown full-screen with no smoothing,
// its colours cut to 32 steps per channel (the PS1's 15-bit colour) with ordered (Bayer) dithering. The mood
// darkens its edges (vignette) and adds film grain: main.js sets them from the night and her nearness.
import * as THREE from 'three';

const LINES = 240; // the PS1's usual vertical resolution
const COLOUR_STEPS = 32; // 5 bits per channel
const GRAIN_FPS = 24; // the grain changes like film, not every screen frame

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  #define GRAIN_SPREAD 0.12
  uniform sampler2D uScene;
  uniform vec2 uResolution;
  uniform float uColourSteps;
  uniform float uVignette; // 0..1: how dark the edges are
  uniform float uGrain; // 0..1: how strong the film grain is
  uniform float uGrainFrame; // a new grain pattern each frame number
  varying vec2 vUv;

  // 4x4 ordered dither threshold in 0..1, from the pixel's position
  float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
  float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

  void main() {
    vec2 pixel = floor(vUv * uResolution);
    vec4 colour = linearToOutputTexel(texture2D(uScene, (pixel + 0.5) / uResolution));
    // the edges darken from a third of the way out (0 = the middle, 1 = a corner)
    float edge = length(vUv - 0.5) * 1.414;
    colour.rgb *= 1.0 - uVignette * smoothstep(0.35, 1.0, edge);
    // grain per low-res pixel, before the colour cut, so the dithering breaks it into PS1 specks
    colour.rgb += (hash(pixel + uGrainFrame) - 0.5) * uGrain * GRAIN_SPREAD;
    float threshold = bayer4(pixel) - 0.5;
    vec3 stepped = floor(colour.rgb * (uColourSteps - 1.0) + 0.5 + threshold) / (uColourSteps - 1.0);
    gl_FragColor = vec4(clamp(stepped, 0.0, 1.0), 1.0);
  }
`;

/** resolution: the low-res image size in pixels, shared with the PS1 materials (vertex snapping uses it). */
export function createPs1Screen(renderer) {
  // half float: dark scenes keep their detail until the final 32-step cut, instead of banding twice
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  const resolution = { value: new THREE.Vector2(1, 1) };
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: {
        uScene: { value: target.texture },
        uResolution: resolution,
        uColourSteps: { value: COLOUR_STEPS },
        uVignette: { value: 0 },
        uGrain: { value: 0 },
        uGrainFrame: { value: 0 },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      depthTest: false,
      depthWrite: false,
    }),
  );
  const quadScene = new THREE.Scene().add(quad);
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  function resize(width, height) {
    const lowWidth = Math.round((LINES * width) / height);
    target.setSize(lowWidth, LINES);
    resolution.value.set(lowWidth, LINES);
    renderer.setPixelRatio(1); // the picture is 240 lines anyway: more device pixels only cost time
    renderer.setSize(width, height, false);
  }

  function render(scene, camera) {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(quadScene, quadCamera);
  }

  /** vignette, grain: 0..1; seconds: the time, for the grain's frames. */
  function setMood(vignette, grain, seconds) {
    const uniforms = quad.material.uniforms;
    uniforms.uVignette.value = vignette;
    uniforms.uGrain.value = grain;
    uniforms.uGrainFrame.value = Math.floor(seconds * GRAIN_FPS) % 1000;
  }

  return { resolution, resize, render, setMood };
}
