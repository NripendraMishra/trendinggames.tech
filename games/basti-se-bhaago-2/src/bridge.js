// The old iron bridges, put together from panels (art/props.py): whole, or up to where one has come down.
const PANEL = 10; // metres

/** model: the loaded bridge.glb. stretches: where the panels go. */
export function addBridges(road, model, stretches) {
  const stand = (name, s) => {
    const { x, y, z, heading } = road.at(s);
    const part = model.getObjectByName(name).clone();
    part.position.set(x, y, z);
    part.rotation.set(Math.atan(road.slopeAt(s)), heading, 0, 'YXZ');
    part.traverse((mesh) => (mesh.castShadow = mesh.receiveShadow = true));
    stretches.add(s, part);
  };
  for (const { from, to } of road.bridges) {
    const end = Math.min(to, road.breaksAt);
    for (let s = from; s < end; s += PANEL) stand('BridgePanel', s);
    if (end < to) stand('BridgeBroken', end);
  }
}
