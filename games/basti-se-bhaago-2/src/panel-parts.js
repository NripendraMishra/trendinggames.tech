// What the menu and the screens are both made of (DOM).
export function makeButton(text, onClick, className = '') {
  const one = document.createElement('button');
  one.type = 'button';
  one.className = className;
  one.append(text);
  one.addEventListener('click', onClick);
  return one;
}

/** finds: [{ name, isFound }]. */
export const makeFinds = (finds) => finds.map(({ name, isFound }) => {
  const one = document.createElement('li');
  one.textContent = name;
  one.classList.toggle('has', isFound);
  return one;
});

/** The arrow keys go up and down through what can be pressed, as Tab does. A key held down since the driving does nothing. */
export function listenForArrows(panel) {
  addEventListener('keydown', (event) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.code];
    if (panel.hidden) return;
    if (event.repeat && ['Enter', 'Space'].includes(event.code)) event.preventDefault();
    if (!by) return;
    event.preventDefault();
    if (event.repeat) return;
    const all = [...panel.querySelectorAll('button:not(:disabled), input')].filter((one) => one.offsetParent);
    all[(all.indexOf(document.activeElement) + by + all.length) % all.length].focus();
  });
}
