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
    // cork on a finished bottle
    cork: '#c08a55',
    corkTop: '#dcae7c',
    corkLine: '#6e4522',
    // text
    text: '#5b3a1d',
    textSoft: 'rgba(91,58,29,0.72)',
    textBad: '#c2412c',
    // stars
    star: '#f6b928',
    starLine: '#a66d12',
    starOff: 'rgba(120,80,40,0.22)',
    // buttons
    button: '#e9863a',
    buttonLine: '#a4531a',
    buttonText: '#fffaf2',
    buttonSoft: '#fff3df',
    buttonSoftLine: '#c69862',
    buttonSoftText: '#6a4322',
    // result card
    dim: 'rgba(70,40,15,0.38)',
    panel: '#fff7ea',
    panelLine: '#d2a36b',
    // title: the name in stripes of sand
    titleBands: ['R', 'O', 'Y', 'G', 'T', 'B', 'P'],
    titleLine: '#5b3a1d',
    titleShadow: 'rgba(91,58,29,0.35)',
    // level select tiles
    tile: '#fff7ea',
    tileLine: '#d2a36b',
    tileShadow: '#c99a63',
    tileLocked: 'rgba(255,247,234,0.45)',
    tileLockedLine: 'rgba(150,105,60,0.55)',
    tileLockedShadow: 'rgba(150,105,60,0.25)',
    // little bursts of sand when a level is sorted
    confetti: ['#e5523f', '#f29a2e', '#f3cb3a', '#5fb655', '#29b2a5', '#3f7ed8', '#9057ce', '#ee7fae'],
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
    saveKey: 'sandPour.progress.v1',
    title: 'Sand Pour',
    tagline: 'Sort the coloured sand, one pour at a time',
    play: 'Play',
    levels: 'Levels',
    chooseLevel: 'Choose a level',
    paused: 'Paused',
    resume: 'Resume',
    restart: 'Restart',
    newBest: 'New best!',
    level: 'Level',
    moves: 'Moves',
    movesLeft: 'Moves left',
    sorted: 'Sorted!',
    outOfMoves: 'Out of moves!',
    stuck: 'No moves left!',
    outInfo: 'The move budget is used up.',
    stuckInfo: 'No pour is possible any more.',
    best: 'best',
    undo: 'Undo',
    retry: 'Retry',
    next: 'Next',
  },
};

// filled in by the horror steps; until then the horror page looks like the normal one
const NIGHT = {
  col: { ...NORMAL.col },
  sand: { ...NORMAL.sand },
  txt: { ...NORMAL.txt, saveKey: 'sandPour.horror.progress.v1' }, // its own progress, like Tractor Haul's night
};

export const THEMES = { normal: NORMAL, horror: NIGHT };
const T = HORROR ? NIGHT : NORMAL;
export const COL = T.col;
export const SAND = T.sand;
export const TXT = T.txt;
