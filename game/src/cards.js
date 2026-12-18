// Card pool for Emberfall Duels: three suits on an element wheel, plus neutral spells.
// Dawn (sun) beats Grove (leaf), Grove beats Tide (moon-diamond), Tide beats Dawn.

export const SUITS = {
  dawn:  { name: 'Dawn',  glyph: '☀', beats: 'grove', lane: 0 },
  tide:  { name: 'Tide',  glyph: '◆', beats: 'dawn',  lane: 1 },
  grove: { name: 'Grove', glyph: '❦', beats: 'tide',  lane: 2 },
  ash:   { name: 'Ash',   glyph: '✦', beats: null,    lane: -1 },
};

export const LANES = [
  { name: 'Sun Terrace',  suit: 'dawn',  glyph: '☀', blurb: 'Dawn units +1/+1 here' },
  { name: 'Moon Channel', suit: 'tide',  glyph: '◆', blurb: 'Tide units +1/+1 here' },
  { name: 'Root Hollow',  suit: 'grove', glyph: '❦', blurb: 'Grove units +1/+1 here' },
];

// kind: 'unit' | 'spell'. Units have atk/hp and optional keyword.
// Spells have an effect id resolved in main.js, aimed at a lane.
export const POOL = [
  // --- Dawn: aggressive, surge damage ---
  { id: 'cinder-imp',   name: 'Cinder Imp',    suit: 'dawn', kind: 'unit', cost: 1, atk: 2, hp: 1, glyph: '☼', text: 'Surge 1: burn the opposite lane for 1 on arrival.', kw: 'surge', kwN: 1 },
  { id: 'dawn-herald',  name: 'Dawn Herald',   suit: 'dawn', kind: 'unit', cost: 2, atk: 3, hp: 2, glyph: '☀', text: 'A loud little sunrise with a spear.' },
  { id: 'ember-knight', name: 'Ember Knight',  suit: 'dawn', kind: 'unit', cost: 3, atk: 3, hp: 4, glyph: '⚔', text: 'Ward: negates the first damage it takes.', kw: 'ward' },
  { id: 'solar-lancer', name: 'Solar Lancer',  suit: 'dawn', kind: 'unit', cost: 4, atk: 5, hp: 3, glyph: '♜', text: 'Swift: strikes twice each combat.', kw: 'swift' },
  { id: 'pyre-saint',   name: 'Pyre Saint',    suit: 'dawn', kind: 'unit', cost: 5, atk: 5, hp: 6, glyph: '♨', text: 'Surge 3: burn the opposite lane for 3 on arrival.', kw: 'surge', kwN: 3 },
  { id: 'flare-volley', name: 'Flare Volley',  suit: 'dawn', kind: 'spell', cost: 2, glyph: '✹', text: 'Deal 3 damage to the enemy unit in a lane (or its hero if empty).', effect: 'burn3' },

  // --- Tide: ward, frost, card draw ---
  { id: 'mist-sprite',  name: 'Mist Sprite',   suit: 'tide', kind: 'unit', cost: 1, atk: 1, hp: 3, glyph: '≈', text: 'Ward: negates the first damage it takes.', kw: 'ward' },
  { id: 'tide-oracle',  name: 'Tide Oracle',   suit: 'tide', kind: 'unit', cost: 2, atk: 1, hp: 4, glyph: '☾', text: 'On arrival: draw a card.', kw: 'draw' },
  { id: 'frost-warden', name: 'Frost Warden',  suit: 'tide', kind: 'unit', cost: 3, atk: 2, hp: 5, glyph: '❄', text: 'Frost: the opposite unit skips its next strike.', kw: 'frost' },
  { id: 'moon-serpent', name: 'Moon Serpent',  suit: 'tide', kind: 'unit', cost: 4, atk: 4, hp: 5, glyph: '≋', text: 'Drain: heals your hero for the damage it deals.', kw: 'drain' },
  { id: 'deep-leviathan', name: 'Deep Leviathan', suit: 'tide', kind: 'unit', cost: 6, atk: 7, hp: 8, glyph: '♆', text: 'Ward: negates the first damage it takes.', kw: 'ward' },
  { id: 'stillwater',   name: 'Stillwater',    suit: 'tide', kind: 'spell', cost: 1, glyph: '◌', text: 'Freeze the enemy unit in a lane and draw a card.', effect: 'freeze-draw' },

  // --- Grove: big bodies, healing ---
  { id: 'seedling',     name: 'Brave Seedling', suit: 'grove', kind: 'unit', cost: 1, atk: 1, hp: 2, glyph: '♣', text: 'Bloom 1: heal your hero 1 on arrival.', kw: 'bloom', kwN: 1 },
  { id: 'moss-brute',   name: 'Moss Brute',    suit: 'grove', kind: 'unit', cost: 2, atk: 2, hp: 5, glyph: '♧', text: 'Mostly moss. Entirely stubborn.' },
  { id: 'thorn-druid',  name: 'Thorn Druid',   suit: 'grove', kind: 'unit', cost: 3, atk: 3, hp: 4, glyph: '⚘', text: 'Bloom 3: heal your hero 3 on arrival.', kw: 'bloom', kwN: 3 },
  { id: 'briar-stag',   name: 'Briar Stag',    suit: 'grove', kind: 'unit', cost: 4, atk: 4, hp: 6, glyph: '♘', text: 'Drain: heals your hero for the damage it deals.', kw: 'drain' },
  { id: 'elder-treant', name: 'Elder Treant',  suit: 'grove', kind: 'unit', cost: 6, atk: 6, hp: 10, glyph: '♔', text: 'Bloom 4: heal your hero 4 on arrival.', kw: 'bloom', kwN: 4 },
  { id: 'wild-growth',  name: 'Wild Growth',   suit: 'grove', kind: 'spell', cost: 2, glyph: '✿', text: 'Give your unit in a lane +2/+3. If empty, heal your hero 4.', effect: 'buff' },

  // --- Ash: neutral tricks ---
  { id: 'ash-gambler',  name: 'Ash Gambler',   suit: 'ash', kind: 'unit', cost: 2, atk: 4, hp: 2, glyph: '♠', text: 'All in. Every hand, every time.' },
  { id: 'lantern-thief', name: 'Lantern Thief', suit: 'ash', kind: 'unit', cost: 3, atk: 3, hp: 3, glyph: '♟', text: 'On arrival: steal 1 ember from the enemy next round.', kw: 'steal' },
  { id: 'second-wick',  name: 'Second Wick',   suit: 'ash', kind: 'spell', cost: 1, glyph: '✧', text: 'Gain 2 ember this turn.', effect: 'ember2' },
  { id: 'ashen-rite',   name: 'Ashen Rite',    suit: 'ash', kind: 'spell', cost: 3, glyph: '☠', text: 'Destroy the enemy unit in a lane. You take 2 damage.', effect: 'destroy' },
];

const byId = new Map(POOL.map((c) => [c.id, c]));
export const cardById = (id) => byId.get(id);

// A 30-card deck: two copies of most cards, one of the biggest.
export function buildDeck(rng) {
  const ids = POOL.map((c) => c.id);
  // Second copies of the cheap, flexible cards round the deck out to 30.
  ids.push('cinder-imp', 'mist-sprite', 'stillwater', 'seedling', 'second-wick',
           'dawn-herald', 'tide-oracle', 'moss-brute');
  const deck = ids.map((id) => ({ ...byId.get(id), uid: Math.floor(rng() * 1e9) }));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function elementBonus(attackerSuit, defenderSuit) {
  return SUITS[attackerSuit]?.beats === defenderSuit ? 2 : 0;
}
