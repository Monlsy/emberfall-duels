// Emberfall Duels — game state, rendering, turns and combat.
// A three-lane card duel: play units and spells with ember, units strike at
// the end of their owner's turn, the Lantern Keeper answers with its own hand.

import { SUITS, LANES, POOL, buildDeck, cardById, elementBonus } from './cards.js';
import { choosePlay, keeperMood } from './ai.js';
import { sfx, setMuted, isMuted } from './audio.js';

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const params = new URLSearchParams(location.search);

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let S = null; // whole game state

function newSide(rng) {
  return {
    life: 24, deck: buildDeck(rng), hand: [], ember: 3, maxEmber: 3,
    fatigue: 0, emberPenalty: 0, overcharged: false,
  };
}

function newGame(seed) {
  const rng = mulberry32(seed);
  S = {
    rng, round: 1, busy: false, over: false, selected: -1,
    difficulty: $('difficulty').value,
    me: newSide(rng), foe: newSide(rng),
    lanes: LANES.map(() => ({ mine: null, foe: null })),
    log: [], stats: { played: 0, damage: 0, kills: 0, spells: 0 },
  };
  for (let i = 0; i < 5; i++) { drawCard('me', true); drawCard('foe', true); }
  log('The Keeper lights three lanterns. Your move, Wickbearer.');
}

function sideOf(who) { return who === 'me' ? S.me : S.foe; }
function other(who) { return who === 'me' ? 'foe' : 'me'; }
function laneUnit(who, laneIdx) { return who === 'me' ? S.lanes[laneIdx].mine : S.lanes[laneIdx].foe; }
function setLaneUnit(who, laneIdx, unit) {
  if (who === 'me') S.lanes[laneIdx].mine = unit; else S.lanes[laneIdx].foe = unit;
}

function log(msg) {
  S.log.push(msg);
  if (S.log.length > 4) S.log.shift();
  $('log').innerHTML = S.log.map((m, i) =>
    `<div class="log-line" style="opacity:${0.45 + 0.18 * i}">${m}</div>`).join('');
}

function drawCard(who, silent = false) {
  const side = sideOf(who);
  if (side.deck.length === 0) {
    side.fatigue += 1;
    damageHero(who, side.fatigue, 'fatigue');
    log(`${who === 'me' ? 'Your' : "The Keeper's"} deck is ash — fatigue burns for ${side.fatigue}.`);
    return null;
  }
  const card = side.deck.pop();
  if (side.hand.length >= 7) {
    log(`${who === 'me' ? 'Your hand is full' : "The Keeper's hand is full"} — ${card.name} burns away.`);
    return null;
  }
  side.hand.push(card);
  if (!silent) sfx.draw();
  return card;
}

// ---------- damage, healing, death ----------
function damageHero(who, amount, why = '') {
  if (amount <= 0 || S.over) return;
  const side = sideOf(who);
  side.life -= amount;
  if (who === 'foe') S.stats.damage += amount;
  floater(who === 'me' ? $('my-life') : $('foe-life'), `-${amount}`, 'hurt');
  sfx.heroHit();
  if (side.life <= 0) endGame(who === 'foe');
}

function healHero(who, amount) {
  const side = sideOf(who);
  const healed = Math.min(amount, 24 - side.life);
  if (healed <= 0) return;
  side.life += healed;
  floater(who === 'me' ? $('my-life') : $('foe-life'), `+${healed}`, 'heal');
  sfx.heal();
}

function damageUnit(who, laneIdx, amount) {
  const unit = laneUnit(who, laneIdx);
  if (!unit || amount <= 0) return 0;
  if (unit.ward) {
    unit.ward = false;
    log(`${unit.name}'s Ward shatters, negating the blow.`);
    floater(unitEl(who, laneIdx), 'WARD', 'ward');
    return 0;
  }
  unit.hp -= amount;
  floater(unitEl(who, laneIdx), `-${amount}`, 'hurt');
  if (unit.hp <= 0) {
    setLaneUnit(who, laneIdx, null);
    if (who === 'foe') S.stats.kills += 1;
    log(`${unit.name} crumbles to ash.`);
    sfx.death();
  }
  return amount;
}

