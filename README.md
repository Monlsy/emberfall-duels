# emberfall-duels

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Monlsy/emberfall-duels/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Monlsy/emberfall-duels/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Emberfall Duels** — a three-lane card duel against the Lantern Keeper, an AI opponent that reads lane pressure, element matchups and lethal arithmetic. Dawn ☀ scorches Grove ❦, Grove drinks Tide ◆, Tide quenches Dawn. Spend ember on units and spells, claim home-lane bonuses, freeze, drain, surge and overcharge dead cards into fuel — then watch every lane strike when you end your turn. Original rules, art (pure CSS/SVG glyphs) and synthesized WebAudio sound; no network requests, no build step.

## Run it

```sh
# play in a desktop browser (any static server works)
python3 -m http.server 8080 --directory game
# then open http://localhost:8080

# hand the entry in (copies game/ + screenshots/ and writes dossier.json)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Controls: mouse, or keys `1`–`7` pick a card, `Q`/`W`/`E` choose a lane, `Space` end turn, `X` overcharge, `H` help, `M` mute.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
