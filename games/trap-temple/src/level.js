// Level maps: parsing + static queries. Maps are 20 x 11 text grids.
//   '#' stone          '.' empty            'P' player start
//   'D' door (bottom cell; the door is ~1.6 tiles tall)
//   'd' where a runaway door jumps to when you get close (optional)
//   'X' fake door (spikes burst out when touched)
//   '^' floor spikes   's' hidden spikes (pop up when you come near)
//   'F' falling floor  'C' crusher (stone that drops when you pass under)
//   'i' invisible block (solid, appears when you bump it)
//   'B' boulder (rolls toward you when you get close)
// Row 0 is always stone (the HUD is drawn over it). A gap in the bottom row is a pit.

export const COLS = 20;
export const ROWS = 11;

const MARKS = { d: 'doorTarget', X: 'fakeDoors', '^': 'spikes', s: 'hidden', F: 'falls', C: 'crushers', i: 'invisibles', B: 'boulders' };

export function parseLevel(def) {
  const rows = def.map;
  if (rows.length !== ROWS || rows.some((r) => r.length !== COLS)) {
    throw new Error(`level "${def.name}" must be ${COLS}x${ROWS}`);
  }
  const lists = { fakeDoors: [], spikes: [], hidden: [], falls: [], crushers: [], invisibles: [], boulders: [] };
  let start = null;
  let door = null;
  let doorTarget = null;
  const stone = rows.map((line, r) =>
    [...line].map((ch, c) => {
      if (ch === 'P') start = { x: c, y: r };
      else if (ch === 'D') door = { c, r };
      else if (ch === 'd') doorTarget = { c, r };
      else if (MARKS[ch]) lists[MARKS[ch]].push({ c, r });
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
    doorTarget,
    ...lists,
    // plain stone only (traps add their own solid cells at runtime)
    stone: (c, r) => {
      if (c < 0 || c >= COLS || r < 0) return true; // sides and top are walls
      if (r >= ROWS) return false; // below the map is open (falling out = death)
      return stone[r][c];
    },
  };
}

export const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Door trigger box for a door whose bottom cell is (c, r) (narrower than drawn: you have to walk in). */
export const doorBox = (c, r) => ({ x: c + 0.25, y: r - 0.6, w: 0.5, h: 1.6 });

/** Spike hit box: the lower half of the tile, inset at the sides (forgiving on purpose). */
export const spikeBox = (s) => ({ x: s.c + 0.15, y: s.r + 0.5, w: 0.7, h: 0.5 });

export function touchesSpike(level, p) {
  return level.spikes.some((s) => overlap(p, spikeBox(s)));
}

export function fellOut(level, p) {
  return p.y > level.rows + 0.5;
}
