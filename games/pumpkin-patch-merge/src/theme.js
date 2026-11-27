// The two looks of the game: normal (sunny pumpkin patch) and horror (filled in later steps).
// Gameplay is the same in both. The horror page (horror/index.html) sets <html data-theme="horror">; everything
// else is shared code. COL = colours, TXT = words. Both themes must have the same keys.

export const HORROR = typeof document !== 'undefined' && document.documentElement.dataset.theme === 'horror';

export const NORMAL = {
  col: {
    // meadow around the patch
    grassTop: '#93cc5a',
    grassBottom: '#6aa83e',
    grassTuft: 'rgba(52,110,30,0.35)',
    grassLight: 'rgba(225,255,170,0.22)',
    meadowFlowers: ['#fff6d8', '#ffd84a', '#f59ac0'],
    // raised wooden bed around the soil
    wood: '#b9824a',
    woodLight: '#d7a266',
    woodDark: '#7a4f26',
    woodLine: '#5b3818',
    nail: '#4a3a2c',
    bedShadow: 'rgba(40,60,15,0.35)',
    // tilled soil cells
    soil: '#8a5a34',
    soilAlt: '#83552f',
    soilLight: 'rgba(255,220,170,0.13)',
    soilFurrow: 'rgba(55,30,12,0.35)',
    soilPebble: 'rgba(230,200,160,0.45)',
    // highlights while dragging
    hint: 'rgba(255,244,170,0.28)',
    hintLine: 'rgba(255,250,210,0.85)',
    target: 'rgba(255,255,255,0.22)',
    itemShadow: 'rgba(40,20,5,0.32)',
    // items: seed → sprout → vine → blossom → pumpkin → prize pumpkin
    seed: '#f4e6bd',
    seedLine: '#9a7745',
    seedRim: 'rgba(170,135,80,0.55)',
    mound: '#6f4524',
    moundLight: '#94643a',
    stem: '#4d8f2c',
    leaf: '#6cbf3c',
    leafDark: '#3f8a26',
    leafLine: '#2c6418',
    flower: '#ffc531',
    flowerDark: '#f08c1a',
    flowerCore: '#d9661a',
    pumpkin: '#f6912c',
    pumpkinLight: '#ffb04a',
    pumpkinDark: '#d96a17',
    pumpkinLine: '#9c440c',
    prize: '#f07a1c',
    prizeLight: '#ffa043',
    prizeDark: '#c4520f',
    pumpkinStem: '#6c7a2c',
    pumpkinStemLine: '#3e4614',
    ribbon: '#2f6fd6',
    ribbonDark: '#1d4a99',
    ribbonCore: '#ffd45a',
    sparkle: '#fffbe0',
    shine: 'rgba(255,255,255,0.45)',
    burst: 'rgba(255,250,215,0.9)',
    // text
    text: '#2f4a16',
    textSoft: 'rgba(47,74,22,0.75)',
    textGlow: 'rgba(240,255,215,0.75)',
  },
  txt: {
    saveKey: 'pumpkinPatch.progress.v1',
    title: 'Pumpkin Patch Merge',
    level: 'Level',
    merges: 'Merges',
    dragHint: 'Drag two matching plants together to grow them',
    tiers: ['', 'Seed', 'Sprout', 'Vine', 'Blossom', 'Pumpkin', 'Prize Pumpkin'],
  },
};

// filled in by the horror steps; until then the horror page looks like the normal one
const NIGHT = {
  col: { ...NORMAL.col },
  txt: { ...NORMAL.txt, saveKey: 'pumpkinPatch.horror.progress.v1', title: 'Pumpkin Patch Merge Horror' },
};

export const THEMES = { normal: NORMAL, horror: NIGHT };
const T = HORROR ? NIGHT : NORMAL;
export const COL = T.col;
export const TXT = T.txt;
