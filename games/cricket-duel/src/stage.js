// Everything that is seen: the ground, the people, the light and the cameras. It is told what to show and knows no rules.
import { ACESFilmicToneMapping, PCFShadowMap, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { makeAim } from './aim.js';
import { makeBall } from './ball-view.js';
import { makeBatter } from './batter.js';
import { makeBowler } from './bowler.js';
import { makeCamera } from './cameras.js';
import { FAR_CREASE, FAR_STUMPS, NEAR_STUMPS } from './field.js';
import { makeFielders } from './fielders.js';
import { loadFigures } from './figures.js';
import { makeGround } from './ground.js';
import { makeLight } from './light.js';
import { SQUADS } from './players.js';
import { makeRing } from './ring.js';
import { createSharpness } from './sharpness.js';
import { makeStands } from './stands.js';
import { makeWicket } from './wicket.js';

const SKINS = ['#d8a884', '#a87452', '#8a5a3e'];
// how much is drawn; sharpness: see sharpness.js. A phone starts low and works its way up.
const QUALITY = {
  computer: { shadowPixels: 2048, sharpness: { start: 1, least: 0.6 } },
  phone: { shadowPixels: 1024, sharpness: { start: 0.6, least: 0.45 } },
};
const REPLAY_SHOWS = 0.12; // seconds before the ball is on the pads that the replay of a leg before stops at

export async function makeStage(canvas, { isPhone }) {
  const quality = isPhone ? QUALITY.phone : QUALITY.computer;
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const eye = new PerspectiveCamera(31, 1, 0.1, 900);
  const camera = makeCamera(eye);
  const setLight = makeLight(scene, renderer, quality.shadowPixels);
  const stands = makeStands();
  const wicket = makeWicket();
  wicket.group.position.z = NEAR_STUMPS;
  const farWicket = makeWicket();
  farWicket.group.position.z = FAR_STUMPS;
  const ring = makeRing();
  const aim = makeAim();
  const ball = makeBall();
  scene.add(makeGround(), stands.group, wicket.group, farWicket.group, ring.group, aim.group, ball);

  const make = await loadFigures('./models/');
  const toBatter = Math.PI;
  const batters = [['#d8a884', 0], ['#a87452', 1]].map(([skin, i]) => makeBatter(make({ x: 0, z: 0, team: 'blue', role: 'batter', skin, player: SQUADS.blue[i] })));
  const inKit = [0, 1]; // which batter of the list each of the two is
  let battingTeam = 'blue';
  let [facing, watching] = batters;
  const bowlerFigure = make({ x: 0, z: 0, team: 'red', role: 'fielder', skin: '#b98260', player: SQUADS.red[10] });
  const bowler = makeBowler(bowlerFigure);
  const nine = SQUADS.red.slice(0, 9).map((player, i) => make({ x: 0, z: 0, isFar: true, team: 'red', role: 'fielder', skin: SKINS[i % 3], player }));
  const keeper = make({ x: 0, z: 0, team: 'red', role: 'keeper', skin: SKINS[0], player: SQUADS.red[9] });
  const eleven = [...nine, keeper, bowlerFigure];
  const fielders = makeFielders(eleven, bowler);
  const umpire = make({ x: 0.1, z: FAR_STUMPS + 1.6, facing: toBatter, isFar: true, team: 'umpire', role: 'fielder', skin: '#b98260', player: {} });
  const legUmpire = make({ x: 26, z: -4, facing: -Math.PI / 2, isFar: true, team: 'umpire', role: 'fielder', skin: '#d8a884', player: {} });
  for (const one of [umpire, legUmpire]) one.play('Stand');
  scene.add(...[...batters.map((b) => b.figure), bowlerFigure, ...nine, keeper, umpire, legUmpire].map((one) => one.model));

  const sharpness = createSharpness(renderer, { ...quality.sharpness, onStruggle: () => { renderer.shadowMap.enabled = false; } });
  function resize() {
    const { innerWidth: w, innerHeight: h } = window;
    renderer.setSize(w, h, false);
    eye.aspect = w / h;
  }
  addEventListener('resize', resize);
  resize();

  /** Draws nothing yet, puts everything in its place. clock: seconds since the page began; inPlay: the ball, or null between two
   *  balls, then standing: where the fielders wait; isReplay: the ball stands still where it met the pads. */
  function show({ inPlay, since, clock, hasRing, standing, isReplay }, seconds) {
    const second = isReplay ? inPlay.playsAt - REPLAY_SHOWS : since;
    const play = inPlay?.play;
    const t = play ? second - inPlay.playsAt : -1;
    const runs = play && inPlay.isHit ? play.runsAt(Math.max(0, t)) : 0;
    const running = { runs, isRunning: runs > 0 && play.runsAt(t + 0.02) > runs, seconds };
    facing.showFacing(second, clock, running);
    watching.showWatching(clock, running);
    umpire.showAt(clock, true);
    legUmpire.showAt(clock + 1.3, true);
    let place = inPlay && second >= 0 ? inPlay.at(second) : null;
    if (inPlay) fielders.showAll({ inPlay, since: second, clock, seconds, ball: place ?? { x: 0, z: 0 } });
    else {
      bowler.waitAtMark();
      fielders.wait(standing, clock);
    }
    const fate = inPlay?.fate;
    const isBowled = fate?.kind === 'bowled' && second > fate.at;
    wicket.showAt(isBowled ? second - fate.at : null, fate?.place.x);
    if (hasRing && second > 0 && second < inPlay.perfectAt + 0.12 && !inPlay.result) ring.show(inPlay.path.bounce, inPlay.perfectAt - second);
    else ring.hide();
    const hand = place ? null : bowler.hand();
    place = ball.show((at) => hand ?? (play && at > inPlay.playsAt ? fielders.inHands(play, at - inPlay.playsAt, inPlay.at(at)) : inPlay.at(at)), second, Math.max(0, second), eye);
    return {
      ball: place, batter: facing.figure.placeOf('pelvis'), bowler: bowlerFigure.placeOf('pelvis'),
      sinceHit: inPlay?.isHit ? t : -1, // the camera follows only a ball that is hit
      sinceThrow: play?.throws ? t - play.throws.at : -1,
      isBehind: Boolean(inPlay?.isHit) && Math.abs(inPlay.result.angle) > 100,
      isStraight: Boolean(inPlay?.isHit) && inPlay.result.speed > 8 && Math.abs(inPlay.result.angle) < 50,
    };
  }

  return {
    bowler, aim, renderer, scene, eye, camera,
    get batter() { return facing; },
    /** Which team bats, 'blue' or 'red'; the other one is in the field. */
    setTeams(batting) {
      if (batting === battingTeam) return;
      battingTeam = batting;
      const other = batting === 'blue' ? 'red' : 'blue';
      batters.forEach(({ figure }, slot) => figure.wear(SQUADS[batting][inKit[slot]], batting));
      eleven.forEach((figure, i) => figure.wear(SQUADS[other][i], other));
    },
    /** ids: which batters of the side are in, the one who faces the ball first. */
    setBatters([first, second]) {
      for (const [slot, id] of inKit.entries()) {
        if (id === first || id === second) continue;
        inKit[slot] = [first, second].find((one) => !inKit.includes(one));
        batters[slot].figure.wear(SQUADS[battingTeam][inKit[slot]], battingTeam);
      }
      [facing, watching] = inKit[0] === first ? batters : [batters[1], batters[0]];
    },
    /** Everyone takes his place for a ball. */
    ready(rests) {
      facing.ready(0, rests);
      watching.watch();
      fielders.reset();
    },
    get height() { return renderer.domElement.height; },
    setLight(name) {
      setLight(name);
      stands.setLit(name === 'night');
    },
    /** options: see cameras.js. */
    useCamera(name, options) {
      camera.use(name, options);
      umpire.model.visible = !['bowling', 'aim', 'replay'].includes(name); // from the bowler's end he would stand in the way
    },
    /** passed: seconds for the cameras to follow in. */
    draw(state, passed) {
      stands.update(state.clock);
      camera.update(show(state, passed), passed, state.clock);
      renderer.render(scene, eye);
    },
    /** After a slow picture the next ones are drawn a little less sharp. */
    keepUp: (seconds) => sharpness.step(seconds),
  };
}
