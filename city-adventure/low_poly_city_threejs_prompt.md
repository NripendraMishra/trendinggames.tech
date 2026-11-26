# Prompt: Low-Poly Procedural City — Three.js Web Implementation

## Context & Asset Structure

The project uses a Unity-style low-poly asset pack with the following assets folder structure:

```
/Demo
/Materials
/Models         ← 3D geometry (.fbx / .obj / .gltf)
/Prefab
/Textures       ← Flat/diffuse texture atlases
```

All assets follow a **flat-shaded, low-poly aesthetic** — no normal maps, no PBR. Colors are bold and stylised.

---

## Goal

Build a **single-file, self-contained `index.html`** that uses **Three.js (r128+ via CDN)** to render a
**procedurally generated low-poly city** that feels alive, explorable, and visually cohesive.

---

## Visual & Aesthetic Direction

- **Palette**: Warm sunset or twilight — deep indigo sky, amber/coral horizon glow, neon-cyan street lights,
  muted terracotta / slate building faces.
- **Mood**: A peaceful lo-fi city at dusk. Think *Monument Valley* meets *Mini Metro*.
- **Style**: Everything flat-shaded (`MeshToonMaterial` or `MeshLambertMaterial`, `flatShading: true`).
  No shadows complexity — use ambient + one directional warm light + a subtle hemisphere light.
- **Camera**: Isometric-ish perspective (FOV ~45°), slow auto-orbit via `OrbitControls` or manual
  `requestAnimationFrame` rotation. Allow mouse drag to orbit + scroll to zoom.

---

## Procedural City Generation Rules

### Grid Layout
- Generate a **city grid** of **N × N blocks** (default N = 7, configurable via `const GRID_SIZE`).
- Each block is separated by a **road** of fixed width (`ROAD_WIDTH = 2 units`).
- Each block cell can contain one of:
  - `BUILDING` (60% probability)
  - `PARK` (15% probability) — flat green quad + a few low-poly trees
  - `PLAZA` (10% probability) — empty paved square with a decorative element
  - `EMPTY_LOT` (15% probability) — just ground plane

### Buildings
- Height: `random(1, 6) * FLOOR_HEIGHT` where `FLOOR_HEIGHT = 1.5`.
- Footprint: `random(0.6, 0.95)` of the block size to leave sidewalk gaps.
- Shape variants (pick randomly):
  1. **Box** — plain `BoxGeometry`
  2. **Stepped tower** — 2–3 stacked boxes, each narrower and taller
  3. **Slab** — wide but flat (`height < width`)
- Roof variants: flat, or add a small `ConeGeometry`/`PyramidGeometry` cap.
- Color: sample from a curated palette of 8–10 muted building colours
  (dusty rose, slate blue, warm sand, olive, off-white, terracotta, pale teal).
- Randomly place 1–4 lit windows as small emissive quads on building faces (`MeshBasicMaterial`, warm yellow).

### Roads
- Fill road cells with flat `PlaneGeometry` meshes in a dark asphalt colour (`#2a2a35`).
- Add dashed centre-line stripes using thin `PlaneGeometry` segments, pale yellow.
- At intersections, place a flat quad in a slightly lighter tarmac tone.

### Parks & Trees
- Park ground: `PlaneGeometry` with a muted grass green (`#4a7c59`).
- Trees: stacked `ConeGeometry` (canopy) + `CylinderGeometry` (trunk). 2–4 trees per park.
  Tree heights vary `random(1.5, 3.5)`.

### Street Furniture (optional enhancement)
- Street lights: thin `CylinderGeometry` pole + `SphereGeometry` bulb with emissive glow.
  Place at road intersections and block corners.

---

## Lighting Setup

```js
// Ambient — cool blue fill
const ambient = new THREE.AmbientLight(0x404080, 0.6);

// Sun/Key light — warm golden angle
const sun = new THREE.DirectionalLight(0xffcc88, 1.2);
sun.position.set(30, 60, 20);

// Hemisphere — sky/ground gradient
const hemi = new THREE.HemisphereLight(0x1a1a4e, 0x2d4a1e, 0.5);
```

---

## Camera & Controls

- Use `THREE.PerspectiveCamera` with FOV `45`, positioned at `(N*3, N*2.5, N*3)` looking at origin.
- Import `OrbitControls` from the Three.js CDN examples:
  ```
  https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js
  ```
- Enable damping: `controls.enableDamping = true; controls.dampingFactor = 0.05`.
- Auto-rotate slowly: `controls.autoRotate = true; controls.autoRotateSpeed = 0.4`.

---

## Sky & Atmosphere

- Set `renderer.setClearColor(0x0d0d2b)` for a deep night sky.
- Add a large `SphereGeometry` skydome (inverted normals) with a vertical gradient shader or
  use `THREE.Fog` for atmospheric depth:
  ```js
  scene.fog = new THREE.Fog(0x0d0d2b, 30, 120);
  ```
- Optional: scatter 200–400 tiny `Points` stars in the sky sphere.

---

## UI Overlay (HTML/CSS)

Float a minimal HUD over the canvas:

```
┌──────────────────────────────────┐
│  🏙  LOW-POLY CITY               │
│  Seed: [########]  [Regenerate]  │
│  Grid: 5 ── 7 ── 9               │
└──────────────────────────────────┘
```

- **Font**: `'DM Mono'` or `'Space Mono'` from Google Fonts — monospace to match the grid/code aesthetic.
- **Colour**: semi-transparent dark panel `rgba(10,10,30,0.75)`, cyan accent `#00f5d4`.
- **[Regenerate] button**: re-runs the procedural generation with a new random seed. Animate a
  quick fade-out → geometry disposal → rebuild → fade-in.
- **Grid slider**: lets user pick 5 / 7 / 9 grid size and rebuilds the city.

---

## Implementation Notes

1. **Single file** — all JS inline in `<script>` tags. No bundler.
2. **CDN imports only**:
   ```html
   <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
   <script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js"></script>
   ```
3. **Seeded randomness** — implement a simple `mulberry32` or `sfc32` PRNG so the same seed always
   produces the same city.
4. **Geometry disposal** — when regenerating, call `geometry.dispose()` and `material.dispose()` on
   all old meshes before clearing the scene.
5. **Performance** — merge static geometry per material using `THREE.BufferGeometryUtils.mergeBufferGeometries`
   for roads and ground planes to reduce draw calls.
6. **Responsive** — listen to `window.resize` and update `camera.aspect` + `renderer.setSize`.

---

## Deliverable

A single `index.html` file that:
- Opens in any modern browser with no server required (pure CDN)
- Renders a beautiful, explorable low-poly city on first load
- Supports regeneration with a new seed
- Runs smoothly at 60 fps on a mid-range laptop

---

## Stretch Goals (if time allows)

- [ ] Day/night toggle that lerps lighting and sky colour
- [ ] Hover to highlight a building and show a tooltip (`"Tower Block · 4 floors"`)
- [ ] Animated cars (flat box meshes) following road splines
- [ ] Export city seed as shareable URL hash (`?seed=abc123`)
