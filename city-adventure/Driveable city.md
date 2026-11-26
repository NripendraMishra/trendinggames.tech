# 🚗 Prompt: Driveable Low-Poly City — Three.js + Cannon.js Physics

## Context

This builds **on top of** the previously generated procedural low-poly city (`index.html`).  
Extend it with:
1. **Player-controlled car** (loaded from FBX or replaced with procedural geometry fallback)
2. **WASD driving controls** with arcade physics feel
3. **AI traffic system** — cars following road waypoints
4. **Infinite procedural city** — chunks generate/destroy based on player position
5. **Cannon.js physics** — collision detection for player car, buildings, and traffic

---

## Tech Stack

| Library              | CDN Source                                                                 |
|----------------------|----------------------------------------------------------------------------|
| Three.js r128        | `https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js`       |
| OrbitControls        | Three.js examples CDN                                                      |
| FBXLoader            | Three.js examples CDN (r128)                                               |
| Cannon.js (classic)  | `https://cdnjs.cloudflare.com/ajax/libs/cannon.js/0.6.2/cannon.min.js`    |

> **FBX Fallback Rule**: If `Vehicle_Car.fbx` fails to load (path error, CORS, etc.), silently  
> fall back to a **procedural low-poly car** built from `BoxGeometry` parts (body, cabin, 4 wheels).  
> Never throw a blocking error — the game must always start.

---

## 1. Asset Loading

```javascript
// Attempt to load FBX
const loader = new THREE.FBXLoader();
loader.load(
  'assets/Models/Vehicle_Car.fbx',
  (fbx) => { setupPlayerCar(fbx); },
  undefined,
  () => { setupPlayerCar(buildProceduralCar()); } // fallback
);
```

### Procedural Car Fallback Geometry
```
Body:    BoxGeometry(2.0, 0.5, 4.0)  — main chassis, color #C0392B
Cabin:   BoxGeometry(1.6, 0.6, 2.0)  — placed on top-rear of body
Wheels:  CylinderGeometry(0.35, 0.35, 0.3, 8) × 4 — rotated 90° on Z, color #1a1a1a
Headlights: BoxGeometry(0.2, 0.15, 0.05) × 2 — emissive #FFDD88
```
All parts use `flatShading: true`, `MeshLambertMaterial`.

---

## 2. Physics Setup — Cannon.js

### World Config
```javascript
const world = new CANNON.World();
world.gravity.set(0, -20, 0);        // strong gravity for tight arcade feel
world.broadphase = new CANNON.SAPBroadphase(world);
world.solver.iterations = 10;
world.defaultContactMaterial.friction = 0.3;
world.defaultContactMaterial.restitution = 0.1; // low bounce
```

### Physics Bodies

| Object          | Cannon Shape                        | Notes                              |
|-----------------|-------------------------------------|------------------------------------|
| Player car      | `Box(1.0, 0.4, 2.0)`               | Synced to Three.js mesh each frame |
| Traffic cars    | `Box(1.0, 0.4, 2.0)`               | Kinematic bodies (position-driven) |
| Buildings       | `Box(w/2, h/2, d/2)`               | Static, mass=0                     |
| Ground plane    | `Plane`                             | Static, infinite                   |

### Player Car Physics Body
```javascript
const carBody = new CANNON.Body({ mass: 800 });
carBody.addShape(new CANNON.Box(new CANNON.Vec3(1.0, 0.4, 2.0)));
carBody.linearDamping = 0.4;    // road friction simulation
carBody.angularDamping = 0.99;  // prevent spinning out easily
world.addBody(carBody);
```

### Physics-Three.js Sync (each frame)
```javascript
function syncMeshToBody(mesh, body) {
  mesh.position.copy(body.position);
  mesh.quaternion.copy(body.quaternion);
}
```

---

## 3. WASD Driving Controls

### Input Map
| Key | Action          |
|-----|-----------------|
| W   | Accelerate forward |
| S   | Reverse / brake    |
| A   | Steer left         |
| D   | Steer right        |

### Arcade Drive Model
Apply forces and torque directly to the Cannon.js body — **no ray-cast wheel suspension needed** (keep it simple/arcade):

```javascript
const DRIVE_FORCE    = 3500;
const BRAKE_FORCE    = 2000;
const STEER_TORQUE   = 800;
const MAX_SPEED      = 25;   // m/s (~90 km/h)

function applyDriving(body, keys, dt) {
  const forward = new CANNON.Vec3(0, 0, -1);
  body.quaternion.vmult(forward, forward);

  const speed = body.velocity.length();

  if (keys.W) body.applyForce(forward.scale(DRIVE_FORCE), body.position);
  if (keys.S) body.applyForce(forward.scale(-BRAKE_FORCE), body.position);
  if (keys.A) body.angularVelocity.y = Math.min(body.angularVelocity.y + 1.5 * dt, 1.2);
  if (keys.D) body.angularVelocity.y = Math.max(body.angularVelocity.y - 1.5 * dt, -1.2);

  // Speed cap
  if (speed > MAX_SPEED) {
    body.velocity.scale(MAX_SPEED / speed, body.velocity);
  }
}
```

