// The batter's buttons and keys. It knows what is picked; what a press does is not its business.
import { SHOTS, shotTowards, shotsOf } from './shots.js';

const FEET_KEYS = { ArrowUp: 'front', ArrowDown: 'back' };
const SIDE_KEYS = { ArrowLeft: 'leg', ArrowRight: 'off' };

/** onPlay(shot, foot, timeStamp): he plays at the ball; foot is null if he only picked a side. Returns whether it counted. */
export function makeControls(root, { onPlay }) {
  const row = root.querySelector('#shots');
  let shot = SHOTS.find((s) => s.side === 'off' && s.name === 'Drive');
  let isLocked = false;
  let isOn = true;

  function draw() {
    for (const button of root.querySelectorAll('[data-side]')) button.setAttribute('aria-pressed', String(button.dataset.side === shot.side));
    row.replaceChildren(...shotsOf(shot.side).map(({ name }, i) => {
      const button = Object.assign(document.createElement('button'), { type: 'button' });
      button.dataset.shot = name;
      button.setAttribute('aria-pressed', String(name === shot.name));
      button.append(Object.assign(document.createElement('kbd'), { textContent: i + 1 }), name);
      return button;
    }));
  }
  function take(newShot) {
    shot = newShot;
    draw();
  }
  function pick(newShot) {
    if (!isLocked && newShot) take(newShot);
  }
  /** Before the ball a side is only picked; once it is on its way, the same key plays the shot. */
  function goTo(side, timeStamp) {
    const newShot = shotTowards(side, shot);
    if (!isLocked || onPlay(newShot, null, timeStamp)) take(newShot);
  }

  root.addEventListener('pointerdown', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const { side, shot: name, foot } = button.dataset;
    if (side) goTo(side, event.timeStamp);
    if (name) pick(shotsOf(shot.side).find((s) => s.name === name));
    if (foot) onPlay(shot, foot, event.timeStamp);
  });
  addEventListener('keydown', (event) => {
    if (!isOn || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    const { key } = event;
    if (FEET_KEYS[key]) onPlay(shot, FEET_KEYS[key], event.timeStamp);
    else if (SIDE_KEYS[key]) goTo(SIDE_KEYS[key], event.timeStamp);
    else if (/^[1-5]$/.test(key)) pick(shotsOf(shot.side)[key - 1]);
    else return;
    event.preventDefault();
  });
  draw();
  return {
    /** Off while the player bowls. */
    turnOn(value) {
      isOn = value;
      root.hidden = !value;
    },
    /** Side and shot can be changed until the ball leaves the hand; from then on a side is played, not picked. */
    lock(value) {
      if (value === isLocked) return;
      isLocked = value;
      root.classList.toggle('locked', value);
    },
  };
}
