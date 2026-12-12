// engine.js — one keyboard turn at a time. Enemies declare an intent
// (charge, aim, smash, flank) a turn before it lands, ground hurts,
// gear answers specific dangers, and settling the quest changes the
// pass behind you. Death is permanent; the run reports its outcome.

import { generateWorld, regionAt, W, H } from './world.js';
import { ENEMIES, GEAR, ITEMS, isSolid, blocksSight } from './actors.js';
import { makeRng } from './random.js';

export function newGame(seed) {
  const world = generateWorld(seed);
  const state = {
    seed,
    world,
    tiles: world.tiles.map((row) => row.slice()),
    player: {
      x: world.playerStart.x, y: world.playerStart.y,
      hp: 24, maxHp: 24, atk: 4, grit: 0, level: 1,
      gear: new Set(), potions: 1, stones: 3, carrying: null,
    },
    enemies: world.enemySpots.map((spot, i) => ({
      id: i, kind: spot.kind, x: spot.x, y: spot.y, region: spot.region,
      hp: ENEMIES[spot.kind].hp, maxHp: ENEMIES[spot.kind].hp,
      intent: null, stunned: 0, distracted: null, alive: true,
    })),
    gearOnGround: world.gearSpots.map((g) => ({ ...g, taken: false })),
    itemsOnGround: world.itemSpots.map((g) => ({ ...g, taken: false })),
    turn: 0, kills: 0, phase: 'title', // title | play | dead | won
    questDone: false, passChanged: false, outcome: '',
    log: [], explored: new Set(), visible: new Set(),
    rng: makeRng(`${seed}:run`),
    banner: '',
  };
  log(state, `Seed ${seed}. ${world.objective.label}.`);
  log(state, `Clue: ${world.clue}`);
  computeFov(state);
  return state;
}

export function log(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

export function tileAt(state, x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return '#';
  return state.tiles[y][x];
}

export function enemyAt(state, x, y) {
  return state.enemies.find((e) => e.alive && e.x === x && e.y === y) || null;
}

export function playerRegion(state) {
  return regionAt(state.player.x, state.player.y);
}

// Can the player stand here, given the gear they carry?
export function passableForPlayer(state, x, y) {
  const ch = tileAt(state, x, y);
  if (isSolid(ch)) return false;
  if (ch === 'v' && !state.player.gear.has('rope')) return false;
  return true;
}

function passableForEnemy(state, x, y) {
  const ch = tileAt(state, x, y);
  if (isSolid(ch) || ch === 'v') return false;
  return true;
}

export function lineOfSight(state, x1, y1, x2, y2) {
  const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) * 2;
  for (let i = 1; i < steps; i += 1) {
    const x = Math.round(x1 + ((x2 - x1) * i) / steps);
    const y = Math.round(y1 + ((y2 - y1) * i) / steps);
    if (blocksSight(tileAt(state, x, y))) return false;
  }
  return true;
}

// Field of view: generous on the open pass, a candle's worth in the
// Old Mine Dark without the lantern. Explored ground stays as memory.
export function computeFov(state) {
  const p = state.player;
  const region = state.world.regions[playerRegion(state) - 1];
  let radius = p.gear.has('lantern') ? 11 : 9;
  if (region.dark && !p.gear.has('lantern')) radius = 3;
  if (state.passChanged) radius = Math.max(5, radius - 2); // storm
  state.visible = new Set();
  for (let y = p.y - radius; y <= p.y + radius; y += 1) {
    for (let x = p.x - radius; x <= p.x + radius; x += 1) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const d = Math.hypot(x - p.x, y - p.y);
      if (d <= radius && (d <= 1.5 || lineOfSight(state, p.x, p.y, x, y))) {
        state.visible.add(`${x},${y}`);
        state.explored.add(`${x},${y}`);
      }
    }
  }
}

