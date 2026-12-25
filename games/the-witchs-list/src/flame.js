// Fire as it is drawn: the flame, the glow round it, and the smoke when it is out. Flat pictures that always face the player.
import { AdditiveBlending, Mesh, PlaneGeometry, ShaderMaterial } from 'three';

const SIZE = { flame: [0.034, 0.062], glow: [0.5, 0.5], smoke: [0.07, 0.24] }; // metres
const VERTEX = 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

// strength: how much of it burns. lean: to the side, in its own widths. The colours are those of the screen, past all light.
const FLAME = `
  varying vec2 at;
  uniform float time, strength, lean;
  void main() {
    float y = at.y;
    float x = (at.x - 0.5) * 2.0 - lean * y * y;
    x += y * (0.10 * sin(time * 11.0 - y * 7.0) + 0.05 * sin(time * 23.0 - y * 12.0));
    float wide = 1.25 * pow(max(y, 0.0001), 0.5) * pow(max(1.0 - y, 0.0), 0.95) * 0.95;
    float body = 1.0 - smoothstep(0.45, 1.0, abs(x) / max(wide, 0.001));
    float core = 1.0 - smoothstep(0.1, 0.8, abs(x) / max(wide, 0.001));
    vec3 colour = mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.86, 0.5), core);
    colour = mix(colour, vec3(1.0, 0.97, 0.86), core * smoothstep(0.12, 0.35, y) * (1.0 - smoothstep(0.45, 0.8, y)));
    colour = mix(vec3(0.16, 0.26, 0.85) * 0.7, colour, smoothstep(0.03, 0.2, y)); // blue at its foot
    gl_FragColor = vec4(colour, body * strength * smoothstep(0.0, 0.05, y));
  }`;
const GLOW = `
  varying vec2 at;
  uniform float strength;
  void main() {
    float near = max(0.0, 1.0 - length(at - 0.5) * 2.0);
    gl_FragColor = vec4(vec3(1.0, 0.55, 0.2), (0.16 * near * near + 0.3 * pow(near, 9.0)) * strength);
  }`;
const SMOKE = `
  varying vec2 at;
  uniform float time, strength;
  void main() {
    float y = at.y;
    float x = (at.x - 0.5) * 2.0 - y * (0.35 * sin(y * 7.0 - time * 2.6) + 0.18 * sin(y * 15.0 - time * 4.1));
    float wide = 0.05 + 0.3 * y;
    float line = 1.0 - smoothstep(0.0, wide, abs(x));
    gl_FragColor = vec4(vec3(0.42, 0.45, 0.52), line * line * strength * (1.0 - y) * smoothstep(0.0, 0.06, y) * 0.5);
  }`;

function picture([wide, high], fragmentShader, foot, more = {}) {
  const uniforms = { time: { value: 0 }, strength: { value: 0 }, lean: { value: 0 } };
  const shape = new PlaneGeometry(wide, high).translate(0, high * foot, 0);
  const mesh = new Mesh(shape, new ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader, transparent: true, depthWrite: false, toneMapped: false, ...more }));
  return { mesh, uniforms };
}

/** Its foot is at 0. Returns { mesh, set(time, strength, lean) }. */
export function createFlame() {
  const flame = picture(SIZE.flame, FLAME, 0.5);
  const glow = picture(SIZE.glow, GLOW, 0, { blending: AdditiveBlending, depthTest: false });
  glow.mesh.position.y = SIZE.flame[1] * 0.4;
  glow.mesh.renderOrder = 2;
  flame.mesh.renderOrder = 1;
  flame.mesh.add(glow.mesh);

  function set(time, strength, lean) {
    flame.mesh.visible = strength > 0.01;
    flame.mesh.scale.set(0.75 + 0.25 * strength, Math.max(0.01, strength), 1);
    glow.mesh.scale.set(1, 1 / Math.max(0.01, strength), 1); // the glow only grows weaker, never flat
    flame.uniforms.time.value = time;
    flame.uniforms.strength.value = Math.min(1, strength * 1.6);
    flame.uniforms.lean.value = lean;
    glow.uniforms.strength.value = strength;
  }

  return { mesh: flame.mesh, set };
}

/** Returns { mesh, set(time, strength) }. */
export function createSmoke() {
  const { mesh, uniforms } = picture(SIZE.smoke, SMOKE, 0.5);
  mesh.renderOrder = 1;

  function set(time, strength) {
    mesh.visible = strength > 0.01;
    uniforms.time.value = time;
    uniforms.strength.value = strength;
  }

  return { mesh, set };
}
