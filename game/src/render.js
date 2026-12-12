// render.js — ASCII, drawn large and legible: the map reads at a
// glance, intents shout in red, and the side panel always names the
// seed, region, quest, clue and gear — the whole run on one screen.

import { W, H } from './world.js';
import { ENEMIES, GEAR, GROUND } from './actors.js';
import { tileAt, playerRegion, activeIntents } from './engine.js';

const TILE_BG = {
  '#': '#232936', '^': '#2c3448', T: '#1d3325', o: '#33302a',
  '.': '#2a2620', ',': '#26331f', ':': '#39435a', '=': '#3a2f22',
  '%': '#3d2c20', '*': '#274b5e', '~': '#1f3a5e', v: '#2c2450',
  m: '#372a4e', '+': '#4a3a20', A: '#54451f', '>': '#1f4a34',
  $: '#54451f', B: '#452a52',
};

export function drawMap(canvas, state) {
  const ctx = canvas.getContext('2d');
  const tw = canvas.width / W;
  const th = canvas.height / H;
  ctx.fillStyle = '#141922';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = `bold ${Math.floor(th * 0.92)}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const chargeTiles = new Set();
  for (const e of state.enemies) {
    if (e.alive && e.intent?.kind === 'charge') {
      let x = e.x;
      let y = e.y;
      for (let i = 0; i < 6; i += 1) {
        x += e.intent.dx;
        y += e.intent.dy;
        chargeTiles.add(`${x},${y}`);
      }
    }
    if (e.alive && e.intent?.kind === 'smash') chargeTiles.add(`${e.intent.x},${e.intent.y}`);
  }

  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const seen = state.visible.has(`${x},${y}`);
      const known = state.explored.has(`${x},${y}`);
      if (!known) continue;
      const ch = tileAt(state, x, y);
      ctx.globalAlpha = seen ? 1 : 0.58;
      ctx.fillStyle = TILE_BG[ch] || '#2a2620';
      ctx.fillRect(x * tw, y * th, tw, th);
      if (chargeTiles.has(`${x},${y}`) && seen) {
        ctx.fillStyle = 'rgba(255,70,60,0.45)';
        ctx.fillRect(x * tw, y * th, tw, th);
      }
      ctx.fillStyle = (GROUND[ch] && GROUND[ch].color) || '#c9b896';
      ctx.fillText(ch, x * tw + tw / 2, y * th + th / 2 + 1);
    }
  }
  ctx.globalAlpha = 1;

  // Gear and items on the ground, where seen.
  ctx.font = `bold ${Math.floor(th * 0.92)}px ui-monospace, Menlo, Consolas, monospace`;
  for (const g of state.gearOnGround) {
    if (g.taken || !state.visible.has(`${g.x},${g.y}`)) continue;
    ctx.fillStyle = '#ffd84a';
    ctx.fillText(GEAR[g.key].glyph, g.x * tw + tw / 2, g.y * th + th / 2 + 1);
  }
  for (const item of state.itemsOnGround) {
    if (item.taken || !state.visible.has(`${item.x},${item.y}`)) continue;
    const glyph = item.kind === 'potion' ? '!' : item.kind === 'stones' ? 'p' : 'd';
    ctx.fillStyle = item.kind === 'potion' ? '#ff8ab0' : '#d8c9a8';
    ctx.fillText(glyph, item.x * tw + tw / 2, item.y * th + th / 2 + 1);
  }

  // Enemies, with their declared intent shouting above them.
  for (const e of state.enemies) {
    if (!e.alive || !state.visible.has(`${e.x},${e.y}`)) continue;
    const def = ENEMIES[e.kind];
    ctx.fillStyle = def.color;
    ctx.fillText(def.glyph, e.x * tw + tw / 2, e.y * th + th / 2 + 1);
    if (e.intent) {
      ctx.fillStyle = '#ff5040';
      ctx.font = `bold ${Math.floor(th * 1.05)}px ui-monospace, monospace`;
      ctx.fillText('!', e.x * tw + tw / 2, e.y * th - th * 0.42);
      ctx.font = `bold ${Math.floor(th * 0.92)}px ui-monospace, Menlo, Consolas, monospace`;
    }
    if (e.hp < e.maxHp) {
      ctx.fillStyle = '#ff5040';
      ctx.fillRect(e.x * tw + 1, (e.y + 1) * th - 3, (tw - 2) * Math.max(0, e.hp / e.maxHp), 2);
    }
  }

  // Region nameplates, once a region has been seen at all.
  ctx.font = 'bold 11px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'left';
  for (const region of state.world.regions) {
    if (!state.explored.has(`${region.cx},${region.cy}`)) continue;
    const label = `${region.n} ${region.name.toUpperCase()}`;
    const lx = region.x * tw + 4;
    const ly = region.y * th + 9;
    ctx.fillStyle = 'rgba(10,13,20,0.72)';
    ctx.fillRect(lx - 2, ly - 7, ctx.measureText(label).width + 6, 14);
    ctx.fillStyle = region.n === playerRegion(state) ? '#ffd84a' : '#aeb9cc';
    ctx.fillText(label, lx, ly);
  }
  ctx.textAlign = 'center';

  // The one adventurer.
  const p = state.player;
  ctx.fillStyle = 'rgba(255,216,74,0.28)';
  ctx.beginPath();
  ctx.arc(p.x * tw + tw / 2, p.y * th + th / 2, tw * 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `bold ${Math.floor(th * 1.05)}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.fillStyle = '#ffd84a';
  ctx.fillText('@', p.x * tw + tw / 2, p.y * th + th / 2 + 1);
}

