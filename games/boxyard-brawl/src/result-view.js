// The end of a match on the page: who won, the table, and the stars it brought.
import { ranking } from './match.js';
import { THEME } from './theme.js';

const addText = (parent, tag, text) => {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.append(element);
  return element;
};

/** people: for each fighter's id { name, colour }. reward: see recordMatch() in progress.js. */
export function fillResult(match, player, people, { stars, isNewBest, newPaints }) {
  const screen = document.getElementById('result');
  const title = screen.querySelector('h2');
  const table = screen.querySelector('table');
  const reward = screen.querySelector('.reward');
  title.textContent = match.winner === player ? 'YOU WIN!' : `${people[match.winner.id].name.toUpperCase()} WINS!`;
  title.classList.toggle('won', match.winner === player);

  reward.replaceChildren();
  if (stars > 0) addText(reward, 'b', '★'.repeat(stars)).className = 'stars';
  if (isNewBest) addText(reward, 'b', `NEW BEST! ${match.scores[player.id]} wrecked`);
  for (const paint of newPaints) addText(reward, 'b', `New colour in the garage: ${THEME.carPaints[paint].name}`);

  table.replaceChildren();
  const head = addText(table, 'tr', '');
  for (const text of ['', 'Driver', 'Points', 'Times wrecked']) addText(head, 'th', text);
  ranking(match).forEach(({ id }, i) => {
    const row = addText(table, 'tr', '');
    row.style.setProperty('--who', people[id].colour);
    row.classList.toggle('you', id === player.id);
    for (const text of [i + 1, people[id].name, match.scores[id], match.wrecks[id]]) addText(row, 'td', text);
  });
}