function hurtPlayer(state, amount, why) {
  const p = state.player;
  p.hp -= amount;
  log(state, `${why} (-${amount} HP)`);
  if (p.hp <= 0 && state.phase === 'play') {
    p.hp = 0;
    state.phase = 'dead';
    state.outcome = `Died in ${state.world.regions[playerRegion(state) - 1].name} (region ${playerRegion(state)} of 9) on turn ${state.turn}, quest ${state.questDone ? 'settled but the way home unfinished' : 'unsettled'}. The mountain keeps the rest.`;
    log(state, 'You die. Death ends the run — permadeath, no reload.');
  }
}

function hurtEnemy(state, enemy, amount, why) {
  enemy.hp -= amount;
  log(state, `${why} (-${amount})`);
  if (enemy.kind === 'beast' && enemy.hp <= Math.floor(enemy.maxHp / 3) && enemy.alive) {
    enemy.alive = false;
    log(state, 'The Great Beast breaks and flees over the summit crack — driven out!');
    settleQuest(state);
    return;
  }
  if (enemy.hp <= 0 && enemy.alive) {
    enemy.alive = false;
    state.kills += 1;
    const grit = ENEMIES[enemy.kind].grit;
    state.player.grit += grit;
    log(state, `The ${ENEMIES[enemy.kind].name} is down. (+${grit} grit)`);
    if (state.player.grit >= state.player.level * 5) {
      state.player.level += 1;
      state.player.maxHp += 4;
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 6);
      log(state, `Hardened by the climb: level ${state.player.level}, +4 max HP.`);
    }
  }
}

// Settling the quest changes the pass: avalanche, crack, storm, and
// fresh teeth on the road home. The way back is a new problem.
export function settleQuest(state) {
  if (state.questDone) return;
  state.questDone = true;
  state.passChanged = true;
  for (const t of state.world.avalancheTiles) state.tiles[t.y][t.x] = 'o';
  for (const t of state.world.crackTiles) state.tiles[t.y][t.x] = '=';
  state.banner = 'THE PASS HAS CHANGED — avalanche sealed the Glacier Tongue pass; a crack opened between the Lairing Rocks and the Old Mine. Storm rising. Get home to the trailhead (>)!';
  log(state, state.banner);
  // Return-journey ambushes on the new route home.
  const spawns = [
    { kind: 'wolf', region: 5 }, { kind: 'shade', region: 5 },
    { kind: 'goat', region: 3 }, { kind: 'wolf', region: 2 },
  ];
  for (const spawn of spawns) {
    const region = state.world.regions[spawn.region - 1];
    for (let tries = 0; tries < 60; tries += 1) {
      const x = region.x + state.rng.int(1, region.w - 2);
      const y = region.y + state.rng.int(1, region.h - 2);
      if (passableForEnemy(state, x, y) && !enemyAt(state, x, y)
        && Math.hypot(x - state.player.x, y - state.player.y) > 6) {
        state.enemies.push({
          id: state.enemies.length, kind: spawn.kind, x, y, region: spawn.region,
          hp: ENEMIES[spawn.kind].hp, maxHp: ENEMIES[spawn.kind].hp,
          intent: null, stunned: 0, distracted: null, alive: true,
        });
        break;
      }
    }
  }
}

// ---- player actions -------------------------------------------------
// Each returns true when it spends the turn (enemies then act).

