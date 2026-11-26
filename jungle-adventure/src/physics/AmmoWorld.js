import { GRAVITY, WORLD_SIZE, MAX_HEIGHT, SEA_LEVEL } from '../constants.js';

/**
 * Wraps Ammo.js (loaded via CDN as window.Ammo).
 * Owns the discrete dynamics world, the terrain heightfield, and the player capsule.
 */
export class AmmoWorld {
  constructor() {
    this.ammo    = null;
    this.physWorld = null;
    this._tmpTrans = null;
    this._bodies = [];
  }

  async init(heightmap) {
    // Ammo() is an async WASM factory exposed by the CDN script
    this.ammo = await Ammo(); // eslint-disable-line no-undef
    const A = this.ammo;

    const collisionConfig  = new A.btDefaultCollisionConfiguration();
    const dispatcher       = new A.btCollisionDispatcher(collisionConfig);
    const broadphase       = new A.btDbvtBroadphase();
    const solver           = new A.btSequentialImpulseConstraintSolver();
    this.physWorld         = new A.btDiscreteDynamicsWorld(dispatcher, broadphase, solver, collisionConfig);
    this.physWorld.setGravity(new A.btVector3(0, GRAVITY, 0));

    this._tmpTrans = new A.btTransform();

    if (heightmap) this._addTerrain(heightmap);
    return this;
  }

  _addTerrain(heights) {
    const A = this.ammo;
    const size = WORLD_SIZE; // 128
    const ptr  = A._malloc(heights.byteLength);
    A.HEAPF32.set(heights, ptr >> 2);

    const shape = new A.btHeightfieldTerrainShape(
      size, size,
      ptr,
      1,          // heightScale
      0, MAX_HEIGHT,
      1,          // upAxis Y
      A.PHY_FLOAT,
      false
    );
    // Offset so that the heightfield centre aligns with world origin
    shape.setLocalScaling(new A.btVector3(1, 1, 1));

    const transform = new A.btTransform();
    transform.setIdentity();
    // btHeightfieldTerrainShape centres itself at (0,0,0); shift to world coords
    transform.setOrigin(new A.btVector3(size / 2, MAX_HEIGHT / 2, size / 2));

    const body = this._makeStaticBody(shape, transform);
    this.physWorld.addRigidBody(body);
  }

  _makeStaticBody(shape, transform) {
    const A = this.ammo;
    const motionState = new A.btDefaultMotionState(transform);
    const ci = new A.btRigidBodyConstructionInfo(0, motionState, shape, new A.btVector3(0,0,0));
    return new A.btRigidBody(ci);
  }

  /** Create a dynamic box rigid body. Returns { body, sync(mesh) } */
  createBox(w, h, d, mass, px, py, pz) {
    const A = this.ammo;
    const shape = new A.btBoxShape(new A.btVector3(w/2, h/2, d/2));
    const transform = new A.btTransform();
    transform.setIdentity();
    transform.setOrigin(new A.btVector3(px, py, pz));
    const inertia = new A.btVector3(0,0,0);
    shape.calculateLocalInertia(mass, inertia);
    const motionState = new A.btDefaultMotionState(transform);
    const ci = new A.btRigidBodyConstructionInfo(mass, motionState, shape, inertia);
    const body = new A.btRigidBody(ci);
    this.physWorld.addRigidBody(body);
    this._bodies.push(body);
    return body;
  }

  /** Create a kinematic capsule for the player. Returns the btRigidBody. */
  createPlayerCapsule(radius, height, px, py, pz) {
    const A = this.ammo;
    const shape = new A.btCapsuleShape(radius, height - radius * 2);
    const transform = new A.btTransform();
    transform.setIdentity();
    transform.setOrigin(new A.btVector3(px, py, pz));
    const inertia = new A.btVector3(0,0,0);
    const mass = 70;
    shape.calculateLocalInertia(mass, inertia);
    const motionState = new A.btDefaultMotionState(transform);
    const ci = new A.btRigidBodyConstructionInfo(mass, motionState, shape, inertia);
    const body = new A.btRigidBody(ci);
    body.setAngularFactor(new A.btVector3(0,0,0)); // no rotation
    body.setActivationState(4); // DISABLE_DEACTIVATION
    body.setFriction(0.0);
    this.physWorld.addRigidBody(body);
    return body;
  }

  /** Move body's transform directly (kinematic helper). */
  setBodyPosition(body, x, y, z) {
    const A = this.ammo;
    const t = this._tmpTrans;
    body.getMotionState().getWorldTransform(t);
    t.setOrigin(new A.btVector3(x, y, z));
    body.getMotionState().setWorldTransform(t);
    body.setWorldTransform(t);
  }

  /** Get position of a rigid body into a THREE.Vector3. */
  getBodyPosition(body, out) {
    const A = this.ammo;
    const t = this._tmpTrans;
    body.getMotionState().getWorldTransform(t);
    const o = t.getOrigin();
    out.set(o.x(), o.y(), o.z());
  }

  /** Raycast and return hit distance, or -1 if no hit. */
  rayTest(fromV3, toV3) {
    const A = this.ammo;
    const from = new A.btVector3(fromV3.x, fromV3.y, fromV3.z);
    const to   = new A.btVector3(toV3.x, toV3.y, toV3.z);
    const cb   = new A.ClosestRayResultCallback(from, to);
    this.physWorld.rayTest(from, to, cb);
    if (cb.hasHit()) {
      const hp = cb.get_m_hitPointWorld();
      return Math.sqrt(
        (hp.x()-fromV3.x)**2 + (hp.y()-fromV3.y)**2 + (hp.z()-fromV3.z)**2
      );
    }
    return -1;
  }

  step(delta) {
    this.physWorld.stepSimulation(Math.min(delta, 0.05), 2, 1/60);
  }

  removeBody(body) {
    this.physWorld.removeRigidBody(body);
    this._bodies = this._bodies.filter(b => b !== body);
  }
}
