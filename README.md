# RING OF FIRE GP — Race the Volcano

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/mrsaepudin40/ring-of-fire-gp/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/mrsaepudin40/ring-of-fire-gp/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

A top-down 2D racer around a volcanic island at sunset, built for the [make.fun best racing game bounty](https://make.fun/c/best-racing-game-20261202-2000). Pure canvas, no engine, no network — one ring circuit, three laps, three rivals, and a volcano that never stops glowing.

## The loop

- **Race** 3 laps of the Ring of Fire circuit against VOLT, ASH and MAGMA — four cars that play differently: VOLT is fastest but sloppy through the hairpin, ASH is steady, MAGMA is an aggressive blocker who weaves across your line.
- **Brake early** for the Ember Hairpin — the marked brake zone is where races are won. Brake late and you run wide into the barrier, sparks and all.
- **Drift** the S-curves with Space: a tighter line, tyre smoke, skid marks — and a boost on a clean exit when the drift meter fills.
- **Ride the boost pads** on the Lava Straight for a flat-out run past the volcano.
- **Stay close**: rubber-band AI keeps the field within a second or two for the whole race, so every lap has an overtake in it.
- **Off track** means gravel — slow, dusty, and embarrassing. The barrier means sparks and lost speed.
- **Finish** and the results screen shows your final time, best lap and the full standings. Press R — the restart is instant.

## Controls

| Key | Action |
| --- | --- |
| Arrows / WASD | Steer, throttle, brake |
| Space | Drift (tighter line + boost on exit) |
| P | Pause |
| R | Instant restart |
| Click / Enter | Start from the title screen |

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Static files only — `game/index.html` opens in any desktop browser. Screenshots in `screenshots/` are real renders of the game itself (`?shot=race|title|drift|finish` stages each scene).

## License

MIT — see [LICENSE](LICENSE).
