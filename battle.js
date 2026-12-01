'use strict';
/* =========================================================
   L'ARCHIPEL DE LUMÉRITE — raids sur les îles rivales
   ========================================================= */
let Bt = null;

function genBase(L) {
  const list = [];
  let id = 1;
  const occ = new Array(GRID * GRID).fill(false);
  const free = (type, x, y) => {
    const s = BUILD[type].size;
    if (x < 1 || y < 1 || x + s > GRID - 1 || y + s > GRID - 1) return false;
    for (let j = y; j < y + s; j++) for (let i = x; i < x + s; i++) if (occ[j * GRID + i]) return false;
    return true;
  };
  const put = (type, x, y, lvl) => {
    const s = BUILD[type].size, d = BUILD[type];
    for (let j = y; j < y + s; j++) for (let i = x; i < x + s; i++) occ[j * GRID + i] = true;
    const b = { id: id++, type, x, y, lvl, upg: null, w: 1 };
    b.maxhp = b.hp = d.hp(lvl);
    b.loot = { cuivre: 0, ether: 0, vivres: 0 };
    if (d.capRes) b.loot[d.capRes] = Math.floor(d.cap(lvl) * rand(0.15, 0.25));
    if (d.prod) b.loot[d.prod] = Math.floor(d.store(lvl) * rand(0.2, 0.6));
    if (type === 'coeur') { b.loot.cuivre = 400 * lvl; b.loot.ether = 400 * lvl; b.loot.vivres = 300 * lvl; }
    b.cool = rand(0, 0.5); b.ang = rand(0, 6.28);
    list.push(b);
  };
  const c = GRID / 2 - 2;
  put('coeur', c, c, L);
  if (L >= 2) {
    const a = c - 2, z = c + 4;
    for (let i = a; i <= z; i++) for (const [x, y] of [[i, a], [i, z], [a, i], [z, i]]) if (free('mur', x, y)) put('mur', x, y, clamp(L - 1, 1, 6));
  }
  const plan = [['canon', 5], ['baliste', 5], ['coffre', 6], ['reservoir', 6], ['grenier', 6], ['mine', 9], ['extracteur', 9], ['serre', 9],
    ['cabane', 10], ['atelier', 9], ['quai', 9], ['hangar', 10]];
  for (const [type, R] of plan) {
    const n = type === 'hangar' ? Math.min(2, LIMITS.hangar[L - 1]) : type === 'cabane' ? Math.min(3, LIMITS.cabane[L - 1]) : LIMITS[type][L - 1];
    for (let k = 0; k < n; k++) {
      for (let tries = 0; tries < 300; tries++) {
        const ang = rand(0, Math.PI * 2), r = rand(4, R + tries / 40);
        const x = Math.round(c + 1 + Math.cos(ang) * r - BUILD[type].size / 2), y = Math.round(c + 1 + Math.sin(ang) * r - BUILD[type].size / 2);
        if (free(type, x, y)) { put(type, x, y, clamp(randi(L - 2, L), 1, BUILD[type].max)); break; }
      }
    }
  }
  return list;
}

