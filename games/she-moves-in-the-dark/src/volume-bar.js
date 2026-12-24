// The slider and the button for how loud the game is.
import { WORDS } from './words.js';

/** Returns { bar, write() }; write: again in another language. volume: from volume.js. onChange: it is to be heard now; onSettled: the player let go of the slider. */
export function createVolumeBar(volume, { onChange, onSettled }) {
  const bar = document.createElement('div');
  bar.id = 'volume';
  const slider = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: 100, step: 5 });
  const button = Object.assign(document.createElement('button'), { type: 'button' });
  bar.append(slider, button);

  function write() {
    slider.setAttribute('aria-label', WORDS.sound.name);
    const isOff = volume.isMuted || !volume.percent;
    slider.value = volume.isMuted ? 0 : volume.percent;
    button.textContent = isOff ? WORDS.sound.off : WORDS.sound.on;
    button.setAttribute('aria-pressed', !isOff);
  }

  function change(act) {
    act();
    write();
    onChange();
  }

  slider.addEventListener('input', () => change(() => volume.turnTo(Number(slider.value))));
  slider.addEventListener('change', onSettled);
  button.addEventListener('click', () => change(volume.toggle));
  write();
  return { bar, write };
}
