// The screens over the game (DOM): the start screen with the controls, the lost screen ("PAKDE GAYE" in red that
// drips, and why) and the won screen ("BACH GAYE!" and the time), each with its buttons (data-action: retry,
// restart). Only shows them; main.js decides when and handles the buttons.
import { IS_ITCH, MORE_GAMES_URL } from './itch.js';

const DRIPS = 9; // drops of blood running down from the lost screen's title

// itch build only: a link to the site, under each screen's buttons
const MORE_GAMES = IS_ITCH ? `<a class="more-games" href="${MORE_GAMES_URL}" target="_blank" rel="noopener">More free games ↗</a>` : '';

const REASONS = {
  caught: { night: 'Chudail ne pakad liya', day: 'Laal saree wali ne pakad liya' },
  fell: { night: 'Pul se nadi mein gir gaye', day: 'Pul se nadi mein gir gaye' },
};

/** isNight: the horror version. Returns { element (the overlay), showStart(), showLost(reason), showWon(seconds, isFromLevel), hide() }. */
export function createScreens(isNight) {
  const overlay = document.createElement('div');
  overlay.className = 'screen';
  document.body.append(overlay);
  // a tap on the link must not also start the game (main.js listens for pointerdown on the overlay)
  overlay.addEventListener('pointerdown', (event) => event.target.closest('a') && event.stopImmediatePropagation());

  function show(className, html) {
    overlay.className = `screen ${className}`;
    overlay.innerHTML = html;
    overlay.hidden = false;
  }

  function showStart() {
    show('screen-start', `
      <h1>BASTI SE BHAAGO</h1>
      <p class="subtitle">${isNight ? 'Haunted Village Escape' : 'Village Escape'}</p>
      ${isNight ? '<p class="warning">16+: khoon aur gore. Bachche na khelein.</p>' : ''}
      <p class="story">Gaadi apne aap aage chalti hai. Koi peechhe aa raha hai. Basti se bhaago!</p>
      <table class="controls keys-only">
        <tr><td>A / D &nbsp;·&nbsp; ← / →</td><td>steering</td></tr>
        <tr><td>W / ↑</td><td>tez (boost)</td></tr>
        <tr><td>S / ↓</td><td>brake</td></tr>
        <tr><td>R (dabaye rakho)</td><td>reverse</td></tr>
        ${isNight ? '<tr><td>L</td><td>headlights</td></tr>' : ''}
        <tr><td>Space × 3</td><td>band engine chalao</td></tr>
      </table>
      <p class="touch-only">◀ ▶ neeche dono kono mein &nbsp;·&nbsp; BRAKE aur BOOST unke upar</p>
      <p class="prompt"><span class="keys-only">Enter dabao ya click karo</span><span class="touch-only">Screen tap karo</span></p>
      ${MORE_GAMES}`);
  }

  function showLost(reason) {
    const drips = Array.from({ length: DRIPS }, () =>
      `<span class="drip" style="left:${5 + Math.random() * 90}%;animation-delay:${(Math.random() * 1.5).toFixed(2)}s;--length:${15 + Math.floor(Math.random() * 30)}px"></span>`).join('');
    show('screen-lost', `
      <h1 class="dripping">PAKDE GAYE${drips}</h1>
      <p class="reason">${REASONS[reason][isNight ? 'night' : 'day']}</p>
      <p class="choices">
        <button data-action="retry">Isi level se<span class="keys-only"> (Enter)</span></button>
        <button data-action="restart">Shuru se<span class="keys-only"> (N)</span></button>
      </p>
      ${MORE_GAMES}`);
  }

  function showWon(seconds, isFromLevel) {
    show('screen-won', `
      <h1>BACH GAYE!</h1>
      <p class="time">${clockTime(seconds)}${isFromLevel ? ' <span class="from-level">(level se)</span>' : ''}</p>
      <p class="choices"><button data-action="restart">Phir se khelo<span class="keys-only"> (Enter)</span></button></p>
      ${MORE_GAMES}`);
  }

  function hide() {
    overlay.hidden = true;
  }

  hide();
  return { element: overlay, showStart, showLost, showWon, hide };
}

// m:ss
function clockTime(seconds) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
