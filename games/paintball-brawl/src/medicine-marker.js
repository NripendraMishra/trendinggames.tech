// Points to the nearest medicine pack when the player needs one: on the pack, or at the picture's edge towards it.
import * as THREE from 'three';
import { FULL } from './body-paint.js';
import { nearestMedicine } from './medicine.js';

const NEEDED_BELOW = 0.7 * FULL; // of the own colour
const HEIGHT = 1.5; // metres over the floor
const EDGE = { x: 0.9, y: 0.66 }; // of half the picture; clear of the bars at the top and the bottom

export function createMedicineMarker() {
  const marker = document.getElementById('medicine');
  const metres = marker.querySelector('span');
  const spot = new THREE.Vector3();

  /** The pack's place in the picture, -1..1 each way; one out of sight sits on the edge. */
  function findPlace({ x, y, z }, camera) {
    spot.set(x, y + HEIGHT, z).applyMatrix4(camera.matrixWorldInverse);
    spot.z = Math.min(spot.z, -camera.near); // one behind the camera keeps its side
    spot.applyMatrix4(camera.projectionMatrix);
    const outside = Math.max(1, Math.abs(spot.x) / EDGE.x, Math.abs(spot.y) / EDGE.y);
    return { x: spot.x / outside, y: spot.y / outside };
  }

  return {
    /** After the picture is drawn, so the camera's matrices are this frame's. */
    show(player, medicines, camera) {
      const { paint } = player;
      const pack = paint.shares[paint.team] < NEEDED_BELOW ? nearestMedicine(medicines, player) : undefined;
      marker.hidden = !pack;
      if (!pack) return;
      const { x, y } = findPlace(pack, camera);
      marker.style.left = `${(x + 1) * 50}%`;
      marker.style.top = `${(1 - y) * 50}%`;
      metres.textContent = `${Math.round(Math.hypot(pack.x - player.x, pack.z - player.z))} m`;
    },
  };
}
