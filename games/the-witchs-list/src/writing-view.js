// What the child wrote on her wall hangs there once for each language (see rooms/childs-room.js); only the one that is read now is seen.
import { LANGUAGES } from './words.js';

const ROOM = 'childs-room';

/** house: see house-view.js, language: from language.js. Returns { step() }. */
export function createWritingView(house, language) {
  function step() {
    for (const name of Object.keys(LANGUAGES)) {
      const writing = house.named(ROOM, name);
      if (writing) writing.visible = name === language.name; // else its room is not there now
    }
  }

  return { step };
}
