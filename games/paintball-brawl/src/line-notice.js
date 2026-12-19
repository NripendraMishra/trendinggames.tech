// One line over the game about the connection: it is being restored, or a bot plays for the player meanwhile.
export function createLineNotice() {
  const notice = document.getElementById('line-notice');

  function textFor(isBroken, isStoodIn) {
    if (isBroken) return 'Reconnecting…';
    if (isStoodIn) return 'A bot is playing for you. Press a key to take over.';
    return '';
  }

  return {
    /** For each frame. */
    show(isBroken, isStoodIn) {
      const text = textFor(isBroken, isStoodIn);
      if (notice.textContent === text) return;
      notice.textContent = text;
      notice.hidden = text === '';
    },
  };
}
