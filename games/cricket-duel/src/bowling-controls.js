// The bowler's buttons and keys: the style and the field for an over, the picks for a ball, and the Bowl button with its meter.
import { LENGTHS, LINES, MOVES, SPEEDS, STYLES } from './bowling.js';
import { fieldMap } from './field-map.js';
import { FIELDS } from './fields.js';
import { MIDDLE_OF_METER, RED_FROM, greenOf, meterAt, ranOut, zoneOf } from './meter.js';
import { canBowl, readingOf } from './over.js';

const SPEED_KEYS = { q: 'slower', w: 'normal', e: 'quicker' };
const STEPS = { ArrowLeft: ['line', -1], ArrowRight: ['line', 1], ArrowUp: ['length', -1], ArrowDown: ['length', 1] };
const KINDS = { line: Object.keys(LINES), length: Object.keys(LENGTHS) };
const STYLE_WORDS = { fast: 'Least time to react', medium: 'Swings the most', offSpin: 'Turns to the on side', legSpin: 'Turns to the off side' };
const ZONE_WORDS = { green: 'On target', yellow: 'A little off', red: 'No-ball!' };

const capital = (text) => text[0].toUpperCase() + text.slice(1);

function element(tag, props = {}, ...children) {
  const made = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'data') Object.assign(made.dataset, value);
    else if (key.startsWith('aria')) made.setAttribute(key, value);
    else made[key] = value;
  }
  made.append(...children);
  return made;
}

/** The way of the ball as the bowler sees it, from the bottom up: a bend in the air, a turn where it lands. */
function wayPicture({ bend, turn }) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 20 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `<path d="M10 23Q${10 + bend * 8} 16 10 10L${10 + turn * 7} 2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10" cy="10" r="2.4" fill="currentColor"/>`;
  return svg;
}

