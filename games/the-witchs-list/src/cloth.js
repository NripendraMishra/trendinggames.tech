// Makes cloth of a stiff model: it trails behind whoever glides in it and never hangs quite still. And a cold rim, so that black
// cloth is seen in the dark.
import { Color, Vector3 } from 'three';

const RIM = new Color(0x5f7fb8);
const BLACK = 0.35; // of the light that falls on it: near a candle even black cloth would look brown

/** Returns { time, trail (metres, as the model sees it), stir (0 to 1), rim }: shared by all her cloth, for the shaders. */
export const createDraught = () => ({ time: { value: 0 }, trail: { value: new Vector3() }, stir: { value: 0 }, rim: { value: 0 } });

/** hem, top: metres; the cloth is loose at the hem and fixed at the top. */
export function hang(material, draught, { hem, top }) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime: draught.time, uTrail: draught.trail, uStir: draught.stir, uRim: draught.rim, uHang: { value: [hem, top] }, uRimColour: { value: RIM } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      uniform float uTime, uStir, uHang[2];
      uniform vec3 uTrail;`).replace('#include <begin_vertex>', `#include <begin_vertex>
      float loose = 1.0 - smoothstep(uHang[0], uHang[1], position.y);
      loose *= loose;
      float wave = sin(position.y * 8.0 + uTime * 2.6 + position.x * 5.0) + 0.6 * sin(position.y * 13.0 + uTime * 4.1 - position.z * 9.0);
      transformed += uTrail * loose + vec3(normal.x, 0.0, normal.z) * wave * loose * (0.008 + 0.028 * uStir);`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uRim;
      uniform vec3 uRimColour;`).replace('#include <opaque_fragment>', `outgoingLight = outgoingLight * ${BLACK} + uRimColour * uRim * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'cloth';
}
