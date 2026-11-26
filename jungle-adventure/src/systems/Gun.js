import * as THREE from 'three';
import { RIFLE_DAMAGE, RIFLE_RANGE, RIFLE_COOLDOWN, RIFLE_MAX_AMMO, RIFLE_RELOAD } from '../constants.js';

export class Gun {
  constructor(scene, camera) {
    this.scene    = scene;
    this.camera   = camera;
    this.ammo     = RIFLE_MAX_AMMO;
    this.maxAmmo  = RIFLE_MAX_AMMO;
    this._cooldown  = 0;
    this._reloading = false;
    this._reloadTimer = 0;
    this._raycaster = new THREE.Raycaster();
  }

  /** Returns true if a shot was fired. */
  shoot(animalManager, chunkMeshes) {
    if (this._cooldown > 0 || this._reloading) return false;
    if (this.ammo <= 0) { this._startReload(); return false; }

    this.ammo--;
    this._cooldown = RIFLE_COOLDOWN;

    // Raycast from camera centre
    this._raycaster.setFromCamera({ x: 0, y: 0 }, this.camera);
    this._raycaster.far = RIFLE_RANGE;

    let closestDist = RIFLE_RANGE;
    let hitAnimal   = null;

    // Check animals
    for (const animal of animalManager.getAlive()) {
      const d = animal.rayIntersects(this._raycaster.ray);
      if (d > 0 && d < closestDist) { closestDist = d; hitAnimal = animal; }
    }

    if (hitAnimal) {
      hitAnimal.takeDamage(RIFLE_DAMAGE);
      return { hit: 'animal', animal: hitAnimal };
    }

    // Check terrain (for mining prompt — no damage, just visual)
    const hits = this._raycaster.intersectObjects(chunkMeshes);
    if (hits.length > 0 && hits[0].distance < closestDist) {
      return { hit: 'terrain', point: hits[0].point };
    }

    if (this.ammo === 0) this._startReload();
    return { hit: 'miss' };
  }

  _startReload() {
    if (this._reloading) return;
    this._reloading   = true;
    this._reloadTimer = RIFLE_RELOAD;
  }

  reload() { this._startReload(); }

  update(delta) {
    this._cooldown = Math.max(0, this._cooldown - delta);

    // Reload
    if (this._reloading) {
      this._reloadTimer -= delta;
      if (this._reloadTimer <= 0) {
        this.ammo = this.maxAmmo;
        this._reloading = false;
      }
    }
  }

  get isReloading() { return this._reloading; }
  get reloadProgress() { return 1 - this._reloadTimer / RIFLE_RELOAD; }
}
