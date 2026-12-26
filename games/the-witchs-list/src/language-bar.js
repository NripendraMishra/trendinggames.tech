// The buttons for the language on the menu, each in its own words.
import { LANGUAGES } from './words.js';

/** language: from language.js. onChange(): the player has chosen, and language knows it already. */
export function createLanguageBar(language, onChange) {
  const bar = document.createElement('div');
  bar.id = 'languages';
  bar.append(...Object.entries(LANGUAGES).map(([key, { name, code }]) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: name, lang: code });
    button.dataset.language = key;
    button.addEventListener('click', () => {
      language.choose(key);
      show();
      onChange();
    });
    return button;
  }));

  function show() {
    for (const button of bar.children) button.setAttribute('aria-pressed', button.dataset.language === language.name);
  }

  show();
  return bar;
}
