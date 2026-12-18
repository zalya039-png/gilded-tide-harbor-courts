// Gilded Tide — browser layer: input, turn pacing, sound, screenshot
// poses. All rules live in engine.js; this file only drives them.

import { buildDeck } from './data.js';
import {
  createGame, playCard, passTurn, nextTide, chooseAiMove, mulberry32,
  legalPlays, scoreFor, log,
} from './engine.js';
import { tableHTML, titleHTML, endHTML } from './render.js';
import { sfx, toggleMute, isMuted } from './audio.js';

const stage = document.getElementById('stage');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const baseSeed = Number.parseInt(params.get('seed') ?? '', 10);
let seed = Number.isFinite(baseSeed) ? baseSeed : (Date.now() % 1000000000);

function loadBest() {
  try { return Number(localStorage.getItem('gilded-tide-best')) || 0; } catch { return 0; }
}
function saveBest(v) {
  try { localStorage.setItem('gilded-tide-best', String(v)); } catch { /* private mode */ }
}

const ui = {
  screen: 'title', // title | game
  selected: null,
  difficulty: 'normal',
  best: loadBest(),
  muted: false,
  banner: null,
  particles: '',
  flashPlayed: false,
  seedNote: Number.isFinite(baseSeed) ? String(baseSeed) : '',
};
let state = createGame(seed, ui.difficulty);
let aiRng = mulberry32(seed ^ 0x9e3779b9);
let timers = [];

function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
function clearTimers() { timers.forEach(clearTimeout); timers = []; }

function fit() {
  const scale = Math.min(innerWidth / 1280, innerHeight / 720);
  stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
}
addEventListener('resize', fit);
fit();

function render() {
  let html = tableHTML(state, ui);
  if (ui.screen === 'title') html += titleHTML(state, ui);
  else if (state.phase === 'over') html += endHTML(state, ui);
  stage.innerHTML = html;
  const logEl = document.getElementById('log');
  if (logEl) logEl.scrollTop = logEl.scrollHeight;
  const p = state.sides.player; const f = state.sides.foe;
  statusEl.textContent = `Tide ${state.tide}. Your life ${p.life}, Morvain ${f.life}. `
    + (state.phase === 'over' ? (state.winner === 'player' ? 'You win.' : 'Morvain wins.')
      : state.turn === 'player' ? 'Your move.' : 'Morvain is playing.');
}

function newDuel(nextSeed) {
  clearTimers();
  seed = nextSeed;
  state = createGame(seed, ui.difficulty);
  aiRng = mulberry32(seed ^ 0x9e3779b9);
  ui.screen = 'game';
  ui.selected = null; ui.banner = null; ui.particles = ''; ui.flashPlayed = false;
  sfx.bell();
  render();
  maybeAi();
}

function finishIfOver() {
  if (state.phase !== 'over') return false;
  const score = scoreFor(state);
  if (score > ui.best) { ui.best = score; saveBest(score); }
  if (state.winner === 'player') { sfx.victory(); spawnParticles(); } else sfx.defeat();
  render();
  return true;
}

function spawnParticles() {
  const glyphs = ['✦', '★', '◆', '⚓'];
  ui.particles = Array.from({ length: 42 }, (_, i) => {
    const x = 330 + Math.random() * 620;
    const y = 300 + Math.random() * 190;
    const size = 13 + Math.random() * 17;
    const delay = (Math.random() * 0.55).toFixed(2);
    return `<span class="particle" style="left:${x}px;top:${y}px;font-size:${size}px;animation-delay:${delay}s">${glyphs[i % glyphs.length]}</span>`;
  }).join('');
  later(() => { ui.particles = ''; render(); }, 2300);
}

