// Players for the checks: people of every skill who bat and bowl, and one ball played from the picks to the umpire's word.
import { judge, shotPath, whatStopsIt, wrongsOf } from '../src/batting.js';
import { STYLES, makeDelivery, pathOf } from '../src/bowling.js';
import { playField } from '../src/fielding.js';
import { fieldersFor } from '../src/fields.js';
import { readingOf } from '../src/over.js';
import { FEET, SHOTS } from '../src/shots.js';
import { decide } from '../src/umpire.js';

export const release = { x: -0.7, y: 2.2, z: 17.4 };
const DEFENDS = 0.12; // how often a batter only blocks

export const one = (list, random) => list[Math.floor(random() * list.length)];
export const rightFoot = (ball) => (ball.length === 'short' ? 'back' : 'front');

/** skill: seconds his presses are off by; eye: how often his shot suits the ball; footSense: how often he picks the foot on purpose;
 *  loft: how often he goes for the air. */
export const BATTERS = {
  expert: { skill: 0.03, eye: 0.7, footSense: 1, loft: 0.25 },
  average: { skill: 0.075, eye: 0.35, footSense: 0.88, loft: 0.25 },
  beginner: { skill: 0.17, eye: 0.1, footSense: 0.6, loft: 0.25 },
};

/** What a person of this kind does with a ball: { shot, foot, offset }. */
export function batAs({ skill, eye, footSense, loft }, ball, random) {
  const wanted = random() < DEFENDS ? 'Defence' : random() < loft ? 'Loft' : ''; // '' = along the ground
  const mind = SHOTS.filter(({ name }) => (wanted ? name === wanted : name !== 'Defence' && name !== 'Loft'));
  const suits = mind.filter((shot) => !wrongsOf({ shot, foot: rightFoot(ball), ball }).length);
  return {
    shot: random() < eye && suits.length ? one(suits, random) : one(mind, random),
    foot: random() < footSense ? rightFoot(ball) : one(FEET, random),
    offset: (random() + random() + random() - 1.5) * 2 * skill,
  };
}

/** One ball without any drawing. bat(ball) gives { shot, foot, offset }. Returns the same as ball-in-play.js once a ball is over. */
export function playBall({ over, field, innings, picks, meter, bat, random }) {
  const ball = makeDelivery({ picks, meter, reading: readingOf(over, picks), random });
  const path = pathOf(ball, release);
  const { shot, foot, offset } = bat(ball);
  const result = { ...judge({ shot, foot, ball, offset, random }), shot, foot, offset };
  const isHit = result.kind !== 'miss';
  const fate = isHit ? null : whatStopsIt({ path, shot, foot });
  const fielders = fieldersFor(field, STYLES[ball.style]);
  const play = isHit ? playField({ hit: { at: path.timeAt(0.6), path: shotPath({ from: { x: -0.2, y: 0.4, z: 0.6 }, ...result }) }, fielders, random }) : null;
  return { ball, result, isHit, fielders, play, decision: decide({ ball, path, fate, result, play, fielders, isFreeHit: innings.isFreeHit }) };
}
