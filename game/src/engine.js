// Gilded Tide — pure game engine. No DOM, no timers: the browser layer
// drives it, and Node can simulate whole duels with it for testing.
//
// A duel: both captains start on 20 life. Each of up to 5 tides (rounds)
// both refill to a 6-card hand and gain energy (6, then +1 a tide). They
// alternate playing one card onto one of three piers, paying its cost, or
// pass for the tide. When both have passed, each pier is scored: higher
// power wins the pier and the loser takes life damage equal to the gap
// (doubled by a Gild card on the winning side). First to 0 life loses;
// after tide 5 the healthier captain wins, ties broken by piers won.

import { buildDeck, PIERS } from './data.js';

export const MAX_LIFE = 20;
export const HAND_SIZE = 6;
export const MAX_TIDES = 5;
export const PIER_SLOTS = 3;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(deck, rng) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function energyForTide(tide) { return Math.min(10, 5 + tide); }

export function createGame(seed = 20261218, difficulty = 'normal') {
  const rng = mulberry32(seed);
  const mk = (owner) => ({
    owner, life: MAX_LIFE, hand: [], deck: shuffle(buildDeck(owner), rng),
    discard: [], energy: 0, passed: false, piersWon: 0, damageDealt: 0,
  });
  const state = {
    seed, difficulty, tide: 0, phase: 'play', // play | resolve | over
    turn: 'player', winner: null, winReason: '',
    sides: { player: mk('player'), foe: mk('foe') },
    piers: PIERS.map(() => ({ player: [], foe: [] })),
    log: [], lastPlayedUid: null, lastResolution: null, plays: 0,
  };
  startTide(state);
  log(state, 'The harbour bell rings. Captain Morvain tips her hat.');
  return state;
}

