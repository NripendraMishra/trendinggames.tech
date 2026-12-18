// Naina's five things at the left of the screen: which are found, and where this level's is. What it says is decided in hunt.js.
export function createHuntBoard() {
  const board = document.getElementById('hunt');
  const [list, note] = ['div', 'em'].map((tag) => board.querySelector(tag));
  let shown = '';

  /** hunt: from huntOf(), or null: nothing is shown. */
  return function update(hunt) {
    board.hidden = !hunt;
    const now = JSON.stringify(hunt);
    if (!hunt || now === shown) return;
    shown = now;
    list.replaceChildren(...hunt.things.map(({ name, isFound }) => {
      const one = document.createElement('span');
      one.textContent = name;
      one.classList.toggle('has', isFound);
      return one;
    }));
    const arrow = { '-1': '⬅ ', 0: '', 1: '➡ ' }[hunt.arrow];
    note.textContent = arrow + hunt.note;
    board.classList.toggle('near', hunt.arrow !== 0);
    board.classList.toggle('low', hunt.isAlarm);
    board.classList.toggle('good', hunt.isGood);
  };
}
