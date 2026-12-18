// The words over the picture that do not stop the game: the level's name before it begins, and below, what is heard or
// thought on the way. The menu is in menu.js, the other screens in screens.js.
import { WORDS } from './words.js';

export function createMessages() {
  const words = WORDS.before;
  const panel = document.getElementById('message');
  const [heading, extra, hint] = ['h2', 'b', 'p'].map((tag) => panel.querySelector(tag));
  const below = document.getElementById('line');
  const [speaker, text] = ['b', 'span'].map((tag) => below.querySelector(tag));
  const skipHint = document.getElementById('skip');
  let shown = '';
  let shownLine = null;

  /** state: the run's, or 'ending' and then 'ended'. isCovered: the menu or a screen is open, and has its own words. title: the level's. line: from lines.js, or null. mission: the level's first, if it has one. stakes: from hunt.js, or null. isTouch: played with fingers. */
  function update({ state, isPaused, isCovered, isAtStart, title, line, mission, stakes, isTouch }) {
    const go = isTouch ? words.goWithFingers : words.goWithKeys;
    if (isCovered || !isPaused) show('', '', false);
    else if (isAtStart && stakes) show(title, `${mission ? `${words.mission(mission)} ` : ''}${stakes.how} ${go}`, false, stakes.warning);
    else show(title, isAtStart && mission ? `${words.mission(mission)} ${go}` : go, false);
    showLine(['driving', 'ending'].includes(state) && !isPaused ? line : null);
    skipHint.hidden = state !== 'ending' || isPaused;
  }

  const showLoading = (title) => {
    show(title, words.loading, true);
    showLine(null);
  };

  function show(title, then, isBlack, more = '') {
    if (title + then + more === shown) return;
    shown = title + then + more;
    panel.hidden = !title;
    panel.classList.toggle('over', isBlack);
    panel.classList.toggle('warns', !isBlack && !!more);
    heading.textContent = title;
    hint.textContent = then;
    extra.textContent = more;
  }

  function showLine(line) {
    if (line === shownLine) return;
    shownLine = line;
    below.hidden = !line;
    if (line) [speaker.textContent, text.textContent] = [`${WORDS.speakers[line.speaker]}:`, line.text];
  }

  return { update, showLoading };
}
