// The card at the end of a round: who won, what that means for this player, and everybody's points.
import { judge } from './round.js';
import { createMark } from './team-marks.js';
import { THEME } from './theme.js';

const TITLES = {
  won: () => 'YOU WIN!',
  joined: (name) => `${name.toUpperCase()} WINS!`,
  lost: () => 'YOU LOSE',
  draw: () => 'DRAW',
};

function explain(result, player, playerCount) {
  const { team, size, isTie } = result;
  if (team === null) return 'The largest teams are equal, in players and in paint.';
  const name = THEME.teamNames[team];
  let reason = `${name} has the most players: ${size} of ${playerCount}.`;
  if (size === playerCount) reason = `Everyone is ${name}.`;
  else if (isTie) reason = `Equal teams of ${size}, but ${name} has more paint on everyone.`;
  return judge(result, player) === 'joined' ? `${reason} You began as ${THEME.teamNames[player.id]} and joined them.` : reason;
}

function cell(text) {
  const element = document.createElement('td');
  element.textContent = text;
  return element;
}

function createRow({ id, paint }, place, name, score, isOwn) {
  const row = document.createElement('tr');
  const colour = document.createElement('i');
  colour.style.background = THEME.team[paint.team];
  colour.append(createMark(paint.team));
  const named = cell(name);
  named.prepend(colour);
  row.append(cell(place), named, cell(score.taken), cell(score.points));
  row.classList.toggle('own', isOwn);
  return row;
}

export function createResultCard() {
  const [title, reason, rows] = ['b', 'p', 'tbody'].map((name) => document.querySelector(`#result ${name}`));
  return {
    /** player: the one at this screen; names[id]. */
    fill({ result, scores }, players, player, names) {
      title.textContent = TITLES[judge(result, player)](THEME.teamNames[result.team] ?? '');
      title.style.background = THEME.team[result.team] ?? THEME.figure.outline;
      reason.textContent = explain(result, player, players.length);
      const ranking = [...players].sort((a, b) => scores[b.id].points - scores[a.id].points);
      rows.replaceChildren(...ranking.map((one, i) => createRow(one, i + 1, names[one.id], scores[one.id], one === player)));
    },
  };
}