function startRaid(node) {
  const hasTroops = Object.values(S.army).some(v => v > 0) || S.squad.some(id => !heroBusy(id));
  if (!hasTroops) return toast("Tu n'as aucune troupe à la maison");
  const L = node.lvl;
  const b = genBase(L);
  const forbid = new Array(GRID * GRID).fill(false);
  for (const x of b) {
    const s = BUILD[x.type].size;
    for (let j = x.y - 1; j < x.y + s + 1; j++) for (let i = x.x - 1; i < x.x + s + 1; i++) if (i >= 0 && j >= 0 && i < GRID && j < GRID) forbid[j * GRID + i] = true;
  }
  const lootMax = { cuivre: 0, ether: 0, vivres: 0 };
  const lb = 1 + heroBonus('loot');
  for (const x of b) for (const r in lootMax) { x.loot[r] = Math.floor(x.loot[r] * lb); lootMax[r] += x.loot[r]; }
  Bt = {
    b, occ: occupancy(b), forbid, units: [], proj: [], time: 150, started: false, over: false, flash: 0, L, node, shipT: SHIP.every * 0.5, salvo: null,
    heroes: S.squad.filter(id => !heroBusy(id)), sel: null, loot: { cuivre: 0, ether: 0, vivres: 0 }, lootMax, coreDead: false, pct: 0, name: node.name,
    atk: 1 + rb('atk') + heroBonus('atk'), hpm: 1 + rb('hp') + heroBonus('hp'),
  };
  Bt.sel = Object.keys(TROOPS).find(k => S.army[k] > 0) || (Bt.heroes[0] ? 'hero:' + Bt.heroes[0] : null);
  stat('raids');
  setScene('battle');
  renderTroopBar();
}
function renderTroopBar() {
  let h = Object.keys(TROOPS).filter(k => S.army[k] > 0).map(k =>
    `<button class="troop ${Bt.sel === k ? 'sel' : ''} ${S.army[k] ? '' : 'empty'}" data-k="${k}"><span class="n">×${S.army[k]}</span><span class="dot" style="background:${TROOPS[k].color}"></span>${TROOPS[k].name}</button>`).join('');
  h += Bt.heroes.map(id => `<button class="troop hero-t ${Bt.sel === 'hero:' + id ? 'sel' : ''}" data-k="hero:${id}" style="border-color:${RARITY[HEROES[id].r].color}">${heroAvatar(id, 30)}${HEROES[id].name.split(' ')[0]}</button>`).join('');
  $('#b-troops').innerHTML = h;
}
$('#b-troops').addEventListener('click', e => {
  const el = e.target.closest('.troop'); if (!el || !Bt) return;
  Bt.sel = el.dataset.k; renderTroopBar();
});
function nextSel() {
  return Object.keys(TROOPS).find(x => S.army[x] > 0) || (Bt.heroes[0] ? 'hero:' + Bt.heroes[0] : null);
}
function deploy(sx, sy) {
  if (!Bt || Bt.over) return;
  const g = screenToGrid(sx, sy), tx = Math.floor(g.x), ty = Math.floor(g.y);
  if (tx < 0 || ty < 0 || tx >= GRID || ty >= GRID) return;
  if (Bt.forbid[ty * GRID + tx]) { Bt.flash = 1; return; }
  let k = Bt.sel;
  const avail = k => k && (k.startsWith('hero:') ? Bt.heroes.includes(k.slice(5)) : S.army[k] > 0);
  if (!avail(k)) { k = nextSel(); if (!k) return; Bt.sel = k; }
  let u;
  if (k.startsWith('hero:')) {
    const id = k.slice(5), H = HEROES[id], s = heroStats(id);
    Bt.heroes = Bt.heroes.filter(x => x !== id);
    u = { k: 'hero', hid: id, x: g.x, y: g.y, hp: s.hp * Bt.hpm, max: s.hp * Bt.hpm, dmg: s.atk * Bt.atk, cd: 1, range: H.range, speed: 1.1, target: 'any', air: false, color: H.color };
  } else {
    const t = TROOPS[k];
    S.army[k]--;
    u = { k, x: g.x, y: g.y, hp: t.hp * Bt.hpm, max: t.hp * Bt.hpm, dmg: t.dmg * Bt.atk, cd: t.cd, range: t.range, speed: t.speed, target: t.target, air: t.air, color: t.color };
  }
  u.cool = 0; u.target = null; u.wall = null; u.ph = Math.random() * 6;
  Bt.units.push(u);
  addFx({ type: 'puff', x: g.x, y: g.y });
  Bt.started = true;
  if (!avail(Bt.sel)) Bt.sel = nextSel();
  renderTroopBar();
}
const bCenter = b => { const s = BUILD[b.type].size; return [b.x + s / 2, b.y + s / 2]; };
function distRect(px, py, b) {
  const s = BUILD[b.type].size;
  const dx = Math.max(b.x - px, 0, px - (b.x + s)), dy = Math.max(b.y - py, 0, py - (b.y + s));
  return Math.hypot(dx, dy);
}
function findTarget(u) {
  let cands = Bt.b.filter(b => !b.dead && b.type !== 'mur');
  if (u.target === 'def') { const d = cands.filter(b => BUILD[b.type].def); if (d.length) cands = d; }
  let best = null, bd = 1e9;
  for (const b of cands) { const d = distRect(u.x, u.y, b); if (d < bd) { bd = d; best = b; } }
  return best;
}
function damageBuilding(b, dmg) {
  if (b.dead) return;
  b.hp -= dmg; sfx('hit');
  if (b.hp <= 0) {
    b.dead = true; b.hp = 0; sfx('boom');
    const [cx, cy] = bCenter(b);
    addFx({ type: 'boom', x: cx, y: cy, r: BUILD[b.type].size, dur: 0.7 });
    let dy = 0;
    for (const r of ['cuivre', 'ether', 'vivres']) if (b.loot[r]) {
      Bt.loot[r] += b.loot[r];
      addFx({ type: 'text', x: cx, y: cy + dy, text: '+' + fmt(b.loot[r]), color: RES[r].color }); dy += 0.6;
    }
    if (b.type === 'coeur') Bt.coreDead = true;
    const all = Bt.b.filter(x => x.type !== 'mur');
    Bt.pct = Math.round(all.filter(x => x.dead).length / all.length * 100);
  }
}
// Salve de Lumérite du Cuirassé céleste : toutes les 20 s, frappe la zone la plus fortifiée
function shipSalvo() {
  const L = shipLvl(), alive = Bt.b.filter(b => !b.dead && b.type !== 'mur'); if (!L || !alive.length) return;
  let best = null, bs = -1;
  for (const b of alive) { const [cx, cy] = bCenter(b); let sc = 0; for (const o of alive) { const [ox, oy] = bCenter(o); if (Math.hypot(ox - cx, oy - cy) < SHIP.radius(L)) sc += o.hp; } if (sc > bs) { bs = sc; best = [cx, cy]; } }
  Bt.salvo = { x: best[0], y: best[1], t: 0 };
  for (const b of Bt.b) { if (b.dead) continue; const [cx, cy] = bCenter(b); if (Math.hypot(cx - best[0], cy - best[1]) < SHIP.radius(L) + BUILD[b.type].size / 2) damageBuilding(b, SHIP.dmg(L)); }
  addFx({ type: 'boom', x: best[0], y: best[1], r: 3, dur: 1, h: 6 }); addFx({ type: 'text', x: best[0], y: best[1], text: 'Salve de Lumérite !', color: '#7affa8', dur: 1.6 });
  sfx('boom');
}
function battleStep(dt) {
  if (Bt.over) return;
  if (Bt.started) Bt.time -= dt;
  if (Bt.started && shipLvl() > 0) { Bt.shipT -= dt; if (Bt.shipT <= 0) { Bt.shipT = SHIP.every; shipSalvo(); } }
  if (Bt.salvo) { Bt.salvo.t += dt; if (Bt.salvo.t > 1.2) Bt.salvo = null; }
  Bt.flash = Math.max(0, Bt.flash - dt * 1.5);
  for (const u of Bt.units) {
    if (u.hp <= 0) continue;
    u.cool -= dt;
    if (!u.tg || u.tg.dead) { u.tg = findTarget(u); u.wall = null; }
    if (u.wall && u.wall.dead) u.wall = null;
    const tg = u.wall || u.tg;
    if (!tg) continue;
    const d = distRect(u.x, u.y, tg);
    if (d <= u.range + 0.05) {
      if (u.cool <= 0) {
        u.cool = u.cd;
        if (u.range > 1.5) Bt.proj.push({ x: u.x, y: u.y, h: 8, tgt: tg, dmg: u.dmg, sp: 9, kind: u.k === 'hero' ? 'hero' : 'harpon' });
        else if (TROOPS[u.k] && TROOPS[u.k].base === 'brulot') {
          for (const b of Bt.b) if (!b.dead && distRect(u.x, u.y, b) <= 1.2) damageBuilding(b, u.dmg);
          addFx({ type: 'boom', x: u.x, y: u.y, r: 1.2, h: 6 });
        } else damageBuilding(tg, u.dmg);
      }
    } else {
      const s = BUILD[tg.type].size;
      const nx = clamp(u.x, tg.x, tg.x + s), ny = clamp(u.y, tg.y, tg.y + s);
      const len = Math.hypot(nx - u.x, ny - u.y) || 1;
      const mx = u.x + (nx - u.x) / len * u.speed * dt, my = u.y + (ny - u.y) / len * u.speed * dt;
      const cell = Bt.occ[Math.floor(my) * GRID + Math.floor(mx)];
      if (!u.air && cell && cell.type === 'mur' && !cell.dead && cell !== tg) u.wall = cell;
      else { u.x = mx; u.y = my; }
    }
  }
  for (const b of Bt.b) {
    const def = BUILD[b.type].def;
    if (!def || b.dead) continue;
    b.cool -= dt;
    const [cx, cy] = bCenter(b);
    const ok = u => u.hp > 0 && (u.air ? def.air : def.ground) && Math.hypot(u.x - cx, u.y - cy) <= def.range;
    if (!b.tgt || !ok(b.tgt)) {
      b.tgt = null; let bd = 1e9;
      for (const u of Bt.units) if (ok(u)) { const d = Math.hypot(u.x - cx, u.y - cy); if (d < bd) { bd = d; b.tgt = u; } }
    }
    if (b.tgt) {
      const dx = b.tgt.x - cx, dy = b.tgt.y - cy;
      b.ang = Math.atan2((dx + dy) * TH / 2, (dx - dy) * TW / 2);
      if (b.cool <= 0) {
        b.cool = def.cd;
        Bt.proj.push({ x: cx, y: cy, h: 18, tgt: b.tgt, dmg: def.dmg(b.lvl), sp: b.type === 'canon' ? 11 : 15, kind: b.type });
      }
    }
  }
  Bt.proj = Bt.proj.filter(p => {
    const isU = p.tgt.max !== undefined;
    const [tx, ty] = isU ? [p.tgt.x, p.tgt.y] : bCenter(p.tgt);
    const th = isU ? (p.tgt.air ? 32 : 8) : 12;
    const d = Math.hypot(tx - p.x, ty - p.y), step = p.sp * dt;
    if (d <= step) {
      if (isU) {
        if (p.tgt.hp > 0) { p.tgt.hp -= p.dmg; if (p.tgt.hp <= 0) addFx({ type: 'puff', x: p.tgt.x, y: p.tgt.y }); }
        if (p.kind === 'canon') addFx({ type: 'boom', x: tx, y: ty, r: 0.4, dur: 0.3 });
      } else damageBuilding(p.tgt, p.dmg);
      return false;
    }
    p.x += (tx - p.x) / d * step; p.y += (ty - p.y) / d * step;
    p.h += (th - p.h) * Math.min(1, dt * 6);
    return true;
  });
  Bt.units = Bt.units.filter(u => u.hp > 0);
  const left = Object.values(S.army).reduce((a, b) => a + b, 0) + Bt.heroes.length;
  if (Bt.pct >= 100 || (Bt.started && Bt.time <= 0) || (Bt.started && !Bt.units.length && left === 0)) endBattle();
}
const stars = () => (Bt.pct >= 50 ? 1 : 0) + (Bt.coreDead ? 1 : 0) + (Bt.pct >= 100 ? 1 : 0);
function endBattle() {
  if (Bt.over) return;
  Bt.over = true;
  const st = stars();
  sfx(st > 0 ? 'win' : 'lose');
  const dTroph = Bt.started ? (st > 0 ? 6 + st * 7 + Bt.L : -Math.min(S.trophies, 8)) : 0;
  const got = {};
  for (const r of ['cuivre', 'ether', 'vivres']) got[r] = gain(r, Bt.loot[r]);
  // Les troupes survivantes rentrent au quai
  for (const u of Bt.units) if (u.k !== 'hero' && u.hp > 0) S.army[u.k]++;
  S.trophies += dTroph;
  if (st > 0) { stat('raidWins'); removeNode(Bt.node); }
  const xp = st * 2;
  if (xp) S.items.manuel = (S.items.manuel || 0) + xp;
  const codes = st ? st + Math.floor(Bt.L / 2) : 0; if (codes) S.items.code = (S.items.code || 0) + codes; Bt.codes = codes;
  save();
  setTimeout(() => {
    openModal(() => `<h2 class="center">${st > 0 ? 'Victoire !' : Bt.started ? 'Défaite…' : 'Retraite'}</h2>
      <div class="big-stars">${[0, 1, 2].map(i => `<span class="${i < st ? 'on' : ''}">★</span>`).join('')}</div>
      <p class="center">${Bt.pct} % de destruction</p>
      <div class="stats">${['cuivre', 'ether', 'vivres'].map(r => statBox('Butin ' + RES[r].name.toLowerCase(), resIco(r) + ' ' + fmt(got[r]))).join('')}
      ${statBox('Blasons', (dTroph >= 0 ? '+' : '') + dTroph)}${xp ? statBox('Manuels de bord', itemIco('manuel') + ' ' + xp) : ''}</div>
      ${['cuivre', 'ether', 'vivres'].some(r => got[r] < Bt.loot[r]) ? '<p class="desc">Une partie du butin a été perdue : tes stockages sont pleins.</p>' : ''}
      <p class="desc center">Les troupes survivantes rentrent au quai.</p>
      <div class="actions center"><button class="btn go" data-act="back">Retour à la carte</button></div>`,
      { back: () => { Bt = null; setScene('world'); return 'keep'; } });
  }, 900);
}
$('#b-end').onclick = () => { if (Bt && !Bt.over) endBattle(); };

