// The full-page screens (<section class="screen">): one at a time, with a way back. It knows none of their contents.
// In the page: data-open="id" goes on to a screen, data-back returns, data-action="name" calls an action,
// and data-primary marks the button that Enter presses.

/** actions: name → function. onChange(id): after every change, with the open screen's id or null. */
export function createScreens(actions, onChange) {
  const sections = new Map([...document.querySelectorAll('.screen')].map((section) => [section.id, section]));
  let trail = []; // ids from the first screen to the one that is open

  const current = () => trail.at(-1) ?? null;

  function show() {
    for (const [id, section] of sections) section.hidden = id !== current();
    if (document.activeElement !== document.body) document.activeElement?.blur(); // or a held Space would press a button
    onChange(current());
  }

  const screens = {
    current,
    /** Opens screens as if one had led to the next; none closes them all. */
    set(...ids) {
      trail = ids;
      show();
    },
    open(id) {
      trail.push(id);
      show();
    },
    /** Returns whether there was a screen to go back to. */
    back() {
      if (trail.length < 2) return false;
      trail.pop();
      show();
      return true;
    },
  };

  addEventListener('click', ({ target }) => {
    const button = target.closest?.('.screen button');
    if (!button) return;
    const { open, action, back } = button.dataset;
    if (open) screens.open(open);
    else if (action) actions[action]();
    else if (back !== undefined) screens.back();
  });
  addEventListener('keydown', (event) => {
    if (event.code !== 'Enter' || event.repeat || !current()) return;
    if (document.activeElement?.matches('button, a')) return; // the browser presses that one
    event.preventDefault(); // no sending of the settings form
    sections.get(current()).querySelector('[data-primary]')?.click();
  });
  return screens;
}
