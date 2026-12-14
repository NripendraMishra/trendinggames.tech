// The car's headlights (night only): two spotlights at the front of the car, in the car's own space
// (x right, y up, -z forward). Switched by the player: on, the road ahead shows and the animals are set off;
// off, it is near dark.
import * as THREE from 'three';

const BEAM = {
  colour: '#fff2d0', // warm, old bulbs
  intensity: 6, // the light falls off with distance once (decay 1): bright near, gone into the fog
  reach: 45, // metres
  spread: 0.42, // radians: the cone's half angle
  softEdge: 0.5,
};
const LAMPS_X = [-0.6, 0.6];

/** Returns { group, setOn(isOn) }: add group to the car's rig. */
export function createHeadlights() {
  const group = new THREE.Group();
  const lamps = LAMPS_X.map((x) => {
    const lamp = new THREE.SpotLight(BEAM.colour, BEAM.intensity, BEAM.reach, BEAM.spread, BEAM.softEdge, 1);
    lamp.position.set(x, 0.75, -2.0);
    lamp.target.position.set(x * 0.5, 0, -20); // dipped: down onto the road ahead
    group.add(lamp, lamp.target);
    return lamp;
  });
  return {
    group,
    // the intensity, not visible: taking a light out of the scene would rebuild every material's shader
    setOn(isOn) {
      for (const lamp of lamps) lamp.intensity = isOn ? BEAM.intensity : 0;
    },
  };
}
