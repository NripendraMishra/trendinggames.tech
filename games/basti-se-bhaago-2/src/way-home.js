// Where the house of the ending stands, and Naina's way to its door from where the car has stopped. Plain logic, no Three.js or DOM.
import { LANE } from './road.js';

const BESIDE_CAR = 1.35; // metres from the car's middle, on the passenger's side
// across, up and in front of the house: the gap in its yard's wall, then the steps of art/props.py's home(), then before the door
const WAY = [[0, 0.05, 5.7], [0.05, 0.05, 3], [0.05, 0.17, 2.55], [0.05, 0.34, 2.2], [0.05, 0.4, 1.85], [0.08, 0.4, 1.05]];
const ROUNDS = 0.5; // metres before a corner at which she begins to turn

/** home: the course's. Returns { x, y, z, heading }: heading is the figure's turn: it faces the road. */
export function placeOfHome(road, { s, side, beyond, turn }) {
  const { x, y, z, heading } = road.at(s, side * (road.halfWidthAt(s) + beyond));
  return { x, y, z, heading: heading - side * (Math.PI / 2 - turn) };
}

/** Returns { length, at(metres) }: at gives { x, y, z, heading }, heading as the car's: the way she goes. */
export function createWayHome(road, home) {
  const house = placeOfHome(road, home);
  const [sin, cos] = [Math.sin(house.heading), Math.cos(house.heading)];
  const { x, y, z } = road.at(home.gate, LANE + home.side * BESIDE_CAR);
  const points = [{ x, y, z }, ...WAY.map(([across, up, front]) => ({ x: house.x + across * cos + front * sin, y: house.y + up, z: house.z - across * sin + front * cos }))];
  const legs = points.slice(1).map((to, i) => ({ from: points[i], to, long: Math.hypot(to.x - points[i].x, to.z - points[i].z) }));
  const length = legs.reduce((sum, { long }) => sum + long, 0);

  function place(metres) {
    let left = Math.min(length, Math.max(0, metres));
    let k = 0;
    while (k < legs.length - 1 && left > legs[k].long) left -= legs[k++].long;
    const { from, to, long } = legs[k];
    const share = Math.min(1, left / long);
    return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, z: from.z + (to.z - from.z) * share };
  }

  function at(metres) {
    const here = Math.min(length, metres); // past the door she still faces the way she came
    const [behind, ahead] = [place(here - ROUNDS), place(here + ROUNDS)];
    return { ...place(here), heading: Math.atan2(behind.x - ahead.x, behind.z - ahead.z) };
  }
  return { length, at };
}
