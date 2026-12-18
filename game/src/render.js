// Gilded Tide — DOM rendering. The whole table is re-rendered from engine
// state on every change; hover/selection live in CSS and one selected
// index, so a re-render never loses the player's place.

import { SUITS, ABILITIES, PIERS, CAPTAINS, DIFFICULTIES } from './data.js';
import { MAX_LIFE, MAX_TIDES, PIER_SLOTS, pierBreakdown, cardPower, scoreFor } from './engine.js';

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function cardHTML(state, card, { small = false, pierIdx = -1, extraClass = '', style = '', key = '' } = {}) {
  const suit = SUITS[card.suit];
  const ability = card.ability ? ABILITIES[card.ability] : null;
  const eff = pierIdx >= 0 ? cardPower(state, pierIdx, card) : card.value;
  const effNote = eff !== card.value ? ` · now <b>${eff}</b>` : '';
  return `<div class="card ${small ? 'small' : ''} ${ability ? '' : 'plain'} ${extraClass}"
    style="--color:${suit.color};--deep:${suit.deep};--soft:${suit.soft};${style}"
    title="${esc(card.name)} · ${suit.name} ${card.value} · cost ${card.cost}${ability ? ` · ${ability.name}: ${ability.text}` : ''}">
    <div class="corner"><div class="val">${card.value}</div><div class="glyph">${suit.glyph}</div></div>
    <div class="cost" title="Energy cost">${card.cost}</div>
    <div class="art">${suit.glyph}</div>
    <div class="cname">${esc(card.name)}</div>
    <div class="suitline">${suit.name}</div>
    <div class="ability">${ability ? `<b>${ability.name}</b> <span class="atext">· ${ability.text}</span>` : 'a plain, honest card'}${effNote}</div>${key ? `<span class="key">${key}</span>` : ''}
  </div>`;
}

function captainHTML(state, who, ui) {
  const side = state.sides[who];
  const cap = CAPTAINS[who];
  const active = state.phase === 'play' && state.turn === who;
  const tag = state.phase === 'over'
    ? (state.winner === who ? '★ holds the court' : 'colours struck')
    : side.passed ? 'passed this tide'
    : active ? (who === 'player' ? '● your move' : '● Morvain thinks…') : 'waiting';
  return `<section class="panel captain ${who} ${active ? 'active' : ''}">
    <div class="who"><div class="mark">${cap.mark}</div>
      <div><div class="name">${esc(cap.name)}</div><div class="title">${esc(cap.title)}</div></div></div>
    <div class="life-row"><div class="life-num">${side.life}<small>/${MAX_LIFE} ♥</small></div>
      <div class="life-bar"><div class="life-fill" style="width:${(side.life / MAX_LIFE) * 100}%"></div></div></div>
    <div class="meta"><span>⚑ piers won <b>${side.piersWon}</b></span><span>deck <b>${side.deck.length}</b> · disc <b>${side.discard.length}</b></span></div>
    <div class="meta"><span class="turn-tag">${tag}</span><span>hand <b>${side.hand.length}</b></span></div>
  </section>`;
}

function pierHTML(state, pierIdx, ui) {
  const pier = state.piers[pierIdx];
  const targetable = ui.selected !== null && state.phase === 'play' && state.turn === 'player'
    && pier.player.length < PIER_SLOTS
    && state.sides.player.hand[ui.selected]
    && state.sides.player.hand[ui.selected].cost <= state.sides.player.energy;
  const res = state.phase !== 'play' && state.lastResolution
    ? state.lastResolution.results[pierIdx] : null;
  const wonClass = res && res.winner ? `won-${res.winner}` : '';
  const slots = (who) => {
    const cards = pier[who].map((card) => cardHTML(state, card, {
      small: true, pierIdx,
      extraClass: card.uid === state.lastPlayedUid && ui.flashPlayed ? 'just-played' : '',
    })).join('');
    const empties = Array.from({ length: PIER_SLOTS - pier[who].length },
      () => '<div class="slot-empty">⚓</div>').join('');
    return `<div class="slots">${cards}${empties}</div>`;
  };
  const fb = pierBreakdown(state, pierIdx, 'foe');
  const pb = pierBreakdown(state, pierIdx, 'player');
  const bonus = (b, who) => {
    const bits = [];
    if (b.court) bits.push(`court +${b.court}`);
    if (b.surge) bits.push(`surge +${b.surge}`);
    return bits.length ? `<span class="bonus-tag ${who}">${bits.join(' · ')}</span>` : '';
  };
  return `<section class="pier ${targetable ? 'targetable' : ''} ${wonClass}" data-pier="${pierIdx}"
      title="${PIERS[pierIdx].name} — ${PIERS[pierIdx].note}">
    ${bonus(fb, 'foe')}${bonus(pb, 'player')}
    ${slots('foe')}
    <div class="pier-mid">
      <div class="total-wrap"><div class="total foe ${fb.total > pb.total ? 'lead' : ''}">${fb.total}</div><div class="tlabel">Morvain</div></div>
      <div class="pier-name"><div class="pn">${PIERS[pierIdx].name}</div><div class="pnote">${PIERS[pierIdx].note}</div></div>
      <div class="total-wrap"><div class="total player ${pb.total > fb.total ? 'lead' : ''}">${pb.total}</div><div class="tlabel">You</div></div>
    </div>
    ${slots('player')}
  </section>`;
}

