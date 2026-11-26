/**
 * Oimo.js physics world — uses the global OIMO loaded via CDN.
 * Handles animal ragdolls and dropped ore items.
 */
export class OimoWorld {
  constructor() {
    // eslint-disable-next-line no-undef
    this._world = new OIMO.World({
      timestep: 1 / 60,
      iterations: 8,
      broadphase: 2,
      worldscale: 1,
      random: false,
      info: false,
      gravity: [0, -20, 0],
    });
    this._bodies = new Map(); // id -> { oBody, mesh }
    this._nextId = 1;
  }

  /**
   * Add a box rigid body and sync it to a Three.js mesh each frame.
   * @returns id to reference/remove the body later.
   */
  addBox(mesh, w, h, d, px, py, pz, mass = 1) {
    const id = this._nextId++;
    // eslint-disable-next-line no-undef
    const oBody = this._world.add({
      type: 'box',
      size: [w, h, d],
      pos:  [px, py, pz],
      rot:  [0, 0, 0],
      move: mass > 0,
      density: mass,
      friction: 0.8,
      restitution: 0.2,
    });
    this._bodies.set(id, { oBody, mesh });
    return id;
  }

  remove(id) {
    const entry = this._bodies.get(id);
    if (!entry) return;
    this._world.remove(entry.oBody);
    this._bodies.delete(id);
  }

  step(_delta) {
    this._world.step();
    for (const { oBody, mesh } of this._bodies.values()) {
      if (!mesh) continue;
      const pos  = oBody.getPosition();
      const quat = oBody.getQuaternion();
      mesh.position.set(pos.x, pos.y, pos.z);
      mesh.quaternion.set(quat.x, quat.y, quat.z, quat.w);
    }
  }

  hasBody(id) { return this._bodies.has(id); }
}
