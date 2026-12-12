// world.js — the seeded mountain: nine connected regions in a snake,
// one quest, one true clue, and gear placed before the ground that
// wants it. The return journey is prepared here too: an avalanche and
// a crack wait in the rock until the quest is settled.

import { makeRng, hashSeed, compass } from './random.js';
import { isSolid } from './actors.js';

export const W = 66;
export const H = 36;
const RW = 22; // region width
const RH = 12; // region height

// Snake order: 1-2-3 across the top, 4-5-6 back through the middle,
// 7-8-9 along the bottom to the summit shrine.
const SNAKE = [
  [0, 0], [1, 0], [2, 0],
  [2, 1], [1, 1], [0, 1],
  [0, 2], [1, 2], [2, 2],
];

export const REGION_DEFS = [
  { name: 'Pinewood Trailhead', base: ',', accent: 'T', note: 'home, and the way back out' },
  { name: 'Scree Slopes', base: '%', accent: 'o', note: 'loose stone; footing is a weapon' },
  { name: 'Frozen Tarn', base: ':', accent: '~', note: 'black water under thin ice' },
  { name: 'Howling Col', base: '.', accent: '%', note: 'wind that pushes at your back' },
  { name: 'Old Mine Dark', base: '.', accent: 'o', note: 'no light but what you carry', dark: true },
  { name: 'Cursed Mist Hollow', base: 'm', accent: 'T', note: 'the mist remembers a curse' },
  { name: 'Glacier Tongue', base: '*', accent: ':', note: 'ice that wants crampons' },
  { name: 'The Lairing Rocks', base: '.', accent: 'o', note: 'bones, and something breathing' },
  { name: 'Summit Shrine', base: ':', accent: '^', note: 'where the mountain is answered' },
];

export function regionAt(x, y) {
  const col = Math.min(2, Math.max(0, Math.floor(x / RW)));
  const row = Math.min(2, Math.max(0, Math.floor(y / RH)));
  return SNAKE.findIndex(([c, r]) => c === col && r === row) + 1;
}

function carveRect(tiles, x, y, w, h, ch) {
  for (let yy = y; yy < y + h; yy += 1) {
    for (let xx = x; xx < x + w; xx += 1) {
      if (xx > 0 && yy > 0 && xx < W - 1 && yy < H - 1) tiles[yy][xx] = ch;
    }
  }
}