### Wheel Visual Rotation
- Front wheels rotate on Y axis based on steer input (±25°)
- All 4 wheels rotate on their axle based on car speed: `wheel.rotation.x += speed * dt * 0.5`

---

## 4. Camera — Follow Cam

Use a **third-person follow camera** (not OrbitControls — remove it for gameplay):

```javascript
const CAM_OFFSET = new THREE.Vector3(0, 4, 10); // behind and above

function updateCamera(camera, carMesh) {
  const offset = CAM_OFFSET.clone().applyQuaternion(carMesh.quaternion);
  const targetPos = carMesh.position.clone().add(offset);
  camera.position.lerp(targetPos, 0.08);  // smooth lag
  camera.lookAt(carMesh.position.clone().add(new THREE.Vector3(0, 1, 0)));
}
```

Add a **"Free Cam"** toggle (press `C`) that re-enables OrbitControls for city inspection.

---

## 5. Infinite Procedural City (Chunk System)

Replace the fixed-grid city with a **chunk-based streaming system**.

### Chunk Definition
- Each chunk = one city block + surrounding roads
- Chunk size: `CHUNK_SIZE = 40` world units
- Render distance: `RENDER_RADIUS = 3` chunks in each direction (7×7 = 49 chunks max active)

### Chunk Manager
```javascript
const activeChunks = new Map(); // key: "cx,cz" → { mesh, bodies }

function getPlayerChunk(playerPos) {
  return {
    cx: Math.floor(playerPos.x / CHUNK_SIZE),
    cz: Math.floor(playerPos.z / CHUNK_SIZE)
  };
}

function updateChunks(playerPos) {
  const { cx, cz } = getPlayerChunk(playerPos);

  // Spawn new chunks in radius
  for (let dx = -RENDER_RADIUS; dx <= RENDER_RADIUS; dx++) {
    for (let dz = -RENDER_RADIUS; dz <= RENDER_RADIUS; dz++) {
      const key = `${cx+dx},${cz+dz}`;
      if (!activeChunks.has(key)) spawnChunk(cx+dx, cz+dz, key);
    }
  }

  // Destroy distant chunks (free memory + physics bodies)
  for (const [key, chunk] of activeChunks) {
    const [kx, kz] = key.split(',').map(Number);
    if (Math.abs(kx - cx) > RENDER_RADIUS + 1 || Math.abs(kz - cz) > RENDER_RADIUS + 1) {
      destroyChunk(key, chunk);
    }
  }
}
```

### Chunk Seeding
Each chunk `(cx, cz)` gets a deterministic seed: `seed = hash(cx * 73856093 ^ cz * 19349663)`  
This ensures the same chunk always generates the same buildings — the world is infinite but consistent.

### Memory Management (Critical)
```javascript
function destroyChunk(key, chunk) {
  // Remove Three.js meshes
  chunk.meshes.forEach(m => {
    scene.remove(m);
    m.geometry.dispose();
    m.material.dispose();
  });
  // Remove Cannon.js bodies
  chunk.bodies.forEach(b => world.remove(b));
  activeChunks.delete(key);
}
```

---

## 6. Traffic System

