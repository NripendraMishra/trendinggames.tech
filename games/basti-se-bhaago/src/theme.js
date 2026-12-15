// The look of each version: the page says which one it is (data-theme on <html>).
// normal = the village by day; horror = the haunted village at night. Darkness, headlights and fog details
// come in their own steps.
// shade darkens the levels' own (daytime) colours; ground is the far ground under the whole course.
// lit colours are not shaded: windowLight = house windows (dark by day, diyas at night),
// lampLight = highway lamp heads, ashFog = the fog's colour in the shamshaan's ash, flame = the pyres' fire, eyeShine = animals' eyes (they shine in headlights).

// night only: horizon = the sky's faint glow low down (far trees show black against it), moonLight = the moon's
// light (0 = none), waterGlow = the river's own faint shine, so it shows in the dark
// cockpit: dash = dashboard, trim = pillars / roof / wheel, paint = the bonnet, gauge = the lit dial faces
const THEMES = {
  normal: {
    sky: '#9fc3d8', fog: '#c9d6dc', ashFog: '#bdb8b0', fogNear: 20, fogFar: 140, ground: '#7a6c4c', light: 1.0, shade: 1,
    windowLight: '#2e2822', lampLight: '#8a8a80', flame: '#e8742a', eyeShine: '#1a1612',
    dash: '#3a3530', trim: '#2a2724', paint: '#c9c2b0', gauge: '#e8e0c8', needle: '#c03a1a',
    horizon: '#9fc3d8', moonLight: 0, waterGlow: '#000000',
  },
  horror: {
    sky: '#04050a', fog: '#0a0c12', ashFog: '#151413', fogNear: 4, fogFar: 45, ground: '#141210', light: 0.25, shade: 0.35,
    windowLight: '#ffb050', lampLight: '#ffd890', flame: '#ff7a2a', eyeShine: '#e8e070',
    dash: '#2a2622', trim: '#1c1a18', paint: '#8a8576', gauge: '#7fae6a', needle: '#ff5a2a',
    horizon: '#1a2030', moonLight: 0.5, waterGlow: '#0c1824',
  },
};

export const IS_HORROR = document.documentElement.dataset.theme === 'horror';

export const THEME = IS_HORROR ? THEMES.horror : THEMES.normal;
