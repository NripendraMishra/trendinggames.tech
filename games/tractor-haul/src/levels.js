// Levels: a road is a list of pieces, joined smoothly from left to right.
//   ['flat',   length]
//   ['hills',  length, height, wavelength]   smooth hills (whole waves, starts and ends at the same height)
//   ['ramp',   length, rise]                  smooth climb (rise > 0) or descent (rise < 0)
//   ['bumps',  length, height, spacing]       short sharp bumps (stones, roots) that shake the cargo
//   ['dip',    length, depth]                 one valley
//   ['bridge', length, depth]                 a pit with a wobbly plank bridge across it
// pumpkins: how many are loaded. need: fewer than this left = level failed.
// par: seconds for the third star (all pumpkins delivered within par). Checked by `npm run check-levels`.
export const LEVELS = [
  { name: 'First Haul', pumpkins: 4, need: 2, par: 22, road: [['hills', 60, 1, 20], ['bumps', 16, 0.2, 4], ['hills', 30, 1.4, 15], ['flat', 25]] },
  { name: 'Gentle Slopes', pumpkins: 5, need: 3, par: 28, road: [['hills', 144, 2.2, 18], ['flat', 25]] },
  { name: 'Bumpy Lane', pumpkins: 4, need: 2, par: 43, road: [['bumps', 40, 0.18, 4], ['hills', 64, 1.5, 16], ['bumps', 30, 0.22, 3.5], ['flat', 25]] },
  { name: 'Uphill', pumpkins: 5, need: 3, par: 36, road: [['ramp', 60, 6], ['hills', 54, 2.5, 18], ['ramp', 60, -6], ['bumps', 12, 0.2, 4], ['flat', 25]] },
  { name: 'The Ditch', pumpkins: 5, need: 3, par: 28, road: [['hills', 40, 1.2, 20], ['dip', 14, 2.5], ['flat', 15], ['dip', 18, 3.5], ['hills', 60, 1.5, 30], ['flat', 25]] },
  { name: 'Old Bridge', pumpkins: 5, need: 3, par: 18, road: [['flat', 10], ['bridge', 12, 3], ['hills', 54, 2, 18], ['bridge', 16, 4], ['flat', 25]] },
  { name: 'Washboard', pumpkins: 6, need: 3, par: 70, road: [['bumps', 60, 0.2, 3], ['hills', 40, 1.5, 20], ['bumps', 60, 0.25, 3.5], ['flat', 25]] },
  { name: 'Big Hills', pumpkins: 6, need: 4, par: 39, road: [['hills', 208, 4, 26], ['flat', 25]] },
  { name: 'Mountain Pass', pumpkins: 6, need: 4, par: 43, road: [['ramp', 70, 10], ['bumps', 30, 0.22, 3], ['ramp', 70, -10], ['hills', 60, 2, 30], ['flat', 25]] },
  { name: 'Valley Run', pumpkins: 6, need: 4, par: 49, road: [['ramp', 50, -8], ['dip', 16, 3], ['bumps', 30, 0.22, 3], ['ramp', 60, 8], ['hills', 66, 2.5, 22], ['flat', 25]] },
  { name: 'Rickety Bridges', pumpkins: 7, need: 4, par: 29, road: [['hills', 40, 1.5, 20], ['bridge', 14, 4], ['flat', 10], ['bridge', 18, 4], ['hills', 60, 2.5, 30], ['bridge', 20, 5], ['flat', 25]] },
  { name: 'Roller Coaster', pumpkins: 7, need: 4, par: 41, road: [['hills', 224, 5, 32], ['flat', 25]] },
  { name: 'Stony Climb', pumpkins: 7, need: 5, par: 62, road: [['ramp', 60, 9], ['bumps', 40, 0.25, 3], ['ramp', 50, 6], ['bumps', 30, 0.25, 3], ['ramp', 80, -15], ['flat', 25]] },
  { name: 'Double Dip', pumpkins: 7, need: 5, par: 40, road: [['dip', 20, 3], ['flat', 8], ['dip', 20, 3], ['hills', 80, 2.5, 20], ['dip', 24, 3.5], ['flat', 8], ['dip', 16, 2.5], ['flat', 25]] },
  { name: 'Steep Farm', pumpkins: 8, need: 5, par: 61, road: [['hills', 120, 4, 30], ['ramp', 60, 12], ['ramp', 60, -12], ['hills', 60, 3, 24], ['flat', 25]] },
  { name: 'Shaky Ground', pumpkins: 8, need: 5, par: 85, road: [['bumps', 50, 0.18, 3.5], ['hills', 60, 3, 30], ['bridge', 16, 4], ['bumps', 50, 0.2, 3.5], ['dip', 24, 3], ['flat', 25]] },
  { name: 'High Road', pumpkins: 8, need: 5, par: 69, road: [['ramp', 80, 14], ['hills', 88, 3, 22], ['bridge', 20, 5], ['hills', 66, 2.5, 22], ['ramp', 80, -14], ['flat', 25]] },
  { name: 'Wild Hills', pumpkins: 8, need: 6, par: 80, road: [['hills', 90, 4, 30], ['hills', 90, 5, 36], ['bumps', 30, 0.2, 3.5], ['hills', 90, 4, 30], ['flat', 25]] },
  { name: 'Long Haul', pumpkins: 8, need: 6, par: 95, road: [['hills', 80, 3, 32], ['bridge', 16, 4], ['ramp', 60, 8], ['bumps', 40, 0.2, 3.5], ['dip', 20, 3.5], ['ramp', 60, -8], ['hills', 80, 3.5, 30], ['flat', 25]] },
  { name: 'Harvest Home', pumpkins: 8, need: 6, par: 80, road: [['bumps', 30, 0.18, 4], ['hills', 80, 4, 32], ['bridge', 20, 5], ['ramp', 60, 12], ['dip', 28, 3.5], ['ramp', 60, -12], ['bumps', 30, 0.2, 3.5], ['hills', 60, 4, 30], ['flat', 25]] },
];

