// How far the car can go to each side of the road: up to the rock face, the tunnel's wall, the houses, the parapet or the barrier; and where nothing
// stands, where the ground drops into the gorge. Plain logic, no Three.js.
import { EDGE_BEYOND, HOUSES_BEYOND, hasEdge } from './roadside.js';
import { TUNNEL } from './tunnel-shape.js';

const HALF_THICKNESS = 0.2; // metres: of the parapet and the barrier
const ROCK_HEIGHT = 0.45; // metres: ground that rises this much is a wall to the car
const DROP_DEPTH = -0.5; // metres: ground this far down no longer carries it
const NARROWS = 0.08; // metres for each metre of road
const FARTHEST = 5; // metres beyond the road's edge: the trees begin there

/**
 * isForecourt(s, side): in a town, where no house stands at the road. beyond: metres past the road's edge; side: -1 left, 1 right.
 * isSmooth: where one kind of wall follows another it narrows little by little, so a car that scrapes along does not run into its end.
 */
export function createEdges(road, ground, isForecourt = () => false, isSmooth = false) {
  const places = Array.from({ length: Math.floor(road.end - road.start) + 1 }, (_, i) => {
    const s = road.start + i;
    return { [-1]: findEdge(s, -1), 1: findEdge(s, 1) };
  });

  if (isSmooth) for (const side of [-1, 1]) narrow(places.map((place) => place[side]));

  function findEdge(s, side) {
    const profile = ground.profile(s, side);
    const foot = crossing(profile, (up) => up - ROCK_HEIGHT);
    const rock = foot < ground.roomAt(s, side) ? foot : Infinity; // where another road leaves this one, the way is clear
    const isGuarded = ['parapet', 'barrier', 'bridge'].some((kind) => hasEdge(road, s, side, kind));
    return {
      wall: Math.min(FARTHEST, rock, isGuarded ? EDGE_BEYOND - HALF_THICKNESS : Infinity, road.tunnelDepthAt(s) >= 0 ? TUNNEL.beyond - TUNNEL.rib : Infinity, road.townAt(s) > 0.5 && !isForecourt(s, side) ? HOUSES_BEYOND : Infinity),
      drop: road.bridgeAt(s) > 0 ? Infinity : crossing(profile, (up) => DROP_DEPTH - up), // a bridge has its railing
    };
  }
  const edgeAt = (s, side) => places[Math.min(places.length - 1, Math.max(0, Math.round(s - road.start)))][side];

  return {
    /** Where something solid stops the car. */
    wallAt: (s, side) => edgeAt(s, side).wall,
    /** Where the gorge begins (Infinity: it does not). */
    dropAt: (s, side) => edgeAt(s, side).drop,
  };
}

function narrow(list) {
  for (let i = list.length - 2; i >= 0; i--) list[i].wall = Math.min(list[i].wall, list[i + 1].wall + NARROWS);
}

/** The first distance along the profile at which valueOf(height) rises above zero. */
function crossing(profile, valueOf) {
  for (let i = 1; i < profile.length; i++) {
    const [before, after] = [valueOf(profile[i - 1][1]), valueOf(profile[i][1])];
    if (after >= 0) return profile[i - 1][0] + ((profile[i][0] - profile[i - 1][0]) * -before) / (after - before);
  }
  return Infinity;
}
