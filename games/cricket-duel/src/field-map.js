// The field from above as a small round picture: the rope, the pitch and the fielders.
import { BOUNDARY, CIRCLE, FAR_STUMPS, MIDDLE, NEAR_STUMPS } from './field.js';
import { BOWLER, KEEPER, PLACE_NAMES, fieldersFor } from './fields.js';

/** isFromBowler: the way he sees it, with the batter at the top; else the bowler is at the top. */
export function fieldMap(field, style, isFromBowler) {
  const turn = isFromBowler ? 1 : -1;
  const at = (x, z) => `cx="${(turn * x).toFixed(1)}" cy="${(turn * (z - MIDDLE)).toFixed(1)}"`;
  const men = fieldersFor(field, style).map(({ name, x, z }, index) => `<circle ${at(x, z)} r="${index >= KEEPER ? 3 : 4.2}" fill="${index === KEEPER || index === BOWLER ? '#f4b400' : '#fff'}"><title>${PLACE_NAMES[name]}</title></circle>`);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '-70 -70 140 140');
  svg.setAttribute('class', 'map');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Field');
  svg.innerHTML = `<circle r="${BOUNDARY}" fill="#2f6b34" stroke="#fff" stroke-width="1.6"/><circle r="${CIRCLE + 4}" fill="none" stroke="#fff" stroke-width="0.9" stroke-dasharray="3 3" opacity="0.7"/>
    <rect x="-2.6" y="${NEAR_STUMPS - MIDDLE}" width="5.2" height="${FAR_STUMPS - NEAR_STUMPS}" fill="#d9c190"/>${men.join('')}<circle ${at(0, 0)} r="3.4" fill="#4f9dff"/>`;
  return svg;
}
