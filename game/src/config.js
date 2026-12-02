// Every tuning number and colour in one place. The playfield is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below depends
// on the screen size.
//
// Word Cascade: letters rain into an 8x7 grid. Spell words from the tiles; every
// word after the first must start with the last letter of the one before it.
// Clearing a word drops the tiles above it. A fresh row falls on a timer, and if
// the stack reaches the top you lose a life.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The letter grid: 8 columns, 7 rows, resting at the bottom, growing upward. */
export const GRID = { cols: 8, rows: 7, tile: 62, gap: 6, x: 56, y: 132 };
/** The tray under the grid where the word you are building is shown. */
export const TRAY = { x: 56, y: 618, w: 538, h: 64 };
/** The side panel: chain letter, timer, stats and controls. */
export const PANEL = { x: 640, y: 132, w: 584, h: 470 };
/** The reshuffle button inside the side panel (logical coordinates). */
export const RESHUFFLE_BUTTON = { x: PANEL.x + 28, y: PANEL.y + 330, w: PANEL.w - 56, h: 36 };

export const LIVES = 3;
export const RESHUFFLES = 3;

/** A word needs at least this many letters; longer than this is not accepted. */
export const WORD = { min: 3, max: 8 };

/** Every 4 cleared words the level rises and the rows fall faster. */
export const LEVEL = { wordsPerLevel: 4, max: 12 };

/** Seconds between falling rows: 14 at level 1, one less per level, never below 6. */
export const DROP = { start: 14, perLevel: -1, min: 6 };

/** Level-up bonus points. */
export const LEVEL_BONUS = 200;

/** A wild tile (a star) stands for any letter; it appears from the first level. */
export const WILD = { chance: 0.05, fromLevel: 1 };

/** Points for a word: length squared times ten, times the chain multiplier. */
export const SCORE = { perLetterSquared: 10, maxChainMultiplier: 5 };

/**
 * Letter frequencies for fresh tiles, roughly English usage, with extra vowels
 * so words stay findable. Each new row is topped up to at least two vowels.
 */
export const LETTER_BAG =
  'EEEEEEEEEEEAAAAAAAIIIIIIOOOOOONNNNNNRRRRRRTTTTTTLLLLLSSSSSUUUUDDDDGGG' +
  'BBCCMMPPFFHHVVWWYYKJXQZ';
export const VOWELS = 'AEIOU';
export const MIN_VOWELS_PER_ROW = 2;

export const PALETTE = {
  backdrop: '#0d1320',
  sky: '#131b2c',
  panel: '#1a2338',
  panelEdge: '#2a3854',
  tileConsonant: '#33415e',
  tileVowel: '#a67c1a',
  tileWild: '#d9a514',
  tileSelected: '#1f7a4d',
  tileText: '#f2f5f9',
  tileMuted: '#c8d2e0',
  text: '#eef1f5',
  muted: '#93a1b5',
  accent: '#4fc3f7',
  good: '#58d68d',
  bad: '#e5534b',
  gold: '#f2c94c',
  danger: '#e5534b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'word-cascade.best';
