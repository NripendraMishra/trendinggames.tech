// What stands in the room of the daughter. What the fields mean stands in hall.js.
export const CHILDS_ROOM = [
  { prop: 'child/day_bed', x: -1.9, z: 0.75, turn: 90, hides: 'underBed' },
  { prop: 'child/nightstand', x: -2.07, z: -0.55, turn: 90 },
  { prop: 'bedroom/lantern', x: -2.07, y: 0.616, z: -0.55, turn: 60, size: 1.2 },
  { prop: 'child/drawings', x: -2.33, y: 1.68, z: 0.75, turn: 90 },
  { prop: 'child/rocking_horse', x: 1.0, z: 1.4, turn: -135 },
  { prop: 'child/doll_house', x: 2.12, z: 0.1, turn: -90 },
  { prop: 'child/doll_bed', x: 2.1, z: -1.0, turn: 0 },
  { prop: 'child/blocks', x: 0.95, z: -0.25, turn: 25, isLow: true },
  { prop: 'study/side_bookcase', x: -1.45, z: -2.2 },
  { prop: 'bedroom/elephant', x: 2.15, y: 0.96, z: 0.35, turn: -60, size: 1.7 },
  { prop: 'kitchen/stool', x: 2.05, z: 1.95, turn: 20, size: 0.8 },
  ...['english', 'hinglish', 'spanish'].map((language) => ({ prop: `writing/${language}`, language, x: 2.35, y: 1.42, z: -1.0, turn: -90, size: 1.05 })), // see writing-view.js
  { prop: 'bedroom/cat', x: -2.05, z: 2.1, turn: 140 },
];
