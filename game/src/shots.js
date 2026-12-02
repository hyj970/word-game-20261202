// The screenshot scenes behind ?shot=start|play|play2|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (find the longest word the grid can spell and play it),
// so the frame is what a short game really looks like and the same seed always
// gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER, findPlayableWord } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 2;
const PLAY_SECONDS = 34;
const PLAY2_SECONDS = 75;
const END_PLAY_SECONDS = 25;
const END_LIMIT_SECONDS = 900;
/** The autopilot looks for a word this often, in simulated seconds. */
const THINK_EVERY = 0.5;
const SAMPLE = 1 / 30;

/** One autopilot move: play the longest word the grid can spell, if any. */
function autopilot(world) {
  const word = findPlayableWord(world.state.cells, world.state.requiredLetter);
  if (word) world.submitWord(word);
}

function simulate(world, seconds, think) {
  let sinceThink = THINK_EVERY;
  for (let index = 0; index < seconds / STEP; index += 1) {
    if (world.step(STEP) & EVENT_OVER) return true;
    if (think) {
      sinceThink += STEP;
      if (sinceThink >= THINK_EVERY) {
        sinceThink = 0;
        autopilot(world);
      }
    }
  }
  return false;
}

/**
 * Set `world` to the named scene (start, play, play2 or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'play2' && name !== 'end') {
    simulate(world, START_SECONDS, false);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    simulate(world, PLAY_SECONDS, true);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'play2') {
    simulate(world, PLAY2_SECONDS, true);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  simulate(world, END_PLAY_SECONDS, true);
  // Then stop playing: the rows keep falling until the stack buries the game.
  let over = false;
  for (let index = 0; index < END_LIMIT_SECONDS / SAMPLE && !over; index += 1) {
    for (let step = 0; step < SAMPLE / STEP; step += 1) {
      if (world.step(STEP) & EVENT_OVER) {
        over = true;
        break;
      }
    }
  }
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
