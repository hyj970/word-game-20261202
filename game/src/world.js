// The game itself: the letter grid, the word chain, the falling rows, the
// score. No drawing and no input here — the renderer paints `state` and the
// main loop feeds it letters and clicks.
//
// The twist: after the first word, every word must start with the last letter
// of the word before it. A wild tile (a star) stands for any letter. Clearing
// a word drops the tiles above it; a fresh row of letters falls on a timer,
// and when the stack reaches the top of the grid you lose a life.
import {
  DROP, GRID, LIVES, LEVEL, LEVEL_BONUS, LETTER_BAG, MIN_VOWELS_PER_ROW,
  RESHUFFLES, SCORE, VOWELS, WILD, WORD,
} from './config.js';
import { COMMON_WORDS, WORDS } from './words.js';

export const EVENT_OVER = 1;
export const EVENT_DROP = 2;
export const EVENT_LEVEL = 4;

/**
 * The dictionary as lists grouped by length, everyday words first: the
 * autopilot and the word matcher prefer a common word over a dictionary
 * rarity, so the words a game shows are words a person would play.
 */
const WORDS_BY_LENGTH = [];
{
  const seen = new Set();
  for (const word of [...COMMON_WORDS.split(' '), ...WORDS.split(' ')]) {
    if (seen.has(word)) continue;
    seen.add(word);
    const list = (WORDS_BY_LENGTH[word.length] ??= []);
    list.push(word);
  }
}

/** How high the stack stands: the tallest column, in rows. */
function stackHeightOf(cells) {
  let height = 0;
  for (let col = 0; col < GRID.cols; col += 1) {
    let column = 0;
    for (let row = GRID.rows - 1; row >= 0; row -= 1) {
      if (cells[row][col]) column += 1;
      else break;
    }
    if (column > height) height = column;
  }
  return height;
}

/** Drop every column's tiles to the bottom, closing the gaps a cleared word left. */
function applyGravity(cells) {
  for (let col = 0; col < GRID.cols; col += 1) {
    const kept = [];
    for (let row = GRID.rows - 1; row >= 0; row -= 1) {
      if (cells[row][col]) kept.push(cells[row][col]);
    }
    for (let row = 0; row < GRID.rows; row += 1) cells[row][col] = null;
    for (let index = 0; index < kept.length; index += 1) {
      cells[GRID.rows - 1 - index][col] = kept[index];
    }
  }
}

/** Can `word` be spelled from the tiles on the grid (a star stands for any letter)? */
function formable(word, cells) {
  const letters = [];
  let wilds = 0;
  for (let row = 0; row < GRID.rows; row += 1) {
    for (let col = 0; col < GRID.cols; col += 1) {
      const tile = cells[row][col];
      if (tile) {
        if (tile.wild) wilds += 1;
        else letters.push(tile.letter);
      }
    }
  }
  for (const letter of word.toUpperCase()) {
    const index = letters.indexOf(letter);
    if (index !== -1) letters.splice(index, 1);
    else if (wilds > 0) wilds -= 1;
    else return false;
  }
  return true;
}

/**
 * The longest word the grid can spell right now (alphabetically first among
 * the longest), honouring the chain letter when there is one. Null when no
 * word is possible: the autopilot and the hint behind it use this.
 */
export function findPlayableWord(cells, requiredLetter) {
  for (let length = WORD.max; length >= WORD.min; length -= 1) {
    const list = WORDS_BY_LENGTH[length] ?? [];
    for (const word of list) {
      if (requiredLetter && word[0].toUpperCase() !== requiredLetter) continue;
      if (formable(word, cells)) return word;
    }
  }
  return null;
}

