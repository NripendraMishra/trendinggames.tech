// The match on the page: countdown, clock, score list and who wrecked whom.
import { isFighting, ranking } from './match.js';

const NEWS = { lines: 4, time: 5 }; // seconds
const GO_TIME = 0.9; // seconds "GO!" stays up
const PRAISE_TIME = 1.3; // seconds "HAWK WRECKED!" stays up
const LAST_SECONDS = 10; // the clock turns red

const clockText = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** people: for each fighter's id { name, colour }. */
export function createMatchHud(match, player, people) {
  const find = (id) => document.getElementById(id);
  const [clock, list, news, big] = ['clock', 'scores', 'news', 'big'].map(find);
  let shownScores = '';
  let runs = 0; // seconds since GO
  let lines = []; // { element, left }
  let praise = { text: '', left: 0 }; // for the player's own wrecks

  const addText = (parent, tag, text, colour) => {
    const element = document.createElement(tag);
    element.textContent = text;
    if (colour) element.style.setProperty('--who', colour);
    parent.append(element);
    return element;
  };

  function showScores() {
    const order = ranking(match);
    const state = order.map(({ id }) => `${people[id].name}:${match.scores[id]}`).join(); // online a name changes when a bot takes over
    if (state === shownScores) return;
    shownScores = state;
    list.replaceChildren();
    for (const { id } of order) {
      const row = addText(list, 'li', '', people[id].colour);
      addText(row, 'span', people[id].name);
      row.classList.toggle('you', id === player.id);
      addText(row, 'b', match.scores[id]);
    }
  }

  function addNews({ fighter, by, isPoint }) {
    const line = document.createElement('p');
    const [winner, loser] = [people[by.id], people[fighter.id]];
    if (isPoint) {
      addText(line, 'b', winner.name, winner.colour);
      line.append(' wrecked ');
      addText(line, 'b', loser.name, loser.colour);
    } else {
      addText(line, 'b', loser.name, loser.colour);
      line.append(' blew up');
    }
    news.prepend(line);
    lines.unshift({ element: line, left: NEWS.time });
    for (const { element } of lines.splice(NEWS.lines)) element.remove();
  }

  function ageNews(dt) {
    for (const line of lines) {
      line.left -= dt;
      line.element.style.opacity = Math.max(0, Math.min(1, line.left));
      if (line.left <= 0) line.element.remove();
    }
    lines = lines.filter(({ left }) => left > 0);
  }

  function bigText() {
    if (match.phase === 'countdown') return String(Math.ceil(match.time));
    if (match.phase === 'running' && runs < GO_TIME) return 'GO!';
    if (match.phase === 'sudden' && match.time < 2) return 'SUDDEN DEATH!';
    return praise.left > 0 && isFighting(match) ? praise.text : '';
  }

  function showBig() {
    const text = bigText();
    if (big.textContent === text) return;
    big.textContent = text;
    big.classList.toggle('praise', text === praise.text);
    big.style.animation = 'none';
    void big.offsetWidth; // makes the browser start the pop again
    big.style.animation = '';
  }

  return {
    /** For a new match: nothing of the last one stays up. */
    reset() {
      news.replaceChildren();
      lines = [];
      praise = { text: '', left: 0 };
      shownScores = '';
      runs = 0;
    },
    /** After every simulation step. */
    notice(events) {
      for (const event of events) {
        if (event.type !== 'wrecked') continue;
        addNews(event);
        if (event.isPoint && event.by === player) praise = { text: `${people[event.fighter.id].name.toUpperCase()} WRECKED! +1`, left: PRAISE_TIME };
      }
    },
    show(dt) {
      runs = isFighting(match) ? runs + dt : 0;
      clock.textContent = match.phase === 'sudden' ? 'NEXT WRECK WINS' : clockText(match.phase === 'running' ? Math.ceil(match.time) : 0);
      clock.hidden = match.phase === 'countdown' || match.phase === 'over';
      clock.classList.toggle('last', match.phase === 'sudden' || match.time < LAST_SECONDS);
      showScores();
      ageNews(dt);
      praise.left -= dt;
      showBig();
    },
  };
}
