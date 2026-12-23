// The panel over the ground before, between and after the innings: some words, some choices, some buttons. It does not know what they mean.
const KEY_NAMES = { ' ': 'Space', escape: 'Esc', enter: 'Enter' };

function element(tag, props = {}, ...children) {
  const made = Object.assign(document.createElement(tag), props);
  made.append(...children);
  return made;
}

export function makePanel(root) {
  let buttons = [];
  let timer = null;
  let readField = () => undefined;

  function close() {
    clearTimeout(timer);
    root.hidden = true;
    buttons = [];
  }
  function press({ onPress, stays = false }, made) {
    const typed = readField();
    if (!stays) close();
    onPress(typed, made);
  }
  // before all other keys, and only for the panel: else the space bar that closes it would bowl a ball too
  addEventListener('keydown', (event) => {
    if (root.hidden || event.ctrlKey || event.altKey || event.metaKey) return;
    event.stopImmediatePropagation();
    const { key: name, target } = event;
    if (target.type === 'text' && name !== 'Enter' && name !== 'Escape') return;
    if (target.tagName === 'BUTTON' && (name === 'Enter' || name === ' ')) return; // reached with the Tab key: the browser presses that one
    const button = !event.repeat && buttons.find(({ key, isBack }) => key === name.toLowerCase() || (key === ' ' && name === 'Enter') || (isBack && name === 'Escape'));
    if (!button) return;
    event.preventDefault();
    press(button);
  }, { capture: true });

  /** One choice out of a few. options: [{ value, name, hint }]. */
  function choiceRow({ label, options, value, onChange }) {
    const all = options.map((option) => {
      const made = element('button', { type: 'button' }, element('b', { textContent: option.name }), ...(option.hint ? [element('small', { textContent: option.hint })] : []));
      made.setAttribute('aria-pressed', String(option.value === value));
      made.addEventListener('click', ({ detail }) => {
        if (detail) made.blur(); // by mouse: the space bar goes on to the main button
        for (const one of all) one.setAttribute('aria-pressed', String(one === made));
        onChange(option.value);
      });
      return made;
    });
    const row = element('div', { className: 'options' }, ...all);
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', label);
    return element('div', { className: 'choice' }, element('span', { textContent: label }), row);
  }

  /** How much of something, in percent. onInput while it is moved, onChange once it is let go. */
  function sliderRow({ label, percent, onInput, onChange }) {
    const said = element('output', { textContent: `${percent}%` });
    const slider = element('input', { type: 'range', min: 0, max: 100, step: 5, value: percent });
    slider.addEventListener('input', () => {
      said.textContent = `${slider.value}%`;
      onInput(slider.valueAsNumber);
    });
    slider.addEventListener('change', () => onChange());
    return element('label', { className: 'slider' }, element('span', { textContent: label }), slider, said);
  }

  /** Words in which a key stands in square brackets. */
  const withKeys = (text) => element('p', {}, ...text.split(/\[(.+?)\]/).map((piece, i) => (i % 2 ? element('kbd', { textContent: piece }) : piece)));
  const sectionOf = ({ title, picture, lines }) => element('section', {}, element('b', { textContent: title }), ...(picture ? [picture] : []), ...lines.map(withKeys));

  return {
    get isOpen() { return !root.hidden; },
    close,
    /** big: a word to be read from afar. rows: see choiceRow and sliderRow. field: { label, value, length } for a word to type; the buttons get what was typed.
     *  sections: [{ title, picture, lines }], to be read side by side. card: an element made elsewhere.
     *  buttons: [{ name, key, hint, onPress, stays, isBack, isSmall }]; pressing one closes the panel unless it stays; isBack: Esc does it too. closesIn: seconds after which the first one is
     *  pressed by itself. */
    show({ head, tone = '', lines = [], big = '', rows = [], sections = [], field = null, card = null, buttons: newButtons = [], closesIn = null }) {
      close();
      buttons = newButtons;
      const typed = field && element('input', { type: 'text', value: field.value ?? '', maxLength: field.length, autocomplete: 'off', autocapitalize: 'characters', enterKeyHint: 'go', spellcheck: false });
      typed?.setAttribute('aria-label', field.label);
      readField = () => typed?.value;
      root.className = tone;
      root.replaceChildren(
        element('strong', { id: 'panel-head', textContent: head }),
        ...(big ? [element('b', { className: 'code', textContent: big })] : []),
        ...lines.map((textContent) => element('p', { textContent })),
        ...(typed ? [typed] : []),
        ...(sections.length ? [element('div', { className: 'sections' }, ...sections.map(sectionOf))] : []),
        ...(card ? [card] : []),
        ...rows.map((row) => (row.options ? choiceRow(row) : sliderRow(row))),
        element('div', { className: 'go' }, ...buttons.map((button) => {
          const made = element('button', { type: 'button' }, element('kbd', { textContent: KEY_NAMES[button.key] ?? button.key.toUpperCase() }), button.name, ...(button.hint ? [element('small', { textContent: button.hint })] : []));
          made.classList.toggle('small', Boolean(button.isSmall));
          made.addEventListener('click', () => press(button, made));
          return made;
        })),
      );
      root.hidden = false;
      typed?.focus();
      if (closesIn !== null) timer = setTimeout(() => press(buttons[0]), closesIn * 1000);
    },
  };
}
