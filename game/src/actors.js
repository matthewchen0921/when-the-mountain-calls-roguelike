// actors.js — who and what you meet on the pass.
// Every enemy telegraphs its intent a turn early (!), so an ordinary
// encounter is a choice — step aside, shove it onto bad ground, throw a
// stone to break its aim, hide behind a pine, or hold and strike —
// never just a dice roll you watch happen.

export const ENEMIES = {
  goat: {
    glyph: 'g', name: 'crag goat', hp: 7, atk: 3, speed: 1, grit: 1,
    color: '#e8dcc0', behavior: 'charger',
    tell: 'paws the scree — it will charge in a straight line',
    answer: 'step out of the red line, or shove it sideways',
  },
  wolf: {
    glyph: 'w', name: 'pass wolf', hp: 6, atk: 3, speed: 1, grit: 1,
    color: '#b9c4d6', behavior: 'flanker',
    tell: 'circles for your flank — it bites harder from the side',
    answer: 'back to a wall or pine so it cannot flank you',
  },
  rat: {
    glyph: 'r', name: 'rock-rat', hp: 4, atk: 2, speed: 1, grit: 1,
    color: '#d8a86a', behavior: 'thrower',
    tell: 'takes aim with a stone — pines and boulders block the throw',
    answer: 'break its line behind a pine, or throw a stone back',
  },
  shade: {
    glyph: 's', name: 'mist shade', hp: 8, atk: 4, speed: 1, grit: 2,
    color: '#9fd8e8', behavior: 'shade',
    tell: 'drifts through mist and dark — lantern light thins it',
    answer: 'raise the lantern (q) or lure it out of the mist',
  },
  troll: {
    glyph: 't', name: 'col troll', hp: 16, atk: 6, speed: 1, grit: 3,
    color: '#a8d88a', behavior: 'brute',
    tell: 'raises its club — next turn it smashes the tile you stand on',
    answer: 'move off the marked tile; shove it onto scree or ice',
  },
  beast: {
    glyph: 'W', name: 'the Great Beast', hp: 30, atk: 6, speed: 1, grit: 8,
    color: '#ff9a7a', behavior: 'beast',
    tell: 'the thing the quest names — wound it until it flees the pass',
    answer: 'use ground and gear; you need not kill it, only drive it out',
  },
};

// Gear gates the danger: each piece is found before the ground that
// wants it, and each also changes ordinary fights, not just doors.
export const GEAR = {
  rope: {
    glyph: '/', name: 'climbing rope', key: 'rope',
    use: 'cross chasms (v); shoves knock one tile farther',
  },
  lantern: {
    glyph: 'L', name: 'storm lantern', key: 'lantern',
    use: 'see in the Old Mine dark; q flares it to stun shades',
  },
  salt: {
    glyph: ':', name: 'salt pouch', key: 'salt',
    use: 'walk the cursed mist unharmed; breaks a curse at an altar',
  },
  crampons: {
    glyph: 'c', name: 'crampons', key: 'crampons',
    use: 'cross glacier ice (*) without sliding; sure footing in fights',
  },
  bell: {
    glyph: 'b', name: 'silver hand-bell', key: 'bell',
    use: 'q rings it: beasts and wolves hesitate a turn',
  },
};

export const ITEMS = {
  potion: { glyph: '!', name: 'trail tonic', use: 'Shift+H drinks it: +9 HP' },
  stones: { glyph: 'p', name: 'throwing stones', use: 'f throws one: breaks an aim, draws a beast' },
  ration: { glyph: 'd', name: 'hard ration', use: 'eaten on pickup: +4 HP' },
};

// Terrain the fight is fought on. Ground is a weapon here: a shove onto
// scree, ice, deep water or a chasm ends fights your sword would lose.
export const GROUND = {
  '#': { name: 'rock wall', color: '#5a6274' },
  '^': { name: 'bare peak', color: '#cfd8e8' },
  T: { name: 'pine (cover)', color: '#57b06a' },
  o: { name: 'boulder (cover)', color: '#9a8f7d' },
  '.': { name: 'trail', color: '#c9b896' },
  ',': { name: 'alpine grass', color: '#8fae6a' },
  ':': { name: 'snowfield', color: '#e8eef7' },
  '=': { name: 'pass bridge', color: '#d8b078' },
  '%': { name: 'scree', color: '#c98a5a', hazard: 'shoved onto scree: +3 damage, footing lost' },
  '*': { name: 'glacier ice', color: '#a8dcf2', hazard: 'ice: you slide without crampons' },
  '~': { name: 'tarn water', color: '#5a9ad8', hazard: 'deep water: wading costs your next step' },
  v: { name: 'chasm', color: '#7a6ad8', hazard: 'chasm: needs the climbing rope' },
  m: { name: 'cursed mist', color: '#b48ae0', hazard: 'cursed mist: drains HP without the salt pouch' },
  '+': { name: 'shrine door', color: '#ffd88a' },
  A: { name: 'shrine altar', color: '#ffe9a8' },
  '>': { name: 'trailhead — home', color: '#8affc0' },
  $: { name: 'the relic', color: '#ffd84a' },
  B: { name: 'the cursed bell', color: '#e08aff' },
};

export function isSolid(ch) {
  return ch === '#' || ch === '^' || ch === 'T' || ch === 'o';
}

export function blocksSight(ch) {
  return ch === '#' || ch === '^' || ch === 'T' || ch === 'o';
}
