// The screens that stop the game (DOM): paused, lost, level done, the end. What is on them is decided in screen-rules.js, what a button does in main.js.
import { makeButton, makeFinds, listenForArrows } from './panel-parts.js';

/** onChoice({ does, level }): a button was pressed. volume: from volume.js. onVolume(): it was changed. Returns { update(screen, finds), isOpen() }. */
export function createScreens({ onChoice, volume, onVolume }) {
  const panel = document.getElementById('screen');
  const [heading, text, finds, buttons, loudness] = ['h2', 'p', '.finds', '.buttons', '.volume'].map((part) => panel.querySelector(part));
  const slider = loudness.querySelector('input');
  let shown = 'null';

  /** screen: from screenOf(), or null: the game goes on. found: [{ name, isFound }]. */
  function update(screen, found) {
    const now = JSON.stringify(screen);
    if (now === shown) return;
    shown = now;
    panel.hidden = !screen;
    if (!screen) return;
    panel.dataset.kind = screen.kind;
    heading.textContent = screen.heading;
    text.textContent = screen.text;
    finds.replaceChildren(...(screen.hasFinds ? makeFinds(found) : []));
    buttons.replaceChildren(...screen.choices.map((choice, i) => makeButton(choice.label, () => onChoice(choice), i ? '' : 'first')));
    loudness.hidden = !screen.hasVolume;
    slider.value = volume.share() * 100;
    buttons.firstChild.focus();
  }

  slider.addEventListener('input', () => {
    volume.set(slider.value / 100);
    onVolume();
  });
  listenForArrows(panel);
  addEventListener('keydown', ({ code, repeat }) => { // a click beside the buttons has taken the focus away
    if (code === 'Enter' && !repeat && !panel.hidden && !panel.contains(document.activeElement)) buttons.firstChild.click();
  });
  return { update, isOpen: () => !panel.hidden };
}
