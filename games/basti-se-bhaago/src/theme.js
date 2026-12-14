// The look of each version: the page says which one it is (data-theme on <html>).
// normal = the village by day; horror = the haunted village at night. ground and road are the base colours
// of their pixel textures. Darkness, headlights and fog details come in their own steps.

// cockpit: dash = dashboard, trim = pillars / roof / wheel, paint = the bonnet, gauge = the lit dial faces
const THEMES = {
  normal: {
    sky: '#9fc3d8', fog: '#c9d6dc', fogNear: 20, fogFar: 140, ground: '#8a7a55', road: '#6e5d43', light: 1.0,
    dash: '#3a3530', trim: '#2a2724', paint: '#c9c2b0', gauge: '#e8e0c8', needle: '#c03a1a',
  },
  horror: {
    sky: '#04050a', fog: '#0a0c12', fogNear: 4, fogFar: 45, ground: '#1a1712', road: '#2a241b', light: 0.25,
    dash: '#2a2622', trim: '#1c1a18', paint: '#8a8576', gauge: '#7fae6a', needle: '#ff5a2a',
  },
};

export const IS_HORROR = document.documentElement.dataset.theme === 'horror';

export const THEME = IS_HORROR ? THEMES.horror : THEMES.normal;