// ---------- playing cards ----------
function legalLanes(card) {
  const lanes = [];
  for (let i = 0; i < 3; i++) {
    if (card.kind === 'unit' && S.lanes[i].mine) continue;
    lanes.push(i);
  }
  return lanes;
}

async function playCard(who, card, laneIdx) {
  const side = sideOf(who);
  side.ember -= card.cost;
  side.hand = side.hand.filter((c) => c.uid !== card.uid);
  if (who === 'me') { S.stats.played += 1; if (card.kind === 'spell') S.stats.spells += 1; }
  const foe = other(who);
  const laneName = LANES[laneIdx].name;

  if (card.kind === 'unit') {
    const home = LANES[laneIdx].suit === card.suit;
    const unit = {
      ...card, atk: card.atk + (home ? 1 : 0), hp: card.hp + (home ? 1 : 0),
      maxHp: card.hp + (home ? 1 : 0), ward: card.kw === 'ward', frozen: false, home, justPlayed: true,
    };
    setLaneUnit(who, laneIdx, unit);
    log(`${who === 'me' ? 'You play' : 'The Keeper plays'} <b>${card.name}</b> in ${laneName}${home ? ' (home lane +1/+1)' : ''}.`);
    (who === 'me' ? sfx.play : sfx.foePlay)();
    render();
    await wait(420);
    unit.justPlayed = false;
    await onArrival(who, card, laneIdx);
  } else {
    log(`${who === 'me' ? 'You cast' : 'The Keeper casts'} <b>${card.name}</b> on ${laneName}.`);
    render();
    await wait(300);
    await castSpell(who, card, laneIdx);
    log(`${card.name} fades. ${foe === 'me' ? 'Your' : "The Keeper's"} ${laneName} ${laneUnit(foe, laneIdx) ? 'still stands' : 'is open'}.`);
  }
  render();
}

async function onArrival(who, card, laneIdx) {
  const foe = other(who);
  switch (card.kw) {
    case 'surge': {
      sfx.burn();
      const target = laneUnit(foe, laneIdx);
      if (target) { log(`${card.name} surges — ${card.kwN} fire into ${target.name}.`); damageUnit(foe, laneIdx, card.kwN); }
      else { log(`${card.name} surges straight at ${foe === 'me' ? 'you' : 'the Keeper'}.`); damageHero(foe, card.kwN, 'surge'); }
      break;
    }
    case 'bloom': healHero(who, card.kwN); log(`${card.name} blooms, mending ${card.kwN}.`); break;
    case 'draw': drawCard(who); log(`${card.name} reads the tide — a card drawn.`); break;
    case 'frost': {
      const target = laneUnit(foe, laneIdx);
      if (target) { target.frozen = true; sfx.frost(); log(`${target.name} is frozen solid.`); }
      break;
    }
    case 'steal':
      sideOf(foe).emberPenalty += 1;
      sfx.ember();
      log(`${card.name} pockets a coal — ${foe === 'me' ? 'you lose' : 'the Keeper loses'} 1 ember next round.`);
      break;
    default: break;
  }
  render();
  await wait(320);
}

async function castSpell(who, card, laneIdx) {
  const foe = other(who);
  const target = laneUnit(foe, laneIdx);
  switch (card.effect) {
    case 'burn3':
      sfx.burn();
      if (target) damageUnit(foe, laneIdx, 3); else damageHero(foe, 3, 'spell');
      break;
    case 'freeze-draw':
      if (target) { target.frozen = true; sfx.frost(); log(`${target.name} is held in stillwater.`); }
      drawCard(who);
      break;
    case 'buff': {
      const own = laneUnit(who, laneIdx);
      if (own) { own.atk += 2; own.hp += 3; own.maxHp += 3; floater(unitEl(who, laneIdx), '+2/+3', 'heal'); sfx.heal(); }
      else healHero(who, 4);
      break;
    }
    case 'ember2':
      sideOf(who).ember += 2;
      sfx.ember();
      floater(who === 'me' ? $('my-ember') : $('foe-ember'), '+2 ◆', 'heal');
      break;
    case 'destroy':
      if (target) {
        setLaneUnit(foe, laneIdx, null);
        if (who === 'me') S.stats.kills += 1;
        log(`${target.name} is unmade by the rite.`);
        sfx.death();
      }
      damageHero(who, 2, 'rite');
      break;
    default: break;
  }
  render();
  await wait(360);
}