function carveCorridor(tiles, x1, y1, x2, y2, ch, rng) {
  let x = x1;
  let y = y1;
  const horizontalFirst = rng ? rng.chance(0.5) : true;
  const stepX = () => { while (x !== x2) { tiles[y][x] = ch; x += Math.sign(x2 - x); } };
  const stepY = () => { while (y !== y2) { tiles[y][x] = ch; y += Math.sign(y2 - y); } };
  if (horizontalFirst) { stepX(); stepY(); } else { stepY(); stepX(); }
  tiles[y][x] = ch;
}

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const tiles = Array.from({ length: H }, () => Array(W).fill('#'));
  const regions = REGION_DEFS.map((def, i) => {
    const [col, row] = SNAKE[i];
    return {
      n: i + 1, ...def,
      x: col * RW, y: row * RH, w: RW, h: RH,
      cx: col * RW + RW / 2, cy: row * RH + RH / 2,
    };
  });

  // Carve each region: a heart room, satellite clearings, corridors.
  for (const region of regions) {
    const rooms = [{ x: region.cx - 3, y: region.cy - 2, w: 7, h: 5 }];
    for (let i = 0; i < 4; i += 1) {
      rooms.push({
        x: region.x + rng.int(2, RW - 8),
        y: region.y + rng.int(2, RH - 6),
        w: rng.int(4, 7), h: rng.int(3, 5),
      });
    }
    for (const room of rooms) {
      for (let y = room.y; y < room.y + room.h; y += 1) {
        for (let x = room.x; x < room.x + room.w; x += 1) {
          if (x <= 0 || y <= 0 || x >= W - 1 || y >= H - 1) continue;
          tiles[y][x] = rng.chance(0.72) ? region.base : '.';
        }
      }
    }
    for (const room of rooms.slice(1)) {
      carveCorridor(
        tiles,
        room.x + Math.floor(room.w / 2), room.y + Math.floor(room.h / 2),
        region.cx, region.cy, '.', rng,
      );
    }
    // Biome dressing: pines, boulders, peaks at the edges of clearings.
    for (let y = region.y + 1; y < region.y + RH - 1; y += 1) {
      for (let x = region.x + 1; x < region.x + RW - 1; x += 1) {
        if (tiles[y][x] === '#' && rng.chance(0.05)) tiles[y][x] = region.accent === '~' ? '#' : region.accent;
        if (!isSolid(tiles[y][x]) && Math.abs(x - region.cx) + Math.abs(y - region.cy) > 4) {
          if (region.n === 1 && rng.chance(0.10)) tiles[y][x] = 'T';
          if (region.n === 3 && rng.chance(0.16)) tiles[y][x] = '~';
          if (region.n === 6 && rng.chance(0.55)) tiles[y][x] = 'm';
          if (region.n === 7 && rng.chance(0.65)) tiles[y][x] = '*';
          if ((region.n === 2 || region.n === 4) && rng.chance(0.30)) tiles[y][x] = '%';
        }
      }
    }
  }

  // Passes along the snake, each with the ground that gates it.
  const passes = [];
  const gateFor = { '3-4': 'v', '5-6': 'm', '6-7': '*', '4-5': '+' };
  for (let n = 1; n < 9; n += 1) {
    const a = regions[n - 1];
    const b = regions[n];
    const before = tiles.map((row) => row.join(''));
    carveCorridor(tiles, a.cx, a.cy, b.cx, b.cy, '=', rng);
    const changed = [];
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        if (before[y][x] !== tiles[y][x]) changed.push({ x, y });
      }
    }
    const gate = gateFor[`${n}-${n + 1}`];
    if (gate) {
      // Gate the middle of the pass, where there is no walking around it.
      const mid = changed.slice(Math.floor(changed.length / 2) - 1, Math.floor(changed.length / 2) + 2);
      for (const t of mid) tiles[t.y][t.x] = gate;
    }
    passes.push({ from: n, to: n + 1, tiles: changed, gate: gate || null });
  }

  // The return journey, waiting in the rock: a crack between regions
  // 8 and 5 (sealed with boulders for now) and the 7-8 pass the
  // avalanche will take. Settling the quest swaps which way is open.
  const crackTiles = [];
  {
    const a = regions[7]; // 8 Lairing Rocks
    const b = regions[4]; // 5 Old Mine Dark, directly above 8
    const before = tiles.map((row) => row.join(''));
    carveCorridor(tiles, a.cx + 4, a.cy, b.cx + 4, b.cy, '.', null);
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        if (before[y][x] === '#' && tiles[y][x] === '.') crackTiles.push({ x, y });
      }
    }
    for (const t of crackTiles) tiles[t.y][t.x] = 'o';
  }
  // Only the border stretch of the 7-8 pass falls: sealing the whole
  // corridor would bury region 8's interior and the crack mouth with it.
  const avalancheTiles = passes[6].tiles.filter((t) => t.x >= 19 && t.x <= 24);

  const taken = new Set();
  const key = (x, y) => `${x},${y}`;
  // Reachable ground from the trailhead, with or without the rope, so
  // nothing quest-critical is ever placed in a sealed pocket.
  function reachable(withRope) {
    const seen = new Set([key(regions[0].cx - 2, regions[0].cy)]);
    const queue = [[regions[0].cx - 2, regions[0].cy]];
    while (queue.length) {
      const [x, y] = queue.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen.has(key(nx, ny))) continue;
        const ch = tiles[ny][nx];
        if (isSolid(ch) || (ch === 'v' && !withRope)) continue;
        seen.add(key(nx, ny));
        queue.push([nx, ny]);
      }
    }
    return seen;
  }
  const reachNoRope = reachable(false);
  const reachRope = reachable(true);
  function findFloor(regionN, minFromCenter = 0, needsRope = true) {
    const region = regions[regionN - 1];
    const reach = needsRope ? reachRope : reachNoRope;
    for (let tries = 0; tries < 600; tries += 1) {
      const x = region.x + rng.int(1, RW - 2);
      const y = region.y + rng.int(1, RH - 2);
      const ch = tiles[y][x];
      if (isSolid(ch) || ch === '=' || ch === 'v' || ch === '+') continue;
      if (taken.has(key(x, y)) || !reach.has(key(x, y))) continue;
      if (Math.abs(x - region.cx) + Math.abs(y - region.cy) < minFromCenter) continue;
      taken.add(key(x, y));
      return { x, y };
    }
    taken.add(key(region.cx, region.cy));
    return { x: region.cx, y: region.cy };
  }

  const playerStart = { x: regions[0].cx - 2, y: regions[0].cy };
  const trailhead = { x: regions[0].cx - 4, y: regions[0].cy };
  tiles[trailhead.y][trailhead.x] = '>';
  taken.add(key(playerStart.x, playerStart.y));
  taken.add(key(trailhead.x, trailhead.y));

  // One quest per seed, always at the far end of the pass.
  const questTypes = ['relic', 'curse', 'beast'];
  const questType = questTypes[hashSeed(seed) % 3];
  const altar = { x: regions[8].cx + 2, y: regions[8].cy - 1 };
  tiles[altar.y][altar.x] = 'A';
  taken.add(key(altar.x, altar.y));
  let objective;
  if (questType === 'relic') {
    const spot = findFloor(9, 3);
    tiles[spot.y][spot.x] = '$';
    objective = { type: 'relic', x: spot.x, y: spot.y, region: 9, label: 'Recover the Sun Relic ($)' };
  } else if (questType === 'curse') {
    const spot = findFloor(8, 3);
    tiles[spot.y][spot.x] = 'B';
    objective = { type: 'curse', x: spot.x, y: spot.y, region: 8, label: 'Take the cursed bell (B), break it at the altar (A)' };
  } else {
    const spot = findFloor(9, 2);
    objective = { type: 'beast', x: spot.x, y: spot.y, region: 9, label: 'Drive out the Great Beast (W)' };
  }

  // Gear before its ground: rope before the chasm, lantern before the
  // dark, salt before the mist, crampons before the glacier.
  const gearSpots = [
    { key: 'rope', region: 2 }, { key: 'lantern', region: 4 },
    { key: 'salt', region: 5 }, { key: 'crampons', region: 6 },
    { key: 'bell', region: 8 },
  ].map((g) => ({ ...g, ...findFloor(g.region, 2, g.key !== 'rope') }));

  const itemSpots = [
    { kind: 'stones', region: 1 }, { kind: 'potion', region: 2 },
    { kind: 'ration', region: 3 }, { kind: 'stones', region: 4 },
    { kind: 'potion', region: 5 }, { kind: 'ration', region: 6 },
    { kind: 'stones', region: 7 }, { kind: 'potion', region: 8 },
  ].map((g) => ({ ...g, ...findFloor(g.region, 1) }));

  const enemyPlan = {
    1: ['goat'], 2: ['goat', 'rat'], 3: ['wolf', 'rat'],
    4: ['wolf', 'goat'], 5: ['shade', 'shade'], 6: ['shade', 'wolf'],
    7: ['goat', 'wolf'], 8: ['troll', 'rat', 'wolf'],
    9: questType === 'beast' ? ['shade'] : ['wolf', 'shade'],
  };
  const enemySpots = [];
  for (const [regionN, kinds] of Object.entries(enemyPlan)) {
    for (const kind of kinds) {
      enemySpots.push({ kind, region: Number(regionN), ...findFloor(Number(regionN), 4) });
    }
  }
  if (questType === 'beast') {
    enemySpots.push({ kind: 'beast', region: 9, x: objective.x, y: objective.y });
  }

  // The clue is always true: direction, region, and the first gate.
  const dir = compass(objective.x - playerStart.x, objective.y - playerStart.y);
  const questClue = {
    relic: `The Sun Relic glints ${dir}, Summit Shrine (9).`,
    curse: `A cursed bell tolls ${dir}, Lairing Rocks (8); its altar stands in (9).`,
    beast: `The Great Beast lairs ${dir}, Summit Shrine (9). Wound it till it flees.`,
  }[questType];
  const clue = `${questClue} Chasm past the Frozen Tarn wants a rope — one lies in Scree Slopes (2). Then home to (>): the pass will change.`;

  return {
    seed, tiles, regions, passes, crackTiles, avalancheTiles,
    playerStart, trailhead, altar, objective, clue, questType,
    gearSpots, itemSpots, enemySpots,
  };
}
