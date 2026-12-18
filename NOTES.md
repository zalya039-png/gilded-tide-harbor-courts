# Gilded Tide — Duel of the Harbor Courts

A 1v1 harbour card duel against Captain Morvain of the Ember Court. Three
piers, four original suits (Tide ≋, Ember ✦, Thorn ❧, Star ★), 40-card
court decks, and up to five tides to sink her 20 life before she sinks
yours.

## How it plays

- Each tide both captains refill to a 6-card hand and gain energy
  (6 on tide 1, +1 a tide, up to 10). They alternate playing one card onto
  Lantern, Gilded or Thorn Pier (3 slots a side), paying its ◆ cost, or
  pass for the tide. First move alternates by tide.
- When both have passed, each pier is scored: higher power wins the pier
  and the loser takes life damage equal to the gap (capped at 5 a pier). A pair of one suit on
  a pier earns +2 court bonus, a trio +5.
- Six abilities ride on the mid/high ranks: **Surge** (+2 power to each
  neighbouring pier), **Squall** (foe cards on the pier lose 1 power),
  **Anchor** (immune to Squall), **Gild** (win the pier, double its
  damage), **Mend** (restore 2 life on play), **Lantern** (draw on play).
- First captain to 0 life loses; after tide 5 the healthier captain wins,
  ties broken by piers won. Score (life kept, damage, piers, win bonus)
  keeps a local best in `localStorage`.
- Morvain has three difficulties — Calm Seas (loose, passes early),
  Crosswind (greedy pier maths), Storm Court (prices in your best reply
  and spends thriftily). `?seed=N` deals a deterministic duel.

## Controls

- **Mouse** — click a card in your fan, then click a pier; Pass tide button.
- **Keyboard** — `1`–`6` pick a card, `Q`/`W`/`E` play it to a pier,
  `Space` pass, `M` mute, `H` how to play, `R` new duel, `Esc` deselect.

## Files

- `game/index.html` — page shell; `game/src/data.js` — suits, 40 named
  cards, abilities; `game/src/engine.js` — pure rules + AI (Node-testable,
  no DOM); `game/src/render.js` — table/hands/overlays as DOM;
  `game/src/audio.js` — WebAudio synthesis (flips, thunks, bells, fanfares);
  `game/src/main.js` — input, turn pacing, `?shot=cover|title|win|loss`
  screenshot poses; `game/src/style.css` — all art is CSS gradients/glyphs.
- No network, no external assets or fonts; plays offline from static files.
- `main.ts` sanity-checks the modules, the 40-card data and screenshot
  sizes, then hands `game/` + `screenshots/` in and writes `dossier.json`.
- Run locally: `node serve.ts`, then open the printed local address.
