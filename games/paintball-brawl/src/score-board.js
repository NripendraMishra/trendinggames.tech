// The round at a glance, at the top: the clock, how many players each colour has, and the player's own points.
import { createMark } from './team-marks.js';
import { THEME } from './theme.js';

const HURRY = 10; // seconds left from which the clock is red

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export function createScoreBoard() {
  const time = document.getElementById('time');
  const points = document.getElementById('points');
  const bar = document.getElementById('teams');
  const parts = THEME.team.map((colour, i) => {
    const part = document.createElement('i');
    const count = document.createElement('span');
    part.style.background = colour;
    part.append(createMark(i), count);
    bar.append(part);
    return { part, count };
  });
  let shown = ''; // the page is touched only when something changed
  return {
    /** counts: players per colour; team: the player's own; score: { points, taken }. */
    show(timeLeft, counts, team, score) {
      const seconds = Math.ceil(timeLeft);
      const now = [seconds, ...counts, team, score.points, score.taken].join();
      if (now === shown) return;
      shown = now;
      time.textContent = clock(seconds);
      time.classList.toggle('hurry', seconds <= HURRY);
      points.textContent = `${score.points} points · ${score.taken} taken`;
      parts.forEach(({ part, count }, i) => {
        part.style.flexGrow = counts[i];
        count.textContent = counts[i];
        part.classList.toggle('own', i === team);
      });
    },
  };
}
