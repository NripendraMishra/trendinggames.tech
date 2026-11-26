import * as THREE from 'three';

export function createScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x4A90D9);
  scene.fog = new THREE.FogExp2(0x4A90D9, 0.015);
  return scene;
}

export function createCamera() {
  const cam = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 300);
  return cam;
}

export function createRenderer(camera) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.getElementById('canvas-container').appendChild(renderer.domElement);

  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (camera) {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
    }
  });

  return renderer;
}

export function addLighting(scene) {
  // Ambient
  scene.add(new THREE.AmbientLight(0x7090AA, 1.2));

  // Sun
  const sun = new THREE.DirectionalLight(0xFFEECC, 1.8);
  sun.position.set(60, 100, 40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near   = 0.5;
  sun.shadow.camera.far    = 400;
  sun.shadow.camera.left   = -120;
  sun.shadow.camera.right  =  120;
  sun.shadow.camera.top    =  120;
  sun.shadow.camera.bottom = -120;
  scene.add(sun);

  // Fill light (sky bounce)
  const fill = new THREE.HemisphereLight(0x4A90D9, 0x3A5A20, 0.6);
  scene.add(fill);

  return sun;
}
