# Implementation Guide: Voxel-Based Rescue Hospital Game
**Tech Stack:** JavaScript, Three.js (Rendering), Cannon.js (Physics)
**Core Concept:** Minecraft-style voxel engine meets hospital management simulation.

---

## 🏗️ Phase 1: Engine Foundation (Data & Rendering)
**Goal:** Establish a performant voxel world that can handle thousands of blocks without dropping frame rates. Do not implement physics yet.

- [ ] **Define Voxel Data Structure:**
  - Create a 1D Uint8Array to represent a 3D grid (flattened for performance).
  - Map integer IDs to block types (e.g., `0` = Air, `1` = Grass, `2` = Concrete, `3` = Hospital Floor).
- [ ] **Implement Chunk Manager:**
  - Define chunk dimensions (e.g., 16x16x16 or 32x32x32 blocks).
  - Create a system to dynamically load and unload chunks based on a central coordinate (the camera/player position).
- [ ] **Build the Mesher (Crucial for Performance):**
  - Implement a geometry builder that iterates through the chunk data.
  - **Rule:** Only generate faces for voxels that are adjacent to `0` (Air). Hidden internal faces must not be rendered.
  - Output a single `THREE.BufferGeometry` per chunk, rather than individual meshes for each block.
- [ ] **Apply Textures:**
  - Create a Texture Atlas (one image containing all block textures).
  - Update the mesher to calculate and assign custom UV coordinates based on the block's integer ID.

## 🏃‍♂️ Phase 2: Physics & Player Interaction
**Goal:** Allow a player to navigate the world, collide with the environment, and alter the voxel data.

- [ ] **Initialize Cannon.js:**
  - Set up the physics world, gravity, and basic physics materials.
  - Sync the Cannon.js world step with the Three.js render loop.
- [ ] **Generate Collision Meshes:**
  - Create a function that mirrors the Three.js mesher but generates Cannon.js `Trimesh` or `Box` bodies.
  - **Rule:** Only generate collision bodies for chunks immediately surrounding the player.
- [ ] **Player Controller:**
  - Create a physical rigid body in Cannon.js for the player (a simple cylinder or capsule).
  - Implement WASD movement, jump logic, and a First-Person or Isometric camera tied to the player body.
- [ ] **Voxel Interaction (Raycasting):**
  - Implement `THREE.Raycaster` from the center of the camera.
  - Detect the exact block face the user is looking at.
  - On Left-Click (Destroy): Change voxel ID to `0`. Rebuild the chunk's visual and physics meshes.
  - On Right-Click (Place): Calculate the adjacent empty voxel position. Change ID to the selected block. Rebuild meshes.

## 🏥 Phase 3: Core Game Rules & Mechanics
**Goal:** Introduce the hospital simulation logic using placeholder graphics.

- [ ] **Game State Manager:**
  - Create a global loop to track time, money, hospital reputation, and current patient count.
- [ ] **Entity System (Placeholders):**
  - Create generic `THREE.BoxGeometry` entities to represent Doctors (Blue boxes), Patients (Red boxes), and Ambulances (Yellow boxes).
  - Give each entity a basic state machine (e.g., Patient states: `Spawning`, `Seeking_Bed`, `Healing`, `Leaving`).
- [ ] **Voxel A* Pathfinding:**
  - Write an A* (A-Star) search algorithm adapted for 3D voxel grids.
  - Entities must navigate around solid blocks and use "stair" blocks to change elevation.
- [ ] **Hospital Zoning:**
  - Allow the player to define "Zones" by placing specific block types (e.g., placing "Bed Blocks" designates a ward).
  - Tie entity logic to these zones (Patients automatically pathfind to empty Bed Blocks).

## 🗺️ Phase 4: Procedural Environment
**Goal:** Generate the world automatically as the player explores.

- [ ] **Terrain Generation:**
  - Integrate a noise library (like `simplex-noise.js`).
  - Use 2D noise to generate heightmaps for chunks, creating hills and valleys.
- [ ] **Environment Details:**
  - Add logic to spawn trees, rocks, or ruined buildings on the surface layer of the generated terrain.
- [ ] **Mission Spawning Engine:**
  - Write a script that periodically selects a chunk just outside the player's view to spawn a "Rescue Event" (e.g., a crashed vehicle block structure and several injured Patient entities).

## 🎨 Phase 5: Assets and Polish
**Goal:** Replace dummy objects with final art and add "juice" to the game.

- [ ] **Asset Pipeline:**
  - Create voxel models (using MagicaVoxel or Blockbench) for characters, beds, medical equipment, and vehicles.
  - Export as `.glb` (GLTF binary).
- [ ] **Model Integration:**
  - Use `THREE.GLTFLoader` to load the assets.
  - Swap out the dummy colored boxes in the Entity System with these loaded 3D models. Include basic idle/walk animations if applicable.
- [ ] **Visual Polish:**
  - Add Three.js Post-Processing (`EffectComposer`): Implement Ambient Occlusion (SSAO) to make the voxels pop, and slight Bloom for lighting.
  - Add shadows (Directional light casting shadows onto the chunks).
