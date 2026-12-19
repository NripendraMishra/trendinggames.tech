// Everything that only stands there: the yard, its containers with their pictures, crates and barriers, the flags and the harbour outside.
import * as THREE from 'three';
import { createContainerView } from './container-view.js';
import { createCoverView } from './cover-view.js';
import { createDecorView } from './decor-view.js';
import { createGraffitiView } from './graffiti-view.js';
import { createHarbourView } from './harbour-view.js';
import { createYardView } from './yard-view.js';

export function createSceneryView(arena) {
  const moving = [createYardView(arena), createHarbourView(), createDecorView(arena)];
  const group = new THREE.Group();
  group.add(...moving.map((view) => view.group), createContainerView(arena), createCoverView(arena), createGraffitiView(arena));
  return {
    group,
    step(dt) { for (const view of moving) view.step(dt); },
  };
}
