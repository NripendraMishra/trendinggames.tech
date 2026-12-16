// Who sits in each car of the match on the screen. For each fighter's id { name, kit, colours, colour }: kit = whose
// parts are bolted on (car-extras.js), colour = the one for lists and names. Fighter 0 is always the player.
import { SEATS } from './protocol.js';
import { TRAITS } from './bot-traits.js';
import { THEME } from './theme.js';

const PLAYER = 'You';

function ofPlayer(name, paint) {
  const colours = { ...THEME.car, ...THEME.carPaints[paint] };
  return { name, kit: PLAYER, colours, colour: colours.paint };
}

function ofBot(name) {
  const look = TRAITS.findIndex((trait) => trait.name === name);
  const colours = { ...THEME.car, paint: THEME.rivals[look], accent: THEME.accents[look] };
  return { name, kit: name, colours, colour: colours.paint };
}

export const offlineCast = (paint) => [ofPlayer(PLAYER, paint), ...TRAITS.map(({ name }) => ofBot(name))];

/** people: [name, paint, isBot] for each seat, as the server sends them; you: the player's seat. */
export function onlineCast(people, you) {
  return people.map((_, id) => {
    const [name, paint, isBot] = people[(you + id) % SEATS];
    return isBot ? ofBot(name) : ofPlayer(id === 0 ? PLAYER : name, paint);
  });
}