// ---------- combat ----------
async function combat(who) {
  const foe = other(who);
  for (let laneIdx = 0; laneIdx < 3 && !S.over; laneIdx++) {
    const unit = laneUnit(who, laneIdx);
    if (!unit) continue;
    if (unit.frozen) {
      unit.frozen = false;
      log(`${unit.name} thaws out and cannot strike.`);
      render();
      await wait(380);
      continue;
    }
    const strikes = unit.kw === 'swift' ? 2 : 1;
    for (let s = 0; s < strikes && !S.over; s++) {
      const attacker = laneUnit(who, laneIdx);
      if (!attacker) break;
      const el = unitEl(who, laneIdx);
      if (el) el.classList.add(who === 'me' ? 'lunge-up' : 'lunge-down');
      sfx.strike();
      await wait(300);
      const defender = laneUnit(foe, laneIdx);
      if (defender) {
        const bonus = elementBonus(attacker.suit, defender.suit);
        const dealt = damageUnit(foe, laneIdx, attacker.atk + bonus);
        if (bonus) log(`${SUITS[attacker.suit].name} overwhelms ${SUITS[defender.suit].name} (+2).`);
        if (attacker.kw === 'drain' && dealt) healHero(who, dealt);
      } else {
        const dealt = attacker.atk;
        damageHero(foe, dealt, 'strike');
        if (attacker.kw === 'drain') healHero(who, dealt);
        log(`${attacker.name} strikes ${foe === 'me' ? 'you' : 'the Keeper'} for ${dealt}.`);
      }
      render();
      await wait(340);
    }
  }
}

// ---------- turn flow ----------
async function endTurn() {
  if (S.busy || S.over) return;
  S.busy = true;
  S.selected = -1;
  render();
  banner('Your units strike!');
  await combat('me');
  if (S.over) return;
  banner("The Keeper's turn…");
  sfx.turn();
  await wait(500);
  await keeperTurn();
  if (S.over) return;
  // Player's new round.
  S.round += 1;
  startRound('me');
  banner(`Round ${S.round} — your move`);
  sfx.turn();
  S.busy = false;
  render();
}

function startRound(who) {
  const side = sideOf(who);
  side.maxEmber = Math.min(8, 2 + S.round); // 3 ember in round 1, +1 each round, cap 8
  side.ember = Math.max(0, side.maxEmber - side.emberPenalty);
  side.emberPenalty = 0;
  side.overcharged = false;
  drawCard(who);
}

async function keeperTurn() {
  startRound('foe');
  render();
  await wait(450);
  // Play cards one at a time so the player can read each decision.
  for (let guard = 0; guard < 8 && !S.over; guard++) {
    const view = {
      foeLife: S.foe.life, myLife: S.me.life, foeEmber: S.foe.ember,
      foeHand: S.foe.hand, lanes: S.lanes,
    };
    const choice = choosePlay(view, S.difficulty);
    if (!choice) break;
    revealFoeCard(choice.card);
    await wait(650);
    await playCard('foe', choice.card, choice.laneIdx);
    await wait(250);
  }
  if (S.over) return;
  banner('The Keeper strikes!');
  await combat('foe');
}

function revealFoeCard(card) {
  const backs = $('foe-hand').children;
  const idx = S.foe.hand.findIndex((c) => c.uid === card.uid);
  if (backs[idx]) {
    backs[idx].outerHTML = cardHTML(card, { mini: true, reveal: true });
  }
  sfx.pick();
}

function endGame(playerWon) {
  if (S.over) return;
  S.over = true;
  S.busy = false;
  setTimeout(() => showEnd(playerWon), 900);
  render();
}

