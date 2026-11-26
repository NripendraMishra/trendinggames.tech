import * as THREE from 'three';
import { buildAnimalGroup, ANIMAL_PARTS } from '../utils/VoxelBuilder.js';
import { vec2Distance, flatAngleTo, randomDir2D, randomRange } from '../utils/MathUtils.js';
import { WORLD_SIZE, SEA_LEVEL } from '../constants.js';

export const AI = { IDLE: 'idle', WANDER: 'wander', FLEE: 'flee', CHASE: 'chase', ATTACK: 'attack', DEAD: 'dead' };

export class AnimalBase {
  constructor(type, scene, terrain, oimoWorld, cfg) {
    this.type      = type;
    this.scene     = scene;
    this.terrain   = terrain
    this.oimoWorld = oimoWorld;

    this.maxHealth = cfg.health;
    this.health    = cfg.health;
    this.speed     = cfg.speed;
    this.damage    = cfg.damage  ?? 0;
    this.loot      = cfg.loot    ?? [];
    this.fleeRange = cfg.fleeRange ?? 15;
    this.alertRange= cfg.alertRange ?? cfg.fleeRange ?? 15;
    this.attackRange=cfg.attackRange ?? 1.5;
    this.attackCd  = cfg.attackCooldown ?? 1.5;

    this.state     = AI.IDLE;
    this.pos       = new THREE.Vector3();
    this.dir       = new THREE.Vector3(0,0,1);
    this._wanderTimer = 0;
    this._stateTimer  = 0;
    this._attackTimer = 0;
    this._ragdollId   = null;
    this._deadTimer   = 0;
    this.alive        = true;

    // Build Three.js model
    const parts = ANIMAL_PARTS[type];
    this.mesh = parts ? buildAnimalGroup(parts) : new THREE.Group();
    this.mesh.castShadow = true;
    scene.add(this.mesh);

    // Bounding box for raycaster hits (approximate)
    const size = cfg.boundingSize ?? new THREE.Vector3(0.8, 1.4, 0.8);
    this._bbox = new THREE.Box3();
    this._bboxHelper = null; // debug only
    this._bboxSize = size;
  }

  /** Place the animal at world position, snapped to terrain surface. */
  spawnAt(x, z) {
    const y = this.terrain.getSurfaceY(x, z) + 1;
    this.pos.set(x, y, z);
    this.mesh.position.copy(this.pos);
  }

  /** Returns the mesh list for raycaster hit testing. */
  getMeshes() { return [this.mesh]; }

  /** Update bounding box each frame. */
  _updateBBox() {
    this._bbox.setFromCenterAndSize(
      new THREE.Vector3(this.pos.x, this.pos.y + this._bboxSize.y / 2, this.pos.z),
      this._bboxSize
    );
  }

  rayIntersects(ray) {
    return ray.intersectsBox(this._bbox) ? this.pos.distanceTo(ray.origin) : -1;
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.health -= amount;
    if (this.health <= 0) this._die();
    else this.state = this.damage > 0 ? AI.CHASE : AI.FLEE;
  }

  _die() {
    this.alive = false;
    this.state = AI.DEAD;
    this.health = 0;
    // Tilt mesh to look dead
    this.mesh.rotation.z = Math.PI / 2;
    // Spawn ragdoll using Oimo
    this._ragdollId = this.oimoWorld.addBox(
      this.mesh,
      this._bboxSize.x, this._bboxSize.y, this._bboxSize.z,
      this.pos.x, this.pos.y + this._bboxSize.y / 2, this.pos.z,
      5
    );
    // Spawn loot drops
    this._spawnLoot();
  }

  _spawnLoot() { /* overridden in subclasses */ }

  update(delta, playerPos, allAnimals) {
    if (!this.alive) {
      this._deadTimer += delta;
      // Remove after 8 seconds
      if (this._deadTimer > 8) this._cleanup();
      return;
    }

    this._updateBBox();
    this._stateTimer -= delta;
    this._attackTimer = Math.max(0, this._attackTimer - delta);

    const distToPlayer = vec2Distance(this.pos.x, this.pos.z, playerPos.x, playerPos.z);
    this._updateAI(delta, playerPos, distToPlayer, allAnimals);
    this._applyMovement(delta);
  }

  /** Override in subclasses to implement AI logic. */
  _updateAI(delta, playerPos, distToPlayer, allAnimals) {}

  _moveToward(target, delta) {
    const dx = target.x - this.pos.x;
    const dz = target.z - this.pos.z;
    const dist = Math.sqrt(dx*dx + dz*dz);
    if (dist < 0.1) return;
    this.dir.set(dx / dist, 0, dz / dist);
  }

  _moveAway(from, delta) {
    const dx = this.pos.x - from.x;
    const dz = this.pos.z - from.z;
    const dist = Math.sqrt(dx*dx + dz*dz);
    if (dist < 0.01) { const d = randomDir2D(); this.dir.set(d.x, 0, d.z); return; }
    this.dir.set(dx / dist, 0, dz / dist);
  }

  _applyMovement(delta) {
    if (this.state === AI.IDLE || this.state === AI.DEAD) return;

    const speed = this.state === AI.FLEE || this.state === AI.CHASE
      ? this.speed
      : this.speed * 0.4;

    const nx = this.pos.x + this.dir.x * speed * delta;
    const nz = this.pos.z + this.dir.z * speed * delta;

    // World bounds
    if (nx < 1 || nx >= WORLD_SIZE - 1 || nz < 1 || nz >= WORLD_SIZE - 1) {
      const d = randomDir2D(); this.dir.set(d.x, 0, d.z);
      return;
    }

    const ny = this.terrain.getSurfaceY(nx, nz) + 1;
    // Don't walk into water
    if (ny <= SEA_LEVEL) {
      const d = randomDir2D(); this.dir.set(d.x, 0, d.z);
      return;
    }

    this.pos.set(nx, ny, nz);
    this.mesh.position.copy(this.pos);
    // Face movement direction
    this.mesh.rotation.y = Math.atan2(this.dir.x, this.dir.z);

    // Leg swing animation — rotate legs using time
    this._animateLegs(delta);
  }

  _animateLegs(delta) {
    // Simple leg-swing: rotate front/back leg pairs opposite each other
    const t = performance.now() / 400;
    for (const child of this.mesh.children) {
      if (/legF/.test(child.name)) child.rotation.x =  Math.sin(t) * 0.5;
      if (/legB/.test(child.name)) child.rotation.x = -Math.sin(t) * 0.5;
    }
  }

  _cleanup() {
    if (this._ragdollId !== null) {
      this.oimoWorld.remove(this._ragdollId);
      this._ragdollId = null;
    }
    this.scene.remove(this.mesh);
    this.mesh.traverse(c => { if (c.isMesh) { c.geometry.dispose(); c.material.dispose(); } });
    this.alive = false;
    this._deadTimer = -Infinity; // prevent double cleanup
  }
}
