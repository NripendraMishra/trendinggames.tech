import * as THREE from 'three';
import {
  PLAYER_SPEED, PLAYER_SPRINT_MULT, PLAYER_JUMP_SPEED,
  PLAYER_MAX_HEALTH, PLAYER_HEIGHT, PLAYER_RADIUS,
  WORLD_SIZE, GRAVITY
} from '../constants.js';

const CAM_DISTANCE  = 7;    // units behind player
const CAM_HEIGHT    = 1.4;  // look-at point above player feet
const CAM_PITCH_MIN = -0.15;
const CAM_PITCH_MAX =  1.10;
const MOUSE_SENS    = 0.0025;

export class Player {
  constructor(camera, renderer, ammoWorld, terrain, scene) {
    this.camera    = camera;
    this.ammoWorld = ammoWorld;
    this.terrain   = terrain;

    this.health    = PLAYER_MAX_HEALTH;
    this.maxHealth = PLAYER_MAX_HEALTH;
    this.alive     = true;

    this._body     = null;
    this._onGround = false;
    this._velY     = 0;
    this._tmpV3    = new THREE.Vector3();

    this._posX = 0; this._posY = 0; this._posZ = 0;
    this._yaw      = 0;
    this._pitch    = 0.35;
    this._meshYaw  = 0;
    this._locked   = false;

    this.keys = { w:false, a:false, s:false, d:false, space:false, shift:false, e:false };

    this._buildMesh(scene);
    this._setupControls(renderer);
    this._setupInput();
  }

  _buildMesh(scene) {
    const group = new THREE.Group();

    const mk = (w, h, d, color) =>
      new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
        new THREE.MeshLambertMaterial({ color }));

    // Head
    const head = mk(0.50, 0.50, 0.50, 0xFFCC88);
    head.position.set(0, 1.55, 0);
    group.add(head);

    // Body
    const body = mk(0.60, 0.70, 0.30, 0x2266CC);
    body.position.set(0, 0.95, 0);
    group.add(body);

    // Arms
    this._armL = mk(0.24, 0.60, 0.26, 0x2266CC);
    this._armL.position.set(-0.42, 0.95, 0);
    group.add(this._armL);

    this._armR = mk(0.24, 0.60, 0.26, 0x2266CC);
    this._armR.position.set(0.42, 0.95, 0);
    group.add(this._armR);

    // Gun on right arm
    const barrel = mk(0.07, 0.07, 0.55, 0x222222);
    barrel.position.set(0.42, 1.06, -0.42);
    group.add(barrel);
    const stock = mk(0.11, 0.14, 0.22, 0x7B4F2E);
    stock.position.set(0.42, 0.97, -0.16);
    group.add(stock);

    // Legs
    this._legL = mk(0.26, 0.62, 0.28, 0x223366);
    this._legL.position.set(-0.16, 0.31, 0);
    group.add(this._legL);

    this._legR = mk(0.26, 0.62, 0.28, 0x223366);
    this._legR.position.set(0.16, 0.31, 0);
    group.add(this._legR);

    // Boots
    const bootL = mk(0.28, 0.14, 0.30, 0x331100);
    bootL.position.set(-0.16, 0.07, 0);
    group.add(bootL);
    const bootR = bootL.clone();
    bootR.position.x = 0.16;
    group.add(bootR);