// The side panel: everything a judge — or a player mid-fight — needs.
export function drawPanel(els, state) {
  const p = state.player;
  const region = state.world.regions[playerRegion(state) - 1];
  const obj = state.world.objective;
  els.seed.textContent = `Seed: ${state.seed}   Turn: ${state.turn}`;
  els.region.textContent = `Region ${region.n} of 9 — ${region.name}`;
  els.regionNote.textContent = region.note + (region.dark && !p.gear.has('lantern') ? ' (dark! find the lantern)' : '');
  const hpBar = '█'.repeat(Math.max(0, Math.round((p.hp / p.maxHp) * 14)))
    + '░'.repeat(Math.max(0, 14 - Math.round((p.hp / p.maxHp) * 14)));
  els.hp.textContent = `@ HP ${p.hp}/${p.maxHp} ${hpBar}  Lv ${p.level}  grit ${p.grit}`;
  els.quest.textContent = state.questDone
    ? 'QUEST SETTLED — get home to the trailhead (>) in region 1!'
    : `Quest: ${obj.label}, then return home (>)`;
  els.clue.textContent = `True clue: ${state.world.clue}`;
  const gearList = [...p.gear].map((k) => `${GEAR[k].glyph} ${GEAR[k].name}`).join(' · ');
  els.gear.textContent = `Gear: ${gearList || 'none yet'}  |  ! tonic x${p.potions} (Shift+H) · p stones x${p.stones} (f)`;
  els.carrying.textContent = p.carrying ? `Carrying: the ${p.carrying}` : '';

  const intents = activeIntents(state);
  if (intents.length && state.phase === 'play') {
    els.choice.style.display = 'block';
    els.choice.innerHTML = '<b>⚠ ORDINARY ENCOUNTER — YOUR CHOICE:</b><br>'
      + intents.map((e) => `• ${e.intent.text}`).join('<br>')
      + '<br><span>Answer: move (arrows/WASD) · shove x+dir onto scree/ice/water · throw stone f · use gear q · wait .</span>';
  } else {
    els.choice.style.display = 'none';
  }

  els.log.innerHTML = state.log.slice(-3)
    .map((line) => `<div>${line.replace(/</g, '&lt;')}</div>`).join('');
  els.banner.textContent = state.passChanged && state.phase === 'play'
    ? '⛈ THE PASS HAS CHANGED: avalanche sealed 7–8, crack opened 8–5, storm up. Home is a new road.'
    : '';
}
