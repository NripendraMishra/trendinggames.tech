// A sign for each colour, so that the teams can be told apart without seeing colours well. White with a dark edge.
import { canvasTexture } from './canvas-texture.js';
import { THEME } from './theme.js';

const BOX = 24; // the paths are drawn in a square of this size
const EDGE = 2.4;
const PATHS = [ // in the order of THEME.team
  'M13 2 4 14h6l-2 8 10-13h-6l2-7z', // red: bolt
  'M12 2l3 6.600 7.200.8-5.400 4.800 1.600 7.100L12 17.700l-6.400 3.600 1.600-7.100L1.800 9.400 9 8.600z', // yellow: star
  'M12 3 22 20H2z', // green: triangle
  'M12 2C8 8 5 11 5 15a7 7 0 0 0 14 0c0-4-3-7-7-13z', // blue: drop
  'M12 21C4 15 2 11 2 8a5 5 0 0 1 10-1.500 5 5 0 0 1 10 1.500c0 3-2 7-10 13z', // pink: heart
  'M15 2a10 10 0 1 0 7 14A9 9 0 0 1 15 2z', // purple: moon
  'M12 2 21 12 12 22 3 12z', // cyan: diamond
  'M6 2 12 8 18 2 22 6 16 12 22 18 18 22 12 16 6 22 2 18 8 12 2 6z', // orange: X
  'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20zM12 8a4 4 0 1 1 0 8 4 4 0 1 1 0-8z', // white: ring
  'M4 4h16v16H4z', // black: square
];

/** The sign as an element for the page; its size comes from the style sheet. */
export function createMark(team) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `${-EDGE} ${-EDGE} ${BOX + EDGE * 2} ${BOX + EDGE * 2}`);
  svg.setAttribute('class', 'mark');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', PATHS[team]);
  svg.append(path);
  return svg;
}

/** The sign as a see-through picture, for the figures. */
export const markTexture = (team) => canvasTexture(128, (ctx, size) => {
  const scale = size / (BOX + EDGE * 2);
  ctx.scale(scale, scale);
  ctx.translate(EDGE, EDGE);
  const path = new Path2D(PATHS[team]);
  ctx.lineWidth = EDGE * 2;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = THEME.figure.outline;
  ctx.stroke(path);
  ctx.fillStyle = THEME.figure.sole;
  ctx.fill(path);
});