    scene.add(group);
    this._mesh = group;
  }

  _setupControls(renderer) {
    const canvas = renderer.domElement;

    document.addEventListener('click', () => {
      if (!this._locked) canvas.requestPointerLock();
    });

    document.addEventListener('pointerlockchange', () => {
      this._locked = document.pointerLockElement === canvas;
      document.getElementById('lock-overlay').classList.toggle('hidden', this._locked);
      if (!this._locked) {
        // Clear all keys so movement stops immediately on unlock
        Object.keys(this.keys).forEach(k => this.keys[k] = false);
      }
    });

    document.addEventListener('mousemove', e => {
      if (!this._locked) return;
      this._yaw  -= e.movementX * MOUSE_SENS;
      this._pitch = Math.max(CAM_PITCH_MIN, Math.min(CAM_PITCH_MAX,
        this._pitch + e.movementY * MOUSE_SENS));
    });
  }

  _setupInput() {
    const map = {
      KeyW:'w', KeyA:'a', KeyS:'s', KeyD:'d',
      Space:'space', ShiftLeft:'shift', ShiftRight:'shift', KeyE:'e'
    };
    window.addEventListener('keydown', e => { if (map[e.code]) this.keys[map[e.code]] = true; });
    window.addEventListener('keyup',   e => { if (map[e.code]) this.keys[map[e.code]] = false; });
  }

  spawnAt(x, y, z) {
    this._posX = x; this._posY = y; this._posZ = z;
    this._body = this.ammoWorld.createPlayerCapsule(PLAYER_RADIUS, PLAYER_HEIGHT, x, y, z);
    this._mesh.position.set(x, y, z);
    this._updateCamera();
  }

  get position() { return new THREE.Vector3(this._posX, this._posY, this._posZ); }
  get isLocked()  { return this._locked; }

  _updateCamera() {
    const lx = this._posX, ly = this._posY + CAM_HEIGHT, lz = this._posZ;
    const cx = lx - Math.sin(this._yaw) * Math.cos(this._pitch) * CAM_DISTANCE;
    const cy = ly + Math.sin(this._pitch) * CAM_DISTANCE;
    const cz = lz - Math.cos(this._yaw) * Math.cos(this._pitch) * CAM_DISTANCE;
    this.camera.position.set(cx, Math.max(ly - 1, cy), cz);
    this.camera.lookAt(lx, ly, lz);
  }

  update(delta) {
    if (!this.alive || !this._body) return;

    const groundY = this.terrain.getSurfaceY(this._posX, this._posZ) + 1;
    this._onGround = this._posY <= groundY + 0.15;

    if (this._onGround) {
      this._posY = groundY;
      this._velY = 0;
      if (this.keys.space && this._locked) {
        this._velY = PLAYER_JUMP_SPEED;
        this._onGround = false;
      }
    } else {
      this._velY += GRAVITY * delta * 0.6;
      // Safety: if somehow deep underground snap back up
      if (this._posY < groundY - 2) {
        this._posY = groundY;
        this._velY = 0;
      }
    }

    // Horizontal movement along camera yaw
    const speed = PLAYER_SPEED * (this.keys.shift ? PLAYER_SPRINT_MULT : 1);
    const fwd   = new THREE.Vector3(-Math.sin(this._yaw), 0, -Math.cos(this._yaw));
    const right  = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();

    let dx = 0, dz = 0;
    if (this.keys.w) { dx += fwd.x;   dz += fwd.z; }
    if (this.keys.s) { dx -= fwd.x;   dz -= fwd.z; }
    if (this.keys.a) { dx -= right.x; dz -= right.z; }
    if (this.keys.d) { dx += right.x; dz += right.z; }

    const len = Math.sqrt(dx * dx + dz * dz);
    const isMoving = len > 0.001;
    if (isMoving) { dx /= len; dz /= len; }

    const newX = Math.max(1, Math.min(WORLD_SIZE - 2, this._posX + dx * speed * delta));
    const newZ = Math.max(1, Math.min(WORLD_SIZE - 2, this._posZ + dz * speed * delta));
    const newY = this._onGround ? groundY : Math.max(groundY, Math.min(500, this._posY + this._velY * delta));

    this._posX = newX; this._posY = newY; this._posZ = newZ;
    this.ammoWorld.setBodyPosition(this._body, this._posX, this._posY, this._posZ);

    // Smoothly rotate mesh toward movement direction
    if (isMoving) {
      const targetYaw = Math.atan2(dx, dz);
      let diff = targetYaw - this._meshYaw;
      while (diff >  Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this._meshYaw += diff * Math.min(1, delta * 10);
    }
    this._mesh.position.set(this._posX, this._posY, this._posZ);
    this._mesh.rotation.y = this._meshYaw;

    // Walk cycle animation
    const swing = Math.sin(Date.now() * 0.008) * 0.55;
    if (isMoving) {
      this._legL.rotation.x =  swing;
      this._legR.rotation.x = -swing;
      this._armL.rotation.x = -swing * 0.5;
      this._armR.rotation.x =  swing * 0.5;
    } else {
      this._legL.rotation.x *= 0.8;
      this._legR.rotation.x *= 0.8;
      this._armL.rotation.x *= 0.8;
      this._armR.rotation.x *= 0.8;
    }

    this._updateCamera();
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.health = Math.max(0, this.health - amount);
    if (this.health === 0) { this.alive = false; this._onDeath(); }
    document.dispatchEvent(new CustomEvent('player-damaged', { detail: { health: this.health } }));
  }

  heal(amount) {
    this.health = Math.min(this.maxHealth, this.health + amount);
  }

  _onDeath() {
    document.dispatchEvent(new Event('player-died'));
  }
}
