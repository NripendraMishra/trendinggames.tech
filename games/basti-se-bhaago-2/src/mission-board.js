// The mission at the top of the screen: what to do, how far it is, the petrol that is left or the speed, and which way to turn.
// What it says is decided in mission.js.
export function createMissionBoard() {
  const board = document.getElementById('mission');
  const [words, far, bar, note, gauge] = ['b', 'span', 'i', 'em', 'u'].map((tag) => board.querySelector(tag));
  const arrow = document.getElementById('arrow');
  board.addEventListener('animationend', () => board.classList.remove('new')); // or it would play again each time the board is shown

  /** mission: from missionOf(), or null: nothing is shown. */
  function update(mission) {
    board.hidden = !mission;
    arrow.hidden = !mission?.arrow;
    if (!mission) return board.classList.remove('new');
    const { text, metres, share } = mission;
    if (words.textContent !== text) announce(text);
    write(far, metres === null ? '' : `${Math.round(metres / 10) * 10} m`);
    write(note, mission.note);
    write(gauge, mission.gauge);
    bar.style.width = `${(share * 100).toFixed(1)}%`;
    board.classList.toggle('low', mission.isAlarm);
    board.classList.toggle('good', !!mission.isGood);
    write(arrow, mission.arrow < 0 ? '⬅' : '➡');
    arrow.classList.toggle('right', mission.arrow > 0);
  }

  /** A new mission comes up large, and then goes to its place. */
  function announce(text) {
    words.textContent = text;
    board.classList.remove('new');
    void board.offsetWidth; // the browser starts the animation again only after it has looked
    board.classList.add('new');
  }

  const write = (element, text) => {
    if (element.textContent !== text) element.textContent = text;
  };

  return { update };
}
