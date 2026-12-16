// What a player has reached and how they like the game set up. Rules only: no page and no storage (see save.js).
export const LEVELS = ['easy', 'normal', 'hard'];
export const STARS = { easy: 1, normal: 2, hard: 3 }; // for a win
export const PAINT_STARS = [0, 2, 5, 9, 14, 20]; // stars it takes for each car colour; they are counted, not spent
export const NAME_MAX = 12; // letters of the name the others see online
export const CHOICES = { shake: ['full', 'low', 'off'], graphics: ['auto', 'low'] };

const isObject = (value) => typeof value === 'object' && value !== null;
const asCount = (value) => (Number.isInteger(value) && value >= 0 ? value : 0);
const asShare = (value) => (Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 1);
const asOneOf = (list, value, usual) => (list.includes(value) ? value : usual);

function cleanRecord(saved) {
  const { played, won, best } = isObject(saved) ? saved : {};
  return { played: asCount(played), won: Math.min(asCount(won), asCount(played)), best: asCount(best) };
}

function cleanSettings(saved) {
  const { music, effects, isMuted, shake, graphics } = isObject(saved) ? saved : {};
  return {
    music: asShare(music), effects: asShare(effects), isMuted: isMuted === true,
    shake: asOneOf(CHOICES.shake, shake, 'full'), graphics: asOneOf(CHOICES.graphics, graphics, 'auto'),
  };
}

export const isUnlocked = (progress, paint) => progress.stars >= PAINT_STARS[paint];
export const hasPlayed = ({ records }) => LEVELS.some((level) => records[level].played > 0);

/** A whole progress from whatever was saved: anything missing or broken starts fresh. */
export function readProgress(saved) {
  const { stars, level, paint, name, records, settings } = isObject(saved) ? saved : {};
  const progress = {
    stars: asCount(stars),
    level: asOneOf(LEVELS, level, 'normal'), // the one last played
    paint: 0, // which of the car colours is on
    name: typeof name === 'string' ? name.slice(0, NAME_MAX) : '', // for playing online; '' until one is chosen
    records: Object.fromEntries(LEVELS.map((name) => [name, cleanRecord(isObject(records) ? records[name] : null)])),
    settings: cleanSettings(settings),
  };
  if (Number.isInteger(paint) && paint in PAINT_STARS && isUnlocked(progress, paint)) progress.paint = paint;
  return progress;
}

/** Adds a finished match. Returns what it brought: { stars, isNewBest, newPaints }. */
export function recordMatch(progress, level, { isWon, wrecks }) {
  const record = progress.records[level];
  const lockedBefore = PAINT_STARS.map((_, paint) => paint).filter((paint) => !isUnlocked(progress, paint));
  const stars = isWon ? STARS[level] : 0;
  const isNewBest = wrecks > record.best;
  record.played++;
  if (isWon) record.won++;
  if (isNewBest) record.best = wrecks;
  progress.stars += stars;
  return { stars, isNewBest, newPaints: lockedBefore.filter((paint) => isUnlocked(progress, paint)) };
}