function showEnd(playerWon) {
  $('table-screen').classList.add('hidden');
  $('title-screen').classList.add('hidden');
  $('end-screen').classList.remove('hidden');
  $('end-screen').className = `screen ${playerWon ? 'won' : 'lost'}`;
  $('end-glyph').textContent = playerWon ? '☀' : '☾';
  $('end-title').textContent = playerWon ? 'The lanterns bow to you' : 'Your wick goes dark';
  $('end-sub').innerHTML = playerWon
    ? `The Keeper douses its lanterns one by one and nods, almost proud.<br>Victory in round ${S.round} — ♥${Math.max(0, S.me.life)} of your light remains.`
    : `The Keeper trims your wick with gentle, terrible care.<br>Defeat in round ${S.round} — the Keeper still holds ♥${Math.max(0, S.foe.life)}.`;
  $('end-stats').innerHTML = [
    ['Rounds', S.round], ['Cards played', S.stats.played], ['Spells cast', S.stats.spells],
    ['Damage dealt', S.stats.damage], ['Units felled', S.stats.kills],
  ].map(([k, v]) => `<div class="stat-box"><b>${v}</b><span>${k}</span></div>`).join('');
  (playerWon ? sfx.win : sfx.lose)();
}

// ---------- rendering ----------
function cardHTML(card, { mini = false, reveal = false } = {}) {
  const suit = SUITS[card.suit];
  const stats = card.kind === 'unit'
    ? `<span class="stat atk" title="Attack">⚔ ${card.atk}</span><span class="stat hp" title="Health">♥ ${card.hp}</span>`
    : `<span class="stat spell-tag">SPELL</span>`;
  return `<div class="card suit-${card.suit}${mini ? ' mini' : ''}${reveal ? ' reveal' : ''}">
    <div class="card-top"><span class="cost" title="Ember cost"><i>${card.cost}</i></span>
      <span class="card-name">${card.name}</span><span class="card-suit">${suit.glyph}</span></div>
    <div class="card-art"><span class="art-glyph">${card.glyph}</span><span class="art-suit">${suit.glyph}</span></div>
    <div class="card-text">${card.text}</div>
    <div class="card-stats">${stats}</div>
  </div>`;
}

function unitHTML(unit, who, laneIdx) {
  const suit = SUITS[unit.suit];
  const hurt = unit.hp < unit.maxHp ? ' hurt' : '';
  const badges = [
    unit.ward ? '<span class="badge ward-badge" title="Ward">🛡</span>' : '',
    unit.frozen ? '<span class="badge frost-badge" title="Frozen">❄</span>' : '',
    unit.home ? '<span class="badge home-badge" title="Home lane +1/+1">⌂</span>' : '',
    unit.kw === 'swift' ? '<span class="badge" title="Swift: strikes twice">≫</span>' : '',
    unit.kw === 'drain' ? '<span class="badge" title="Drain">♡</span>' : '',
  ].join('');
  return `<div class="unit suit-${unit.suit}${hurt}${unit.justPlayed ? ' just-played' : ''}${unit.frozen ? ' frozen' : ''}"
      data-who="${who}" data-lane="${laneIdx}" title="${unit.name} — ${unit.text}">
    <div class="unit-art"><span>${unit.glyph}</span><span class="unit-suit">${suit.glyph}</span></div>
    <div class="unit-name">${unit.name}</div>
    <div class="unit-stats"><span class="stat atk">⚔ ${unit.atk}</span>${badges}<span class="stat hp">♥ ${unit.hp}</span></div>
  </div>`;
}

function unitEl(who, laneIdx) {
  return document.querySelector(`.unit[data-who="${who}"][data-lane="${laneIdx}"]`);
}