export function playerMove(state, dx, dy) {
  const p = state.player;
  const x = p.x + dx;
  const y = p.y + dy;
  const foe = enemyAt(state, x, y);
  if (foe) {
    const dmg = p.atk + state.rng.int(0, 2);
    hurtEnemy(state, foe, dmg, `You strike the ${ENEMIES[foe.kind].name}`);
    return true;
  }
  const ch = tileAt(state, x, y);
  if (ch === 'v' && !p.gear.has('rope')) {
    log(state, 'A chasm (v). Without a climbing rope there is no crossing — the clue said where one lies.');
    return false;
  }
  if (!passableForPlayer(state, x, y)) {
    if (ch === 'T') log(state, 'Pine (T): solid, and good cover against thrown stones.');
    return false;
  }
  p.x = x;
  p.y = y;
  if (ch === 'v') log(state, 'You cross the chasm on your rope, hand over hand.');
  if (ch === '*' && !p.gear.has('crampons')) {
    // Ice slides you one tile farther, if the way is open.
    const sx = x + dx;
    const sy = y + dy;
    if (passableForPlayer(state, sx, sy) && !enemyAt(state, sx, sy)) {
      p.x = sx;
      p.y = sy;
      log(state, 'Glacier ice (*) slides you onward — crampons would hold.');
    }
  }
  if (ch === 'm' && !p.gear.has('salt')) {
    hurtPlayer(state, 1, 'Cursed mist (m) seeps into your lungs');
  }
  pickUp(state);
  checkObjectiveTiles(state);
  return true;
}

function pickUp(state) {
  const p = state.player;
  for (const g of state.gearOnGround) {
    if (!g.taken && g.x === p.x && g.y === p.y) {
      g.taken = true;
      p.gear.add(g.key);
      log(state, `Gear: ${GEAR[g.key].name} (${GEAR[g.key].glyph}) — ${GEAR[g.key].use}.`);
    }
  }
  for (const item of state.itemsOnGround) {
    if (!item.taken && item.x === p.x && item.y === p.y) {
      item.taken = true;
      if (item.kind === 'potion') { p.potions += 1; log(state, 'Picked up a trail tonic (!). Shift+H drinks it.'); }
      if (item.kind === 'stones') { p.stones += 3; log(state, 'Picked up throwing stones (p). f throws one.'); }
      if (item.kind === 'ration') {
        p.hp = Math.min(p.maxHp, p.hp + 4);
        log(state, 'You eat the hard ration (d). +4 HP.');
      }
    }
  }
}

function checkObjectiveTiles(state) {
  const p = state.player;
  const ch = tileAt(state, p.x, p.y);
  const obj = state.world.objective;
  if (ch === '$' && obj.type === 'relic' && !state.questDone) {
    p.carrying = 'relic';
    state.tiles[p.y][p.x] = '.';
    log(state, 'You lift the Sun Relic ($). It is warm. Now get it home.');
    settleQuest(state);
  }
  if (ch === 'B' && obj.type === 'curse' && !p.carrying) {
    p.carrying = 'cursed bell';
    state.tiles[p.y][p.x] = '.';
    log(state, 'You take the cursed bell (B). It tolls when no hand moves it. Carry it to the altar (A) in region 9 — salt breaks curses.');
  }
  if (ch === 'A' && obj.type === 'curse' && p.carrying === 'cursed bell' && !state.questDone) {
    if (p.gear.has('salt')) {
      p.carrying = null;
      log(state, 'Salt on the altar, bell on the salt: the curse breaks like thin ice.');
      settleQuest(state);
    } else {
      log(state, 'The altar wants salt to break this curse. The salt pouch lies in the Old Mine Dark (region 5).');
    }
  }
  if (ch === '>' && state.questDone && state.phase === 'play') {
    state.phase = 'won';
    state.outcome = `Home by the trailhead in ${state.turn} turns, ${state.kills} foes down, level ${p.level}, ${p.hp}/${p.maxHp} HP left. Quest settled: ${obj.label}. The mountain called; you answered and came back.`;
    log(state, 'Home. The run is won.');
  } else if (ch === '>' && !state.questDone) {
    log(state, 'The trailhead (>). Leaving now abandons the quest — settle it first, then come back here.');
  }
}

