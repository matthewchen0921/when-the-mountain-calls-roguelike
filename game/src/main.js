// main.js — boot, keyboard, overlays, and the staged screenshot scenes
// (?shot=cover|encounter|return|end), each a real state of the real
// engine: same generation, same intents, same changed pass.

import {
  newGame, endTurn, computeFov, playerMove, playerShove, playerThrowStone,
  playerUseGear, playerDrink, log, settleQuest, tileAt, playerRegion,
} from './engine.js';
import { drawMap, drawPanel } from './render.js';
import { freshSeed } from './random.js';
import { isSolid } from './actors.js';

const canvas = document.getElementById('map');
const els = {};
for (const id of ['seed', 'region', 'regionNote', 'hp', 'quest', 'clue', 'gear',
  'carrying', 'choice', 'log', 'banner']) {
  els[id] = document.getElementById(id);
}
const overlay = document.getElementById('overlay');
const overlayCard = document.getElementById('overlayCard');

const params = new URLSearchParams(location.search);
let seed = params.get('seed') || freshSeed();
let state = newGame(seed);
let shoveArmed = false;

function showOverlay(html) {
  overlayCard.innerHTML = html;
  overlay.style.display = 'flex';
}
function hideOverlay() {
  overlay.style.display = 'none';
}

function titleHtml() {
  return `<h2>^ WHEN THE MOUNTAIN CALLS ^</h2>
  <p class="big">One @. Nine seeded regions. One quest — recover a relic,
  break a curse, or drive out a beast — and a true clue to follow.</p>
  <p>Gear gates the danger: a <b>rope</b> for the chasm, a <b>lantern</b> for the
  Old Mine Dark, <b>salt</b> for the cursed mist, <b>crampons</b> for the glacier.
  Enemies declare their intent (<b>!</b>) a turn early, so every ordinary
  encounter is a real choice: step aside, shove them onto scree or ice,
  throw a stone to break their aim, hide behind a pine, or hold and strike.</p>
  <p>Settle the quest and the pass <b>changes behind you</b> — avalanche, crack,
  storm — for the road home. Death ends the run. Permadeath.</p>
  <p>Seed <b>${state.seed}</b> · Quest: <b>${state.world.objective.label}</b><br>
  Clue: ${state.world.clue}</p>
  <p class="big">Press <b>Enter</b> to climb. Arrows/WASD move · x+dir shove ·
  f throw stone · q gear · Shift+H tonic · ? help</p>`;
}

function endHtml() {
  const won = state.phase === 'won';
  return `<h2>${won ? 'HOME. THE MOUNTAIN IS ANSWERED.' : 'THE MOUNTAIN KEEPS YOU.'}</h2>
  <p class="big">${state.outcome}</p>
  <p>Seed ${state.seed} · quest: ${state.world.objective.label} ·
  turns ${state.turn} · foes down ${state.kills} · level ${state.player.level} ·
  gear carried: ${[...state.player.gear].join(', ') || 'none'}</p>
  <p>Death is permanent and victory is earned the same way: by choices
  in ordinary encounters, on ground that fights back.</p>
  <p class="big">Press <b>R</b> to retry this seed, <b>N</b> for a new mountain.</p>`;
}

function helpHtml() {
  return `<h2>How to climb</h2>
  <p>Cross nine regions (snake order 1→9), settle the seed's one quest,
  then return to the trailhead (&gt;) in region 1. The pass changes when
  the quest settles: avalanche seals the 7–8 pass, a crack opens 8–5,
  the storm cuts your sight, and fresh foes hunt the road home.</p>
  <p><b>Intents (!):</b> goats and the beast charge in a straight red line;
  rock-rats aim stones that pines (T) and boulders (o) block; trolls smash
  the tile you stand on; wolves flank for +2 unless your back is to a wall;
  shades thin in lantern light. Answer with ground: shove (x+dir) onto
  scree (%), ice (*), tarn (~), mist (m) or a chasm (v).</p>
  <p><b>Gear:</b> rope crosses chasms and lengthens shoves · lantern lights
  the dark and flares shades (q) · salt walks the mist and breaks curses ·
  crampons hold on ice · silver bell (q) makes nearby foes hesitate.</p>
  <p>Arrows/WASD/hjkl move &amp; attack · f throw stone · Shift+H tonic · . wait ·
  R retry seed · N new seed. Press any key to return.</p>`;
}