- [ ] **UI & Audio:**
  - Build the HTML/CSS overlay for the player's inventory, hospital stats, and money.
  - Add sound effects for block placing/breaking, ambient hospital noise, and UI clicks.

  # Asset Creation Guide: Voxel-Based Rescue Hospital Game
**Tools:** MagicaVoxel, Blockbench, or AI Voxel Generators

---

## 📐 Technical & Aesthetic Guide
Apply these rules to all prompts to ensure a cohesive look:
* **Style:** Low-poly Voxel art, classic "Minecraft" look with sharp edges and no smooth curves.
* **Voxel Density:**
    * *Small props (e.g., medical kit):* Fit within a **16x16x16** grid.
    * *Characters and furniture:* Fit within a **32x32x32** grid.
    * *Vehicles:* Fit within a **64x64x64** or **128x128x64** grid.
* **Texture:** Hand-painted voxel texture. Use simple color gradients on blocks to simulate depth rather than flat colors (e.g., a "white" wall should have some light grey and slightly off-white voxels mixed in).

---

## 🧍 Type 1: Character Models (32x32x32)

### 1.1 The Doctor (Surgeon)
> **Prompt:** A voxel character of a hospital surgeon in the Minecraft style. Humanoid shape with thick blocky legs and rectangular torso. The character is wearing full light-blue medical scrubs. A darker blue surgical mask block covers the lower half of the face block. Short, brown square hair on top. Simple square eyes. One arm block holds a flat, grey metal clipboard voxel prop. The texture has simple shading; the white coat has grey creases painted on.

### 1.2 The Paramedic
> **Prompt:** A voxel model of a first-response paramedic. Blocky humanoid build. Dressed in dark navy blue cargo pants blocks and a high-visibility lime-green and orange jacket block with silver reflective voxel stripes on the torso and arms. Black thick voxel boots. Simple black hair and a concentrated facial expression composed of simple colored voxels.

### 1.3 The "Standard" Patient
> **Prompt:** A voxel character model of a civilian patient. Humanoid shape. Dressed in a pale, hospital-gown-blue tunic block that reaches down to blocky knees, with no shoes (skin-tone voxel feet). Simple skin tone. The head block features messy square hair. The expression looks slightly dazed or unwell using simple pixel placements for eyes and mouth.

---

## 🛏️ Type 2: Medical Furniture & Equipment (32x32x32)

### 2.1 The Hospital Bed
> **Prompt:** A voxel model of a modern adjustable hospital bed, Minecraft style. The base is a rectangular frame of metallic grey and white voxels on four tiny black wheel voxels at the corners. The main mattress is a solid block of crisp white voxels. At the head of the bed, a metallic safety railing structure is built using thin voxel lines. A flat white pillow block rests at one end.

### 2.2 MRI Scanner (Large Machine)
> **Prompt:** A large, imposing voxel medical machine, optimized for an isometric view. It is primarily composed of glossy white and light grey voxel blocks. It is shaped like a giant thick donut or torus lying horizontally. A flat, metallic grey "bed" block slides through the central hole. Detailed with simple bright blue neon voxel accents on the rim of the scanner to imply high-tech functionality.

### 2.3 Vital Monitor Cart
> **Prompt:** A tall, thin voxel prop of a mobile medical monitor. It stands on a slender metallic grey stalk made of voxels, attached to a wheeled base. The top features a large, dark grey block (the screen) with glowing neon green voxel lines depicting a heart rate waveform. Two small colorful voxel buttons (red and green) are located below the screen block.

---

## 🚑 Type 3: Rescue Vehicles (64x64x64)

### 3.1 City Ambulance
> **Prompt:** A classic, boxy American-style ambulance voxel model, Minecraft style. The body is entirely bright white voxel blocks. It features a distinct orange and red horizontal stripe made of voxels along the side. Prominent "AMBULANCE" text is painted on the side using pixel art (red voxels). The roof has a row of flashing emergency light blocks (blue and red). The wheels are thick, black voxel cylinders. Rear doors are defined by black voxel outline blocks.

### 3.2 Air Rescue Helicopter
> **Prompt:** A bright yellow emergency rescue helicopter voxel model. The fuselage is blocky and aerodynamic. A main, dark-grey voxel rotor structure is on top, and a tail rotor is on the rear. The windows are composed of trans-blue (see-through) voxel blocks. On the side, a functional-looking winch mechanism with a tiny grey hook voxel hangs down. "RESCUE" is pixelated in black voxels on the tail boom.

---

## 🎒 Type 4: Mission Props (16x16x16)

### 4.1 First Aid Kit (Carryable)
> **Prompt:** A small, simple, bright red voxel box designed to be held by a character. It is perfectly rectangular. A prominent white cross symbol, composed of five white voxels, is centered on the top and front faces. It has a single, curved black handle block made of voxels on top.

### 4.2 Defibrillator Paddle
> **Prompt:** A small hand-held voxel prop. A rectangular block base of dark grey voxels. One side features a flat, smooth, silver metal voxel surface. The top has a bright yellow voxel "handle" loop for a character to hold. A coiled "wire" composed of black voxel blocks trails from the rear.