export function playerShove(state, dx, dy) {
  const p = state.player;
  const foe = enemyAt(state, p.x + dx, p.y + dy);
  if (!foe) { log(state, 'Nothing there to shove.'); return false; }
  const dist = p.gear.has('rope') ? 3 : 2;
  let moved = 0;
  for (let i = 0; i < dist; i += 1) {
    const nx = foe.x + dx;
    const ny = foe.y + dy;
    const ch = tileAt(state, nx, ny);
    if (ch === 'v') {
      foe.x = nx; foe.y = ny; moved += 1;
      hurtEnemy(state, foe, 99, `You shove the ${ENEMIES[foe.kind].name} into the chasm`);
      foe.intent = null;
      return true;
    }
    if (!passableForEnemy(state, nx, ny) || enemyAt(state, nx, ny)) break;
    foe.x = nx; foe.y = ny; moved += 1;
  }
  foe.intent = null;
  if (moved === 0) {
    hurtEnemy(state, foe, 2, `You slam the ${ENEMIES[foe.kind].name} against the rock`);
  } else {
    const ground = tileAt(state, foe.x, foe.y);
    let dmg = 1;
    let why = `You shove the ${ENEMIES[foe.kind].name} back ${moved}`;
    if (ground === '%') { dmg = 4; why += ' onto scree (%)'; }
    if (ground === '*') { dmg = 3; why += ' skidding across the ice (*)'; foe.stunned = 1; }
    if (ground === '~') { dmg = 3; why += ' into the tarn (~)'; foe.stunned = 1; }
    if (ground === 'm') { dmg = 3; why += ' into the cursed mist (m)'; }
    hurtEnemy(state, foe, dmg, why);
  }
  return true;
}

export function playerThrowStone(state) {
  const p = state.player;
  if (p.stones <= 0) { log(state, 'No stones left. Look for (p) on the trail.'); return false; }
  const targets = state.enemies.filter((e) => e.alive
    && Math.hypot(e.x - p.x, e.y - p.y) <= 7
    && lineOfSight(state, p.x, p.y, e.x, e.y));
  if (!targets.length) { log(state, 'No foe in sight to throw at.'); return false; }
  targets.sort((a, b) => (b.intent ? 1 : 0) - (a.intent ? 1 : 0));
  const foe = targets[0];
  p.stones -= 1;
  const broke = foe.intent ? ` Its ${foe.intent.kind} is broken.` : '';
  foe.intent = null;
  foe.distracted = { x: foe.x + Math.sign(foe.x - p.x), y: foe.y };
  hurtEnemy(state, foe, 1, `Your stone cracks off the ${ENEMIES[foe.kind].name}.${broke} It turns toward the noise`);
  return true;
}

export function playerUseGear(state) {
  const p = state.player;
  const near = state.enemies.filter((e) => e.alive
    && Math.hypot(e.x - p.x, e.y - p.y) <= 4);
  if (p.gear.has('lantern') && near.some((e) => e.kind === 'shade')) {
    for (const e of near.filter((s) => s.kind === 'shade')) {
      e.stunned = 2;
      e.intent = null;
      hurtEnemy(state, e, 3, 'Lantern flare (q) thins the mist shade');
    }
    return true;
  }
  if (p.gear.has('bell') && near.length) {
    for (const e of near) { e.stunned = Math.max(e.stunned, 1); e.intent = null; }
    log(state, 'You ring the silver hand-bell (q). Everything near hesitates a turn.');
    return true;
  }
  if (p.gear.has('lantern')) {
    log(state, 'You raise the lantern (q). No shade is near enough to thin.');
    return true;
  }
  log(state, 'No gear answers yet — find the lantern or the silver bell first.');
  return false;
}

export function playerDrink(state) {
  const p = state.player;
  if (p.potions <= 0) { log(state, 'No trail tonic left.'); return false; }
  if (p.hp >= p.maxHp) { log(state, 'You are unhurt; save the tonic.'); return false; }
  p.potions -= 1;
  p.hp = Math.min(p.maxHp, p.hp + 9);
  log(state, `Trail tonic (Shift+H): +9 HP, now ${p.hp}/${p.maxHp}.`);
  return true;
}

