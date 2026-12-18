// Which recording speaks which line, and from where. The recordings are made by art/voices.py. Plain logic, no browser.
const SIDES = { driver: 0, naina: -0.5, radio: -0.25, nainaOnRadio: -0.25 }; // -1 left to 1 right: in the car she sits on the left, and so is the radio
const READS = 0.075; // seconds a letter, for a line without a recording

/** The name of a line's recording. The same rule as in art/voices.py. */
export const voiceOf = ({ text }) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** -1 left to 1 right. A line may say so itself: pan. */
export const sideOf = ({ speaker, pan }) => pan ?? SIDES[speaker];
export const readingTime = ({ text }) => text.length * READS;
export const isByRadio = ({ speaker }) => ['radio', 'nainaOnRadio'].includes(speaker);

/** Every line ({ speaker, text }) anywhere in this data. */
export function linesIn(data, seen = new Set()) {
  if (!data || typeof data !== 'object' || seen.has(data)) return [];
  seen.add(data);
  if (data.speaker && data.text) return [data];
  return Object.values(data).flatMap((part) => linesIn(part, seen));
}
