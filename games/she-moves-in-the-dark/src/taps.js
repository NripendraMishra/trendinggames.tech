// Presses on the picture. A mouse answers at once. A finger answers as it leaves: one that rests on the glass, to hold the
// phone, or that slides over it, meant nothing by it.
const RESTS = 600; // milliseconds: longer than this is no tap
const SLIDES = 14; // pixels, likewise
const FINGER = 18; // pixels from its middle to its edge

/** onTap({ x, y, reach }): in pixels; reach: how far round that point is meant as well. */
export function listenForTaps(element, onTap) {
  const fingers = new Map(); // on the glass by now: the event with which each came

  element.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch') fingers.set(event.pointerId, event);
    else onTap({ x: event.clientX, y: event.clientY, reach: 0 });
  });
  element.addEventListener('pointerup', (event) => {
    const came = fingers.get(event.pointerId);
    fingers.delete(event.pointerId);
    if (!came || event.timeStamp - came.timeStamp > RESTS) return;
    if (Math.hypot(event.clientX - came.clientX, event.clientY - came.clientY) > SLIDES) return;
    onTap({ x: came.clientX, y: came.clientY, reach: FINGER });
  });
  element.addEventListener('pointercancel', (event) => fingers.delete(event.pointerId));
}
