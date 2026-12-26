// The two sliders on the menu and on the pause: sound, and the speed of the mouse.
import { RANGES } from './settings.js';
import { WORDS } from './words.js';

/** settings: from settings.js. onChange(name): it is another now; onSettled(name): and the player has let go of the slider. */
export function createSettingsBar(settings, { onChange, onSettled }) {
  const bar = document.createElement('div');
  bar.id = 'settings';
  bar.append(...Object.entries(RANGES).flatMap(([name, { least, most, step }]) => {
    const [label, slider, told] = ['label', 'input', 'output'].map((tag) => document.createElement(tag));
    slider.id = `set-${name}`;
    label.htmlFor = slider.id;
    label.textContent = WORDS.settings[name];
    Object.assign(slider, { type: 'range', min: least, max: most, step, value: settings[name] });
    const tell = () => { told.textContent = settings[name] ? `${settings[name]}%` : WORDS.settings.off; };
    slider.addEventListener('input', () => {
      settings.set(name, Number(slider.value));
      tell();
      onChange(name);
    });
    slider.addEventListener('change', () => onSettled(name));
    tell();
    return [label, slider, told];
  }));
  return bar;
}