// ---- enemies: intent first, consequence next turn -------------------
// The choice is the game: every dangerous thing announces itself.

function stepToward(state, enemy, tx, ty) {
  const options = [
    [Math.sign(tx - enemy.x), 0], [0, Math.sign(ty - enemy.y)],
    [Math.sign(tx - enemy.x), Math.sign(ty - enemy.y)],
    [1, 0], [-1, 0], [0, 1], [0, -1],
  ];
  let best = null;
  let bestDist = Math.hypot(tx - enemy.x, ty - enemy.y);
  for (const [dx, dy] of options) {
    if (dx === 0 && dy === 0) continue;
    const x = enemy.x + dx;
    const y = enemy.y + dy;
    if (!passableForEnemy(state, x, y) || enemyAt(state, x, y)) continue;
    if (x === state.player.x && y === state.player.y) continue;
    const d = Math.hypot(tx - x, ty - y);
    if (d < bestDist) { bestDist = d; best = { x, y }; }
  }
  if (best) { enemy.x = best.x; enemy.y = best.y; return true; }
  return false;
}

function declareIntent(state, enemy) {
  const p = state.player;
  const def = ENEMIES[enemy.kind];
  const dist = Math.hypot(p.x - enemy.x, p.y - enemy.y);
  const adjacent = Math.abs(p.x - enemy.x) + Math.abs(p.y - enemy.y) === 1;
  enemy.intent = null;
  if (def.behavior === 'charger' || def.behavior === 'beast') {
    const aligned = (p.x === enemy.x || p.y === enemy.y) && dist >= 2 && dist <= 6;
    if (aligned && lineOfSight(state, enemy.x, enemy.y, p.x, p.y)) {
      enemy.intent = {
        kind: 'charge', dx: Math.sign(p.x - enemy.x), dy: Math.sign(p.y - enemy.y),
        text: `${def.name} will CHARGE ${p.x === enemy.x ? (p.y > enemy.y ? 'south' : 'north') : (p.x > enemy.x ? 'east' : 'west')} — step out of the line!`,
      };
      return;
    }
  }
  if (def.behavior === 'thrower' && dist >= 2 && dist <= 7
    && lineOfSight(state, enemy.x, enemy.y, p.x, p.y)) {
    enemy.intent = {
      kind: 'aim', text: `${def.name} AIMs a stone — break its line behind a pine (T) or boulder (o)!`,
    };
    return;
  }
  if ((def.behavior === 'brute' || def.behavior === 'beast') && adjacent) {
    enemy.intent = {
      kind: 'smash', x: p.x, y: p.y,
      text: `${def.name} raises its club over your tile — MOVE or take ${def.atk + 3}!`,
    };
    return;
  }
  if (def.behavior === 'flanker' && dist <= 3 && !adjacent) {
    enemy.intent = {
      kind: 'flank', text: `${def.name} circles for your FLANK — put a wall or pine at your back!`,
    };
  }
}

function resolveIntent(state, enemy) {
  const p = state.player;
  const def = ENEMIES[enemy.kind];
  const intent = enemy.intent;
  enemy.intent = null;
  if (!intent) return false;
  if (intent.kind === 'charge') {
    let hit = false;
    for (let i = 0; i < 6; i += 1) {
      const nx = enemy.x + intent.dx;
      const ny = enemy.y + intent.dy;
      if (nx === p.x && ny === p.y) { hit = true; break; }
      if (!passableForEnemy(state, nx, ny) || enemyAt(state, nx, ny)) break;
      enemy.x = nx;
      enemy.y = ny;
    }
    if (hit) hurtPlayer(state, def.atk + 2, `The ${def.name} charges into you`);
    else log(state, `The ${def.name} charges past where you stood.`);
    return true;
  }
  if (intent.kind === 'aim') {
    if (lineOfSight(state, enemy.x, enemy.y, p.x, p.y)
      && Math.hypot(p.x - enemy.x, p.y - enemy.y) <= 7) {
      hurtPlayer(state, def.atk, `The ${def.name}'s stone finds you`);
    } else {
      log(state, `The ${def.name}'s stone cracks off your cover.`);
    }
    return true;
  }
  if (intent.kind === 'smash') {
    if (p.x === intent.x && p.y === intent.y) {
      hurtPlayer(state, def.atk + 3, `The ${def.name}'s club smashes down on you`);
    } else {
      log(state, `The ${def.name} smashes the empty tile you left.`);
    }
    return true;
  }
  return false; // flank resolves as movement below
}

