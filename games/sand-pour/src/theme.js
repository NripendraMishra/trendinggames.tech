// The two looks of the game: normal (sunny sand-art shop) and horror (filled in later steps).
// Gameplay is the same in both. The horror page (horror/index.html) sets <html data-theme="horror">; everything
// else is shared code. COL = colours, SAND = the sand colour per letter (see sim.js COLORS), TXT = words.
// Both themes must have the same keys.

export const HORROR = typeof document !== 'undefined' && document.documentElement.dataset.theme === 'horror';

export const NORMAL = {
  col: {
    // backdrop: a warm plaster wall with a soft light on it
    wallTop: '#fbeacd',
    wallBottom: '#ecc995',
    wallLight: 'rgba(255,250,235,0.75)',
    wallLightEnd: 'rgba(255,250,235,0)',
    // wooden shelf the bottles stand on
    shelfTop: '#d9a466',
    shelf: '#b67c42',
    shelfDark: '#7d4f24',
    shelfShadow: 'rgba(92,52,18,0.28)',
    bottleShadow: 'rgba(80,45,15,0.3)',
    // glass bottles
    glassBack: 'rgba(255,255,255,0.28)',
    glassLine: 'rgba(84,72,66,0.6)',
    glassInner: 'rgba(255,255,255,0.45)',
    glassShine: 'rgba(255,255,255,0.55)',
    rim: '#eef5f6',
    rimLine: '#7f9398',
    // text
    text: '#5b3a1d',
    textSoft: 'rgba(91,58,29,0.72)',
  },
  sand: {
    R: '#e5523f', // red
    O: '#f29a2e', // orange
    Y: '#f3cb3a', // yellow
    G: '#5fb655', // green
    T: '#29b2a5', // teal
    B: '#3f7ed8', // blue
    P: '#9057ce', // purple
    K: '#ee7fae', // pink
    W: '#f1ebdf', // white
    N: '#94663f', // brown
  },
  txt: {
    level: 'Level',
    moves: 'Moves',
    sorted: 'Sorted!',
  },
};

// filled in by the horror steps; until then the horror page looks like the normal one
const NIGHT = {
  col: { ...NORMAL.col },
  sand: { ...NORMAL.sand },
  txt: { ...NORMAL.txt },
};

export const THEMES = { normal: NORMAL, horror: NIGHT };
const T = HORROR ? NIGHT : NORMAL;
export const COL = T.col;
export const SAND = T.sand;
export const TXT = T.txt;
