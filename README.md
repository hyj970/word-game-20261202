# Word Cascade

[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/hyj970/word-game-20261202/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/hyj970/word-game-20261202/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Word Cascade** — letters rain into a grid, and you spell words to hold them back. The twist: every word after the first must start with the last letter of the word before it, so each word you play chooses the letter your next word has to begin with. Clear words to drop the tiles above them, keep the chain going for bigger multipliers, and don't let the stack reach the top.

An entry for the [make.fun "Build a Word Game People Want to Play"](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) bounty. Built with make.fun — my referral code is `4j4xc18h`.

## How to play

1. Letters fall into the 8×7 grid, one fresh row every few seconds. If the stack reaches the top row, you lose a life. Three lives.
2. Type letters on your keyboard, or click tiles, to build a word of 3–8 letters. Press **ENTER** to play it.
3. The word must be in the dictionary — and after your first word, it must start with the **last letter of the previous word**. The required letter is shown big in the side panel.
4. A played word clears its tiles and the tiles above fall down. Longer words and longer chains score more: points are word-length squared × 10 × the chain multiplier (up to ×5).
5. A ★ tile is a wild letter: it stands for any letter you need.
6. Press **Shift+R** or click the Reshuffle button to reshuffle the whole grid (3 per game) when no word is possible.
7. Every 4 words you clear, the level rises and the rows fall faster.

## Controls

| Key / mouse | What it does |
| --- | --- |
| A–Z | Type letters into the word you are building |
| Click a tile | Add its letter (click the last letter again to take it back) |
| ENTER | Play the word |
| BKSP | Undo the last letter |
| ESC | Clear the word — or pause when the tray is empty (ESC resumes) |
| Shift+R / Reshuffle button | Reshuffle the grid (3 per game) |
| SPACE / click | Start, or play again after game over |

## Run it

No build step, no network. Serve `game/` with any static server and open `game/index.html` in desktop Chrome:

```sh
node serve.ts
# open http://localhost:8080
```

Screenshots are staged deterministically with `?shot=start|play|play2|end&seed=7` (see `shots.json`).

## Files

- `game/` — the game: `index.html` plus `src/` (config, dictionary, world, input, render, screenshot scenes, main loop)
- `screenshots/` — title, mid-play, deep-play and game-over renders
- `main.ts` — copies `game/` and `screenshots/` to the output directory and writes `dossier.json`
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged from the kit

## License

MIT — see [LICENSE](LICENSE).
