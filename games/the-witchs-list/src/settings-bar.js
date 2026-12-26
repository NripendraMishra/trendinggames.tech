// The two sliders on the menu and on the pause: sound, and how fast mouse and fingers turn the head.
import { RANGES } from './settings.js';
import { WORDS } from './words.js';

/** settings: from settings.js. onChange(name): it is another now; onSettled(name): and the player has let go of the slider.
 * Returns { bar, write(): the language is another now }. */
export function createSettingsBar(settings, { onChange, onSettled }) {
  const bar = document.createElement('div');
  bar.id = 'settings';
  const rows = Object.entries(RANGES).map(([name, { least, most, step }]) => {
    const [label, slider, told] = ['label', 'input', 'output'].map((tag) => document.createElement(tag));
    slider.id = `set-${name}`;
    label.htmlFor = slider.id;
    Object.assign(slider, { type: 'range', min: least, max: most, step, value: settings[name] });
    const write = () => {
      label.textContent = WORDS.settings[name];
      told.textContent = settings[name] ? `${settings[name]}%` : WORDS.settings.off;
    };
    slider.addEventListener('input', () => {
      settings.set(name, Number(slider.value));
      write();
      onChange(name);
    });
    slider.addEventListener('change', () => onSettled(name));
    bar.append(label, slider, told);
    return write;
  });
  const write = () => rows.forEach((writeRow) => writeRow());
  write();
  return { bar, write };
}
