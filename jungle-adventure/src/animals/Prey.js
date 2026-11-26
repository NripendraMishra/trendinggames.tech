import * as THREE from 'three';
import { AnimalBase, AI } from './AnimalBase.js';
import { randomDir2D, randomRange } from '../utils/MathUtils.js';
import { ITEM } from '../constants.js';

// ─── Shared prey AI ─────────────────────────────────────────────────────────
class PreyAnimal extends AnimalBase {
  _updateAI(delta, playerPos, distToPlayer, allAnimals) {
    // Flee from nearby predators too
    let fleeTarget = null;
    if (distToPlayer < this.fleeRange) {
      fleeTarget = playerPos;
    } else {
      for (const a of allAnimals) {
        if (!a.alive || a === this || !['lion','wolf','tiger'].includes(a.type)) continue;
        const d = this.pos.distanceTo(a.pos);
        if (d < this.fleeRange * 1.2) { fleeTarget = a.pos; break; }
      }
    }

    if (fleeTarget) {
      this.state = AI.FLEE;
      this._stateTimer = 3;
      this._moveAway(fleeTarget, delta);
      return;
    }

    // Remain fleeing for a bit after threat gone
    if (this.state === AI.FLEE && this._stateTimer > 0) return;

    // Wander or idle
    if (this._wanderTimer <= 0) {
      this.state = Math.random() < 0.4 ? AI.IDLE : AI.WANDER;
      this._wanderTimer = randomRange(2, 5);
      if (this.state === AI.WANDER) {
        const d = randomDir2D();
        this.dir.set(d.x, 0, d.z);
      }
    }
    this._wanderTimer -= delta;
  }
}

// ─── Rabbit ──────────────────────────────────────────────────────────────────
export class Rabbit extends PreyAnimal {
  constructor(scene, terrain, oimo) {
    super('rabbit', scene, terrain, oimo, {
      health: 20, speed: 4.5, fleeRange: 10,
      loot: [{ item: ITEM.MEAT, count: 1 }],
      boundingSize: new THREE.Vector3(0.5, 0.9, 0.5),
    });
  }
  _spawnLoot() { this._lootDropped = this.loot; }
}

// ─── Deer ────────────────────────────────────────────────────────────────────
export class Deer extends PreyAnimal {
  constructor(scene, terrain, oimo) {
    super('deer', scene, terrain, oimo, {
      health: 60, speed: 6, fleeRange: 20,
      loot: [{ item: ITEM.MEAT, count: 3 }, { item: ITEM.HIDE, count: 1 }],
      boundingSize: new THREE.Vector3(0.7, 1.8, 1.2),
    });
  }
  _spawnLoot() { this._lootDropped = this.loot; }
}

// ─── Hen ─────────────────────────────────────────────────────────────────────
export class Hen extends PreyAnimal {
  constructor(scene, terrain, oimo) {
    super('hen', scene, terrain, oimo, {
      health: 15, speed: 3.5, fleeRange: 8,
      loot: [{ item: ITEM.MEAT, count: 1 }, { item: ITEM.FEATHER, count: 2 }],
      boundingSize: new THREE.Vector3(0.5, 0.9, 0.6),
    });
  }
  _spawnLoot() { this._lootDropped = this.loot; }
}

// ─── Goat ────────────────────────────────────────────────────────────────────
export class Goat extends PreyAnimal {
  constructor(scene, terrain, oimo) {
    super('goat', scene, terrain, oimo, {
      health: 50, speed: 4, fleeRange: 15,
      loot: [{ item: ITEM.MEAT, count: 2 }, { item: ITEM.WOOL, count: 2 }],
      boundingSize: new THREE.Vector3(0.6, 1.6, 0.9),
    });
  }
  _spawnLoot() { this._lootDropped = this.loot; }
}
