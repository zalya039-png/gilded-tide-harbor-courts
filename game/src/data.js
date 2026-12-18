// Gilded Tide — card data. Four harbour suits, ten ranks each: a 40-card
// court deck per captain. Every name, glyph and ability is original to
// this game. Pure data, no DOM, so the engine can be tested under Node.

export const SUITS = {
  tide:  { id: 'tide',  name: 'Tide',  glyph: '≋', color: '#2fb7c9', deep: '#0d5d73', soft: '#d9f4f7' },
  ember: { id: 'ember', name: 'Ember', glyph: '✦', color: '#f0763a', deep: '#8f3410', soft: '#ffe7d6' },
  thorn: { id: 'thorn', name: 'Thorn', glyph: '❧', color: '#5dbb63', deep: '#245c2c', soft: '#e2f4df' },
  star:  { id: 'star',  name: 'Star',  glyph: '★', color: '#e9b93c', deep: '#8a6410', soft: '#fdf0cd' },
};

export const ABILITIES = {
  surge:  { name: 'Surge',  text: '+2 power to each neighbouring pier' },
  anchor: { name: 'Anchor', text: 'Immune to Squall' },
  squall: { name: 'Squall', text: 'Foe cards here lose 1 power each' },
  gild:   { name: 'Gild',   text: 'Win this pier: double its damage' },
  mend:   { name: 'Mend',   text: 'On play: restore 2 life' },
  lantern:{ name: 'Lantern',text: 'On play: draw a card' },
};

// Ten ranks per suit. `ability` rides on the mid and high ranks so a hand
// always mixes plain muscle with a trick or two.
const RANKS = {
  tide: [
    ['Pebble Skiff', null], ['Foam Runner', null], ['Harbour Seal', 'lantern'],
    ['Kelp Drifter', null], ['Breakwater', 'anchor'], ['Current Dancer', 'surge'],
    ['Tide Caller', null], ['Storm Herald', 'squall'], ['Leviathan Pup', null],
    ['Mother of Tides', 'surge'],
  ],
  ember: [
    ['Cinder Imp', null], ['Lamp Lighter', 'lantern'], ['Coal Porter', null],
    ['Forge Hound', null], ['Kiln Guard', 'anchor'], ['Spark Juggler', null],
    ['Blaze Dancer', 'surge'], ['Ash Warden', null], ['Magma Golem', 'squall'],
    ['The Gilded Phoenix', 'gild'],
  ],
  thorn: [
    ['Seed Sprite', null], ['Moss Collector', 'mend'], ['Bramble Cat', null],
    ['Hedge Knight', 'anchor'], ['Vine Archer', null], ['Orchard Witch', 'mend'],
    ['Thorn Stag', null], ['Root Ancient', 'anchor'], ['Bloom Hydra', 'surge'],
    ['Queen of Briars', 'gild'],
  ],
  star: [
    ['Wish Moth', null], ['Chart Reader', 'lantern'], ['Comet Tail', null],
    ['Moon Ferryman', 'mend'], ['North Sentinel', 'anchor'], ['Orbit Weaver', 'surge'],
    ['Star Cartographer', null], ['Eclipse Herald', 'squall'], ['Void Leviathan', null],
    ['The First Lantern', 'gild'],
  ],
};

export function costFor(value) {
  if (value <= 3) return 1;
  if (value <= 6) return 2;
  if (value <= 9) return 3;
  return 4;
}

// One fresh 40-card deck (unshuffled). `owner` is stamped on every card so
// lane maths never has to guess whose card is whose.
export function buildDeck(owner) {
  const deck = [];
  for (const suitId of Object.keys(RANKS)) {
    RANKS[suitId].forEach(([name, ability], i) => {
      const value = i + 1;
      deck.push({
        uid: `${owner}-${suitId}-${value}`,
        owner, suit: suitId, value, cost: costFor(value), name, ability,
      });
    });
  }
  return deck;
}

export const PIERS = [
  { id: 0, name: 'Lantern Pier', note: 'where the ferries sleep' },
  { id: 1, name: 'Gilded Pier',  note: 'the court’s own dock' },
  { id: 2, name: 'Thorn Pier',   note: 'mind the briars' },
];

export const CAPTAINS = {
  player: { name: 'You · Captain Vale', title: 'of the Lantern Court', mark: '⚓' },
  foe:    { name: 'Captain Morvain',    title: 'of the Ember Court',   mark: '♜' },
};

export const DIFFICULTIES = {
  easy:   { label: 'Calm Seas',   blurb: 'Morvain plays loosely' },
  normal: { label: 'Crosswind',   blurb: 'a fair harbour duel' },
  hard:   { label: 'Storm Court', blurb: 'Morvain counts every coin' },
};
