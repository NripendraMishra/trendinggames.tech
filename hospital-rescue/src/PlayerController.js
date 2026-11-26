import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

export class PlayerController {
  constructor(camera, domElement, world) {
    this.camera = camera;
    this.controls = new PointerLockControls(camera, domElement);
    
    // Setup Cannon body (Box is much more stable than Cylinder for Trimesh collisions)
    const shape = new CANNON.Box(new CANNON.Vec3(0.4, 0.8, 0.4));
    this.body = new CANNON.Body({
      mass: 5,
      position: new CANNON.Vec3(16, 25, 16), // start high
      shape: shape,
      fixedRotation: true,
      linearDamping: 0.9 // add some friction
    });
    world.addBody(this.body);

    this.keys = { forward: false, backward: false, left: false, right: false };
    
    domElement.addEventListener('click', () => {
      this.controls.lock();
    });

    document.addEventListener('keydown', (e) => this.onKeyDown(e));
    document.addEventListener('keyup', (e) => this.onKeyUp(e));
  }

  onKeyDown(event) {
    switch(event.code) {
      case 'KeyW': this.keys.forward = true; break;
      case 'KeyA': this.keys.left = true; break;
      case 'KeyS': this.keys.backward = true; break;
      case 'KeyD': this.keys.right = true; break;
      case 'Space': 
        // Simple jump
        if (Math.abs(this.body.velocity.y) < 0.1) {
          this.body.velocity.y = 8;
        }
        break;
    }
  }

  onKeyUp(event) {
    switch(event.code) {
      case 'KeyW': this.keys.forward = false; break;
      case 'KeyA': this.keys.left = false; break;
      case 'KeyS': this.keys.backward = false; break;
      case 'KeyD': this.keys.right = false; break;
    }
  }

  update(delta) {
    if (!this.controls.isLocked) return;

    // Movement vector calculation
    const inputVelocity = new THREE.Vector3();
    if (this.keys.forward) inputVelocity.z -= 1;
    if (this.keys.backward) inputVelocity.z += 1;
    if (this.keys.left) inputVelocity.x -= 1;
    if (this.keys.right) inputVelocity.x += 1;
    
    inputVelocity.normalize().multiplyScalar(10); // Run speed

    // Rotate movement vector by camera viewing angle
    const euler = new THREE.Euler(0, this.camera.rotation.y, 0, 'YXZ');
    inputVelocity.applyEuler(euler);

    // Override horizontal velocity but keep vertical (gravity/jumping)
    this.body.velocity.x = inputVelocity.x;
    this.body.velocity.z = inputVelocity.z;

    // Camera sync
    this.camera.position.set(
      this.body.position.x,
      this.body.position.y + 0.6, // Eye level
      this.body.position.z
    );
  }
}
