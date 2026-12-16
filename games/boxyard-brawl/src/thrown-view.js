// Things in the air or rolling: one model each, made when thrown and dropped when gone.
import * as THREE from 'three';
import { createItemModel } from './item-models.js';
import { isRocket } from './items.js';

const SIZE = { tyre: 1.15, paint: 1, magnet: 1.2 };
const ROCKET_SIZE = 1.5;
const TUMBLE = { paint: 5 }; // rad/s, end over end
const ROLL_RADIUS = 0.5;

export function createThrownView(world) {
  const group = new THREE.Group();
  const models = new Map(); // thrown id → its model

  function addModel(thrown) {
    const model = createItemModel(thrown.item);
    model.traverse((part) => { part.castShadow = true; });
    model.scale.setScalar(SIZE[thrown.item] ?? ROCKET_SIZE);
    model.rotation.order = 'YXZ'; // faces its way first, then rolls forward
    models.set(thrown.id, model);
    group.add(model);
    return model;
  }

  function turn(model, thrown, dt) {
    model.rotation.y = Math.atan2(thrown.vx, thrown.vz);
    if (isRocket(thrown.item)) model.rotation.x = Math.PI / 2 - Math.atan2(thrown.vy, Math.hypot(thrown.vx, thrown.vz)); // nose first
    else if (thrown.item === 'magnet') model.rotation.x = Math.PI / 2; // poles first
    else model.rotation.x += (TUMBLE[thrown.item] ?? Math.hypot(thrown.vx, thrown.vz) / ROLL_RADIUS) * dt;
  }

  return {
    group,
    /** share 0..1: how far this frame lies between the last two steps. */
    show(share, dt) {
      const present = new Set(world.thrown.map((thrown) => thrown.id));
      for (const [id, model] of models) {
        if (present.has(id)) continue;
        group.remove(model);
        models.delete(id);
      }
      for (const thrown of world.thrown) {
        const model = models.get(thrown.id) ?? addModel(thrown);
        const { before } = thrown;
        model.position.set(
          before.x + (thrown.x - before.x) * share,
          before.y + (thrown.y - before.y) * share,
          before.z + (thrown.z - before.z) * share,
        );
        turn(model, thrown, dt);
      }
    },
  };
}