function render() {
  if (!S) return;
  $('foe-life').textContent = `♥ ${Math.max(0, S.foe.life)}`;
  $('my-life').textContent = `♥ ${Math.max(0, S.me.life)}`;
  $('foe-life-fill').style.width = `${Math.max(0, S.foe.life) / 24 * 100}%`;
  $('my-life-fill').style.width = `${Math.max(0, S.me.life) / 24 * 100}%`;
  $('foe-ember').textContent = `◆ ${S.foe.ember}`;
  $('my-ember').textContent = `◆ ${S.me.ember}/${S.me.maxEmber}`;
  $('foe-deck').textContent = `▤ ${S.foe.deck.length}`;
  $('my-deck').textContent = `▤ ${S.me.deck.length}`;
  $('round-label').textContent = `Round ${S.round}`;
  $('keeper-mood').textContent = keeperMood({ foeLife: S.foe.life, myLife: S.me.life, lanes: S.lanes });

  $('foe-hand').innerHTML = S.foe.hand.map(() =>
    '<div class="card-back" title="A card in the Keeper\'s hand"><span>🏮</span></div>').join('');

  const selected = S.selected >= 0 ? S.me.hand[S.selected] : null;
  const targets = selected && !S.busy ? legalLanes(selected) : [];
  $('lanes').innerHTML = LANES.map((lane, i) => {
    const foe = S.lanes[i].foe;
    const mine = S.lanes[i].mine;
    const pressure = (foe ? foe.atk : 0) - (mine ? mine.atk : 0);
    return `<div class="lane suit-${lane.suit}${targets.includes(i) ? ' targetable' : ''}" data-lane="${i}">
      <div class="lane-head"><span class="lane-glyph">${lane.glyph}</span> ${lane.name}
        <span class="lane-blurb">${lane.blurb}</span>
        <span class="lane-pressure" title="Lane pressure (Keeper attack minus yours)">${pressure > 0 ? '▼'.repeat(Math.min(3, pressure)) : pressure < 0 ? '▲'.repeat(Math.min(3, -pressure)) : '·'}</span>
      </div>
      <div class="slot foe-slot">${foe ? unitHTML(foe, 'foe', i) : '<div class="empty-slot">open lane — strikes hit the Keeper</div>'}</div>
      <div class="lane-divider"><span>${lane.glyph}</span></div>
      <div class="slot my-slot">${mine ? unitHTML(mine, 'me', i) : '<div class="empty-slot">your side is open</div>'}</div>
    </div>`;
  }).join('');
  document.querySelectorAll('.lane').forEach((el) => {
    el.addEventListener('click', () => onLaneClick(Number(el.dataset.lane)));
  });

  const n = S.me.hand.length;
  $('hand').innerHTML = S.me.hand.map((card, i) => {
    const afford = card.cost <= S.me.ember;
    return `<div class="hand-card${i === S.selected ? ' selected' : ''}${afford ? '' : ' unaffordable'}"
      style="--i:${i};--n:${n}" data-idx="${i}" title="${afford ? 'Click to select, then click a lane' : 'Not enough ember'}">
      ${cardHTML(card)}<span class="hand-key">${i + 1}</span></div>`;
  }).join('');
  document.querySelectorAll('.hand-card').forEach((el) => {
    el.addEventListener('click', () => selectCard(Number(el.dataset.idx)));
  });

  $('btn-end').disabled = S.busy || S.over;
  $('btn-overcharge').disabled = S.busy || S.over || S.me.overcharged || S.selected < 0;
  $('hint').textContent = S.over ? ''
    : S.busy ? 'The lanterns sway…'
    : selected ? `${selected.name} selected — click a glowing lane${selected.kind === 'unit' ? '' : ' to aim the spell'}, or X to overcharge it.`
    : 'Pick a card, then a glowing lane. Units strike when you end your turn.';
}

function banner(text) {
  const el = $('banner');
  el.textContent = text;
  el.classList.remove('hidden');
  el.classList.remove('banner-pop');
  void el.offsetWidth;
  el.classList.add('banner-pop');
  clearTimeout(banner.timer);
  banner.timer = setTimeout(() => el.classList.add('hidden'), 1400);
}