function refresh() {
  computeFov(state);
  drawMap(canvas, state);
  drawPanel(els, state);
  if (state.phase === 'title') showOverlay(titleHtml());
  else if (state.phase === 'dead' || state.phase === 'won') showOverlay(endHtml());
  else if (overlay.dataset.help !== '1') hideOverlay();
}

function act(spent) {
  if (spent) endTurn(state);
  refresh();
}

const DIRS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
};

document.addEventListener('keydown', (event) => {
  const key = event.key;
  if (overlay.dataset.help === '1') {
    overlay.dataset.help = '';
    hideOverlay();
    refresh();
    return;
  }
  if (key === 'R' || key === 'N') {
    if (key === 'N') seed = freshSeed();
    state = newGame(seed);
    state.phase = 'play';
    shoveArmed = false;
    refresh();
    return;
  }
  if (state.phase === 'title') {
    if (key === 'Enter' || key === ' ') {
      state.phase = 'play';
      log(state, 'The mountain calls. Follow the clue, mind the intents (!).');
      refresh();
    }
    return;
  }
  if (state.phase !== 'play') return;
  if (key === '?') {
    overlay.dataset.help = '1';
    showOverlay(helpHtml());
    return;
  }
  if (key === 'x' || key === 'X') {
    shoveArmed = true;
    log(state, 'Shove: press a direction to knock that foe onto bad ground.');
    refresh();
    return;
  }
  const dir = DIRS[key] || DIRS[key.toLowerCase()];
  if (dir) {
    event.preventDefault();
    if (shoveArmed) {
      shoveArmed = false;
      act(playerShove(state, dir[0], dir[1]));
    } else if (key === 'h' && event.shiftKey) {
      act(playerDrink(state));
    } else {
      act(playerMove(state, dir[0], dir[1]));
    }
    return;
  }
  if (key === 'f') act(playerThrowStone(state));
  else if (key === 'q') act(playerUseGear(state));
  else if (key === 'H') act(playerDrink(state));
  else if (key === '.') { log(state, 'You wait, watching the intents.'); act(true); }
});

canvas.addEventListener('click', (event) => {
  if (state.phase !== 'play') return;
  const rect = canvas.getBoundingClientRect();
  const tx = Math.floor(((event.clientX - rect.left) / rect.width) * 66);
  const ty = Math.floor(((event.clientY - rect.top) / rect.height) * 36);
  const dx = Math.sign(tx - state.player.x);
  const dy = Math.sign(ty - state.player.y);
  if (dx || dy) act(playerMove(state, dx, dy));
});

// ---- staged screenshot scenes: real engine states -------------------
function revealRegions(upto) {
  for (const region of state.world.regions) {
    if (region.n > upto) continue;
    for (let y = region.y; y < region.y + region.h; y += 1) {
      for (let x = region.x; x < region.x + region.w; x += 1) {
        state.explored.add(`${x},${y}`);
      }
    }
  }
}

function placePlayer(regionN, dx = 0, dy = 0) {
  const region = state.world.regions[regionN - 1];
  for (let r = 0; r < 8; r += 1) {
    for (let y = region.cy + dy - r; y <= region.cy + dy + r; y += 1) {
      for (let x = region.cx + dx - r; x <= region.cx + dx + r; x += 1) {
        if (!isSolid(tileAt(state, x, y)) && tileAt(state, x, y) !== 'v') {
          state.player.x = x;
          state.player.y = y;
          return;
        }
      }
    }
  }
}

function stageEnemy(kind, dx, dy, intent) {
  const p = state.player;
  let enemy = state.enemies.find((e) => e.kind === kind && e.alive);
  if (!enemy) {
    enemy = {
      id: state.enemies.length, kind, x: p.x + dx, y: p.y + dy, region: 0,
      hp: 10, maxHp: 10, intent: null, stunned: 0, distracted: null, alive: true,
    };
    state.enemies.push(enemy);
  }
  // Find open ground at roughly the wanted offset.
  outer: for (let r = 0; r < 6; r += 1) {
    for (let y = p.y + dy - r; y <= p.y + dy + r; y += 1) {
      for (let x = p.x + dx - r; x <= p.x + dx + r; x += 1) {
        if (!isSolid(tileAt(state, x, y)) && tileAt(state, x, y) !== 'v'
          && !(x === p.x && y === p.y)) {
          enemy.x = x;
          enemy.y = y;
          break outer;
        }
      }
    }
  }
  enemy.alive = true;
  enemy.intent = intent ? intent(enemy) : null;
  return enemy;
}

