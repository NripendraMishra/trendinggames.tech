// How things change in a scene that plays by itself: a track is a list of [second, value]. Between two of them it goes smoothly,
// before the first and after the last it stays.
function valueAt(track, second) {
  const next = track.findIndex(([when]) => when > second);
  if (next <= 0) return track.at(next)[1];
  const [[from, a], [to, b]] = [track[next - 1], track[next]];
  const t = (second - from) / (to - from);
  return a + (b - a) * t * t * (3 - 2 * t);
}

/** tracks: { name: track }. Returns { name: value }. */
export const valuesAt = (tracks, second) => Object.fromEntries(Object.entries(tracks).map(([name, track]) => [name, valueAt(track, second)]));
