// How dark a level's night is. Shares of the moonlit night that the look test settled on.
export const NIGHTS = {
  moonlit: { moon: 1, sky: 1, reflections: 1, fog: '#172439', haze: 0.0085, beam: { reach: 90, intensity: 270 } },
  // beyond the headlights there is next to nothing: what comes, comes out of the black
  black: { moon: 0.13, sky: 0.1, reflections: 0.12, fog: '#05070b', haze: 0.015, beam: { reach: 58, intensity: 210 } },
};
