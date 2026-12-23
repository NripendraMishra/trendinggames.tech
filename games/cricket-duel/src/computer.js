// The computer in a room: it takes its turns there like a person. What it picks is in rival.js. No drawing here.
import { battingSide, inningsOf } from './match.js';
import { pickBall, pickOver, pickShot, remember } from './rival.js';
import { SHOTS } from './shots.js';

/** me: its number in the room; act(message): as a page would send it. Call think again and again. */
export function makeComputer({ me, level, random, room, act }) {
  let seen = []; // what it remembers of this innings
  let inningsSeen = 0;
  let last = null;
  let answered = 0;

  return {
    think() {
      if (room.phase === 'done') {
        if (!room.wants[me]) act(['again']);
        return;
      }
      if (room.phase === 'toss') {
        if (room.chooser === me) act(['toss', random() < 0.5 ? 'bat' : 'bowl']);
        return;
      }
      const { match, over, field, lastStyle } = room;
      if (room.lastBall && room.lastBall !== last) {
        last = room.lastBall;
        seen = remember(seen, last);
      }
      if (match.innings.length !== inningsSeen) {
        inningsSeen = match.innings.length;
        seen = [];
      }
      const isBatting = battingSide(match) === me;
      if (room.phase === 'over' && !isBatting) {
        const { style, field: picked } = pickOver({ level, last: lastStyle, seen, random });
        act(['over', style, picked]);
      } else if (room.phase === 'aim' && !isBatting && !room.pick) {
        const { picks: { line, length, move, speed }, meter } = pickBall({ level, over, seen, random });
        act(['ball', line, length, move, speed, meter]);
      } else if (room.phase === 'ball' && isBatting && answered !== room.no) {
        answered = room.no;
        const { inPlay, overBefore } = room.ball;
        const { shot, offset, footFor } = pickShot({ level, over: overBefore, field, innings: inningsOf(match), seen, random }); // before it looks at the ball
        act(['swing', room.no, [SHOTS.indexOf(shot), footFor(inPlay.ball.length), inPlay.perfectAt + offset], true]);
      }
    },
  };
}
