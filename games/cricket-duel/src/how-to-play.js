// "How to play": the words and two small pictures, as sections for the panel. A key is written in square brackets.
function drawing(viewBox, inner) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = inner;
  return svg;
}
// the closing ring at three moments; the last one is the one to press at
const ring = (x, r, isNow) => `<ellipse cx="${x}" cy="24" rx="17" ry="8" fill="none" stroke="#fff" stroke-width="2.5"/><ellipse cx="${x}" cy="24" rx="${r}" ry="${r * 0.47}" fill="none" stroke="#f4b400" stroke-width="${isNow ? 5 : 2.5}"/>`;
const rings = () => drawing('0 0 300 48', `${ring(52, 44)}${ring(152, 30)}${ring(244, 17, true)}<path d="M98 24h12m-5-5 5 5-5 5M194 24h12m-5-5 5 5-5 5" fill="none" stroke="#fff" stroke-width="2" opacity=".6"/>`);
const meter = () => drawing('0 0 300 48', '<rect x="10" y="12" width="280" height="24" rx="5" fill="#d93a26"/><rect x="50" y="12" width="200" height="24" fill="#f2c230"/><rect x="118" y="12" width="64" height="24" fill="#35b558"/><rect x="147" y="5" width="6" height="38" rx="3" fill="#fff" stroke="#14202e"/>');

/** isTouch: played with fingers, not with keys. */
export const howToPlay = (isTouch) => [
  {
    title: 'Batting',
    picture: rings(),
    lines: [
      isTouch ? 'Before the ball: tap a side and a shot.' : 'Before the ball: pick a side with [←] [→] and a shot with [1] to [5].',
      `When the yellow ring closes on the white one, ${isTouch ? 'tap any of the four arrows' : 'press any arrow'}. That plays the shot.`,
      'Drive, loft and sweep are for balls that land near you. Cut and pull are for short ones.',
    ],
  },
  {
    title: 'Bowling',
    picture: meter(),
    lines: [
      'Before each over: pick a bowler and a field.',
      'Before each ball: pick where it lands, how it moves and how fast it is.',
      `${isTouch ? 'Tap Bowl to start the meter, tap again to stop it.' : '[Space] starts the meter, [Space] again stops it.'} Green: right where you aimed. Red: a no-ball.`,
    ],
  },
  {
    title: 'The match',
    lines: ['Both sides bat once, and more runs win. You have as many wickets as overs. Running and fielding go by themselves.'],
  },
];
