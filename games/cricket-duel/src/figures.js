// The people on the field: one model, dressed as batter, bowler, fielder or umpire.
import { AnimationMixer, Color, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { picture } from './picture.js';
import { seededRandom } from './random.js';

const HIDDEN = { // parts that do not belong to each role
  batter: ['Cap', 'Hair'],
  fielder: ['Helmet', 'Pad_l', 'Pad_r', 'Gloves', 'Bat'],
  keeper: ['Helmet', 'Bat'],
};
export const TEAMS = {
  blue: { main: '#1746b0', dark: '#0d2c78', trim: '#f4b400', name: 'BLUES' },
  red: { main: '#a81b2b', dark: '#6d0f1c', trim: '#f2f2f2', name: 'REDS' },
  umpire: { main: '#cfe3f5', dark: '#1d222b', trim: '#1d222b', name: '' },
};

/** The shirt, front on the left half and back on the right; 1.6 m from bottom to top (see lay_flat in art/player.py). */
function paintShirt({ main, dark, trim, name }, player) {
  return (ctx, w, h) => {
    const metre = h / 1.6;
    const y = (up) => h - up * metre;
    ctx.fillStyle = main;
    ctx.fillRect(0, 0, w, h);
    for (const middle of [w * 0.25, w * 0.75]) {
      const across = (m) => middle + (m / 0.9) * w * 0.5;
      ctx.fillStyle = dark; // side panels and shoulders
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(across(side * 0.125), y(0.8));
        ctx.quadraticCurveTo(across(side * 0.1), y(1.1), across(side * 0.17), y(1.3));
        ctx.lineTo(across(side * 0.24), y(1.3));
        ctx.lineTo(across(side * 0.24), y(0.8));
        ctx.fill();
        ctx.fillStyle = trim;
        ctx.save();
        ctx.translate(across(side * 0.345), y(1.2));
        ctx.rotate(side * 0.86);
        ctx.fillRect(-0.12 * metre, -0.011 * metre, 0.24 * metre, 0.022 * metre);
        ctx.restore();
        ctx.fillStyle = dark;
      }
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = trim;
    if (!name) return;
    const back = w * 0.75;
    ctx.font = `800 ${0.052 * metre}px system-ui, sans-serif`;
    ctx.fillText(player.name, back, y(1.285), w * 0.2);
    ctx.font = `900 ${0.2 * metre}px system-ui, sans-serif`;
    ctx.fillText(player.number, back, y(1.09));
    ctx.font = `800 ${0.062 * metre}px system-ui, sans-serif`;
    ctx.fillText(name, w * 0.25, y(1.13));
  };
}

function shirtOf(team, player, isFar) {
  const size = isFar ? 256 : 1024; // far away nobody can read it, and each one costs memory
  const map = picture(size, size, paintShirt(TEAMS[team], player));
  map.flipY = false; // as the texture places of a glb expect
  return map;
}

/** All his parts hang on one skeleton, so that it is worked out and sent to the graphics chip once a frame, not once a part. */
function shareSkeleton(model) {
  let shared = null;
  model.traverse((part) => {
    if (!part.isSkinnedMesh) return;
    shared ??= part.skeleton;
    if (part.skeleton.bones.length !== shared.bones.length) throw new Error(`${part.name} has bones of its own`);
    part.bind(shared, part.bindMatrix);
  });
}

/** Creases of cloth as light and dark: long soft folds that hang and pull sideways. */
function paintCreases(ctx, w, h) {
  const random = seededRandom(8);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, w, h);
  ctx.lineCap = 'round';
  ctx.filter = 'blur(5px)';
  for (let i = 0; i < 420; i++) {
    const x = random() * w;
    const y = random() * h;
    const length = 30 + random() * 110;
    const lean = (random() - 0.5) * 1.9;
    ctx.strokeStyle = random() < 0.5 ? `rgb(255 255 255 / ${0.12 + random() * 0.3})` : `rgb(0 0 0 / ${0.12 + random() * 0.3})`;
    ctx.lineWidth = 5 + random() * 11;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + lean * length * 0.7, y + length * 0.4, x + lean * length, y + length);
    ctx.stroke();
  }
  ctx.filter = 'none';
}

let creases;
let patch;

