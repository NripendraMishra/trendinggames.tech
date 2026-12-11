// The show around each ball, the same for a solo match and a 2 Player duel: the sounds, the call on screen ("SIX!"),
// the game feel, the scares and the bails flying when bowled. Each mode keeps one stage and feeds it the ball's sim
// events; main.js draws from it.
import { sfx } from './sound.js';
import { ghostVoice } from './ambience.js';
import { createFeel, feelResult, updateFeel } from './feel.js';
import { createScares } from './scares.js';
import { callFor, updateCalls } from './hud.js';

export function createStage() {
  return { feel: createFeel(), scares: createScares(), calls: [], bowledAt: null }; // bowledAt = when the stumps were hit
}

/** Plays what happened in the ball's sim since the last frame. onResult(event) starts the mode's scares. */
export function readBallEvents(stage, innings, time, onResult) {
  for (const event of innings.events) {
    if (event.type === 'runup') {
      sfx.runup();
      ghostVoice(innings.bowling.bowler.id);
    } else if (event.type === 'swing') sfx.swing();
    else if (event.type === 'bounce') sfx.bounce();
    else if (event.type === 'result') {
      sfx.result(event.kind);
      feelResult(stage.feel, event);
      onResult(event);
      stage.calls = [callFor(event)]; // one call at a time: a new ball replaces the last call
      if (event.kind === 'bowled') stage.bowledAt = time;
    }
  }
  innings.events.length = 0;
  if (innings.phase === 'wait') stage.bowledAt = null; // new ball, stumps back up
}

/** Ages the call and the feel. */
export function updateStage(stage, dt) {
  stage.calls = updateCalls(stage.calls, dt);
  updateFeel(stage.feel, dt);
}
