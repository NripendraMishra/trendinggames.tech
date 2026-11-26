// Level maps: parsing + queries. Maps are 20 x 11 text grids.
//   '#' stone   '.' empty   'P' player start   'D' door (bottom cell, door is ~1.6 tiles tall)
//   '^' floor spikes (deadly, not solid)
// Row 0 is always stone (the HUD is drawn over it). A gap in the bottom row is a pit.

export const COLS = 20;
export const ROWS = 11;

export function parseLevel(def) {
  const rows = def.map;
  if (rows.length !== ROWS || rows.some((r) => r.length !== COLS)) {
    throw new Error(`level "${def.name}" must be ${COLS}x${ROWS}`);
  }
  let start = null;
  let door = null;
  const spikes = [];
  const solid = rows.map((line, r) =>
    [...line].map((ch, c) => {
      if (ch === 'P') start = { x: c, y: r };
      if (ch === 'D') door = { c, r };
      if (ch === '^') spikes.push({ c, r });
      return ch === '#';
    }),
  );
  if (!start || !door) throw new Error(`level "${def.name}" needs a P and a D`);

  return {
    name: def.name,
    hint: def.hint ?? null,
    cols: COLS,
    rows: ROWS,
    start,
    door,
    spikes,
    // sides and top are walls; below the map is open (falling out = death)
    solid: (c, r) => {
      if (c < 0 || c >= COLS || r < 0) return true;
      if (r >= ROWS) return false;
      return solid[r][c];
    },
  };
}

const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Door trigger box (a bit narrower than the drawn door so you have to actually walk in). */
export const doorBox = (level) => ({ x: level.door.c + 0.25, y: level.door.r - 0.6, w: 0.5, h: 1.6 });

/** Spike hit box: the lower half of the tile, inset at the sides (forgiving on purpose). */
const spikeBox = (s) => ({ x: s.c + 0.15, y: s.r + 0.5, w: 0.7, h: 0.5 });

export function touchesDoor(level, p) {
  return overlap(p, doorBox(level));
}

export function touchesSpike(level, p) {
  return level.spikes.some((s) => overlap(p, spikeBox(s)));
}

export function fellOut(level, p) {
  return p.y > level.rows + 0.5;
}
