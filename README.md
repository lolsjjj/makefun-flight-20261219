# ASHLINE — fly the last rescue floatplane down Alaska's Aleutian chain before volcanic ash closes the sky

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/lolsjjj/makefun-flight-20261219/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/lolsjjj/makefun-flight-20261219/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Mount Cleveland is erupting and the ash deck is sliding west along the
Aleutian chain. You fly the only rescue floatplane still working the
villages: **12 sorties, 24 legs, 24 refits, 24 feats, 5 weather fronts**,
graded S-to-D landings on buoy lanes and hill strips, from Dutch Harbor to
Kiska Harbour — the last plane out.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No build step, no network, no libraries — canvas and
WebAudio only.

- **↑↓ / W S** pitch · **←→ / A D** bank to turn · **R / F** throttle
- **G** flaps · **Space** brake · **C** chase/cockpit · **P** pause · **M** mute
- Mouse or touch drag steers; the wheel works the throttle.

Take off from the harbour, thread the gold guide rings, watch the ash
clock, the fuel and the hull, then land slow, wings level and on the
centreline. Touchdown sink, speed, centreline, heading and bounces grade
every landing; credits buy refits that really change the aeroplane —
engine, wing, floats, fuel, instruments and airframe.

## Layout

- `game/` — the playable game (`index.html` + `src/` modules, one job each:
  sortie book, refit book, flight model, world builder, scene/aircraft/HUD/
  screen renderers, input, audio, save, screenshot scenes)
- `screenshots/` — four real frames: cover flight, sortie board, hangar, debrief
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `shots.json` — the screenshot scenes behind `?shot=cover|sorties|hangar|debrief`

MIT licensed. Original idea, art, names and sound; Aleutian place names are
geography.