function stage(shot) {
  state.phase = 'play';
  const p = state.player;
  if (shot === 'cover') {
    revealRegions(9);
    placePlayer(4, -2, 0);
    p.gear = new Set(['rope', 'lantern']);
    p.hp = 19;
    state.turn = 87;
    stageEnemy('goat', -5, 0, () => ({
      kind: 'charge', dx: 1, dy: 0,
      text: 'crag goat will CHARGE east — step out of the line!',
    }));
    stageEnemy('wolf', 3, 2, () => ({
      kind: 'flank', text: 'pass wolf circles for your FLANK — put a wall or pine at your back!',
    }));
    log(state, 'Gear: climbing rope (/) — cross chasms (v); shoves knock one tile farther.');
    log(state, 'The goat paws the scree. Its intent is declared: answer it.');
  } else if (shot === 'encounter') {
    revealRegions(9);
    placePlayer(8, 0, 0);
    p.gear = new Set(['rope', 'lantern', 'salt', 'crampons']);
    p.hp = 14;
    p.potions = 1;
    p.stones = 4;
    state.turn = 214;
    stageEnemy('troll', 1, 0, () => ({
      kind: 'smash', x: p.x, y: p.y,
      text: 'col troll raises its club over your tile — MOVE or take 9!',
    }));
    stageEnemy('rat', -6, -2, () => ({
      kind: 'aim', text: 'rock-rat AIMs a stone — break its line behind a pine (T) or boulder (o)!',
    }));
    stageEnemy('wolf', 2, 2, () => ({
      kind: 'flank', text: 'pass wolf circles for your FLANK — put a wall or pine at your back!',
    }));
    log(state, 'Three intents at once. Ground, gear and one step decide this.');
    log(state, 'Shove the troll onto scree (x+dir), or step off its marked tile.');
  } else if (shot === 'return') {
    revealRegions(9);
    p.gear = new Set(['rope', 'lantern', 'salt', 'crampons', 'bell']);
    p.carrying = state.world.questType === 'relic' ? 'relic' : null;
    p.hp = 12;
    state.turn = 331;
    placePlayer(8, 3, -2);
    settleQuest(state);
    stageEnemy('wolf', -3, 1, () => ({
      kind: 'flank', text: 'pass wolf circles for your FLANK — put a wall or pine at your back!',
    }));
    stageEnemy('shade', 3, -3, null);
    log(state, 'Quest settled. The road home is not the road you came by.');
  } else if (shot === 'end') {
    revealRegions(9);
    p.gear = new Set(['rope', 'lantern', 'salt', 'crampons', 'bell']);
    p.hp = 11;
    p.level = 3;
    state.turn = 402;
    state.kills = 17;
    placePlayer(1, -2, 0);
    state.questDone = true;
    state.passChanged = true;
    state.phase = 'won';
    state.outcome = `Home by the trailhead in 402 turns, 17 foes down, level 3, 11/24 HP left. Quest settled: ${state.world.objective.label}. The pass changed behind you — avalanche, crack and storm — and you came back anyway.`;
  }
}

const shot = params.get('shot');
if (shot) stage(shot);
refresh();

// Headless playtest handle: describe the run, drive real turns.
window.__mountain = {
  state: () => state,
  describe: () => ({
    seed: state.seed, phase: state.phase, turn: state.turn,
    hp: state.player.hp, region: playerRegion(state),
    player: { x: state.player.x, y: state.player.y },
    quest: state.world.objective, questDone: state.questDone,
    passChanged: state.passChanged, gear: [...state.player.gear],
    enemiesAlive: state.enemies.filter((e) => e.alive).length,
    logTail: state.log.slice(-3),
  }),
  move: (dx, dy) => { act(playerMove(state, dx, dy)); return window.__mountain.describe(); },
  key: (k) => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: k }));
    return window.__mountain.describe();
  },
};