function floater(anchor, text, cls) {
  if (!anchor) return;
  const rect = anchor.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `floater ${cls}`;
  el.textContent = text;
  el.style.left = `${rect.left + rect.width / 2}px`;
  el.style.top = `${rect.top + rect.height / 3}px`;
  $('floaters').appendChild(el);
  setTimeout(() => el.remove(), 1300);
}

// ---------- player input ----------
function selectCard(idx) {
  if (S.busy || S.over) return;
  const card = S.me.hand[idx];
  if (!card) return;
  if (card.cost > S.me.ember && S.selected !== idx) {
    // Still allow selecting for overcharge.
    S.selected = idx;
    sfx.pick();
    render();
    $('hint').textContent = `${card.name} costs ${card.cost}◆ — overcharge it (X) or pick another card.`;
    return;
  }
  S.selected = S.selected === idx ? -1 : idx;
  sfx.pick();
  render();
}

async function onLaneClick(laneIdx) {
  if (S.busy || S.over || S.selected < 0) return;
  const card = S.me.hand[S.selected];
  if (!card) return;
  if (card.cost > S.me.ember) { sfx.denied(); return; }
  if (!legalLanes(card).includes(laneIdx)) {
    sfx.denied();
    $('hint').textContent = 'That lane already holds one of your units.';
    return;
  }
  S.busy = true;
  S.selected = -1;
  await playCard('me', card, laneIdx);
  S.busy = S.over;
  render();
}

async function overcharge() {
  if (S.busy || S.over || S.selected < 0 || S.me.overcharged) return;
  const card = S.me.hand[S.selected];
  S.me.hand.splice(S.selected, 1);
  S.selected = -1;
  S.me.overcharged = true;
  S.me.ember += 1;
  sfx.ember();
  log(`You feed <b>${card.name}</b> to the flame: +1 ◆.`);
  floater($('my-ember'), '+1 ◆', 'heal');
  render();
}

function startDuel(seed) {
  newGame(seed ?? Math.floor(Math.random() * 1e9));
  $('title-screen').classList.add('hidden');
  $('end-screen').classList.add('hidden');
  $('table-screen').classList.remove('hidden');
  render();
  banner('Round 1 — your move');
}

