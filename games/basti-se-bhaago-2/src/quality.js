// How much work the picture may be. A phone's small chip draws the shadows and the mirror coarser and less often; what
// belongs to the fear (Naina, animals, blood, lights, sounds) is the same everywhere.
// pixels: along the longest side. every: frames from one drawing to the next.
const COMPUTER = { moon: { pixels: 1536, every: 4 }, lamp: { pixels: 1024, every: 1 }, mirror: { share: 1, samples: 2 } };
const PHONE = { moon: { pixels: 1024, every: 8 }, lamp: { pixels: 768, every: 2 }, mirror: { share: 0.625, samples: 0 } };

export const QUALITY = matchMedia('(pointer: coarse)').matches ? PHONE : COMPUTER;
