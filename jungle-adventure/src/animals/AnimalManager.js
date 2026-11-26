import { Rabbit, Deer, Hen, Goat } from './Prey.js';
import { Lion, Wolf, Tiger } from './Predator.js';
import { SPAWN_COUNTS, WORLD_SIZE, SEA_LEVEL } from '../constants.js';
import { randomRange, vec2Distance } from '../utils/MathUtils.js';

const CONSTRUCTORS = { rabbit: Rabbit, deer: Deer, hen: Hen, goat: Goat, lion: Lion, wolf: Wolf, tiger: Tiger };

export class AnimalManager {
  constructor(scene, terrain, oimoWorld) {
    this.scene = scene;
    this.terrain = terrain;
    this.oimo = oimoWorld;
    this.animals = [];
  }

  spawnAll() {
    const vc = { x: WORLD_SIZE / 2, z: WORLD_SIZE / 2 };

    for (const [type, count] of Object.entries(SPAWN_COUNTS)) {
      let placed = 0, attempts = 0;
      while (placed < count && attempts < count * 30) {
        attempts++;
        const x = randomRange(5, WORLD_SIZE - 5);
        const z = randomRange(5, WORLD_SIZE - 5);

        // Not inside village
        if (vec2Distance(x, z, vc.x, vc.z) < 20) continue;

        const h = this.terrain.getSurfaceY(x, z);
        if (h <= SEA_LEVEL) continue;

        // Minimum separation from same species
        const tooClose = this.animals.some(a =>
          a.type === type && vec2Distance(a.pos.x, a.pos.z, x, z) < 8
        );
        if (tooClose) continue;

        const Ctor = CONSTRUCTORS[type];
        const animal = new Ctor(this.scene, this.terrain, this.oimo);
        animal.spawnAt(x, z);
        this.animals.push(animal);
        placed++;
      }
    }
  }

  update(delta, playerPos) {
    for (let i = this.animals.length - 1; i >= 0; i--) {
      const a = this.animals[i];
      a.update(delta, playerPos, this.animals);
      // Remove fully cleaned-up animals
      if (a._deadTimer === -Infinity) this.animals.splice(i, 1);
    }
  }

  /** Returns all alive animals for rifle raycasting. */
  getAlive() { return this.animals.filter(a => a.alive); }

  /** Collects any pending damage to player from predators.
   *  Returns total damage this frame. */
  drainPlayerDamage() {
    let total = 0;
    for (const a of this.animals) {
      if (a._pendingDamage) { total += a._pendingDamage; a._pendingDamage = 0; }
    }
    return total;
  }

  /** Collect loot from all freshly-killed animals near player. */
  collectNearbyLoot(playerPos, inventory) {
    for (const a of this.animals) {
      if (a.alive || !a._lootDropped) continue;
      const d = vec2Distance(a.pos.x, a.pos.z, playerPos.x, playerPos.z);
      if (d < 3) {
        for (const { item, count } of a._lootDropped)
          inventory.add(item, count);
        a._lootDropped = null;
        return true; // one collection per frame is fine
      }
    }
    return false;
  }
}