/** The soft dark patch under someone too far away for a true shadow. */
function shadePatch() {
  patch ??= new MeshBasicMaterial({
    map: picture(64, 64, (ctx, w) => {
      const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      g.addColorStop(0, 'rgb(0 0 0 / 0.55)');
      g.addColorStop(1, 'rgb(0 0 0 / 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, w);
    }),
    transparent: true, depthWrite: false,
  });
  const mesh = new Mesh(new PlaneGeometry(1.5, 1.1).rotateX(-Math.PI / 2), patch);
  mesh.position.y = 0.02;
  return mesh;
}

/** What each cloth of a player's kit looks like, by the name of its material. */
function kitOf({ team, player, isFar }) {
  const colours = TEAMS[team];
  return {
    Shirt: { map: shirtOf(team, player, isFar), color: '#ffffff' },
    Trousers: { color: team === 'umpire' ? colours.dark : colours.main },
    Cap: { color: team === 'umpire' ? '#f2f2ee' : colours.dark },
    Helmet: { color: colours.dark },
    Gloves: { color: '#eeeeea' },
  };
}

function dress(model, { team, role, skin, player, isFar }) {
  const paint = kitOf({ team, player, isFar });
  model.traverse((part) => {
    if (!part.isMesh) return;
    part.castShadow = !isFar;
    part.receiveShadow = !isFar;
    part.frustumCulled = false; // his bounds are those of the pose he was built in
    const owner = part.name.split('.')[0] in paint || !part.parent?.isGroup ? part.name : part.parent.name;
    if (HIDDEN[role].some((name) => part.name.startsWith(name) || owner.startsWith(name))) part.visible = false;
    part.material = part.material.clone();
    const { material } = part;
    material.envMapIntensity = 1;
    const look = paint[material.name];
    if (look) {
      material.color.set(look.color);
      material.map = look.map ?? null;
      if (material.name === 'Shirt' || material.name === 'Trousers') {
        creases ??= picture(1024, 1024, paintCreases, { repeat: true });
        material.bumpMap = creases;
        material.bumpScale = 5;
        material.roughness = 0.78;
      }
    } else if (/skin|human|body/i.test(material.name)) {
      material.color.multiply(new Color(skin));
      material.roughness = 0.62;
      material.transparent = false; // the model marks skin as see-through, and then the far side of a face shows through the near one
      material.depthWrite = true;
    }
  });
}

export async function loadFigures(folder) {
  const loader = new GLTFLoader();
  const [close, far] = await Promise.all(['player.glb', 'player-far.glb'].map((file) => loader.loadAsync(folder + file)));
  const clips = Object.fromEntries(close.animations.map((clip) => [clip.name, clip]));

  /** A person at x, z, looking along `facing` (radians, 0 = to the bowler's end). */
  return function make({ x, z, facing = 0, isFar = false, ...look }) {
    const model = clone((isFar ? far : close).scene);
    shareSkeleton(model);
    dress(model, { ...look, isFar });
    if (isFar) model.add(shadePatch());
    model.position.set(x, 0, z);
    model.rotation.y = facing;
    const mixer = new AnimationMixer(model);
    const bone = (name) => model.getObjectByName(name);
    const breathing = ['spine_02', 'spine_03'].map(bone).filter(Boolean).map((part) => ({ part, still: part.quaternion.clone() }));
    const actions = new Map();
    let current = null;
    /** Shows moves as they are at a second, mixed by weight (together 1): { name, second, isLoop, weight }. Past its end a loop
     *  starts again, any other move stays. */
    function mix(layers) {
      for (const action of actions.values()) action.weight = 0;
      for (const { name, second, isLoop = false, weight = 1 } of layers) {
        if (weight <= 0) continue;
        let action = actions.get(name);
        if (!action) {
          action = mixer.clipAction(clips[name]);
          action.play();
          actions.set(name, action);
        }
        const { duration } = clips[name];
        action.weight = weight;
        action.time = isLoop ? ((second % duration) + duration) % duration : Math.min(Math.max(second, 0), duration - 1e-4);
      }
      // the mixer leaves a bone alone while its move stands still, so the last breath has to be taken back here or they add up
      for (const { part, still } of breathing) part.quaternion.copy(still);
      mixer.update(0);
      for (const { part, still } of breathing) still.copy(part.quaternion);
    }
    return {
      model,
      bone,
      mix,
      /** The move that showAt shows from now on. */
      play(name) {
        current = name;
      },
      showAt: (second, isLoop) => mix([{ name: current, second, isLoop }]),
      /** He becomes another player, perhaps of the other team. */
      wear(player, team) {
        const kit = kitOf({ team, player, isFar });
        model.traverse(({ material }) => {
          const cloth = kit[material?.name];
          if (!cloth) return;
          material.color.set(cloth.color);
          if (!cloth.map) return;
          material.map.dispose();
          material.map = cloth.map;
        });
      },
      /** A breath on top of the move, so that nobody stands frozen. */
      breathe(second, amount = 1) {
        bone('spine_02')?.rotateX(Math.sin(second * 1.9) * 0.012 * amount);
        bone('spine_03')?.rotateZ(Math.sin(second * 0.9 + 1) * 0.01 * amount);
      },
      placeOf: (name) => bone(name).getWorldPosition(new Vector3()),
      turnOf: (name) => bone(name).getWorldQuaternion(new Quaternion()),
    };
  };
}