export function enemyTurn(state) {
  const p = state.player;
  for (const enemy of state.enemies) {
    if (!enemy.alive || state.phase !== 'play') continue;
    const dist = Math.hypot(p.x - enemy.x, p.y - enemy.y);
    if (dist > 12 && !enemy.intent) continue; // asleep in its region
    if (enemy.stunned > 0) {
      enemy.stunned -= 1;
      enemy.intent = null;
      continue;
    }
    if (enemy.intent && resolveIntent(state, enemy)) {
      declareIntent(state, enemy);
      continue;
    }
    const def = ENEMIES[enemy.kind];
    const adjacent = Math.abs(p.x - enemy.x) + Math.abs(p.y - enemy.y) === 1;
    if (enemy.distracted) {
      stepToward(state, enemy, enemy.distracted.x, enemy.distracted.y);
      enemy.distracted = null;
      continue;
    }
    if (adjacent && def.behavior !== 'thrower') {
      if (def.behavior === 'brute' || def.behavior === 'beast') {
        declareIntent(state, enemy); // club goes up; smash lands next turn
      } else {
        let dmg = def.atk;
        if (def.behavior === 'flanker') {
          const packmate = state.enemies.some((e) => e.alive && e !== enemy
            && Math.abs(p.x - e.x) + Math.abs(p.y - e.y) === 1);
          const backed = isSolid(tileAt(state, p.x + Math.sign(p.x - enemy.x), p.y))
            || isSolid(tileAt(state, p.x, p.y + Math.sign(p.y - enemy.y)));
          if (packmate && !backed) { dmg += 2; log(state, 'Flanked! The wolf bites where you cannot guard.'); }
          if (backed) dmg = Math.max(1, dmg - 1);
        }
        if (def.behavior === 'shade' && p.gear.has('lantern')) dmg = Math.max(1, dmg - 2);
        hurtPlayer(state, dmg, `The ${def.name} hits you`);
      }
      continue;
    }
    if (def.behavior === 'thrower' && dist <= 3) {
      stepToward(state, enemy, enemy.x + Math.sign(enemy.x - p.x), enemy.y + Math.sign(enemy.y - p.y));
    } else if (def.behavior === 'flanker' && dist <= 4) {
      // Circle to a side tile rather than charging the front.
      const side = Math.abs(p.x - enemy.x) > Math.abs(p.y - enemy.y)
        ? { x: p.x, y: p.y + (enemy.y >= p.y ? 1 : -1) }
        : { x: p.x + (enemy.x >= p.x ? 1 : -1), y: p.y };
      if (!stepToward(state, enemy, side.x, side.y)) stepToward(state, enemy, p.x, p.y);
    } else if (dist <= 10) {
      stepToward(state, enemy, p.x, p.y);
    }
    declareIntent(state, enemy);
  }
}

// One full turn: the player's action already happened; the mountain answers.
export function endTurn(state) {
  if (state.phase !== 'play') { computeFov(state); return; }
  state.turn += 1;
  enemyTurn(state);
  computeFov(state);
}

export function activeIntents(state) {
  return state.enemies.filter((e) => e.alive && e.intent
    && state.visible.has(`${e.x},${e.y}`));
}
