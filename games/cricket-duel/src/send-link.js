// Gives a link to a friend: through the phone's own list of apps where there is one, else by copying it.
import { isPhone } from './fullscreen.js';

export const canShare = isPhone && Boolean(navigator.share);

/** Returns what the button should say from now on. */
export async function sendLink(link) {
  if (canShare) {
    await navigator.share({ title: 'Cricket Duel', text: 'Play cricket against me:', url: link }).catch(() => {}); // he closed the list again
    return 'Send the link';
  }
  const isCopied = await navigator.clipboard?.writeText(link).then(() => true, () => false);
  return isCopied ? 'Copied' : link;
}
