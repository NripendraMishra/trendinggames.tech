// Turns a normal Three.js material into a PS1 one:
//  - vertex snapping: every corner lands on the low-res pixel grid, so polygons wobble as the camera moves
//  - affine textures: no perspective correction, so textures bend across big polygons (keep big ones subdivided)
import * as THREE from 'three';

// map_fragment with the affine UV in place of the perspective-correct one
const AFFINE_MAP_FRAGMENT = THREE.ShaderChunk.map_fragment.replace('vMapUv', '( vAffineUv / vAffineW )');

/** snapResolution: the PS1 screen's resolution uniform ({ value: Vector2 }). Returns the same material. */
export function makePs1(material, snapResolution) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSnapResolution = snapResolution;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec2 uSnapResolution;\nvarying vec2 vAffineUv;\nvarying float vAffineW;',
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        // only corners in front of the camera: at w = 0 (level with the eye) the divide gives NaN and the
        // whole triangle vanishes; corners behind are clipped by the GPU anyway
        if (gl_Position.w > 0.0001) {
          vec2 snapGrid = uSnapResolution * 0.5;
          gl_Position.xy = floor(gl_Position.xy / gl_Position.w * snapGrid + 0.5) / snapGrid * gl_Position.w;
        }
        #ifdef USE_MAP
          // weight clamped at 1 m: a triangle reaching behind the camera would otherwise smear its texture into
          // long stripes; from 1 m on the bend is the true PS1 one
          float affineWeight = max(gl_Position.w, 1.0);
          vAffineUv = vMapUv * affineWeight;
          vAffineW = affineWeight;
        #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vAffineUv;\nvarying float vAffineW;')
      .replace('#include <map_fragment>', AFFINE_MAP_FRAGMENT);
  };
  material.customProgramCacheKey = () => 'ps1';
  return material;
}