// ---------- ambient sky ----------
function initSky() {
  const canvas = $('sky');
  const ctx = canvas.getContext('2d');
  let w; let h; let motes = [];
  const resize = () => {
    w = canvas.width = innerWidth;
    h = canvas.height = innerHeight;
    motes = Array.from({ length: 70 }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: 0.8 + Math.random() * 2.2, v: 0.12 + Math.random() * 0.4,
      hue: [38, 205, 130][Math.floor(Math.random() * 3)], phase: Math.random() * 6.28,
    }));
  };
  resize();
  addEventListener('resize', resize);
  const tick = (t) => {
    ctx.clearRect(0, 0, w, h);
    for (const m of motes) {
      m.y -= m.v;
      m.x += Math.sin(t / 1600 + m.phase) * 0.25;
      if (m.y < -6) { m.y = h + 6; m.x = Math.random() * w; }
      const glow = 0.35 + 0.3 * Math.sin(t / 700 + m.phase);
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, 6.29);
      ctx.fillStyle = `hsla(${m.hue}, 85%, 68%, ${glow})`;
      ctx.shadowColor = `hsla(${m.hue}, 90%, 60%, 0.9)`;
      ctx.shadowBlur = 12;
      ctx.fill();
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// ---------- screenshot presets (real game states, for the entry's shots) ----------
function placeUnit(who, id, laneIdx, hpOverride) {
  const card = { ...cardById(id), uid: Math.floor(S.rng() * 1e9) };
  const home = LANES[laneIdx].suit === card.suit;
  const unit = {
    ...card, atk: card.atk + (home ? 1 : 0),
    hp: hpOverride ?? card.hp + (home ? 1 : 0), maxHp: card.hp + (home ? 1 : 0),
    ward: card.kw === 'ward', frozen: false, home, justPlayed: false,
  };
  setLaneUnit(who, laneIdx, unit);
  return unit;
}

function shotPreset(name) {
  startDuel(Number(params.get('seed') || 7));
  if (name === 'table') {
    S.round = 5;
    S.me.life = 17; S.foe.life = 14;
    S.me.maxEmber = 6; S.me.ember = 4;
    S.foe.maxEmber = 6; S.foe.ember = 2;
    placeUnit('me', 'ember-knight', 0);
    placeUnit('foe', 'frost-warden', 0, 4);
    placeUnit('me', 'moon-serpent', 1);
    placeUnit('foe', 'pyre-saint', 1, 5);
    placeUnit('me', 'thorn-druid', 2);
    placeUnit('foe', 'briar-stag', 2);
    S.me.hand = ['solar-lancer', 'flare-volley', 'wild-growth', 'mist-sprite', 'ashen-rite']
      .map((id) => ({ ...cardById(id), uid: Math.floor(S.rng() * 1e9) }));
    S.foe.hand = S.foe.hand.slice(0, 4);
    S.log = [];
    S.selected = 1; // Flare Volley selected: every lane glows as a spell target
    log('The Keeper plays <b>Briar Stag</b> in Root Hollow.');
    log('<b>Moon Serpent</b> drains the Pyre Saint — you mend 2.');
    log('Round 5. Dawn overwhelms Grove in the Sun Terrace (+2).');
    render();
  } else if (name === 'win' || name === 'loss') {
    S.round = name === 'win' ? 8 : 9;
    S.me.life = name === 'win' ? 9 : 0;
    S.foe.life = name === 'win' ? 0 : 11;
    S.stats = { played: 14, spells: 4, damage: 24, kills: 7 };
    S.over = true;
    showEnd(name === 'win');
  }
}

// ---------- wiring ----------
function init() {
  initSky();
  $('title-cards').innerHTML = ['pyre-saint', 'deep-leviathan', 'elder-treant']
    .map((id) => cardHTML(cardById(id))).join('');
  $('btn-start').addEventListener('click', () => { sfx.turn(); startDuel(); });
  $('btn-again').addEventListener('click', () => startDuel());
  $('btn-title').addEventListener('click', () => {
    $('end-screen').classList.add('hidden');
    $('title-screen').classList.remove('hidden');
  });
  $('btn-end').addEventListener('click', endTurn);
  $('btn-overcharge').addEventListener('click', overcharge);
  const help = (show) => $('help').classList.toggle('hidden', !show);
  $('btn-how').addEventListener('click', () => help(true));
  $('btn-help2').addEventListener('click', () => help(true));
  $('btn-help-close').addEventListener('click', () => help(false));
  $('help').addEventListener('click', (e) => { if (e.target === $('help')) help(false); });
  const mute = () => {
    setMuted(!isMuted());
    $('btn-mute').textContent = isMuted() ? '✕' : '♪';
  };
  $('btn-mute').addEventListener('click', mute);

  addEventListener('keydown', (e) => {
    const onTitle = !$('title-screen').classList.contains('hidden');
    const onEnd = !$('end-screen').classList.contains('hidden');
    if (e.key === 'm' || e.key === 'M') { mute(); return; }
    if (e.key === 'h' || e.key === 'H') { help($('help').classList.contains('hidden')); return; }
    if (e.key === 'Escape') { help(false); if (S) { S.selected = -1; render(); } return; }
    if (onTitle && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); startDuel(); return; }
    if (onEnd && e.key === 'Enter') { startDuel(); return; }
    if (!S || S.busy || S.over) return;
    if (e.key >= '1' && e.key <= '7') selectCard(Number(e.key) - 1);
    else if (e.key === 'q' || e.key === 'Q') onLaneClick(0);
    else if (e.key === 'w' || e.key === 'W') onLaneClick(1);
    else if (e.key === 'e' || e.key === 'E') onLaneClick(2);
    else if (e.key === 'x' || e.key === 'X') overcharge();
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); endTurn(); }
  });

  const shot = params.get('shot');
  if (shot) shotPreset(shot);
  // Exposed for automated play-testing in a real browser.
  window.__emberfall = { get state() { return S; }, startDuel, endTurn, selectCard, onLaneClick, POOL };
}

init();