export function makeBowlingControls(root, { onAim, onBowl }) {
  const part = (name) => root.querySelector(`[data-part="${name}"]`);
  const [styles, styleRow, fieldRow, startButton, grid, moves, speeds, notice, bowl, meter, mark, verdict, board] = ['styles', 'style-row', 'field-row', 'start', 'grid', 'moves', 'speeds', 'notice', 'bowl', 'meter', 'mark', 'verdict', 'board'].map(part);
  const picks = { style: 'fast', line: 'off', length: 'good', move: 'straight', speed: 'normal' };
  let over = null;
  let stage = 'closed'; // 'style', 'aim', 'meter', 'done'
  let startedAt = 0;
  let lastStyle = null; // of the over before: it cannot be picked again
  let field = 'balanced';
  let startOver = null;

  function button(text, data, isPicked, extra = {}, ...before) {
    const made = element('button', { type: 'button', data, ...extra }, ...before, text);
    made.setAttribute('aria-pressed', String(isPicked));
    return made;
  }
  const key = (text) => element('kbd', { textContent: text });

  function drawOver() {
    styleRow.replaceChildren(...Object.keys(STYLES).map((style, i) => button('', { style }, picks.style === style, { disabled: style === lastStyle },
      key(i + 1), element('b', { textContent: STYLES[style].name }), element('small', { textContent: style === lastStyle ? 'Bowled the last over' : STYLE_WORDS[style] }))));
    fieldRow.replaceChildren(...Object.keys(FIELDS).map((name) => button('', { field: name }, field === name, {},
      fieldMap(name, STYLES[picks.style], true), element('b', { textContent: FIELDS[name].name }), element('small', { textContent: FIELDS[name].hint }))));
  }
  function draw() {
    board.hidden = stage === 'style' || stage === 'closed';
    styles.hidden = stage !== 'style';
    board.dataset.stage = stage;
    if (stage === 'style') drawOver();
    if (stage === 'closed' || stage === 'style') return;
    grid.replaceChildren(...KINDS.length.flatMap((length) => [
      element('span', { textContent: capital(LENGTHS[length].name.replace(' length', '')) }),
      ...KINDS.line.map((line) => {
        const cell = button('', { line, length }, picks.line === line && picks.length === length, { disabled: !canBowl(over, { length }) });
        cell.setAttribute('aria-label', `${LENGTHS[length].name}, ${LINES[line].name}`);
        return cell;
      }),
    ]), element('span'), ...['Outside', 'Off', 'Middle', 'Leg'].map((textContent) => element('span', { textContent })));
    moves.replaceChildren(...STYLES[picks.style].moves.map((move, i) => button(MOVES[move].name, { move }, picks.move === move, {}, key(i + 1), wayPicture(MOVES[move]))));
    speeds.replaceChildren(...Object.keys(SPEED_KEYS).map((letter) => button(SPEEDS[SPEED_KEYS[letter]].name, { speed: SPEED_KEYS[letter] }, picks.speed === SPEED_KEYS[letter], {}, key(letter.toUpperCase()))));
    notice.textContent = readingOf(over, picks) ? 'Batter is reading you. Change the line or the length.' : limitWords();
    meter.style.setProperty('--green', `${greenOf(picks) * 100}%`);
    meter.style.setProperty('--red', `${(MIDDLE_OF_METER - RED_FROM) * 100}%`);
  }
  /** What the over has no more of. */
  function limitWords() {
    const gone = [['yorker', 'yorkers'], ['short', 'short balls']].filter(([length]) => !canBowl(over, { length })).map(([, name]) => name);
    return gone.length ? `No more ${gone.join(' or ')} in this over.` : '';
  }
  function pick(change) {
    if (stage !== 'aim' || !canBowl(over, { ...picks, ...change })) return;
    Object.assign(picks, change);
    draw();
    onAim({ ...picks });
  }
  function step(kind, by) {
    const kinds = KINDS[kind];
    const next = kinds[kinds.indexOf(picks[kind]) + by];
    if (next) pick({ [kind]: next });
  }
  const placeMark = (place) => { mark.style.left = `${place * 100}%`; };

  function stop(place) {
    placeMark(place);
    const zone = zoneOf(place, picks);
    verdict.className = zone;
    verdict.textContent = ZONE_WORDS[zone];
    stage = 'done';
    draw();
    onBowl({ picks: { ...picks }, meter: place });
  }
  /** The first press starts the meter, the second stops it. */
  function pressBowl(timeStamp) {
    if (stage === 'aim') {
      stage = 'meter';
      startedAt = timeStamp;
      verdict.textContent = '';
      bowl.lastChild.textContent = 'Stop!';
      draw();
    } else if (stage === 'meter') stop(meterAt((timeStamp - startedAt) / 1000));
  }
  function choose(style) {
    if (stage !== 'style' || !STYLES[style] || style === lastStyle) return;
    picks.style = style;
    draw();
  }
  function chooseField(name) {
    if (stage !== 'style' || !name) return;
    field = name;
    draw();
  }

  root.addEventListener('pointerdown', (event) => {
    const target = event.target.closest('button');
    if (!target || target.disabled) return;
    const { style, field: name, line, length, move, speed } = target.dataset;
    if (style) choose(style);
    else if (name) chooseField(name);
    else if (target === startButton) startOver({ style: picks.style, field });
    else if (line) pick({ line, length });
    else if (move) pick({ move });
    else if (speed) pick({ speed });
    else if (target === bowl) pressBowl(event.timeStamp);
  });
  addEventListener('keydown', (event) => {
    if (stage === 'closed' || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    const { key: name } = event;
    if (stage === 'style' && name === ' ') startOver({ style: picks.style, field });
    else if (stage === 'style' && STEPS[name]?.[0] === 'line') chooseField(Object.keys(FIELDS)[Object.keys(FIELDS).indexOf(field) + STEPS[name][1]]);
    else if (name === ' ') pressBowl(event.timeStamp);
    else if (STEPS[name]) step(...STEPS[name]);
    else if (SPEED_KEYS[name.toLowerCase()]) pick({ speed: SPEED_KEYS[name.toLowerCase()] });
    else if (/^[1-4]$/.test(name) && stage === 'style') choose(Object.keys(STYLES)[name - 1]);
    else if (/^[1-3]$/.test(name) && STYLES[picks.style].moves[name - 1]) pick({ move: STYLES[picks.style].moves[name - 1] });
    else return;
    event.preventDefault();
  });

  return {
    /** Before an over. last: the style of the over before, which cannot be picked again. onStart gets { style, field }. */
    askOver(last, onStart) {
      stage = 'style';
      lastStyle = last;
      startOver = onStart;
      if (picks.style === last) picks.style = Object.keys(STYLES).find((style) => style !== last);
      draw();
    },
    /** Before a ball. The last picks stay. */
    open(newOver) {
      over = newOver;
      stage = 'aim';
      picks.style = over.style;
      if (!STYLES[over.style].moves.includes(picks.move)) [picks.move] = STYLES[over.style].moves;
      if (!canBowl(over, picks)) picks.length = 'good';
      placeMark(0);
      verdict.textContent = '';
      bowl.lastChild.textContent = 'Bowl';
      draw();
      onAim({ ...picks });
    },
    /** The game stands still: a meter that runs is set back. */
    interrupt() {
      if (stage === 'meter') this.open(over);
    },
    close() {
      stage = 'closed';
      draw();
    },
    /** Every picture: moves the mark. now: as the timeStamp of an event. */
    update(now) {
      if (stage !== 'meter') return;
      const seconds = (now - startedAt) / 1000;
      const place = ranOut(seconds);
      if (place === null) placeMark(meterAt(seconds));
      else stop(place);
    },
  };
}
