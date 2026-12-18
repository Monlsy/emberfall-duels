// The Lantern Keeper's brain: scores every legal play and picks the best few.
// It reads the board the way a player does — lane pressure, element matchups,
// lethal arithmetic — so its choices can be read and countered.

import { LANES, elementBonus } from './cards.js';

// state: { foeLife, myLife, foeEmber, lanes: [{mine, foe}], foeHand }
// A unit on the board: { atk, hp, suit, kw, frozen }
export function scorePlay(state, card, laneIdx, difficulty) {
  const lane = state.lanes[laneIdx];
  const mine = lane.foe;   // Keeper's own unit in this lane
  const theirs = lane.mine; // player's unit facing it
  let score = 0;

  if (card.kind === 'unit') {
    if (mine) return -Infinity; // lane occupied by own unit: cannot replace
    const home = LANES[laneIdx].suit === card.suit;
    const atk = card.atk + (home ? 1 : 0);
    const hp = card.hp + (home ? 1 : 0);
    score += atk * 2.1 + hp * 1.4 + (home ? 1.6 : 0);
    if (card.kw === 'ward') score += 2.2;
    if (card.kw === 'swift') score += atk * 1.5;
    if (card.kw === 'drain') score += 2.0;
    if (card.kw === 'draw') score += 2.6;
    if (card.kw === 'bloom') score += Math.min(card.kwN, 24 - state.foeLife) * 0.9;
    if (card.kw === 'steal') score += 1.8;
    if (card.kw === 'surge') {
      score += theirs ? Math.min(card.kwN, theirs.hp) * 1.8 : card.kwN * 1.6;
      if (theirs && card.kwN >= theirs.hp) score += 3; // clears the lane
    }
    if (card.kw === 'frost' && theirs) score += theirs.atk * 1.7;
    if (theirs) {
      // Blocking: value stopping their strike, and winning the trade.
      score += theirs.atk * 1.9;
      const dealt = atk + elementBonus(card.suit, theirs.suit);
      const taken = theirs.atk + elementBonus(theirs.suit, card.suit);
      if (dealt >= theirs.hp) score += 4 + theirs.atk;
      if (taken >= hp && card.kw !== 'ward') score -= 3.5;
      if (elementBonus(card.suit, theirs.suit)) score += 1.5;
    } else {
      // Open lane: face damage races the player.
      score += atk * 1.8;
      if (atk >= state.myLife) score += 60; // lethal
      else if (atk >= state.myLife - 4) score += 6;
    }
    // Don't waste a giant into a lane the player will simply out-trade cheaply,
    // unless it blocks something scarier.
    if (difficulty !== 'gentle' && card.cost >= 5 && theirs && theirs.atk <= 2) score -= 2;
  } else {
    switch (card.effect) {
      case 'burn3':
        if (theirs) {
          score += Math.min(3, theirs.hp) * 2.2 + (theirs.hp <= 3 ? 4 + theirs.atk : 0);
        } else {
          score += 3 * 1.7 + (state.myLife <= 3 ? 60 : 0);
        }
        break;
      case 'freeze-draw':
        score += 2.4 + (theirs ? theirs.atk * 1.8 : 0);
        break;
      case 'buff':
        score += mine ? 5.5 + (mine.hp <= 3 ? 2 : 0) : Math.min(4, 24 - state.foeLife) * 1.1;
        break;
      case 'ember2':
        // Only worth it if it unlocks a bigger play still in hand.
        score += state.foeHand.some((c) => c.cost > state.foeEmber && c.cost <= state.foeEmber + 2 - card.cost)
          ? 3.2 : -2;
        break;
      case 'destroy':
        score += theirs ? 3 + theirs.atk * 2.2 + theirs.hp * 0.8 : -Infinity;
        if (state.foeLife <= 4) score -= 8; // the rite bites back
        break;
      default:
        score += 1;
    }
  }

  // Spend ember efficiently, but keep a little noise so the Keeper feels alive.
  score += card.cost * 0.35;
  const noise = difficulty === 'gentle' ? 3.2 : difficulty === 'keen' ? 1.4 : 0.5;
  score += (Math.random() - 0.5) * noise;
  return score;
}

// Returns the single best {card, laneIdx, score} the Keeper can afford, or null.
export function choosePlay(state, difficulty) {
  let best = null;
  for (const card of state.foeHand) {
    if (card.cost > state.foeEmber) continue;
    for (let laneIdx = 0; laneIdx < 3; laneIdx++) {
      const score = scorePlay(state, card, laneIdx, difficulty);
      if (score === -Infinity) continue;
      if (!best || score > best.score) best = { card, laneIdx, score };
    }
  }
  // A play must be worth doing; otherwise the Keeper holds its cards.
  if (best && best.score < 2.2) return null;
  return best;
}

export function keeperMood(state) {
  if (state.foeLife <= 6) return '— its flame gutters…';
  if (state.myLife <= 6) return '— it smells your wick burning low';
  const pressure = state.lanes.reduce((n, l) => n + (l.foe ? l.foe.atk : 0), 0);
  if (pressure >= 9) return '— the lanterns lean closer';
  if (pressure === 0) return '— it watches, patient as dusk';
  return '— it hums an old counting-song';
}
