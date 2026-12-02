// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and game over.
//
// ?seed=N fixes the falling letters. ?shot=start|play|play2|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, GRID, RESHUFFLE_BUTTON, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_LEVEL, EVENT_OVER, findPlayableWord } from './world.js';
import {
  ACTION_BACKSPACE, ACTION_CLEAR, ACTION_CONFIRM,
  ACTION_RESHUFFLE, ACTION_SUBMIT, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

/** The screen the game is on, shared so the test handle below can read it. */
let screen = SCREEN_TITLE;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each word.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Spell a word, then chain the next one off its last letter.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Score ${world.state.score}. Best ${best}.`);
  }

  /** Which grid tile, if any, sits under a logical playfield point. */
  function tileAt(point) {
    const col = Math.floor((point.x - GRID.x) / (GRID.tile + GRID.gap));
    const row = Math.floor((point.y - GRID.y) / (GRID.tile + GRID.gap));
    if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) return null;
    const withinX = point.x - GRID.x - col * (GRID.tile + GRID.gap);
    const withinY = point.y - GRID.y - row * (GRID.tile + GRID.gap);
    if (withinX > GRID.tile || withinY > GRID.tile) return null;
    return { row, col };
  }

  function handleInput() {
    const actions = input.takeActions();
    for (const letter of input.takeLetters()) {
      if (screen === SCREEN_PLAY) world.typeLetter(letter);
    }
    for (const point of input.takeClicks()) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
        continue;
      }
      if (screen !== SCREEN_PLAY) continue;
      const tile = tileAt(point);
      if (tile) world.clickTile(tile.row, tile.col);
      else if (
        point.x >= RESHUFFLE_BUTTON.x && point.x <= RESHUFFLE_BUTTON.x + RESHUFFLE_BUTTON.w &&
        point.y >= RESHUFFLE_BUTTON.y && point.y <= RESHUFFLE_BUTTON.y + RESHUFFLE_BUTTON.h
      ) world.reshuffle();
    }
    // Escape is handled in exactly one place: it clears the word in progress,
    // or pauses when the tray is empty, or resumes from pause. (It is the
    // pause key because P and R are letters first: typing a word that
    // contains them must never pause or reshuffle mid-word.)
    if (actions & ACTION_CLEAR) {
      if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      } else if (screen === SCREEN_PLAY) {
        if (world.state.current.length > 0) world.clearWord();
        else {
          screen = SCREEN_PAUSED;
          announce('Paused.');
        }
      }
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      // Starting with Enter or Space must not also submit an empty word.
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      // Enter or Space resumed: do not also submit the empty tray.
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_SUBMIT) {
      const result = world.submit();
      if (result.ok) announce(`${result.word}. Score ${world.state.score}.`);
    }
    if (actions & ACTION_BACKSPACE) world.backspace();
    if (actions & ACTION_RESHUFFLE) world.reshuffle();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title screen plays itself behind the panel: rows fall, nothing is lost.
      world.state.demo = true;
      world.step(STEP);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    world.state.demo = false;
    const events = world.step(STEP);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_LEVEL) announce(`Level ${world.state.level}. The rows fall faster now.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleInput();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, now);
  }

  // Leaving the tab pauses a running game rather than letting rows fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Word Cascade. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// A handle for automated checks: the world, the screen it is on, and the two
// helpers a playtest needs (a word the grid can spell, and its tiles).
window.__wordfall = {
  world,
  screen: () => screen,
  shotReady: () => window.__shotReady === true,
  playableWord: () => findPlayableWord(world.state.cells, world.state.requiredLetter),
  tilesFor: (word) => {
    const cells = world.state.cells;
    const used = new Set();
    const tiles = [];
    for (const letter of word.toUpperCase()) {
      let found = null;
      let wild = null;
      for (let row = 0; row < cells.length && !found; row += 1) {
        for (let col = 0; col < cells[row].length; col += 1) {
          const tile = cells[row][col];
          if (!tile || used.has(tile.id)) continue;
          if (!tile.wild && tile.letter === letter) { found = { row, col }; break; }
          if (tile.wild && wild === null) wild = { row, col };
        }
      }
      const pick = found ?? wild;
      if (!pick) return [];
      used.add(cells[pick.row][pick.col].id);
      tiles.push(pick);
    }
    return tiles;
  },
};