function handHTML(state, ui) {
  const side = state.sides.player;
  const n = side.hand.length;
  const cards = side.hand.map((card, i) => {
    const rot = n > 1 ? (i - (n - 1) / 2) * 3.4 : 0;
    const lift = n > 1 ? Math.abs(i - (n - 1) / 2) * 1.6 : 0;
    const unaffordable = card.cost > side.energy || state.phase !== 'play' || state.turn !== 'player';
    return `<div data-hand="${i}" style="z-index:${10 + i}">${cardHTML(state, card, {
      extraClass: `hand-card ${ui.selected === i ? 'selected' : ''} ${unaffordable ? 'unaffordable' : ''}`,
      style: `transform:rotate(${rot}deg) translateY(${lift}px);`,
      key: String(i + 1),
    })}</div>`;
  }).join('');
  let prompt = '';
  if (ui.screen === 'game') {
    if (state.phase === 'play' && state.turn === 'player' && !side.passed) {
      prompt = ui.selected !== null
        ? `Now choose a pier for ${esc(side.hand[ui.selected]?.name ?? '')} — click a pier or press Q / W / E`
        : 'Your move — click a card (or press 1–6), then a pier';
    } else if (state.phase === 'play') prompt = 'Morvain is playing…';
    else if (state.phase === 'resolve') prompt = `Tide ${state.tide} scored — the next tide rolls in…`;
  }
  return `<div class="player-hand">
    <div class="hand-label">Your hand<br><b>${n} cards</b></div>
    ${prompt ? `<div class="prompt">${prompt}</div>` : ''}
    <div class="fan">${cards || '<div class="prompt">No cards left this tide — pass to score the piers.</div>'}</div>
  </div>`;
}

function foeHandHTML(state) {
  const n = state.sides.foe.hand.length;
  const backs = Array.from({ length: n }, (_, i) => {
    const rot = n > 1 ? (i - (n - 1) / 2) * 4 : 0;
    return `<div class="card-back" style="transform:rotate(${rot}deg)">♜</div>`;
  }).join('');
  return `<div class="foe-hand">
    <div class="hand-label">Morvain’s hand<br><b>${n} cards</b></div>
    <div class="backs">${backs || '<div class="hand-label" style="position:static">hand empty</div>'}</div>
  </div>`;
}

function energyHTML(state) {
  const side = state.sides.player;
  const total = Math.min(10, 5 + state.tide);
  const orbs = Array.from({ length: total }, (_, i) =>
    `<span class="orb ${i < side.energy ? '' : 'spent'}">◆</span>`).join('');
  const foe = state.sides.foe;
  return `<section class="panel energy-panel">
    <div class="label">Your energy · tide ${state.tide}</div>
    <div class="orbs">${orbs}</div>
    <div class="energy-note"><b>${side.energy}</b> left to spend · Morvain has <b>${foe.energy}</b></div>
    <div class="label" style="margin-top:10px">Difficulty</div>
    <div class="diff-row">${Object.entries(DIFFICULTIES).map(([id, d]) =>
      `<button class="diff-btn ${state.difficulty === id ? 'on' : ''}" data-diff="${id}" title="${d.blurb}">${d.label}</button>`).join('')}</div>
  </section>`;
}

function logHTML(state) {
  const rows = state.log.slice(-26).map((e) => `<div class="${e.kind}">${esc(e.text)}</div>`).join('');
  return `<section class="panel log-panel"><div class="label">Harbour log</div><div class="log" id="log">${rows}</div></section>`;
}

export function tableHTML(state, ui) {
  const canPass = ui.screen === 'game' && state.phase === 'play' && state.turn === 'player' && !state.sides.player.passed;
  return `
  <header class="topbar">
    <div class="brand">Gilded Tide<small>Duel of the Harbor Courts</small></div>
    <span class="tide-pill">🌊 Tide ${state.tide} of ${MAX_TIDES}</span>
    <span class="tide-pill">♥ You ${state.sides.player.life} — ${state.sides.foe.life} Morvain</span>
    <div class="spacer"></div>
    <span class="best">Best score ${ui.best}</span>
    <button class="icon-btn" data-action="help" title="How to play (H)">? How to play</button>
    <button class="icon-btn" data-action="mute" title="Mute (M)">${ui.muted ? '🔇 Muted' : '🔊 Sound'}</button>
    <button class="icon-btn" data-action="restart" title="New duel (R)">↻ New duel</button>
  </header>
  <div class="board">
    <div class="rail">${captainHTML(state, 'foe', ui)}${captainHTML(state, 'player', ui)}${energyHTML(state)}</div>
    <div class="center">
      ${foeHandHTML(state)}
      <div class="piers">${[0, 1, 2].map((i) => pierHTML(state, i, ui)).join('')}</div>
      ${handHTML(state, ui)}
    </div>
    <div class="rail">
      ${logHTML(state)}
      <button class="end-btn" data-action="pass" ${canPass ? '' : 'disabled'}>⚓ Pass tide</button>
      <div class="keys-note"><b>1–6</b> pick card · <b>Q W E</b> play to pier<br><b>Space</b> pass · <b>M</b> mute · <b>H</b> help · <b>R</b> restart</div>
    </div>
  </div>
  ${ui.banner ? `<div class="banner"><div class="big">${esc(ui.banner.big)}</div><div class="sub">${esc(ui.banner.sub)}</div></div>` : ''}
  ${ui.particles ? ui.particles : ''}`;
}