// After any action, work out what happens next: resolution fanfare, the
// end of the duel, or Morvain's turn.
function afterAction() {
  ui.flashPlayed = true;
  render();
  later(() => { ui.flashPlayed = false; }, 600);
  if (state.phase === 'resolve') {
    const r = state.lastResolution;
    const mine = r.results.filter((x) => x.winner === 'player');
    const theirs = r.results.filter((x) => x.winner === 'foe');
    const dealt = mine.reduce((s, x) => s + x.damage, 0);
    const taken = theirs.reduce((s, x) => s + x.damage, 0);
    ui.banner = {
      big: `Tide ${r.tide} scored`,
      sub: `Piers ${mine.length}–${theirs.length} · you deal ${dealt} · you take ${taken} · life ${state.sides.player.life}–${state.sides.foe.life}`,
    };
    if (dealt > 0) sfx.winPier();
    if (taken > 0) later(() => sfx.hurt(), 320);
    if (mine.length) spawnParticles();
    render();
    later(() => {
      ui.banner = null;
      nextTide(state);
      sfx.bell();
      ui.selected = null;
      render();
      maybeAi();
    }, 2700);
    return;
  }
  if (finishIfOver()) return;
  maybeAi();
}

function maybeAi() {
  if (shot || ui.screen !== 'game' || state.phase !== 'play' || state.turn !== 'foe') return;
  later(() => {
    if (state.phase !== 'play' || state.turn !== 'foe') return;
    const move = chooseAiMove(state, 'foe', aiRng);
    if (move.type === 'play') {
      const ev = playCard(state, 'foe', move.handIdx, move.pierIdx);
      if (ev) { sfx.foePlace(); if (ev.healed) sfx.heal(); }
    } else {
      passTurn(state, 'foe');
      sfx.pass();
    }
    afterAction();
  }, 780);
}

function playerPlay(pierIdx) {
  if (ui.selected === null || state.phase !== 'play' || state.turn !== 'player') return;
  const ev = playCard(state, 'player', ui.selected, pierIdx);
  if (!ev) { sfx.error(); return; }
  ui.selected = null;
  sfx.place();
  if (ev.healed) sfx.heal();
  if (ev.drew) later(() => sfx.flip(), 140);
  afterAction();
}

function playerPass() {
  if (state.phase !== 'play' || state.turn !== 'player') return;
  ui.selected = null;
  if (passTurn(state, 'player')) { sfx.pass(); afterAction(); }
}

function selectCard(i) {
  const card = state.sides.player.hand[i];
  if (!card || state.phase !== 'play' || state.turn !== 'player') return;
  if (card.cost > state.sides.player.energy) { sfx.error(); return; }
  ui.selected = ui.selected === i ? null : i;
  sfx.select();
  render();
}

stage.addEventListener('click', (event) => {
  const diffBtn = event.target.closest('[data-diff]');
  if (diffBtn) {
    ui.difficulty = diffBtn.dataset.diff;
    if (ui.screen === 'game') newDuel(seed);
    else render();
    return;
  }
  const actionBtn = event.target.closest('[data-action]');
  if (actionBtn) {
    const action = actionBtn.dataset.action;
    if (action === 'start') newDuel(seed);
    else if (action === 'restart') newDuel(seed + 1);
    else if (action === 'pass') playerPass();
    else if (action === 'help') { clearTimers(); ui.screen = 'title'; render(); }
    else if (action === 'mute') { ui.muted = toggleMute(); render(); }
    return;
  }
  const handEl = event.target.closest('[data-hand]');
  if (handEl && ui.screen === 'game') { selectCard(Number(handEl.dataset.hand)); return; }
  const pierEl = event.target.closest('[data-pier]');
  if (pierEl && ui.screen === 'game' && ui.selected !== null) playerPlay(Number(pierEl.dataset.pier));
});

addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { ui.muted = toggleMute(); render(); return; }
  if (key === 'h') { clearTimers(); ui.screen = 'title'; render(); return; }
  if (key === 'r') { newDuel(seed + 1); return; }
  if (ui.screen === 'title') {
    if (key === 'enter' || key === ' ') { event.preventDefault(); newDuel(seed); }
    return;
  }
  if (state.phase === 'over') {
    if (key === 'enter' || key === ' ') { event.preventDefault(); newDuel(seed + 1); }
    return;
  }
  if (key >= '1' && key <= '6') selectCard(Number(key) - 1);
  else if (key === 'q') playerPlay(0);
  else if (key === 'w') playerPlay(1);
  else if (key === 'e') playerPlay(2);
  else if (key === ' ' || key === 'enter') { event.preventDefault(); playerPass(); }
  else if (key === 'escape') { ui.selected = null; render(); }
});