const START = 10; // flat road the tractor starts on (x < START)
const DX = 0.5;
const smooth = (t) => t * t * (3 - 2 * t);

// Returns the ground polyline and the bridges to build.
export function buildRoad(level) {
  const line = [
    { x: -20, y: 14 },
    { x: -20, y: 0 },
  ];
  const bridges = [];
  let x = -20;
  let y = 0;
  const add = (px, py) => line.push({ x: +px.toFixed(3), y: +py.toFixed(3) });
  const flatTo = (x1) => {
    for (let px = x + DX; px <= x1 + 1e-6; px += DX) add(px, y);
    x = x1;
  };
  flatTo(START);

  for (const [type, len, a = 0, b = 0] of level.road) {
    const x0 = x;
    const y0 = y;
    if (type === 'flat') {
      flatTo(x0 + len);
      continue;
    }
    if (type === 'bridge') {
      // pit with near-vertical walls; the bridge spans x0 .. x0+len at height y0
      add(x0 + 0.3, y0 - a);
      add(x0 + len - 0.3, y0 - a);
      add(x0 + len, y0);
      bridges.push({ x0, x1: x0 + len, y: y0 });
      x = x0 + len;
      continue;
    }
    let f;
    if (type === 'hills') {
      const waves = Math.max(1, Math.round(len / b));
      f = (t) => (a * (1 - Math.cos(2 * Math.PI * waves * t))) / 2;
    } else if (type === 'ramp') f = (t) => a * smooth(t);
    else if (type === 'dip') f = (t) => (-a * (1 - Math.cos(2 * Math.PI * t))) / 2;
    else if (type === 'bumps') {
      const n = Math.max(1, Math.round(len / b));
      const w = 0.9 / (len / n); // bump half-width (0.9 m) as a share of one spacing
      f = (t) => {
        const u = (t * n) % 1; // position within one spacing
        const d = Math.abs(u - 0.5) / w;
        return d < 1 ? a * Math.cos((d * Math.PI) / 2) ** 2 : 0;
      };
    } else throw new Error(`unknown road piece ${type}`);
    const steps = Math.max(1, Math.round(len / (type === 'bumps' ? 0.2 : DX)));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      add(x0 + t * len, y0 + f(t));
    }
    x = x0 + len;
    y = y0 + f(1);
  }
  const finishX = x - 10;
  flatTo(x + 40); // run-out so the tractor can stop after the flag
  add(x, y + 14); // end wall
  return { pts: line, bridges, finishX, endX: x };
}
