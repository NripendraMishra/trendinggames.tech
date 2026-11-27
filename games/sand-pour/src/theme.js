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

// horror: a crypt by candlelight. Stone wall and shelf, grimy glass, wax seals instead of corks, cursed sand.
// The sand colours keep the same spread as the normal ones (smallest colour difference 28.3 vs 28.4 in Lab),
// so the puzzle reads just as well.
const NIGHT = {
  col: {
    wallTop: '#1b1618',
    wallBottom: '#0a0809',
    wallLight: 'rgba(255,150,70,0.10)',
    wallLightEnd: 'rgba(255,150,70,0)',
    shelfTop: '#4b4541',
    shelf: '#2f2a27',
    shelfDark: '#131110',
    shelfShadow: 'rgba(0,0,0,0.55)',
    bottleShadow: 'rgba(0,0,0,0.6)',
    glassBack: 'rgba(150,170,140,0.10)',
    glassLine: 'rgba(170,180,150,0.55)',
    glassInner: 'rgba(200,210,180,0.16)',
    glassShine: 'rgba(225,230,200,0.2)',
    rim: '#676b5f',
    rimLine: '#24261f',
    // a blood-red wax seal
    cork: '#6e0f12',
    corkTop: '#9c1d1b',
    corkLine: '#2a0405',
    text: '#ddd0b4',
    textSoft: 'rgba(221,208,180,0.68)',
    textBad: '#e3372c',
    star: '#d9a23a',
    starLine: '#5b360a',
    starOff: 'rgba(221,208,180,0.14)',
    button: '#7d1513',
    buttonLine: '#2b0404',
    buttonText: '#f2e5cb',
    buttonSoft: '#2a2321',
    buttonSoftLine: '#0c0a09',
    buttonSoftText: '#ddd0b4',
    dim: 'rgba(0,0,0,0.62)',
    panel: '#1b1615',
    panelLine: '#5c1a16',
    titleBands: ['R', 'O', 'Y', 'G', 'T', 'B', 'P'],
    titleLine: '#050303',
    titleShadow: 'rgba(130,0,0,0.55)',
    tile: '#221c1b',
    tileLine: '#4d3c35',
    tileShadow: '#080606',
    tileLocked: 'rgba(34,28,27,0.5)',
    tileLockedLine: 'rgba(125,105,95,0.45)',
    tileLockedShadow: 'rgba(0,0,0,0.35)',
    // embers and bone dust instead of confetti
    confetti: ['#ff7a2a', '#ffb347', '#ffd27a', '#ddd0b4', '#b3231c', '#c9692a'],
  },
  sand: {
    R: '#b3231c', // blood
    O: '#c9692a', // rust
    Y: '#d2bd5a', // bile
    G: '#5f9a3c', // moss
    T: '#3aa596', // ghost
    B: '#4466b8', // bruise
    P: '#8546ad', // curse
    K: '#d68f98', // pale flesh
    W: '#ddd4bf', // bone
    N: '#6a4530', // earth
  },
  txt: {
    ...NORMAL.txt,
    saveKey: 'sandPour.horror.progress.v1', // its own progress, like Tractor Haul's night
    title: 'Sand Pour Horror', // the last word is scrawled in blood over the title (horror-ui.js)
    tagline: 'Sort the cursed sand. Seal every bottle…',
    chooseLevel: 'Choose your coffin',
    sorted: 'Sealed!',
    outOfMoves: 'LOST',
    stuck: 'LOST',
    outInfo: 'Your moves ran out… the crypt keeps you.',
    stuckInfo: 'No pour is left… the crypt keeps you.',
  },
};

export const THEMES = { normal: NORMAL, horror: NIGHT };
const T = HORROR ? NIGHT : NORMAL;
export const COL = T.col;
export const SAND = T.sand;
export const TXT = T.txt;
