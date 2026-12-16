// The page over the game: speed, the two item slots, and paint on the glass.
import { THEME } from './theme.js';
import { ITEMS } from './items.js';

const ROCKET_NAMES = { boom: 'BOOM', sky: 'SKY', flip: 'FLIP', turbo: 'TURBO' }; // the four look much alike
const PAINT_FADE = 1.5; // seconds: the paint runs off at the end

/** Blobs with drips across the glass; more to the edges, so the car itself stays just visible. */
function splashGlass(canvas) {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  const ctx = canvas.getContext('2d');
  const unit = Math.min(innerWidth, innerHeight);
  const disc = (x, y, size) => {
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let blob = 0; blob < 11; blob++) {
    const angle = blob * 2.4 + Math.random();
    const reach = 0.28 + Math.random() * 0.3;
    const x = innerWidth * (0.5 + Math.cos(angle) * reach);
    const y = innerHeight * (0.42 + Math.sin(angle) * reach * 0.85);
    const size = unit * (0.06 + Math.random() * 0.08);
    ctx.fillStyle = THEME.paints[blob % THEME.paints.length];
    disc(x, y, size);
    for (let drop = 0; drop < 9; drop++) {
      const way = Math.random() * Math.PI * 2;
      const far = size * (0.8 + Math.random() * 0.9);
      disc(x + Math.cos(way) * far, y + Math.sin(way) * far, size * (0.1 + Math.random() * 0.3));
    }
    const width = size * 0.22;
    const length = size * (1.2 + Math.random() * 1.6);
    ctx.fillRect(x - width / 2, y, width, length);
    disc(x, y + length, width * 0.7);
  }
}

export function createHud(icons) {
  const speed = document.querySelector('#speed b');
  const slots = [...document.querySelectorAll('.slot')];
  const glass = document.getElementById('paint');
  const shown = [undefined, undefined];
  let paintBefore = 0;

  function showItem(i, item) {
    if (shown[i] === item) return;
    shown[i] = item;
    const slot = slots[i];
    slot.dataset.name = ROCKET_NAMES[item] ?? '';
    if (i === 0) slot.dataset.label = item && ITEMS[item].use === 'self' ? 'USE' : 'THROW'; // shown on a touch screen
    slot.classList.remove('full');
    slot.style.backgroundImage = item ? `url(${icons[item]})` : '';
    if (!item) return;
    slot.style.setProperty('--item', THEME.items[item]);
    void slot.offsetWidth; // makes the browser start the pop again
    slot.classList.add('full');
  }

  function showPaint(paintTime) {
    if (paintTime > paintBefore) splashGlass(glass);
    if (paintTime !== paintBefore) glass.style.opacity = Math.min(1, paintTime / PAINT_FADE);
    paintBefore = paintTime;
  }

  return {
    /** The item in hand can't be used now. */
    refuse() {
      slots[0].animate([0, -7, 7, -5, 5, 0].map((x) => ({ transform: `translateX(${x}px)` })), 260);
    },
    show(fighter) {
      const { car } = fighter;
      speed.textContent = Math.round(Math.hypot(car.vx, car.vz) * 3.6);
      fighter.items.forEach((item, i) => showItem(i, item));
      showPaint(fighter.paintTime);
    },
  };
}
