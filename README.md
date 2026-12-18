# gilded-tide-harbor-courts

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/zalya039-png/gilded-tide-harbor-courts/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/zalya039-png/gilded-tide-harbor-courts/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Gilded Tide — Duel of the Harbor Courts.** A 1v1 card duel in the browser
against Captain Morvain of the Ember Court. Three piers, four original suits
(Tide, Ember, Thorn, Star), 40-card court decks, and up to five tides to sink
her 20 life before she sinks yours.

## How to play

- Each tide both captains refill to a 6-card hand and gain energy (6 on
  tide 1, +1 a tide, up to 10). You alternate playing one card onto Lantern,
  Gilded or Thorn Pier (3 slots a side), paying its energy cost, or pass.
- When both pass, each pier is scored: higher power wins the pier and the
  loser takes life damage equal to the gap (capped at 5 a pier). A pair of
  one suit on a pier earns a +2 court bonus, a trio +5.
- Six abilities ride on the mid/high ranks: **Surge** (+2 to neighbouring
  piers), **Squall** (foe cards on the pier lose 1), **Anchor** (immune to
  Squall), **Gild** (win the pier, double its damage), **Mend** (heal 2),
  **Lantern** (draw).
- Three AI difficulties — Calm Seas, Crosswind, Storm Court. `?seed=N`
  deals a deterministic duel; best score is kept in `localStorage`.
- **Mouse:** click a card in your fan, then click a pier. **Keys:** `1`–`6`
  select a card, `Q`/`W`/`E` play to a pier, `Space` pass, `H` help,
  `M` mute, `R` restart.

Sound is synthesized with WebAudio — no audio files. All art is procedural
CSS/glyphs; no network requests, no external assets or fonts.

## Run it

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Or open `game/index.html` through any static file server. Screenshot poses
(real game states) live at `?shot=cover|title|win|loss&seed=20261218`.

## Entry packaging

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`
using the vendored make.fun library in `vendor/`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=4fp32b7y&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