// --- deterministic screenshot poses -------------------------------------
// ?shot=cover|title|win|loss&seed=20261218 builds a real mid-duel state
// through the same card data the game deals, so screenshots show the
// game's own table, hands, values and life totals.
function card(owner, suit, value) {
  return buildDeck(owner).find((c) => c.suit === suit && c.value === value);
}

function poseCover() {
  state = createGame(seed, 'normal');
  state.tide = 3;
  state.phase = 'play';
  state.turn = 'player';
  const p = state.sides.player; const f = state.sides.foe;
  p.life = 14; f.life = 11; p.piersWon = 4; f.piersWon = 3;
  p.energy = 4; f.energy = 3; p.passed = false; f.passed = false;
  p.hand = [card('player', 'tide', 8), card('player', 'star', 6), card('player', 'thorn', 9),
    card('player', 'ember', 4), card('player', 'tide', 2), card('player', 'star', 3)];
  f.hand = [card('foe', 'ember', 7), card('foe', 'tide', 4), card('foe', 'star', 9),
    card('foe', 'thorn', 3), card('foe', 'ember', 2)];
  state.piers = [
    { foe: [card('foe', 'ember', 9), card('foe', 'tide', 5)],
      player: [card('player', 'tide', 6), card('player', 'tide', 3)] },
    { foe: [card('foe', 'star', 7), card('foe', 'ember', 6)],
      player: [card('player', 'star', 10), card('player', 'thorn', 7)] },
    { foe: [card('foe', 'thorn', 8)],
      player: [card('player', 'ember', 7), card('player', 'thorn', 5)] },
  ];
  p.deck = p.deck.slice(0, 22); f.deck = f.deck.slice(0, 21);
  p.discard = p.discard.concat(Array.from({ length: 12 }, () => card('player', 'tide', 1)));
  f.discard = f.discard.concat(Array.from({ length: 14 }, () => card('foe', 'ember', 1)));
  state.lastPlayedUid = state.piers[1].player[0].uid;
  state.log = [];
  log(state, '— Tide 3 of 5 · 8 energy —', 'tide');
  log(state, 'Morvain plays Magma Golem (9) → Lantern Pier.', 'foe');
  log(state, 'You play Current Dancer (6) → Lantern Pier.', 'player');
  log(state, 'Morvain plays Star Cartographer (7) → Gilded Pier.', 'foe');
  log(state, 'You play The First Lantern (10) → Gilded Pier.', 'player');
  log(state, 'Gild is armed: win Gilded Pier and its damage doubles.', 'ability');
  ui.screen = 'game';
  ui.selected = 2;
  ui.flashPlayed = false; // a still pose: no mid-flip card in screenshots
}

function poseEnd(won) {
  poseCover();
  ui.selected = null;
  state.tide = 4;
  state.phase = 'over';
  state.winner = won ? 'player' : 'foe';
  state.winReason = 'A captain’s colours strike the harbour water.';
  state.sides.player.life = won ? 9 : 0;
  state.sides.foe.life = won ? 0 : 12;
  state.sides.player.piersWon = won ? 7 : 3;
  state.sides.foe.piersWon = won ? 3 : 7;
  state.sides.player.damageDealt = won ? 21 : 8;
  state.lastResolution = null;
  log(state, won ? 'Victory — the Gilded Court is yours.' : 'Defeat — Morvain keeps the court.', 'resolve');
}

if (shot === 'cover') poseCover();
else if (shot === 'win') poseEnd(true);
else if (shot === 'loss') poseEnd(false);
else if (shot === 'title') { ui.screen = 'title'; }
render();

// A tiny handle for local testing in the console; harmless in play.
window.__gildedTide = { get state() { return state; }, legalPlays };