export function log(state, text, kind = '') {
  state.log.push({ text, kind });
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

function draw(side, n) {
  let drawn = 0;
  while (drawn < n && side.deck.length > 0) { side.hand.push(side.deck.pop()); drawn++; }
  return drawn;
}

export function startTide(state) {
  state.tide += 1;
  state.phase = 'play';
  state.piers = PIERS.map(() => ({ player: [], foe: [] }));
  for (const key of ['player', 'foe']) {
    const side = state.sides[key];
    side.passed = false;
    side.energy = energyForTide(state.tide);
    draw(side, Math.max(0, HAND_SIZE - side.hand.length));
  }
  // First move alternates by tide: reacting second is worth real power,
  // so neither captain keeps that edge for the whole duel.
  state.turn = state.tide % 2 === 1 ? 'player' : 'foe';
  log(state, `— Tide ${state.tide} of ${MAX_TIDES} · ${energyForTide(state.tide)} energy —`, 'tide');
}

export function other(who) { return who === 'player' ? 'foe' : 'player'; }

// Effective power of one card in its pier: Squall shaves 1 off every foe
// card there unless the card is an Anchor (or the squall's own side).
export function cardPower(state, pierIdx, card) {
  const foeCards = state.piers[pierIdx][other(card.owner)];
  const squall = foeCards.some((c) => c.ability === 'squall');
  if (squall && card.ability !== 'anchor') return Math.max(1, card.value - 1);
  return card.value;
}

// Total power of one side on one pier: card values, a same-suit court
// bonus (+2 for a pair, +5 for a trio), and Surge spilling in from the
// neighbouring piers.
export function pierPower(state, pierIdx, who) {
  const cards = state.piers[pierIdx][who];
  let total = cards.reduce((sum, c) => sum + cardPower(state, pierIdx, c), 0);
  const bySuit = {};
  for (const c of cards) bySuit[c.suit] = (bySuit[c.suit] || 0) + 1;
  for (const n of Object.values(bySuit)) {
    if (n === 2) total += 2;
    else if (n >= 3) total += 5;
  }
  for (const near of [pierIdx - 1, pierIdx + 1]) {
    if (near < 0 || near > 2) continue;
    for (const c of state.piers[near][who]) if (c.ability === 'surge') total += 2;
  }
  return total;
}

export function pierBreakdown(state, pierIdx, who) {
  const cards = state.piers[pierIdx][who];
  const bySuit = {};
  for (const c of cards) bySuit[c.suit] = (bySuit[c.suit] || 0) + 1;
  let court = 0;
  for (const n of Object.values(bySuit)) court += n === 2 ? 2 : n >= 3 ? 5 : 0;
  let surge = 0;
  for (const near of [pierIdx - 1, pierIdx + 1]) {
    if (near < 0 || near > 2) continue;
    for (const c of state.piers[near][who]) if (c.ability === 'surge') surge += 2;
  }
  return { total: pierPower(state, pierIdx, who), court, surge };
}

export function legalPlays(state, who) {
  const side = state.sides[who];
  const plays = [];
  side.hand.forEach((card, handIdx) => {
    if (card.cost > side.energy) return;
    state.piers.forEach((pier, pierIdx) => {
      if (pier[who].length < PIER_SLOTS) plays.push({ handIdx, pierIdx, card });
    });
  });
  return plays;
}

export function canPlay(state, who, handIdx, pierIdx) {
  const side = state.sides[who];
  const card = side.hand[handIdx];
  return Boolean(card) && state.phase === 'play' && state.turn === who && !side.passed
    && card.cost <= side.energy && state.piers[pierIdx][who].length < PIER_SLOTS;
}

// Plays a card; returns an event describing what happened, or null.
export function playCard(state, who, handIdx, pierIdx) {
  if (!canPlay(state, who, handIdx, pierIdx)) return null;
  const side = state.sides[who];
  const [card] = side.hand.splice(handIdx, 1);
  side.energy -= card.cost;
  state.piers[pierIdx][who].push(card);
  state.lastPlayedUid = card.uid;
  state.plays += 1;
  const whoName = who === 'player' ? 'You play' : 'Morvain plays';
  log(state, `${whoName} ${card.name} (${card.value}) → ${PIERS[pierIdx].name}.`, who);
  let healed = 0; let drew = 0;
  if (card.ability === 'mend' && side.life < MAX_LIFE) {
    healed = Math.min(2, MAX_LIFE - side.life);
    side.life += healed;
    log(state, `Mend: ${who === 'player' ? 'you' : 'Morvain'} recover${who === 'player' ? '' : 's'} ${healed} life.`, 'ability');
  }
  if (card.ability === 'lantern') {
    drew = draw(side, 1);
    if (drew) log(state, `Lantern: ${who === 'player' ? 'you draw' : 'Morvain draws'} a card.`, 'ability');
  }
  advanceTurn(state);
  return { card, pierIdx, healed, drew };
}

export function passTurn(state, who) {
  if (state.phase !== 'play' || state.turn !== who) return false;
  state.sides[who].passed = true;
  log(state, who === 'player' ? 'You pass for this tide.' : 'Morvain passes for this tide.', who);
  advanceTurn(state);
  return true;
}

function advanceTurn(state) {
  const foe = other(state.turn);
  if (!state.sides[foe].passed) { state.turn = foe; return; }
  if (!state.sides[state.turn].passed) return; // solo play until pass
  resolveTide(state);
}

// Scores all three piers, applies damage, and either ends the duel or
// parks the state in 'resolve' so the UI can show the result before
// startTide() is called for the next tide.
export function resolveTide(state) {
  const results = state.piers.map((pier, i) => {
    const p = pierPower(state, i, 'player');
    const f = pierPower(state, i, 'foe');
    let winner = null; let damage = 0; let gilded = false;
    if (p !== f) {
      winner = p > f ? 'player' : 'foe';
      // A pier can only hurt so much: the gap counts up to 5, so one
      // stacked pier cannot end a 20-life duel in a single tide.
      damage = Math.min(5, Math.abs(p - f));
      gilded = pier[winner].some((c) => c.ability === 'gild');
      if (gilded) damage *= 2;
    }
    return { pierIdx: i, playerPower: p, foePower: f, winner, damage, gilded };
  });
  for (const r of results) {
    if (!r.winner) { log(state, `${PIERS[r.pierIdx].name}: ${r.playerPower}–${r.foePower}, a draw.`, 'resolve'); continue; }
    const loser = other(r.winner);
    state.sides[loser].life = Math.max(0, state.sides[loser].life - r.damage);
    state.sides[r.winner].piersWon += 1;
    state.sides[r.winner].damageDealt += r.damage;
    log(state, `${PIERS[r.pierIdx].name}: ${r.playerPower}–${r.foePower} · ${r.winner === 'player' ? 'you win' : 'Morvain wins'}${r.gilded ? ' (Gild ×2)' : ''}, ${r.damage} damage.`, 'resolve');
  }
  state.lastResolution = { tide: state.tide, results };
  for (const pier of state.piers) {
    for (const key of ['player', 'foe']) state.sides[key].discard.push(...pier[key]);
  }
  const pLife = state.sides.player.life; const fLife = state.sides.foe.life;
  if (pLife <= 0 || fLife <= 0 || state.tide >= MAX_TIDES) {
    state.phase = 'over';
    if (pLife === fLife) {
      state.winner = state.sides.player.piersWon >= state.sides.foe.piersWon ? 'player' : 'foe';
      state.winReason = `Level on life after ${MAX_TIDES} tides — piers won decide it, ${state.sides.player.piersWon} to ${state.sides.foe.piersWon}.`;
    } else {
      state.winner = pLife > fLife ? 'player' : 'foe';
      state.winReason = (pLife <= 0 || fLife <= 0)
        ? 'A captain’s colours strike the harbour water.'
        : `After ${MAX_TIDES} tides the healthier captain takes the court.`;
    }
    log(state, state.winner === 'player' ? 'Victory — the Gilded Court is yours.' : 'Defeat — Morvain keeps the court.', 'resolve');
  } else {
    state.phase = 'resolve';
  }
  return results;
}

export function nextTide(state) {
  if (state.phase !== 'resolve') return false;
  startTide(state);
  return true;
}

// --- Captain Morvain -----------------------------------------------------
// Scores a position from `who`'s point of view: projected pier damage is
// worth most, then pier wins, then unspent energy and hand strength.
function evaluate(state, who) {
  let score = 0;
  for (let i = 0; i < 3; i++) {
    const mine = pierPower(state, i, who);
    const theirs = pierPower(state, i, other(who));
    const gap = mine - theirs;
    const gildMine = state.piers[i][who].some((c) => c.ability === 'gild');
    const gildTheirs = state.piers[i][other(who)].some((c) => c.ability === 'gild');
    // Damage caps at 5 a pier, so power past that is worth little.
    const capped = Math.sign(gap) * Math.min(5, Math.abs(gap));
    if (gap > 0) score += capped * (gildMine ? 2 : 1) * 10 + 14 + Math.min(6, gap);
    else if (gap < 0) score += capped * (gildTheirs ? 2 : 1) * 10 - 14 - Math.min(6, -gap);
  }
  score += (state.sides[who].life - state.sides[other(who)].life) * 6;
  return score;
}

function cloneForSim(state) {
  return JSON.parse(JSON.stringify({ ...state, log: [] }));
}

// Picks Morvain's move: {type:'play', handIdx, pierIdx} or {type:'pass'}.
// Easy drifts, normal is greedy, hard also prices in the reply it invites
// and saves energy when a pier is already safely hers.
export function chooseAiMove(state, who, rng) {
  const plays = legalPlays(state, who);
  const side = state.sides[who];
  if (plays.length === 0) return { type: 'pass' };
  const difficulty = state.difficulty;
  if (difficulty === 'easy' && rng() < 0.12) return { type: 'pass' };
  const noise = difficulty === 'easy' ? 34 : difficulty === 'normal' ? 9 : 1.5;
  const base = evaluate(state, who);
  let best = null; let bestScore = -Infinity;
  for (const play of plays) {
    const sim = cloneForSim(state);
    sim.turn = who;
    // playCard logs and advances the turn; both are harmless in the clone.
    playCard(sim, who, play.handIdx, play.pierIdx);
    let score = evaluate(sim, who) - base;
    score -= play.card.cost * (difficulty === 'hard' ? 1.2 : 1.1); // thrift
    if (play.card.ability === 'mend') score += side.life <= 14 ? 12 : 3;
    if (play.card.ability === 'lantern') score += 5;
    if (difficulty === 'hard' && sim.phase === 'play' && sim.turn === other(who)) {
      // Price in the foe's best reply before committing.
      let worstReply = 0;
      for (const reply of legalPlays(sim, other(who)).slice(0, 18)) {
        const sim2 = cloneForSim(sim);
        playCard(sim2, other(who), reply.handIdx, reply.pierIdx);
        worstReply = Math.min(worstReply, evaluate(sim2, who) - evaluate(sim, who));
      }
      score += worstReply * 0.3;
    }
    score += (rng() - 0.5) * 2 * noise;
    if (score > bestScore) { bestScore = score; best = play; }
  }
  // Passing keeps energy unspent only in spirit — energy does not carry —
  // so pass only when every play looks worse than standing pat, or late
  // in a tide she already leads with a thin hand.
  const passBias = difficulty === 'easy' ? 26 : difficulty === 'normal' ? 4 : 18;
  if (!best || bestScore < -passBias) return { type: 'pass' };
  return { type: 'play', handIdx: best.handIdx, pierIdx: best.pierIdx };
}

export function scoreFor(state) {
  // A simple harbour score for the local best: life kept, damage dealt,
  // piers taken, and a win bonus.
  const p = state.sides.player;
  return p.life * 25 + p.damageDealt * 15 + p.piersWon * 60 + (state.winner === 'player' ? 500 : 0);
}
