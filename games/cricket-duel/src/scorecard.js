// The scorecards of a match and its best shot as a piece of the page. What stands in them comes from words.js.
const element = (tag, props = {}, ...children) => {
  const made = Object.assign(document.createElement(tag), props);
  made.append(...children);
  return made;
};
const COLUMNS = [['runs', 'R', 'Runs'], ['balls', 'B', 'Balls'], ['fours', '4s', 'Fours'], ['sixes', '6s', 'Sixes']];

function scorecard({ name, score, overs, extras, isWinner, batters }) {
  const numbers = (row) => COLUMNS.map(([key]) => element('td', { textContent: row[key] }));
  return element('table', { className: isWinner ? 'winner' : '' },
    element('caption', {}, element('span', { textContent: name }), element('b', { textContent: score }), element('small', { textContent: overs })),
    element('thead', {}, element('tr', {}, element('th', { textContent: 'Batter', colSpan: 2 }), ...COLUMNS.map(([, textContent, title]) => element('th', { textContent, title })))),
    element('tbody', {},
      ...batters.map((one) => element('tr', { className: one.isOut ? 'out' : '' }, element('th', { textContent: one.name, scope: 'row' }), element('td', { textContent: one.how }), ...numbers(one))),
      ...(extras ? [element('tr', {}, element('th', { textContent: 'Extras', scope: 'row' }), element('td', { textContent: 'wides, no-balls' }), element('td', { textContent: extras }), element('td', { colSpan: 3 }))] : [])));
}

/** cards: from tellScorecards; bestShot: from tellBestShot, or null. */
export const makeScorecards = (cards, bestShot) => element('div', { className: 'cards' },
  ...cards.map(scorecard),
  ...(bestShot ? [element('p', { className: 'shot' }, element('b', { textContent: 'Best shot' }), bestShot)] : []));
