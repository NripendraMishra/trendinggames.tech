// The music while nobody plays. It has a clock of its own, for the sounds of the night stand still meanwhile.
import { playPiece } from './score.js';
import { createOutlet } from './studio.js';

/** isEndless, loud, comes: seconds, see score.js. */
const PIECES = { lullaby: { isEndless: true, loud: 0.42, comes: 3 }, breaks: { isEndless: false, loud: 0.42 } };
const FADES = 0.8; // seconds

/** load(): promises a Map of name to sound. Returns { play(name: one of PIECES, or null for silence), setLoudness(share) }. */
export function createCardMusic(load) {
  let context = null;
  let outlet = null;
  let loudness = 1;
  let wanted = null;
  let playing = null; // { name, stop }

  function play(name) {
    wanted = name;
    load().then((buffers) => { if (wanted === name) turnTo(name, buffers); }, () => {}); // without music one can play too
  }

  function turnTo(name, buffers) {
    if ((playing?.name ?? null) === name) return;
    if (!context) open();
    playing?.stop(FADES);
    playing = name && { name, ...playPiece(context, buffers, name, PIECES[name], outlet.entry) };
  }

  function open() {
    context = new AudioContext();
    outlet = createOutlet(context, loudness);
    for (const what of ['pointerdown', 'keydown']) addEventListener(what, wake); // most browsers allow no sound before that
    document.addEventListener('visibilitychange', wake);
  }

  /** Nobody wants to hear it from a page that they do not see. */
  const wake = () => (document.hidden ? context.suspend() : context.resume());

  function setLoudness(share) {
    loudness = share;
    outlet?.setLoudness(share);
  }

  return { play, setLoudness };
}
