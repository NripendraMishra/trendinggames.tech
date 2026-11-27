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
    // weeds and rocks that clutter the patch
    weed: '#7d9a2f',
    weedDark: '#556d1c',
    weedLine: '#33420f',
    thistle: '#a45fd0',
    rock: '#9c968c',
    rockLight: '#cbc5b9',
    rockDark: '#6d675f',
    rockLine: '#46423c',
    moss: '#77a03f',
    sparkle: '#fffbe0',
    shine: 'rgba(255,255,255,0.45)',
    burst: 'rgba(255,250,215,0.9)',
    // seed bag (a burlap sack) and its count badge
    sack: '#d8b47a',
    sackLight: '#ecd3a3',
    sackDark: 'rgba(120,80,35,0.18)',
    sackLine: '#6b4a22',
    rope: '#8a5a2b',
    sackPrint: 'rgba(200,90,40,0.85)',
    badge: '#e9532f',
    badgeOff: '#9b8f7d',
    badgeDanger: '#c81e1e',
    badgeRing: 'rgba(255,250,240,0.95)',
    badgeText: '#fffaf0',
    // order cards
    card: '#fff6e2',
    cardLine: '#b9824a',
    cardDone: '#e6f6cf',
    check: '#3c9a2e',
    cardGlow: 'rgba(255,236,120,0.95)',
    coin: '#f6c635',
    coinLight: '#ffe58a',
    coinDark: '#b5831a',
    // end banner (step 2; real result card in step 4)
    dim: 'rgba(30,50,10,0.45)',
    panel: '#fff6e2',
    panelLine: '#b9824a',
    textBad: '#c2412c',
    // tutorial hand and tip line
    hand: '#ffffff',
    handLine: '#3b2a1a',
    ripple: 'rgba(255,255,255,0.9)',
    tip: 'rgba(255,248,228,0.94)',
    tipLine: '#b9824a',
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
    dragHint: 'Drag matching plants together. Tap the bag for a seed right away',
    orderHint: 'Drag a plant onto its order card to sell it',
    tiers: ['', 'Seed', 'Sprout', 'Vine', 'Blossom', 'Pumpkin', 'Prize Pumpkin', 'Weed', 'Rock'],
    won: 'Harvest done!',
    full: 'Patch full!',
    fullInfo: 'A seed fell with no room left. Merge and sell faster!',
    time: 'Time',
    tapNext: 'Click for the next level',
    tapRetry: 'Click to try again',
    tutBag: 'Tap the seed bag to plant a seed',
    tutMerge: 'Drag one {a} onto the other: two {a}s grow a {b}!',
    tutSell: 'An order wants this {a}! Drag it onto the card to sell it',
    tipWeed: 'Weeds take up room. Drag two weeds together to pull them out',
    tipFull: 'Careful! If a seed falls on a full patch, you lose',
    tipRain: 'Seeds now fall by themselves! Keep merging to make room',
    noRoom: 'No room!',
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
