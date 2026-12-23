// The score at the top of the screen.
import { STYLES } from './bowling.js';
import { FIELDS } from './fields.js';
import { fieldMap } from './field-map.js';
import { oversOf } from './innings.js';
import { needOf } from './match.js';

const span = (className, textContent) => Object.assign(document.createElement('span'), { className, textContent });

export function makeScoreboard(root) {
  const part = (name) => root.querySelector(`[data-score="${name}"]`);
  let shownMap = '';
  return {
    /** No map until the next over is shown. */
    hideField() {
      shownMap = '';
      part('map').replaceChildren();
    },
    /** name: of the side that bats. over: { style, field } of the over that is bowled, or null before it is chosen. */
    show({ name, innings, over, isFromBowler }) {
      const need = needOf(innings);
      part('side').textContent = name;
      part('need').hidden = innings.target === null;
      part('need').textContent = `Target ${innings.target}: ${need.runs} from ${need.balls} ball${need.balls === 1 ? '' : 's'}`;
      part('runs').textContent = `${innings.runs}/${innings.wickets}`;
      part('overs').textContent = `${oversOf(innings)} of ${innings.overs} overs`;
      part('row').replaceChildren(...innings.thisOver.map((sign) => span(sign === 'W' ? 'wicket' : /^[46]$/.test(sign) ? 'big' : '', sign === '0' ? '•' : sign)));
      part('free').hidden = !innings.isFreeHit;
      part('bowler').textContent = over ? STYLES[over.style].name : '';
      const map = over ? `${over.field} ${over.style} ${isFromBowler}` : '';
      if (map === shownMap) return;
      shownMap = map;
      part('map').replaceChildren(...(over ? [fieldMap(over.field, STYLES[over.style], isFromBowler), span('', FIELDS[over.field].name)] : []));
    },
  };
}
