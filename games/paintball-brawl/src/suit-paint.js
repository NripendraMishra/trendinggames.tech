// The figure's surface, all in one material: the trim keeps its own colours, the badge always shows the team, and the
// suit has blots of every colour that is on the body, each covering as much of it as its share.
// A cloudy pattern runs over the suit; every colour takes a slice of its values, the own team's colour first.
import * as THREE from 'three';
import { THEME } from './theme.js';

export const SURFACE = { trim: 0, badge: 1, suit: 2 }; // the attribute 'surface' of every corner
const COUNT = THEME.team.length;
const BLOTS = 5.5; // per metre
const PATTERN = `
varying vec3 vOnSuit;
varying float vSurface;
uniform vec3 uColours[${COUNT}];
uniform float uShares[${COUNT}];
uniform int uTeam;
float cornerValue(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float cloud(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(cornerValue(i), cornerValue(i + vec3(1,0,0)), f.x), mix(cornerValue(i + vec3(0,1,0)), cornerValue(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(cornerValue(i + vec3(0,0,1)), cornerValue(i + vec3(1,0,1)), f.x), mix(cornerValue(i + vec3(0,1,1)), cornerValue(i + vec3(1,1,1)), f.x), f.y), f.z);
}
vec3 suitColour() {
  float place = smoothstep(0.1, 0.9, cloud(vOnSuit * ${BLOTS.toFixed(1)} + 40.0)) * 0.998; // evens the cloud out: its middle values are the most common
  vec3 colour = uColours[uTeam];
  float covered = uShares[uTeam];
  if (vSurface < 1.5 || place < covered) return colour;
  for (int i = 0; i < ${COUNT}; i++) {
    if (i == uTeam) continue;
    covered += uShares[i];
    if (place < covered) { colour = uColours[i]; break; }
  }
  return colour;
}
`;

/** { material, show(shares 0..1 by colour, team) } */
export function createSuitPaint() {
  const uniforms = {
    uColours: { value: THEME.team.map((colour) => new THREE.Color(colour)) },
    uShares: { value: new Float32Array(COUNT) },
    uTeam: { value: 0 },
  };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `varying vec3 vOnSuit;\nattribute float surface;\nvarying float vSurface;\n${shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvOnSuit = position;\nvSurface = surface;')}`;
    shader.fragmentShader = `${PATTERN}${shader.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vSurface < 0.5 ? vColor.rgb : suitColour();')}`;
  };
  return {
    material,
    show(shares, team) {
      uniforms.uShares.value.set(shares);
      uniforms.uTeam.value = team;
    },
  };
}
