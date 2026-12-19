// Paint on the player's own body, felt: the picture's edge flashes in that colour, and an arc round the crosshair
// points to where it came from.
import { THEME } from './theme.js';

const TIME = { edge: 450, arc: 900, joined: 1100 }; // ms
const FADE = [{ opacity: 1 }, { opacity: 0 }];

export function createHurtView() {
  const edge = document.getElementById('hurt-edge');
  const arc = document.getElementById('hurt-arc');

  function flash(colour, time) {
    edge.style.color = THEME.team[colour];
    edge.animate(FADE, time);
  }

  return {
    /** angle: radians clockwise from straight ahead to the shooter. */
    hit(colour, angle) {
      flash(colour, TIME.edge);
      arc.style.color = THEME.team[colour];
      arc.style.rotate = `${angle}rad`;
      arc.animate(FADE, TIME.arc);
    },
    joined(colour) { flash(colour, TIME.joined); },
  };
}
