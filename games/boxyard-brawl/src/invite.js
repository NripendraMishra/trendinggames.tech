// The link that brings a friend into a room: this page's address with ?room=CODE.
const FIELD = 'room';

function linkTo(code) {
  const link = new URL(location.pathname, location.origin);
  link.searchParams.set(FIELD, code);
  return link.href;
}

/** The code in this page's address, or null. It is taken out, so that a reload does not go there again. */
export function takeInvite() {
  const address = new URL(location.href);
  const code = address.searchParams.get(FIELD);
  if (code === null) return null;
  address.searchParams.delete(FIELD);
  history.replaceState(null, '', address);
  return code;
}

/** For a page without the clipboard, which is only there on a safe address (https). */
function copyByHand(text) {
  const field = document.createElement('textarea');
  field.value = text;
  field.style.cssText = 'position: fixed; opacity: 0; user-select: text; -webkit-user-select: text';
  document.body.append(field);
  field.select();
  const isDone = document.execCommand('copy');
  field.remove();
  return isDone;
}

/** Opens the phone's own way to send the link, or copies it. Resolves to whether it was copied. */
export async function sendInvite(code, isPhone) {
  const url = linkTo(code);
  if (isPhone && navigator.share) {
    await navigator.share({ title: 'Boxyard Brawl', text: `Fight me in Boxyard Brawl! Room ${code}`, url }).catch(() => {}); // closed again: fine
    return false;
  }
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    return copyByHand(url);
  }
}
