# when-the-mountain-calls-roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/matthewchen0921/when-the-mountain-calls-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/matthewchen0921/when-the-mountain-calls-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

**When the Mountain Calls** — an original ASCII roguelike for the desktop
browser. One `@` crosses a seeded mountain pass of **nine connected regions**
(Pinewood Trailhead → Scree Slopes → Frozen Tarn → Howling Col → Old Mine
Dark → Cursed Mist Hollow → Glacier Tongue → Lairing Rocks → Summit Shrine),
one keyboard turn at a time.

Each seed sets exactly one quest — **recover the Sun Relic, break the cursed
bell at the altar, or drive out the Great Beast** — with a true clue that
names the direction, the region and the first gate. Gear found on the way
gates the danger: a **rope** for the chasm, a **lantern** for the dark,
**salt** for the cursed mist, **crampons** for the glacier, a **silver bell**
that makes foes hesitate.

Enemies declare their intent (`!`) a turn early — goats charge in a straight
red line, rock-rats aim stones that pines block, trolls smash the tile you
stand on, wolves flank, shades thin in lantern light — so an ordinary
encounter is a real tactical choice: step aside, shove them onto scree, ice
or deep water, throw a stone to break their aim, or hold and strike.
Settle the quest and **the pass changes behind you** (avalanche, a new crack,
storm, fresh teeth) for the road home. Death is permanent; every run
reports its outcome.

Art is pure ASCII glyphs drawn in code — no external art packs, no
libraries, no network requests. `?seed=lantern-3` shares a mountain.
Source is split by job: `game/src/world.js` (seeded generation),
`actors.js` (bestiary, gear, ground), `engine.js` (turns, intents,
combat, the changed pass), `render.js` (map + panel), `main.js`
(input, overlays, staged scenes), `random.js` (seeded RNG).

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Keys: arrows/WASD/hjkl move & bump-attack · `x`+direction shove · `f` throw
stone · `q` use gear · `Shift+H` drink tonic · `.` wait · `?` help ·
`R` retry seed · `N` new seed.

---

<sub>Entered on [make.fun](https://make.fun/?ref=yg6b1b3z&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