export function createWorld(random) {
  const state = {
    cells: [],
    stackHeight: 0,
    score: 0,
    level: 1,
    lives: LIVES,
    chain: 0,
    requiredLetter: null,
    wordsCleared: 0,
    longestWord: '',
    maxChain: 0,
    dropIn: DROP.start,
    dropInterval: DROP.start,
    reshuffles: RESHUFFLES,
    current: [],
    message: '',
    messageTtl: 0,
    popups: [],
    over: false,
    demo: false,
    shake: 0,
    flash: 0,
  };
  let nextId = 1;

  function newTile() {
    const wild = state.level >= WILD.fromLevel && random.next() < WILD.chance;
    return { letter: wild ? '★' : random.pick(LETTER_BAG), wild, id: nextId += 1 };
  }

  /** A fresh row of eight tiles, with at least two vowels so words stay findable. */
  function newRow() {
    const row = [];
    let vowels = 0;
    for (let col = 0; col < GRID.cols; col += 1) {
      const tile = newTile();
      if (!tile.wild && VOWELS.includes(tile.letter)) vowels += 1;
      row.push(tile);
    }
    while (vowels < MIN_VOWELS_PER_ROW) {
      const col = random.int(GRID.cols);
      const tile = row[col];
      if (tile.wild || VOWELS.includes(tile.letter)) continue;
      tile.letter = random.pick(VOWELS);
      vowels += 1;
    }
    if (state.requiredLetter) {
      // The chain letter always rides in with the new row, so the game can
      // never stall waiting for a letter the grid does not hold.
      let guard = 0;
      while (guard < 50) {
        guard += 1;
        const col = random.int(GRID.cols);
        const tile = row[col];
        if (tile.wild || VOWELS.includes(tile.letter)) continue;
        tile.letter = state.requiredLetter;
        break;
      }
    }
    return row;
  }

  /** The stack is full: lose a life and vent the top two rows so play goes on. */
  function overflow() {
    state.flash = 0.6;
    state.current = [];
    if (!state.demo) {
      state.lives -= 1;
      state.message = state.lives > 0 ? 'Overflow! A life lost.' : 'The letters buried you.';
      state.messageTtl = 2.5;
    }
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) state.cells[row][col] = null;
    }
    applyGravity(state.cells);
    state.stackHeight = stackHeightOf(state.cells);
    if (!state.demo && state.lives <= 0) {
      state.over = true;
      return EVENT_OVER;
    }
    return 0;
  }

  /** Drop one fresh row onto the stack, or overflow when there is no room. */
  function addRow() {
    if (state.stackHeight >= GRID.rows) return overflow();
    const target = GRID.rows - state.stackHeight - 1;
    const row = newRow();
    for (let col = 0; col < GRID.cols; col += 1) state.cells[target][col] = row[col];
    state.stackHeight += 1;
    return EVENT_DROP;
  }

  function reset() {
    state.cells = [];
    for (let row = 0; row < GRID.rows; row += 1) {
      state.cells.push(new Array(GRID.cols).fill(null));
    }
    state.stackHeight = 0;
    state.score = 0;
    state.level = 1;
    state.lives = LIVES;
    state.chain = 0;
    state.requiredLetter = null;
    state.wordsCleared = 0;
    state.longestWord = '';
    state.maxChain = 0;
    state.dropInterval = DROP.start;
    state.dropIn = DROP.start;
    state.reshuffles = RESHUFFLES;
    state.current = [];
    state.message = '';
    state.messageTtl = 0;
    state.popups = [];
    state.over = false;
    state.demo = false;
    state.shake = 0;
    state.flash = 0;
    for (let index = 0; index < 3; index += 1) addRow();
    state.dropIn = DROP.start;
  }

  /** Advance the timers; a row falls when the countdown reaches zero. */
  function step(dt) {
    if (state.over) return 0;
    let events = 0;
    if (state.messageTtl > 0) state.messageTtl -= dt;
    if (state.shake > 0) state.shake -= dt;
    if (state.flash > 0) state.flash -= dt;
    for (let index = state.popups.length - 1; index >= 0; index -= 1) {
      state.popups[index].ttl -= dt;
      if (state.popups[index].ttl <= 0) state.popups.splice(index, 1);
    }
    state.dropIn -= dt;
    if (state.dropIn <= 0) {
      events |= addRow();
      state.dropIn = state.dropInterval;
    }
    return events;
  }

  /** The tiles already used by the word being built, by id. */
  function usedIds() {
    const ids = new Set();
    for (const entry of state.current) ids.add(entry.tileId);
    return ids;
  }

  /** Type one letter: take a matching tile, or a star when no tile matches. */
  function typeLetter(raw) {
    if (state.over || state.current.length >= WORD.max) return false;
    const letter = raw.toUpperCase();
    const used = usedIds();
    let wild = null;
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const tile = state.cells[row][col];
        if (!tile || used.has(tile.id)) continue;
        if (!tile.wild && tile.letter === letter) {
          state.current.push({ letter, wild: false, row, col, tileId: tile.id });
          return true;
        }
        if (tile.wild && wild === null) wild = { row, col, tileId: tile.id };
      }
    }
    if (wild) {
      state.current.push({ letter, wild: true, row: wild.row, col: wild.col, tileId: wild.tileId });
      return true;
    }
    state.shake = 0.15;
    return false;
  }

  /** Click a tile: add it to the word, or take back the last letter if it is that tile. */
  function clickTile(row, col) {
    if (state.over) return false;
    const tile = state.cells[row]?.[col];
    if (!tile) return false;
    const last = state.current[state.current.length - 1];
    if (last && last.tileId === tile.id) {
      state.current.pop();
      return true;
    }
    if (state.current.some((entry) => entry.tileId === tile.id)) return false;
    if (state.current.length >= WORD.max) return false;
    state.current.push({ letter: tile.wild ? '★' : tile.letter, wild: tile.wild, row, col, tileId: tile.id });
    return true;
  }

  function backspace() {
    state.current.pop();
  }

  function clearWord() {
    state.current = [];
  }

  /** The first dictionary word matching the built pattern (stars match any letter). */
  function matchWord(pattern) {
    const list = WORDS_BY_LENGTH[pattern.length] ?? [];
    outer: for (const word of list) {
      for (let index = 0; index < pattern.length; index += 1) {
        if (pattern[index] !== '★' && pattern[index].toLowerCase() !== word[index]) continue outer;
      }
      return word;
    }
    return null;
  }

  /** The chain letter must always be playable: if no tile holds it (and no wild), flip a tile into it. */
  function ensureChainLetter() {
    if (!state.requiredLetter) return;
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const tile = state.cells[row][col];
        if (tile && (tile.wild || tile.letter === state.requiredLetter)) return;
      }
    }
    const candidates = [];
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const tile = state.cells[row][col];
        if (tile && !tile.wild && !VOWELS.includes(tile.letter)) candidates.push(tile);
      }
    }
    if (candidates.length > 0) random.pick(candidates).letter = state.requiredLetter;
  }

  /** Submit the word being built. Returns what happened, for the feedback line. */
  function submit() {
    if (state.over) return { ok: false, reason: 'over' };
    if (state.current.length < WORD.min) {
      state.shake = 0.2;
      state.message = `Too short — words need ${WORD.min} letters or more.`;
      state.messageTtl = 2;
      return { ok: false, reason: 'short' };
    }
    const pattern = state.current.map((entry) => (entry.wild ? '★' : entry.letter)).join('');
    const word = matchWord(pattern);
    if (word === null) {
      state.shake = 0.2;
      state.message = `"${pattern}" is not in the dictionary.`;
      state.messageTtl = 2;
      return { ok: false, reason: 'notword' };
    }
    if (state.requiredLetter && word[0].toUpperCase() !== state.requiredLetter) {
      state.shake = 0.2;
      state.message = `Chain broken — the next word must start with ${state.requiredLetter}.`;
      state.messageTtl = 2.5;
      return { ok: false, reason: 'chain' };
    }
    const chain = state.chain + 1;
    const multiplier = Math.min(chain, SCORE.maxChainMultiplier);
    const points = word.length * word.length * SCORE.perLetterSquared * multiplier;
    for (const entry of state.current) state.cells[entry.row][entry.col] = null;
    state.current = [];
    applyGravity(state.cells);
    state.stackHeight = stackHeightOf(state.cells);
    state.score += points;
    state.chain = chain;
    state.maxChain = Math.max(state.maxChain, chain);
    state.wordsCleared += 1;
    if (word.length > state.longestWord.length) state.longestWord = word;
    state.requiredLetter = word[word.length - 1].toUpperCase();
    ensureChainLetter();
    state.message = `${word.toUpperCase()}! +${points}${multiplier > 1 ? ` (chain x${multiplier})` : ''}`;
    state.messageTtl = 2.5;
    state.popups.push({
      x: GRID.x + (GRID.cols * (GRID.tile + GRID.gap) - GRID.gap) / 2,
      y: GRID.y + 90,
      text: `+${points}`,
      ttl: 1.1,
      total: 1.1,
    });
    let events = 0;
    if (state.wordsCleared % LEVEL.wordsPerLevel === 0 && state.level < LEVEL.max) {
      state.level += 1;
      state.dropInterval = Math.max(DROP.min, DROP.start + DROP.perLevel * (state.level - 1));
      state.score += LEVEL_BONUS;
      state.message += `  Level ${state.level}! +${LEVEL_BONUS}`;
      events |= EVENT_LEVEL;
    }
    return { ok: true, word, points, events };
  }

  /** Spell `word` from the grid and submit it (the autopilot and tests use this). */
  function submitWord(word) {
    if (state.over) return { ok: false, reason: 'over' };
    const used = usedIds();
    const entries = [];
    for (const letter of word.toUpperCase()) {
      let found = null;
      let wild = null;
      for (let row = 0; row < GRID.rows && !found; row += 1) {
        for (let col = 0; col < GRID.cols; col += 1) {
          const tile = state.cells[row][col];
          if (!tile || used.has(tile.id)) continue;
          if (!tile.wild && tile.letter === letter) { found = { row, col, tileId: tile.id }; break; }
          if (tile.wild && wild === null) wild = { row, col, tileId: tile.id };
        }
      }
      const pick = found ?? wild;
      if (!pick) return { ok: false, reason: 'no-tiles' };
      used.add(pick.tileId);
      entries.push({ letter, wild: pick === wild && !found, row: pick.row, col: pick.col, tileId: pick.tileId });
    }
    state.current = entries;
    return submit();
  }

  /** Swap every tile for fresh letters (3 a game): the way out of a dead grid. */
  function reshuffle() {
    if (state.over || state.reshuffles <= 0) return false;
    state.reshuffles -= 1;
    state.current = [];
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        if (state.cells[row][col]) state.cells[row][col] = newTile();
      }
    }
    // A reshuffled grid still needs vowels to play with.
    let vowels = 0;
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const tile = state.cells[row][col];
        if (tile && !tile.wild && VOWELS.includes(tile.letter)) vowels += 1;
      }
    }
    let guard = 0;
    while (vowels < MIN_VOWELS_PER_ROW && guard < 200) {
      guard += 1;
      const row = random.int(GRID.rows);
      const col = random.int(GRID.cols);
      const tile = state.cells[row][col];
      if (!tile || tile.wild || VOWELS.includes(tile.letter)) continue;
      tile.letter = random.pick(VOWELS);
      vowels += 1;
    }
    state.message = `Reshuffled — ${state.reshuffles} left.`;
    state.messageTtl = 2;
    ensureChainLetter();
    return true;
  }

  reset();

  return {
    state,
    reset,
    step,
    typeLetter,
    clickTile,
    backspace,
    clearWord,
    submit,
    submitWord,
    reshuffle,
  };
}
