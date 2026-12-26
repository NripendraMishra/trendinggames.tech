// What the thief has in their hands: the candle in the right one, and a match in the left one while they light it. It is drawn after
// the house and over it, or it would stick in every wall one stands at. All places here are as the eyes see them: x to the right, y up, -z ahead.
import { CylinderGeometry, Group, HemisphereLight, Mesh, MeshStandardMaterial, PerspectiveCamera, PointLight, Scene, SphereGeometry, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { candleBrass, createCandlestick } from './candlestick.js';
import { createFlame, createSmoke } from './flame.js';
import { createFoundView } from './found-view.js';
import { PACE } from './walker.js';

const RIGHT = { place: new Vector3(0.215, -0.255, -0.52), turn: 0.5, dip: 0.12 }; // turn: the forearm comes from the side; dip: from below
const LEFT = { turn: -0.55, dip: 0.3, away: new Vector3(-0.3, -0.42, -0.36), strike: new Vector3(-0.13, -0.045, 0.02) }; // away: out of sight; strike: from the wick
const MATCH = { long: 0.05, thick: 0.0021, points: new Vector3(0.62, 0.5, -0.6).normalize(), fire: 0.55 };
// Shares of the time a match takes (candle.js): it comes up, is struck, goes to the wick, stays there.
const STRIKE = { up: 0.2, struck: 0.27, burns: 0.4, leaves: 0.42, there: 0.8 };
const SWAY = { step: 0.007, turn: 0.055, most: 0.035, soft: 9 }; // the hand comes a little after the eyes
const UPRIGHT = 0.6; // how much of looking up or down the hand makes good
const LIGHT = { hands: 0.075, reach: 2, match: 0.4, from: new Vector3(-0.06, 0.03, 0.12) }; // match: beside the candle's 1. from: the flame, towards the eyes, or wax and hands would be black on the side one sees
const LAST_SECONDS = 40; // then the flame gutters
const DREAD = { flickers: 0.5, leans: 1.1 };
const HIDDEN = 0.5; // metres the candle is taken down in a hiding place
const BELOW = 0.45; // metres: so far down the hand comes from when it reaches for the candle
const AFTER = { match: 0.45, smoke: 3 }; // seconds

const smooth = (from, to, x) => { const t = Math.max(0, Math.min(1, (x - from) / (to - from))); return t * t * (3 - 2 * t); };

/** candle: see candle.js. Returns { fire: { place (from the eyes), strength }, showFound(thing), step(dt, body, dread, hidden, taking), draw(renderer, camera) }. dread: 0 to 1, she is near and the flame feels it.
 * hidden: 0 to 1, how far the thief is in a hiding place. taking: null, or, while the witch gives them the candle, { hand, back: see opening.js, from (where hers is, from the eyes) }. */
export async function createHeldView(candle, letShine, renderer) {
  const { scene: hands } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./models/hands.glb');
  const scene = new Scene();
  const eye = new PerspectiveCamera(60, 1, 0.02, 5); // draw() gives it the view of the real one
  const night = new HemisphereLight(0x33476f, 0x0b0d14, 2.5);
  const near = new PointLight(0xffb26b, LIGHT.hands, LIGHT.reach, 1.6);
  const brass = candleBrass();
  letShine(brass);
  const mirrored = brass.envMapIntensity;
  const stick = createCandlestick(brass);
  const [flame, smoke, matchFire] = [createFlame(), createSmoke(), createFlame()];

  const right = new Group();
  const rightHand = turned(new Group(), RIGHT);
  rightHand.add(hands.getObjectByName('right_hand'), hands.getObjectByName('right_sleeve'));
  right.add(rightHand, stick.group);
  const left = new Group();
  const leftHand = turned(new Group(), LEFT);
  leftHand.add(hands.getObjectByName('left_hand'), hands.getObjectByName('left_sleeve'));
  const match = createMatch();
  left.add(leftHand, match.group);
  const found = createFoundView((thing) => renderer.compileAsync(thing, eye, scene));
  scene.add(right, left, flame.mesh, smoke.mesh, matchFire.mesh, near, night, found.group, found.light);

  const fire = { place: new Vector3(), strength: 1 };
  const [wick, matchTip, wanted] = [new Vector3(), new Vector3(), new Vector3()];
  const lag = { x: 0, y: 0, yaw: null, pitch: 0 };
  let time = 0;
  let burning = 1; // the candle's flame, 0 to 1
  let sinceOut = Infinity; // seconds
  let sinceCaught = Infinity;
  let before = candle.state;

  function step(dt, body, dread = 0, hidden = 0, taking = null) {
    time += dt;
    sinceOut += dt;
    sinceCaught += dt;
    if (candle.state !== before) {
      if (before === 'lit') sinceOut = 0;
      if (before === 'striking') sinceCaught = 0;
      before = candle.state;
    }
    burning += ((candle.isLit ? 1 : 0) - burning) * (1 - Math.exp(-dt * (candle.isLit ? 7 : 22)));
    const aside = moveRight(dt, body);
    right.position.y -= HIDDEN * hidden;
    const isMine = !taking || taking.back > 0;
    if (taking) reachOut(taking, body.pitch);
    right.visible = !taking || taking.hand > 0;
    stick.group.visible = isMine;
    stick.burn(candle.share);
    stick.group.updateWorldMatrix(true, true);
    stick.wick.getWorldPosition(wick);
    wick.y += 0.004;

    const restless = 0.05 + 0.09 * Math.min(1, body.speed / PACE.run) + DREAD.flickers * dread;
    const strength = isMine ? burning * flicker(restless) : 0;
    const lean = Math.max(-1.1, Math.min(1.1, aside)) + (sinceOut < 0.3 ? 1.2 : 0) + DREAD.leans * dread * Math.sin(time * 6.3) * Math.sin(time * 2.7 + 1);
    flame.mesh.position.copy(wick);
    flame.set(time, strength, lean);
    smoke.mesh.position.copy(wick);
    smoke.set(time, sinceOut < AFTER.smoke && !candle.isLit ? smooth(0, 0.25, sinceOut) * (1 - sinceOut / AFTER.smoke) : 0);
    stick.shine(strength);
    stick.ember(candle.isLit ? 1 : Math.exp(-sinceOut * 1.3));
    const matchStrength = moveLeft();

    fire.strength = Math.max(strength, matchStrength * LIGHT.match);
    fire.place.copy(strength > matchStrength * LIGHT.match ? wick : matchTip);
    fire.place.y += 0.025; // the bright part of a flame is above its wick
    found.step(dt, fire.strength);
    near.position.copy(isMine ? fire.place : wick).add(LIGHT.from);
    near.intensity = LIGHT.hands * (isMine ? fire.strength : 1);
    brass.envMapIntensity = mirrored * (0.15 + 0.85 * Math.min(1, fire.strength));
  }

  /** To her candle, which stands upright, and back with it. */
  function reachOut({ hand, back, from }, pitch) {
    right.position.y -= BELOW * (1 - hand) * (1 - back);
    right.position.lerp(from, smooth(0.15, 1, hand) * (1 - back));
    right.rotation.x += -pitch * (1 - UPRIGHT) * (1 - back);
  }

  /** Returns how the flame is blown aside. */
  function moveRight(dt, { yaw, pitch, speed, steps, stride }) {
    if (lag.yaw === null) [lag.yaw, lag.pitch] = [yaw, pitch];
    const soft = 1 - Math.exp(-SWAY.soft * dt);
    lag.yaw += (yaw - lag.yaw) * soft;
    lag.pitch += (pitch - lag.pitch) * soft;
    const limit = (angle) => Math.max(-SWAY.most, Math.min(SWAY.most, angle * SWAY.turn));
    [lag.x, lag.y] = [limit(yaw - lag.yaw), limit(lag.pitch - pitch)];
    const foot = (steps + stride) * Math.PI;
    const pace = Math.min(1, speed / PACE.run);
    right.position.copy(RIGHT.place);
    right.position.x += lag.x + SWAY.step * pace * Math.sin(foot);
    right.position.y += lag.y - SWAY.step * pace * Math.abs(Math.cos(foot)) + 0.0018 * Math.sin(time * 1.5);
    right.rotation.set(-pitch * UPRIGHT, 0, -lag.x * 1.5);
    return -(yaw - lag.yaw) * 3 + 0.25 * pace * Math.sin(foot);
  }

  /** Never quite even; in the last seconds it nearly goes out again and again. */
  function flicker(restless) {
    const wave = 0.5 * Math.sin(time * 9.1) + 0.3 * Math.sin(time * 17.3 + 1) + 0.2 * Math.sin(time * 31.7 + 2);
    const last = 1 - smooth(5, LAST_SECONDS, candle.secondsLeft);
    return 1 - restless * (0.5 - 0.5 * wave) - last * 0.55 * smooth(0.1, 0.9, 0.5 + 0.5 * Math.sin(time * 5.3) * Math.sin(time * 2.1 + 1));
  }

  /** The hand with the match. Returns how strongly the match burns. */
  function moveLeft() {
    const share = candle.state === 'striking' ? candle.striking : 1;
    left.visible = candle.state === 'striking' || sinceCaught < AFTER.match;
    if (!left.visible) {
      matchFire.set(time, 0, 0);
      return 0;
    }
    const leaves = candle.state === 'striking' ? 0 : smooth(0, AFTER.match, sinceCaught);
    const toWick = smooth(STRIKE.leaves, STRIKE.there, share);
    wanted.copy(wick).addScaledVector(MATCH.points, -MATCH.long).addScaledVector(LEFT.strike, 1 - toWick); // its head is at the wick
    wanted.x += 0.03 * smooth(STRIKE.up, STRIKE.struck, share) * (1 - toWick); // the stroke along the box
    left.position.copy(LEFT.away).lerp(wanted, smooth(0, STRIKE.up, share) * (1 - leaves));
    matchTip.copy(left.position).addScaledVector(MATCH.points, MATCH.long);
    const strength = smooth(STRIKE.struck, STRIKE.burns, share) * (1 - smooth(0.1, 0.5, leaves)) * (share < 0.5 ? 1.25 : 1);
    matchFire.mesh.position.copy(matchTip);
    matchFire.set(time + 5, strength * MATCH.fire, -0.4 * leaves);
    match.burn(smooth(STRIKE.struck, 1, share));
    return strength;
  }

  /** After the house, with its camera. */
  function draw(renderer, camera) {
    eye.fov = camera.fov;
    eye.aspect = camera.aspect;
    eye.updateProjectionMatrix();
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(scene, eye);
    renderer.autoClear = true;
  }

  return { scene, fire, showFound: found.show, step, draw };
}

/** A hand comes a little from the side and from below. */
function turned(group, { turn, dip }) {
  group.rotation.set(dip, turn, 0, 'YXZ');
  return group;
}

/** 0 is where the fingers hold it. Returns { group, burn(share) }: it turns black from its head downwards. */
function createMatch() {
  const group = new Group();
  const wood = new MeshStandardMaterial({ color: 0xc8a26a, roughness: 0.9 });
  const coal = new MeshStandardMaterial({ color: 0x120d0a, roughness: 1 });
  const head = new MeshStandardMaterial({ color: 0x9c2618, roughness: 0.8 });
  const burnt = new Mesh(new CylinderGeometry(MATCH.thick / 2 + 0.0001, MATCH.thick / 2 + 0.0001, MATCH.long, 6).translate(0, -MATCH.long / 2, 0), coal);
  burnt.position.y = MATCH.long;
  const tip = new Mesh(new SphereGeometry(MATCH.thick * 0.85, 8, 8).translate(0, MATCH.long, 0), head);
  tip.scale.y = 1.02;
  group.add(new Mesh(new CylinderGeometry(MATCH.thick / 2, MATCH.thick / 2, MATCH.long + 0.012, 6).translate(0, MATCH.long / 2 - 0.006, 0), wood), burnt, tip);
  group.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), MATCH.points);

  function burn(share) {
    burnt.scale.y = Math.max(0.001, share * 0.45);
    head.color.set(share > 0.05 ? 0x120d0a : 0x9c2618);
  }

  return { group, burn };
}
