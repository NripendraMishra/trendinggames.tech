// The two looks of the game: normal (a sunny kart arena) and horror (the same arena, abandoned, at midnight).
// Gameplay is the same in both. The horror page (horror/index.html) sets <html data-theme="horror">; everything
// else is shared code. COL = colours, TXT = words. Both themes must have the same keys.

export const HORROR = typeof document !== 'undefined' && document.documentElement.dataset.theme === 'horror';

export const NORMAL = {
  col: {
    // grass outside the arena
    grass: '#7cc04f',
    grassDark: '#68aa3e',
    grassTuft: 'rgba(40,100,25,0.35)',
    grassLight: 'rgba(230,255,180,0.25)',
    tree: '#3f8f35',
    treeLight: '#5fb14a',
    treeDark: '#2c6a25',
    trunk: '#6b4524',
    shadow: 'rgba(20,35,10,0.3)',
    // stands with a crowd behind the top wall
    stand: '#d9dde3',
    standDark: '#a9b0ba',
    standLine: '#7e8690',
    crowd: ['#e8473a', '#2f7fe0', '#f6c531', '#4cb04a', '#f08a2c', '#ffffff', '#a35fd6', '#ff8fb1'],
    skin: ['#f2c9a0', '#c98e62', '#8c5a36', '#f7d9bb'],
    flagPole: '#d0d4da',
    flags: ['#e8473a', '#2f7fe0', '#f6c531', '#4cb04a'],
    // the arena floor
    asphalt: '#6d7076',
    asphaltDark: '#5d6066',
    asphaltLight: '#82858b',
    asphaltCrack: 'rgba(30,32,36,0.35)',
    paint: 'rgba(255,255,255,0.78)',
    paintSoft: 'rgba(255,255,255,0.28)',
    paintYellow: 'rgba(255,214,60,0.8)',
    skid: 'rgba(25,25,28,',
    curbA: '#e2392f',
    curbB: '#f4f4f4',
    // tyre walls, tyre stacks, crates
    tyre: '#26272b',
    tyreRim: '#3a3c42',
    tyreHole: '#141518',
    tyreBand: ['#e2392f', '#f4f4f4'],
    crate: '#c98c4b',
    crateLight: '#e2ab68',
    crateDark: '#8e5a28',
    crateLine: '#5a3614',
    island: '#79bd4c',
    islandDark: '#5d9f37',
    // traffic cones
    cone: '#ff7a1a',
    coneDark: '#d85a0a',
    coneBand: '#ffffff',
    // karts
    kartColors: ['#e8473a', '#2f7fe0', '#f6c531', '#4cb04a', '#f08a2c', '#a35fd6', '#20b6b0', '#ff6fa5'],
    kartDark: 'rgba(0,0,0,0.28)',
    kartLight: 'rgba(255,255,255,0.35)',
    kartWing: '#2a2c31',
    kartTyre: '#1b1c1f',
    kartTyreLight: '#3c3e44',
    helmet: '#ffffff',
    visor: '#24324a',
    visorShine: 'rgba(200,230,255,0.7)',
    number: '#ffffff',
    numberText: '#1b1c1f',
    // effects
    smoke: 'rgba(230,230,235,',
    dust: 'rgba(214,200,170,',
    spark: '#fff3b0',
    sparkBlue: '#58c8ff',
    sparkHot: '#ff9a2c',
    flame: '#ffb02e',
    flameCore: '#fff6c8',
    hitSpark: '#ffe27a',
    // text
    text: '#ffffff',
    textShadow: 'rgba(0,0,0,0.45)',
    tip: 'rgba(20,24,30,0.62)',
  },
  txt: {
    title: 'Kart Clash .io',
    helpKeys: 'Arrows / WASD to drive · hold Space while turning to drift · let go for a boost',
  },
};

// horror: the same arena, abandoned at midnight. For now only darker colours; the horror look comes in step 6.
const NIGHT = {
  col: {
    ...NORMAL.col,
    grass: '#1b2622',
    grassDark: '#121a17',
    grassTuft: 'rgba(150,165,140,0.14)',
    grassLight: 'rgba(130,160,220,0.06)',
    tree: '#1f2a22',
    treeLight: '#2a372c',
    treeDark: '#131a15',
    trunk: '#22180f',
    shadow: 'rgba(0,0,0,0.5)',
    stand: '#3a3d42',
    standDark: '#2a2c30',
    standLine: '#17181b',
    crowd: ['#3a3434', '#2c3036', '#403a30', '#2e3a30', '#3a3028', '#4a4a4a', '#342c3c', '#3c2c32'],
    skin: ['#6d6a64', '#5a5650', '#4a4640', '#7a766e'],
    flagPole: '#55585e',
    flags: ['#5a1616', '#2a2f3a', '#4a4020', '#203020'],
    asphalt: '#2b2c30',
    asphaltDark: '#232428',
    asphaltLight: '#36373c',
    asphaltCrack: 'rgba(0,0,0,0.5)',
    paint: 'rgba(210,215,225,0.42)',
    paintSoft: 'rgba(210,215,225,0.14)',
    paintYellow: 'rgba(200,170,60,0.4)',
    skid: 'rgba(0,0,0,',
    curbA: '#6b1a1a',
    curbB: '#8a8a86',
    tyre: '#16171a',
    tyreRim: '#24252a',
    tyreHole: '#08090a',
    tyreBand: ['#5a1616', '#6a6a66'],
    crate: '#5a4128',
    crateLight: '#6e5233',
    crateDark: '#3a2814',
    crateLine: '#1c1208',
    island: '#1f2c22',
    islandDark: '#16201a',
    cone: '#a04a12',
    coneDark: '#6a2e08',
    coneBand: '#a8a8a2',
    kartColors: ['#8e2a22', '#28508a', '#9a7e24', '#2e6a2c', '#94561c', '#5e3a80', '#1a6a66', '#8a3a5c'],
    smoke: 'rgba(150,155,165,',
    dust: 'rgba(110,100,85,',
    text: '#e8dfca',
    tip: 'rgba(0,0,0,0.6)',
  },
  txt: {
    ...NORMAL.txt,
    title: 'Kart Clash .io Horror',
  },
};

export const THEMES = { normal: NORMAL, horror: NIGHT };
const T = HORROR ? NIGHT : NORMAL;
export const COL = T.col;
export const TXT = T.txt;
