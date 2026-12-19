// The paint on a player's body, and the one rule of the game: a player joins another team only when a single colour
// covers the whole body. A hit takes its share in equal parts from the other colours on the body, so nobody takes a
// player over with one late hit. Colours are numbers (their place in THEME.team).
export const FULL = 100;
const DUST = 1e-6; // what a division may leave over

/** { team, shares }: shares[colour] = how much of the body it covers; together always FULL. */
export function createBodyPaint(team, colourCount) {
  const shares = Array(colourCount).fill(0);
  shares[team] = FULL;
  return { team, shares };
}

/** Takes an amount in equal parts from the others; a colour that runs out leaves the rest to them. */
function takeFromOthers(shares, colour, amount) {
  for (let left = amount; left > DUST;) {
    const others = shares.flatMap((share, i) => (i !== colour && share > 0 ? [i] : []));
    const part = Math.min(left / others.length, ...others.map((i) => shares[i]));
    for (const i of others) shares[i] = shares[i] - part < DUST ? 0 : shares[i] - part;
    left -= part * others.length;
  }
}

/** Medicine: gives so much of the body back to the player's own team. */
export function cleanBody({ team, shares }, amount) {
  const part = Math.min(amount, FULL - shares[team]);
  takeFromOthers(shares, team, part);
  shares[team] += part;
}

/** One hit. Returns true when it was the one that brought the player into that colour's team. */
export function paintBody(paint, colour, damage) {
  if (colour === paint.team) return false; // a team mate's paint does nothing, it does not heal either
  const { shares } = paint;
  const amount = Math.min(damage, FULL - shares[colour]);
  takeFromOthers(shares, colour, amount);
  shares[colour] += amount;
  if (shares[colour] < FULL - DUST) return false;
  shares.fill(0);
  shares[colour] = FULL;
  paint.team = colour;
  return true;
}
