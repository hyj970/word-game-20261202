// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Flat colours, rounded tiles, canvas text for the
// HUD and the panels.
import { FIELD, FONT, GRID, LIVES, PANEL, PALETTE, RESHUFFLE_BUTTON, RESHUFFLES, TRAY } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const GRID_W = GRID.cols * (GRID.tile + GRID.gap) - GRID.gap;
const GRID_H = GRID.rows * (GRID.tile + GRID.gap) - GRID.gap;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const levelLabel = cachedLabel('LEVEL ');
  const finalLabel = cachedLabel('SCORE ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function font(size, bold) {
    const key = `${bold ? 'b' : ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, bold, baseline) {
    context.font = font(size, bold);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.textBaseline = baseline ?? 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, radius) {
    context.beginPath();
    if (typeof context.roundRect === 'function') context.roundRect(x, y, w, h, radius);
    else context.rect(x, y, w, h);
  }

  function tileXY(row, col) {
    return {
      x: GRID.x + col * (GRID.tile + GRID.gap),
      y: GRID.y + row * (GRID.tile + GRID.gap),
    };
  }

  function drawTile(tile, row, col, selected, lift) {
    const { x, y } = tileXY(row, col);
    const top = y - (lift ? 5 : 0);
    context.fillStyle = selected
      ? PALETTE.tileSelected
      : tile.wild
        ? PALETTE.tileWild
        : 'AEIOU'.includes(tile.letter)
          ? PALETTE.tileVowel
          : PALETTE.tileConsonant;
    roundRect(x, top, GRID.tile, GRID.tile, 10);
    context.fill();
    if (selected) {
      context.strokeStyle = PALETTE.good;
      context.lineWidth = 3;
      roundRect(x + 1.5, top + 1.5, GRID.tile - 3, GRID.tile - 3, 9);
      context.stroke();
    }
    text(tile.letter, x + GRID.tile / 2, top + GRID.tile / 2 + 1, tile.wild ? 34 : 30, PALETTE.tileText, 'center', true, 'middle');
  }

  function drawGrid(state, now) {
    const danger = state.stackHeight >= GRID.rows - 1 && !state.over;
    roundRect(GRID.x - 10, GRID.y - 10, GRID_W + 20, GRID_H + 20, 14);
    context.fillStyle = PALETTE.sky;
    context.fill();
    if (danger) {
      const blink = Math.floor(now / 350) % 2 === 0;
      context.strokeStyle = blink ? PALETTE.danger : '#7a2b26';
      context.lineWidth = 4;
      roundRect(GRID.x - 10, GRID.y - 10, GRID_W + 20, GRID_H + 20, 14);
      context.stroke();
      text('STACK CRITICAL', GRID.x + GRID_W / 2, GRID.y - 18, 20, PALETTE.danger, 'center', true);
    }
    // The danger line: the top row the stack must never reach.
    const selected = new Set(state.current.map((entry) => entry.tileId));
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const tile = state.cells[row][col];
        if (tile) drawTile(tile, row, col, selected.has(tile.id), selected.has(tile.id));
      }
    }
    if (state.flash > 0) {
      context.fillStyle = `rgba(229, 83, 75, ${(state.flash * 0.25).toFixed(3)})`;
      roundRect(GRID.x - 10, GRID.y - 10, GRID_W + 20, GRID_H + 20, 14);
      context.fill();
    }
  }

  function drawTray(state, now) {
    const shakeX = state.shake > 0 ? Math.sin(now / 18) * 6 * state.shake : 0;
    roundRect(TRAY.x, TRAY.y, TRAY.w, TRAY.h, 12);
    context.fillStyle = PALETTE.panel;
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    roundRect(TRAY.x, TRAY.y, TRAY.w, TRAY.h, 12);
    context.stroke();
    if (state.current.length === 0) {
      text('Type letters or click tiles — ENTER plays the word', TRAY.x + TRAY.w / 2 + shakeX, TRAY.y + TRAY.h / 2 + 1, 20, PALETTE.muted, 'center', false, 'middle');
      return;
    }
    const size = 34;
    const total = state.current.length * (size + 8) - 8;
    let x = TRAY.x + (TRAY.w - total) / 2 + shakeX;
    for (const entry of state.current) {
      roundRect(x, TRAY.y + (TRAY.h - size) / 2, size, size, 8);
      context.fillStyle = entry.wild ? PALETTE.tileWild : PALETTE.tileSelected;
      context.fill();
      text(entry.letter, x + size / 2, TRAY.y + TRAY.h / 2 + 1, 22, PALETTE.tileText, 'center', true, 'middle');
      x += size + 8;
    }
  }

  function drawTopBar(state, best) {
    text('WORD CASCADE', 56, 42, 30, PALETTE.text, 'left', true);
    text('chain words before the letters bury you', 56, 72, 16, PALETTE.muted, 'left');
    text(scoreLabel(state.score), 640, 40, 26, PALETTE.text, 'left', true);
    text(bestLabel(best), 860, 40, 26, PALETTE.muted, 'left', true);
    text(levelLabel(state.level), 1060, 40, 26, PALETTE.text, 'left', true);
    let hearts = '';
    for (let index = 0; index < LIVES; index += 1) hearts += index < state.lives ? '♥' : '♡';
    text(hearts, 1224, 40, 26, state.lives === 1 ? PALETTE.bad : PALETTE.good, 'right', true);
    text('LIVES', 1224, 72, 14, PALETTE.muted, 'right');
  }

  function drawSidePanel(state) {
    roundRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 14);
    context.fillStyle = PALETTE.panel;
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    roundRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 14);
    context.stroke();

    const x = PANEL.x + 28;
    const right = PANEL.x + PANEL.w - 28;
    text('NEXT WORD MUST START WITH', x, PANEL.y + 42, 18, PALETTE.muted, 'left', true);
    if (state.requiredLetter) {
      text(state.requiredLetter, x, PANEL.y + 118, 72, PALETTE.gold, 'left', true);
      text(`chain x${Math.min(state.chain + 1, 5)} — keep it going`, x + 96, PANEL.y + 110, 20, PALETTE.text, 'left');
    } else {
      text('ANY', x, PANEL.y + 118, 72, PALETTE.good, 'left', true);
      text('first word is free', x + 150, PANEL.y + 110, 20, PALETTE.text, 'left');
    }
    context.strokeStyle = PALETTE.panelEdge;
    context.beginPath();
    context.moveTo(x, PANEL.y + 150);
    context.lineTo(right, PANEL.y + 150);
    context.stroke();

    const seconds = Math.max(0, Math.ceil(state.dropIn));
    text(`NEXT ROW IN ${seconds}s`, x, PANEL.y + 186, 20, PALETTE.text, 'left', true);
    const barW = PANEL.w - 56;
    roundRect(x, PANEL.y + 198, barW, 12, 6);
    context.fillStyle = '#0d1320';
    context.fill();
    const fraction = Math.max(0, Math.min(1, state.dropIn / state.dropInterval));
    roundRect(x, PANEL.y + 198, barW * fraction, 12, 6);
    context.fillStyle = fraction < 0.3 ? PALETTE.bad : PALETTE.accent;
    context.fill();

    text(`Words cleared   ${state.wordsCleared}`, x, PANEL.y + 246, 20, PALETTE.text, 'left');
    text(`Longest word   ${state.longestWord ? state.longestWord.toUpperCase() : '—'}`, x, PANEL.y + 280, 20, PALETTE.text, 'left');
    text(`Best chain   x${state.maxChain}`, x, PANEL.y + 314, 20, PALETTE.text, 'left');
    // The reshuffle button: a real button, clickable with an empty word tray.
    roundRect(RESHUFFLE_BUTTON.x, RESHUFFLE_BUTTON.y, RESHUFFLE_BUTTON.w, RESHUFFLE_BUTTON.h, 9);
    context.fillStyle = state.reshuffles > 0 ? '#24344f' : '#1a2338';
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    roundRect(RESHUFFLE_BUTTON.x, RESHUFFLE_BUTTON.y, RESHUFFLE_BUTTON.w, RESHUFFLE_BUTTON.h, 9);
    context.stroke();
    text(`Reshuffle (Shift+R)   ${'●'.repeat(state.reshuffles)}${'○'.repeat(RESHUFFLES - state.reshuffles)}`, x, RESHUFFLE_BUTTON.y + 24, 20, state.reshuffles > 0 ? PALETTE.text : PALETTE.muted, 'left');

    context.strokeStyle = PALETTE.panelEdge;
    context.beginPath();
    context.moveTo(x, PANEL.y + 380);
    context.lineTo(right, PANEL.y + 380);
    context.stroke();
    text('A–Z type  •  click tiles  •  ENTER play word', x, PANEL.y + 410, 17, PALETTE.muted, 'left');
    text('BKSP undo  •  ESC clear / pause  •  Shift+R reshuffle', x, PANEL.y + 438, 17, PALETTE.muted, 'left');
  }

  function drawMessage(state) {
    roundRect(PANEL.x, TRAY.y, PANEL.w, TRAY.h, 12);
    context.fillStyle = PALETTE.panel;
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    roundRect(PANEL.x, TRAY.y, PANEL.w, TRAY.h, 12);
    context.stroke();
    const message = state.messageTtl > 0 ? state.message : 'Spell a word, then chain the next one off its last letter.';
    text(message, PANEL.x + PANEL.w / 2, TRAY.y + TRAY.h / 2 + 1, 19, state.messageTtl > 0 ? PALETTE.gold : PALETTE.muted, 'center', false, 'middle');
  }

  function drawPopups(state) {
    for (const popup of state.popups) {
      const age = 1 - popup.ttl / popup.total;
      const alpha = Math.max(0, Math.min(1, popup.ttl / 0.4));
      context.globalAlpha = alpha;
      text(popup.text, popup.x, popup.y - age * 46, 30, PALETTE.good, 'center', true);
      context.globalAlpha = 1;
    }
  }

  function drawPanelBox(title, lines, prompt, width, accent) {
    const lineHeight = 32;
    const height = 150 + lines.length * lineHeight + 76;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(13, 19, 32, 0.82)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    roundRect(x, y, width, height, 16);
    context.fillStyle = PALETTE.panel;
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, width, height, 16);
    context.stroke();
    text(title, FIELD.width / 2, y + 72, 46, accent ?? PALETTE.text, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 132 + index * lineHeight, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.gold, 'center', true);
    return { x, y, width, height };
  }

  const TITLE_LINES = [
    'Letters rain into the grid. A fresh row falls every few seconds.',
    'Type letters or click tiles to spell a word (3–8 letters), ENTER to play it.',
    'THE TWIST: every new word must start with the last letter of the last one.',
    'Clearing a word drops the tiles above it. ★ is a wild letter — any letter you like.',
    'Shift+R reshuffles the grid (3 a game). If the stack hits the top, you lose a life.',
    'A–Z type  •  click tiles  •  ENTER play  •  BKSP undo  •  ESC clear / pause',
    'Tip: every new row brings the letter your chain needs.',
    '',
  ];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, now) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      drawGrid(state, now);
      TITLE_LINES[7] = `Best ${best}`;
      drawPanelBox('WORD CASCADE', TITLE_LINES, 'Press SPACE or click to start', 920);
      drawPopups(state);
      return;
    }
    drawTopBar(state, best);
    drawGrid(state, now);
    drawTray(state, now);
    drawSidePanel(state);
    drawMessage(state);
    drawPopups(state);
    if (screen === SCREEN_PAUSED) {
      drawPanelBox('Paused', ['The letters will wait for you.'], 'Press ESC or SPACE to resume', 560);
    } else if (screen === SCREEN_OVER) {
      const lines = [
        `${finalLabel(state.score)}      Best ${best}`,
        '',
        `Words cleared ${state.wordsCleared}    Longest ${state.longestWord ? state.longestWord.toUpperCase() : '—'}`,
        `Best chain x${state.maxChain}    Level ${state.level}`,
      ];
      if (state.score > 0 && state.score >= best) lines[1] = 'NEW BEST!';
      drawPanelBox('GAME OVER', lines, 'Press SPACE or click to play again', 640, PALETTE.bad);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