const SHOWCASE = [
  { uid: 'show-1', owner: 'player', suit: 'tide', value: 8, cost: 3, name: 'Storm Herald', ability: 'squall' },
  { uid: 'show-2', owner: 'player', suit: 'star', value: 10, cost: 4, name: 'The First Lantern', ability: 'gild' },
  { uid: 'show-3', owner: 'player', suit: 'thorn', value: 6, cost: 2, name: 'Orchard Witch', ability: 'mend' },
  { uid: 'show-4', owner: 'player', suit: 'ember', value: 9, cost: 3, name: 'Magma Golem', ability: 'squall' },
];

export function titleHTML(state, ui) {
  const suits = Object.values(SUITS).map((s) =>
    `<span style="color:${s.deep}"><b>${s.glyph}</b> ${s.name}</span>`).join('');
  return `<div class="overlay"><div class="sheet">
    <div class="kicker">A duel of the harbour courts</div>
    <h1>Gilded <span class="gold">Tide</span></h1>
    <div class="sub">Three piers, four suits, twenty life — sink Captain Morvain before the fifth tide.</div>
    <div class="showcase">${SHOWCASE.map((c, i) => cardHTML(state, c, { style: `transform:rotate(${(i - 1.5) * 4}deg);` })).join('')}</div>
    <div class="rule"></div>
    <div class="how">
      <div><span class="n">1</span><b>Play to the piers.</b> Each tide you and Morvain take turns playing one card onto Lantern, Gilded or Thorn Pier, paying its ◆ cost from your energy. Or pass.</div>
      <div><span class="n">2</span><b>Win piers, deal damage.</b> When both pass, the higher power on each pier wins it — the loser takes life damage equal to the gap (up to 5 a pier). Pairs and trios of one suit earn a court bonus.</div>
      <div><span class="n">3</span><b>Use the tricks.</b> Surge spills power sideways, Squall shaves foe cards, Anchor shrugs it off, Gild doubles a pier’s damage, Mend heals, Lantern draws.</div>
    </div>
    <div class="suits-line">${suits}</div>
    <div class="start-row">
      <div class="diff-pick">${Object.entries(DIFFICULTIES).map(([id, d]) =>
        `<button class="diff-btn ${ui.difficulty === id ? 'on' : ''}" data-diff="${id}" title="${d.blurb}">${d.label}</button>`).join('')}</div>
      <button class="big-btn" data-action="start">⚓ Begin the duel</button>
    </div>
    <div class="fine">Mouse or keyboard — <b>1–6</b> pick a card, <b>Q W E</b> choose its pier, <b>Space</b> pass, <b>M</b> mute. Best score ${ui.best}.</div>
  </div></div>`;
}

export function endHTML(state, ui) {
  const won = state.winner === 'player';
  const p = state.sides.player; const f = state.sides.foe;
  return `<div class="overlay"><div class="sheet ${won ? '' : 'loss'}">
    <div class="kicker">${won ? 'The court is yours' : 'The court stays Morvain’s'}</div>
    <h1>${won ? 'Victory ⚓' : 'Defeat ♜'}</h1>
    <div class="sub">${esc(state.winReason)}</div>
    <div class="rule"></div>
    <div class="final-stats">
      <div class="fs"><b>${p.life} ♥</b><span>your life</span></div>
      <div class="fs"><b>${f.life} ♥</b><span>Morvain</span></div>
      <div class="fs"><b>${p.piersWon} ⚑</b><span>piers won</span></div>
      <div class="fs"><b>${scoreFor(state)}</b><span>score</span></div>
    </div>
    <div class="sub" style="font-size:14.5px">Tides played ${state.tide} of ${MAX_TIDES} · damage dealt ${p.damageDealt} · best score ${ui.best}</div>
    <div class="start-row"><button class="big-btn" data-action="restart">↻ Duel again</button>
    <button class="big-btn" data-action="help" style="background:linear-gradient(#8a6410,#5d430a)">How to play</button></div>
    <div class="fine">Press <b>R</b> or <b>Enter</b> for a fresh duel${ui.seedNote ? ` · seed ${ui.seedNote}` : ''}.</div>
  </div></div>`;
}
