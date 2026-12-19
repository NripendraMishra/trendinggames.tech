// What lies over the picture: the crosshair with its hit mark, the paint on the player's own body, and who joined whom.
import { FULL } from './body-paint.js';
import { createMark } from './team-marks.js';
import { THEME } from './theme.js';

const HIT_TIME = 120; // ms
const NEWS_TIME = 2200;

export function createHud() {
  const crosshair = document.getElementById('crosshair');
  const zoomButton = document.getElementById('zoom'); // on a touch screen
  const bar = document.getElementById('body-paint');
  const news = document.getElementById('news');
  const parts = THEME.team.map((colour) => {
    const part = document.createElement('i');
    part.style.background = colour;
    bar.append(part);
    return part;
  });
  let hitTimer;
  let newsTimer;
  return {
    /** The own colour first, the others behind it. */
    showPaint({ team, shares }) {
      shares.forEach((share, i) => {
        parts[i].style.width = `${(share / FULL) * 100}%`;
        parts[i].style.order = i === team ? 0 : 1;
      });
      bar.style.borderColor = THEME.team[team];
    },
    /** A finer crosshair: the ring would cover a rival far away. */
    showZoom(isZooming) {
      crosshair.classList.toggle('zoomed', isZooming);
      zoomButton.classList.toggle('on', isZooming);
    },
    showHit() {
      crosshair.classList.add('hit');
      clearTimeout(hitTimer);
      hitTimer = setTimeout(() => crosshair.classList.remove('hit'), HIT_TIME);
    },
    tell(text, colour) {
      news.replaceChildren(createMark(colour), text);
      news.style.background = THEME.team[colour];
      news.hidden = false;
      clearTimeout(newsTimer);
      newsTimer = setTimeout(() => { news.hidden = true; }, NEWS_TIME);
    },
  };
}