### Traffic Car Pool
- Maintain a **pool of 15–20 traffic cars** (reuse objects, don't create/destroy)
- Each traffic car has: `mesh`, `cannonBody (kinematic)`, `waypoints[]`, `waypointIndex`, `speed`

### Waypoint Generation
Roads form a grid — pre-compute **road centerline waypoints** per chunk:
```javascript
// Each road segment has a start/end point at chunk boundaries
// Traffic cars loop: reach end of road → teleport to nearest road in render radius
```

### Traffic AI (Simple)
```javascript
function updateTrafficCar(car, dt) {
  const target = car.waypoints[car.waypointIndex];
  const dir = target.clone().sub(car.mesh.position).normalize();
  
  car.mesh.position.addScaledVector(dir, car.speed * dt);
  car.mesh.lookAt(target);

  // Advance waypoint
  if (car.mesh.position.distanceTo(target) < 1.0) {
    car.waypointIndex = (car.waypointIndex + 1) % car.waypoints.length;
  }

  // Sync kinematic Cannon body
  car.body.position.copy(car.mesh.position);
  car.body.quaternion.copy(car.mesh.quaternion);
}
```

### Traffic Collision with Player
- Traffic cars are **kinematic** Cannon bodies (mass=0, position set manually)
- When player car collides with a traffic body → trigger **impact effect**:
  - Camera shake: `camera.position.x += (Math.random()-0.5) * 0.3` for 10 frames
  - Traffic car gets a velocity impulse and drifts briefly
  - Play a simple beep via `AudioContext` (no external audio files)

---

## 7. HUD / UI

```
┌─────────────────────────────────────────────┐
│  Speed: 72 km/h          [ C ] Free Cam     │
│  ████████░░░░  Throttle                     │
│                                             │
│  Mini-map  (top-right, 150×150px canvas)    │
│  • Player dot (red)                         │
│  • Traffic dots (yellow)                    │
│  • Road grid (dark grey lines)              │
└─────────────────────────────────────────────┘
```

Speed display: `Math.round(carBody.velocity.length() * 3.6)` km/h  
Throttle bar: HTML `<div>` width animated via CSS `width: ${throttle*100}%`

---

## 8. Animation Loop

```javascript
const fixedStep = 1 / 60;
let accumulator = 0;

function animate(timestamp) {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05); // cap at 50ms

  // Fixed physics step
  accumulator += dt;
  while (accumulator >= fixedStep) {
    applyDriving(carBody, keys, fixedStep);
    world.step(fixedStep);
    accumulator -= fixedStep;
  }

  // Update systems
  syncMeshToBody(playerCarMesh, carBody);
  updateCamera(camera, playerCarMesh);
  updateChunks(playerCarMesh.position);
  trafficCars.forEach(c => updateTrafficCar(c, dt));
  updateHUD();

  renderer.render(scene, camera);
}
```

---

## 9. Code Architecture

```
index.html
│
├── <head>
│   ├── Three.js r128 CDN
│   ├── FBXLoader CDN (Three.js examples r128)
│   ├── Cannon.js 0.6.2 CDN
│   └── Inline CSS (HUD, minimap, loading screen)
│
└── <script>
    ├── CONSTANTS & CONFIG
    ├── INPUT HANDLER (keydown/keyup → keys{W,A,S,D})
    ├── CANNON WORLD SETUP
    ├── SCENE / RENDERER / CAMERA
    ├── LIGHTING
    ├── SEEDED RNG (mulberry32 — same as previous prompt)
    ├── PROCEDURAL GENERATORS
    │   ├── generateChunk(cx, cz)
    │   ├── generateBuilding(...)  → returns {mesh, body}
    │   ├── generateRoad(...)      → returns {mesh, waypoints[]}
    │   └── buildProceduralCar()  → returns Three.js Group
    ├── CHUNK MANAGER (spawnChunk, destroyChunk, updateChunks)
    ├── FBX LOADER (with procedural fallback)
    ├── TRAFFIC SYSTEM (pool, waypoints, updateTrafficCar)
    ├── PLAYER DRIVING (applyDriving, wheel animation)
    ├── CAMERA FOLLOW (updateCamera, free-cam toggle)
    ├── HUD UPDATE (speed, throttle bar, minimap canvas)
    └── ANIMATION LOOP
```

---

## 10. Quality Checklist

- [ ] Game starts even if `Vehicle_Car.fbx` is missing (procedural fallback)
- [ ] WASD controls feel responsive — no input lag
- [ ] Car stays on ground (no flying) — gravity + ground plane working
- [ ] Buildings block the car — Cannon static bodies on all buildings
- [ ] City generates ahead of player — no visible chunk pop-in
- [ ] Old chunks are fully disposed — no memory leak over time
- [ ] Traffic cars stay on roads — waypoints follow road centerlines
- [ ] Minimap updates in real time showing player position
- [ ] 60fps maintained — chunk generation spread over frames if needed
- [ ] Camera follows car smoothly with lerp — no jitter

---

## 11. Known Pitfalls — Avoid These

| Pitfall | Solution |
|---|---|
| FBXLoader blocking on missing file | Wrap in try/catch + error callback fallback |
| Physics world exploding at high speeds | Cap `dt` to 50ms; use `SAPBroadphase` |
| Chunk seam gaps in roads | Generate roads 1 unit larger than chunk, overlap at borders |
| Traffic cars falling through ground | Set kinematic body Y = 0.4 (half car height) always |
| Camera clipping into buildings | Add `camera.near = 0.5`, raise follow cam Y offset |
| Memory leak from orphaned Cannon bodies | Always call `world.remove(body)` in destroyChunk |
| OrbitControls fighting follow cam | Disable OrbitControls completely during gameplay mode |

---

*Prompt version: 2.0 — Driveable City / Three.js r128 + Cannon.js 0.6.2*  
*Extends: lowpoly_city_threejs_prompt.md v1.0*