function drawUnit(u, t) {
  const p = iso(u.x, u.y);
  const bob = u.air ? Math.sin(t * 3 + u.ph) * 3 : Math.abs(Math.sin(t * 10 + u.ph)) * 1.5;
  const y = p[1] - (u.air ? 34 : 0) - bob;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], u.air ? 9 : 7, u.air ? 4 : 3.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 1.5;
  let top = 24;
  if (!u.look) u.look = randLook();
  const tg = u.wall || u.tg, tc = tg ? bCenter(tg) : [u.x + 1, u.y];
  const dirU = Math.sign((tc[0] - u.x) - (tc[1] - u.y)) || 1;
  const fighting = tg && distRect(u.x, u.y, tg) <= u.range + 0.05;
  const atk = fighting ? clamp(u.cool / u.cd, 0, 1) : 0.3;
  if (u.k === 'mousse') {
    drawPerson(p[0], y, Object.assign({}, u.look, { coat: '#3a5a9a', scarf: '#e8c060', hat: 'beanie', hatCol: '#c84a3a', dir: dirU, moving: !fighting, ph: t * 10 + u.ph, tool: 'club', toolA: 0.6 + atk * 1.8, s: 0.95 }));
    top = 34;
  } else if (u.k === 'harponneur') {
    drawPerson(p[0], y, Object.assign({}, u.look, { coat: '#3a8a5a', scarf: '#f0f0e8', hs: 'long', hat: 'goggles', dir: dirU, moving: !fighting, ph: t * 10 + u.ph, tool: 'harpoon', toolA: fighting ? 1.6 + atk * 0.5 : 1.9, s: 0.95 }));
    top = 34;
  } else if (u.k === 'golem') {
    ctx.fillStyle = u.color; ctx.beginPath(); ctx.roundRect(p[0] - 10, y - 24, 20, 22, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff9d3a'; ctx.beginPath(); ctx.arc(p[0], y - 17, 3, 0, Math.PI * 2); ctx.fill();
    top = 34;
  } else if (u.k === 'brulot') {
    ctx.strokeStyle = '#3a2a2a'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(p[0] - 6, y - 6); ctx.lineTo(p[0] - 3, y + 2); ctx.moveTo(p[0] + 6, y - 6); ctx.lineTo(p[0] + 3, y + 2); ctx.stroke();
    ctx.fillStyle = '#6a4a2a'; ctx.fillRect(p[0] - 4, y + 1, 8, 5);
    ctx.fillStyle = u.color; ctx.beginPath(); ctx.arc(p[0], y - 14, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd34d'; ctx.fillRect(p[0] - 11, y - 15, 22, 3);
    top = 32;
  } else if (u.k === 'hero') {
    const g = ctx.createRadialGradient(p[0], y - 14, 2, p[0], y - 14, 22);
    g.addColorStop(0, 'rgba(255,240,180,.45)'); g.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], y - 14, 22, 0, Math.PI * 2); ctx.fill();
    const H = HEROES[u.hid];
    drawPerson(p[0], y, Object.assign({}, u.look, { coat: H.color, cape: shade(H.color, 0.6), scarf: '#ffd34d', hat: 'crown', dir: dirU, moving: !fighting, ph: t * 9 + u.ph, tool: H.range > 2 ? 'harpoon' : 'sword', toolA: 0.7 + atk * 1.6, s: 1.15 }));
    label(H.name.split(' ')[0], p[0], y - 46, '#ffe08a', 10);
    top = 40;
  }
  if (u.hp < u.max) bar(p[0], y - top, u.k === 'hero' ? 26 : 18, u.hp / u.max, u.k === 'hero' ? '#ffd34d' : '#7ef0a0');
}
// rendu 3D : seulement la barre de vie (et le nom des héros) au-dessus du modèle
function drawUnitHud(u) {
  const p = iso(u.x, u.y), y = p[1] - (u.air ? 36 : 0);
  const top = { mousse: 42, harponneur: 42, golem: 46, brulot: 42, hero: 56 }[u.k] || 40;
  if (u.k === 'hero') label(HEROES[u.hid].name.split(' ')[0], p[0], y - top - 6, '#ffe08a', 10);
  if (u.hp < u.max) bar(p[0], y - top, u.k === 'hero' ? 26 : 18, u.hp / u.max, u.k === 'hero' ? '#ffd34d' : '#7ef0a0');
}
function drawProj(p) {
  const s = iso(p.x, p.y), y = s[1] - p.h;
  if (p.kind === 'canon') { ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(s[0], y, 4, 0, Math.PI * 2); ctx.fill(); }
  else if (p.kind === 'hero') { ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(s[0], y, 3.5, 0, Math.PI * 2); ctx.fill(); }
  else { ctx.strokeStyle = p.kind === 'baliste' ? '#f0d9a0' : '#e8e8e8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s[0] - 5, y + 2); ctx.lineTo(s[0] + 5, y - 2); ctx.stroke(); }
}
function updateBattleHud() {
  if (!Bt) return;
  $('#b-name').textContent = `${Bt.name} (niv. ${Bt.L})`;
  $('#b-loot').innerHTML = ['cuivre', 'ether', 'vivres'].map(r => `${resIco(r)} ${fmt(Bt.loot[r])} / ${fmt(Bt.lootMax[r])}`).join('<br>');
  $('#b-timer').textContent = Bt.started ? fmtT(Math.max(0, Bt.time)) : 'Prêt';
  $('#b-stars').innerHTML = [0, 1, 2].map(i => `<span class="${i < stars() ? 'on' : ''}">★</span>`).join('');
  $('#b-pct').textContent = Bt.pct + ' %';
  $('#b-end').textContent = Bt.started ? 'Terminer' : 'Retraite';
  $('#b-pct').innerHTML = Bt.pct + ' %' + (shipLvl() ? `<br><small class="ship-cd">🚀 Salve ${Bt.started ? Math.ceil(Bt.shipT) + ' s' : 'prête'}</small>` : '');
}
