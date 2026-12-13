# RAWA PAGI — The Peat-Swamp Fisher

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Kamprett92/best-fishing-game-20261213-1200/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Kamprett92/best-fishing-game-20261213-1200/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

Dawn on blackwater. You fish from a dugout canoe among mangrove roots and
lily pads, where the shadows under the surface are real fish — sepat and
betok near the top, lele and baung hugging the bed, gabus and toman cruising
the roots, and somewhere out there, rarely, the golden **Arwana Emas**.

**Read the water, then cast.** Aim where shadows circle; depth and bait
decide who is tempted (earthworms for everything, crickets for surface
hunters, live shrimp for deep predators, a small frog for gabus and toman).
Small nibbles are warnings. When the red-and-white *pelampung* plunges and
**TARIK!** flashes, strike — then the fight is a tension needle: hold to
reel, release to ease off. Push into the red and the line snaps; let it go
slack and the fish shakes free; a running fish spikes the tension, and
dragging one through mangrove roots can snag you. Tired fish come to the
basket, where tails stick out as the catch grows.

Everything is counted: the header tracks fish caught, basket weight and
value, coins, bait and the current quest; the mini-log records every catch,
sale and quest with the clock. Twelve original swamp species fill a
**journal** (landed pages in colour, the rest as silhouettes with depth
hints), five quests pay coin bonuses, rain brings the catfish up, three
spots (Muara Kecil, Akar Bakau, Sawah Banjir) change who bites, and at
**Bu Sari's warung** the basket is weighed and sold by species so the day
can be spent on bait, stronger line, a finer rod, a landing net and an ice
box. Dusk weighs the day; dawn starts the next one.

## How to play

- **Mouse** — aim the cast (dotted arc preview, ring on the water).
- **Hold SPACE / mouse** — cast, then reel. **Release** to ease tension.
- **SPACE on the dive** — strike when *TARIK!* flashes.
- **1–4** bait · **←/→** fishing spot · **S** warung shop · **J** journal ·
  **H** help · **P** pause · **M** mute.
- Sell before dusk, upgrade the line before hunting toman, and never reel
  through a run.

## Run it

Static files, no build step, no network, no assets — all art is canvas,
all sound is synthesized WebAudio (water, frogs, birds, reel clicks,
splashes, a gamelan-ish landing pluck, warung coin chime):

```sh
node serve.ts          # serves game/ at http://localhost:8080
```

Or open `game/index.html` in a desktop browser. Screenshot staging frames:
`?shot=fight|landed|shop|journal&seed=20261213` (see `shots.json`).

Hand in the entry (copies `game/` + `screenshots/` out and writes
`dossier.json` via the vendored make.fun library):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How it is built

- `game/src/fish.js` — the twelve species (shape, colours, depth band,
  weight, price per kilo, fight strength, rarity), four baits, four gear
  upgrades, three spots, five quests.
- `game/src/main.js` — game state and loop: shadow-fish simulation, cast /
  nibble / bite / strike timing, the tension fight with runs, snags and
  stamina, day clock and weather, canvas rendering (sky by the hour, sun
  glitter, stilt huts, roots, lilies, dragonflies, species-shaped fish,
  canoe and fisher, HUD, tension meter, warung ledger, journal), input and
  screenshot staging.
- `game/src/audio.js` — synthesized WebAudio; no audio files.
- `main.ts` / `serve.ts` — Node 22 standard library only.
- `vendor/makefun-game.ts` — copied from the competition kit unchanged.

Original idea, art, names and sounds. MIT licensed.
