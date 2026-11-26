import * as THREE from 'three';
import { AnimalBase, AI } from './AnimalBase.js';
import { randomDir2D, randomRange } from '../utils/MathUtils.js';
import { ITEM } from '../constants.js';

// ─── Shared predator AI ───────────────────────────────────────────────────────
class PredatorAnimal extends AnimalBase {
  _updateAI(delta, playerPos, distToPlayer, allAnimals) {
    // Hunt nearest prey first
    let nearestPrey = null, nearestDist = Infinity;
    for (const a of allAnimals) {
      if (!a.alive || a === this) continue;
      if (['lion','wolf','tiger'].includes(a.type)) continue;
      const d = this.pos.distanceTo(a.pos);
      if (d < nearestDist) { nearestDist = d; nearestPrey = a; }
    }

    const huntTarget = nearestDist < this.alertRange ? nearestPrey
                     : distToPlayer < this.alertRange ? { pos: playerPos, takeDamage: null } : null;

    if (huntTarget) {
      if (nearestDist < this.attackRange || distToPlayer < this.attackRange) {
        // Attack
        this.state = AI.ATTACK;
        if (this._attackTimer <= 0) {
          this._attackTimer = this.attackCd;
          if (huntTarget.takeDamage) huntTarget.takeDamage(this.damage);
          else if (distToPlayer < this.attackRange) {
            // Notify player — stored for main.js to check
            this._pendingDamage = this.damage;
          }
        }
        return;
      }
      this.state = AI.CHASE;
      this._moveToward(huntTarget.pos, delta);
      return;
    }

    // Wander
    if (this._wanderTimer <= 0) {
      this.state = Math.random() < 0.3 ? AI.IDLE : AI.WANDER;
      this._wanderTimer = randomRange(3, 7);
      if (this.state === AI.WANDER) {
        const d = randomDir2D();
        this.dir.set(d.x, 0, d.z);
      }
    }
    this._wanderTimer -= delta;
    if (this.state !== AI.IDLE) this.state = AI.WANDER;
  }
}

// ─── Lion ────────────────────────────────────────────────────────────────────
export class Lion extends PredatorAnimal {
  constructor(scene, terrain, oimo) {
    super('lion', scene, terrain, oimo, {
      health: 200, speed: 6.5, damage: 25,
      alertRange: 40, attackRange: 2.2, attackCooldown: 1.4,
      loot: [{ item: ITEM.HIDE, count: 2 }],
      boundingSize: new THREE.Vector3(1.0, 2.0, 1.5),
    });
  }
  _spawnLoot() { this._lootDropped = this.loot; }
}

// ─── Wolf ────────────────────────────────────────────────────────────────────
export class Wolf extends PredatorAnimal {
  constructor(scene, terrain, oimo) {
    super('wolf', scene, terrain, oimo, {
      health: 120, speed: 7.5, damage: 18,
      alertRange: 35, attackRange: 1.8, attackCooldown: 1.0,
      loot: [{ item: ITEM.HIDE, count: 1 }],
      boundingSize: new THREE.Vector3(0.7, 1.6, 1.1),
    });
  }
  _spawnLoot() { this._lootDropped = this.loot; }
}

// ─── Tiger ───────────────────────────────────────────────────────────────────
export class Tiger extends PredatorAnimal {
  constructor(scene, terrain, oimo) {
    super('tiger', scene, terrain, oimo, {
      health: 160, speed: 7, damage: 22,
      alertRange: 38, attackRange: 2.0, attackCooldown: 1.2,
      loot: [{ item: ITEM.HIDE, count: 2 }, { item: ITEM.MEAT, count: 1 }],
      boundingSize: new THREE.Vector3(1.0, 2.0, 1.5),
    });
  }
  /** Tiger pounce: speed burst when closing in */
  _updateAI(delta, playerPos, distToPlayer, allAnimals) {
    super._updateAI(delta, playerPos, distToPlayer, allAnimals);
    if (this.state === AI.CHASE) {
      const chaseTarget = this._currentChaseTarget;
      if (chaseTarget && this.pos.distanceTo(chaseTarget) < 12) {
        this.speed = 13; // pounce speed
      } else {
        this.speed = 7;
      }
    }
  }
  _spawnLoot() { this._lootDropped = this.loot; }
}
