// The last touch on the picture: the colder the house, the paler and bluer the colours and the darker the edges. It is
// written into the output pass, which goes over every point of the picture anyway, so it costs a weak machine nothing.
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const COLD = { colour: [0.6, 1.02, 1.3], share: 0.68 }; // the grey that takes the place of so much of the colours
const EDGES = { from: 0.34, to: 0.78, dark: 0.55 }; // measured from the middle of the picture: 0.5 is the middle of a side
const BEFORE = '// tone mapping'; // the place in three's own shader
const LOOK = /* glsl */ `
  float grey = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, grey * vec3(${COLD.colour}), chill * ${COLD.share});
  gl_FragColor.rgb *= 1.0 - chill * ${EDGES.dark} * smoothstep(${EDGES.from}, ${EDGES.to}, distance(vUv, vec2(0.5)));
  `;

/** Returns { pass, show(chill) }. chill: 0 as ever, 1 coldest. */
export function createGrade() {
  const pass = new OutputPass();
  const { material } = pass;
  if (!material.fragmentShader.includes(BEFORE)) throw new Error('The output pass of this version of three has no place for the grade.');
  material.uniforms.chill = { value: 0 };
  material.fragmentShader = material.fragmentShader.replace('void main() {', 'uniform float chill;\nvoid main() {').replace(BEFORE, LOOK + BEFORE);
  return { pass, show: (chill) => (material.uniforms.chill.value = chill) };
}
