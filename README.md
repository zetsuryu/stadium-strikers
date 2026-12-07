# Stadium Strikers

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/zetsuryu/stadium-strikers/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/zetsuryu/stadium-strikers/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Stadium Strikers** — Crimson Comets vs Azure Arrows, a complete 5-a-side
soccer match in your desktop browser. Built for the
[Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600)
bounty on [make.fun](https://make.fun).

## Play

Open `game/index.html` in desktop Chrome (or any static server — no build
step, no network requests). Everything the game loads lives under `game/`.

| Control | What it does |
| --- | --- |
| WASD / arrow keys | Move your highlighted player |
| SHIFT (hold) | Sprint — drains stamina |
| SPACE (hold + release) | Shoot at goal — hold to charge power |
| X or mouse click | Pass toward a teammate / clicked spot |
| C | Tackle / steal when close to the ball |
| P | Pause |
| R | Restart the match |

## The match

- A real pitch: two goals, two 5-a-side teams, a ball, a scoreboard and a
  clock — a full 90-minute match in about three real minutes.
- Two halves with ends swapped, kick-offs, throw-ins, corners, goal kicks,
  and a full-time report (shots, passes, pass accuracy, possession, key
  events).
- AI teammates and opponents that press, mark, support, pass, shoot and
  tackle; goalkeepers who dive at shots and parry them.
- Passing, pressing, shooting and stamina that reward shaping a move rather
  than chasing the ball; a steal gives the carrier a breath before the next
  tackle can land.
- Procedural crowd and whistle/kick sounds (Web Audio, no audio files).

## Layout

- `main.ts` — the entry program (Node 22): copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json` with the kit's
  `buildDossier`.
- `game/index.html` — the page; `game/vendor/phaser.min.js` — Phaser.
- `game/src/` — one job per file: `config` (tuning), `rng`, `audio`,
  `pitch`, `teams`, `ball`, `ai`, `match`, `ui`, `shots`, `main`.
- `screenshots/` — real renders of the game's own code: kick-off shape,
  a shot in flight, a goal, and full-time.
- `vendor/makefun-game.ts` — the kit's library, unchanged.

## License

MIT — see [LICENSE](LICENSE).
