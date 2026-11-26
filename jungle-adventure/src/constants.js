// ── World ─────────────────────────────────────────────────────
export const CHUNK_SIZE   = 32;   // voxels per chunk (X & Z)
export const WORLD_CHUNKS = 4;    // chunks per axis → 128×128 world
export const WORLD_SIZE   = CHUNK_SIZE * WORLD_CHUNKS; // 128
export const MAX_HEIGHT   = 32;
export const SEA_LEVEL    = 7;
export const HILL_THRESHOLD = 0.35; // noise value above which terrain is hilly

// ── Block IDs ─────────────────────────────────────────────────
export const BLOCK = {
  AIR:        0,
  GRASS:      1,
  DIRT:       2,
  STONE:      3,
  WATER:      4,
  SAND:       5,
  IRON_ORE:   6,
  GOLD_ORE:   7,
  SILVER_ORE: 8,
  BRONZE_ORE: 9,
  WOOD:       10,
  LEAVES:     11,
  PALM_LEAF:  12,
  MUD:        13,
  MANGO:      14,
};

// Block colours (used by mesher, also referenced for atlas)
export const BLOCK_COLOR = {
  [BLOCK.GRASS]:      0x5DBB5D,
  [BLOCK.DIRT]:       0x8B6430,
  [BLOCK.STONE]:      0x9E9E9E,
  [BLOCK.WATER]:      0x2255AA,
  [BLOCK.SAND]:       0xE8D070,
  [BLOCK.IRON_ORE]:   0xB05030,
  [BLOCK.GOLD_ORE]:   0xFFD700,
  [BLOCK.SILVER_ORE]: 0xCCCCCC,
  [BLOCK.BRONZE_ORE]: 0xCD7F32,
  [BLOCK.WOOD]:       0x7B4F2E,
  [BLOCK.LEAVES]:     0x2D7A2D,
  [BLOCK.PALM_LEAF]:  0x00AA44,
  [BLOCK.MUD]:        0xA07040,
  [BLOCK.MANGO]:      0xFF8800,
};

// ── Physics ───────────────────────────────────────────────────
export const GRAVITY = -20;

// ── Player ────────────────────────────────────────────────────
export const PLAYER_SPEED        = 6;
export const PLAYER_SPRINT_MULT  = 1.7;
export const PLAYER_JUMP_SPEED   = 8;
export const PLAYER_MAX_HEALTH   = 100;
export const PLAYER_HEIGHT       = 1.8;  // capsule total height
export const PLAYER_RADIUS       = 0.35;
export const MINE_RANGE          = 3.5;
export const MINE_DURATION       = 600;  // ms

// ── Rifle ─────────────────────────────────────────────────────
export const RIFLE_DAMAGE   = 35;
export const RIFLE_RANGE    = 120;
export const RIFLE_COOLDOWN = 0.7;  // seconds
export const RIFLE_MAX_AMMO = 30;
export const RIFLE_RELOAD   = 2.0;  // seconds

// ── Animal spawning ───────────────────────────────────────────
export const SPAWN_COUNTS = {
  rabbit: 10,
  deer:   6,
  hen:    8,
  goat:   5,
  lion:   3,
  wolf:   4,
  tiger:  3,
};

// ── Loot items ────────────────────────────────────────────────
export const ITEM = {
  MEAT:    'meat',
  WOOL:    'wool',
  FEATHER: 'feather',
  HIDE:    'hide',
  IRON:    'iron',
  GOLD:    'gold',
  SILVER:  'silver',
  BRONZE:  'bronze',
};
