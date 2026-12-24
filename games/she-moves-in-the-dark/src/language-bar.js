// The buttons for the language, each in its own words.
import { LANGUAGES } from './words.js';

/** language: from language.js. onChange(name): the player picked it. */
export function createLanguageBar(language, onChange) {
  const bar = document.createElement('div');
  bar.id = 'languages';
  bar.append(...Object.entries(LANGUAGES).map(([key, { name, code }]) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: name, lang: code });
    button.addEventListener('click', () => {
      onChange(key);
      show();
      button.focus(); // the menu was written anew around it
    });
    button.dataset.language = key;
    return button;
  }));

  function show() {
    for (const button of bar.children) button.setAttribute('aria-pressed', button.dataset.language === language.name);
  }

  show();
  return bar;
}
