'use strict';
/* =========================================================
   L'ARCHIPEL DE LUMÉRITE — systèmes avancés
   · Équipement des héros (Forge des héros, Cœur niv. 3)
   · Cuirassé céleste (Chantier naval, Cœur niv. 2) : Salve de Lumérite toutes les 20 s en raid
   · L'Extinction des mutants : combats 1 contre 1 sur la planète Nécrosa
   ========================================================= */

/* ---------------- Équipement ---------------- */
const GEAR_SLOTS = {
  arme: { name: 'Arme', ico: '⚔', atk: 0.06, hp: 0 },
  armure: { name: 'Armure', ico: '🛡', atk: 0, hp: 0.08 },
  casque: { name: 'Casque', ico: '⛑', atk: 0.02, hp: 0.04 },
  talisman: { name: 'Talisman', ico: '✦', atk: 0.03, hp: 0.03 },
};
const GEAR_RAR = { C: 1, R: 1.6, E: 2.4, L: 3.5 };
const GEAR_NAMES = {
  arme: ['Lame de cuivre', 'Sabre des vents', 'Épée de Lumérite', 'Croc du Grand Éclair'],
  armure: ['Veste rembourrée', 'Cuirasse de rivets', 'Armure de cristal', 'Carapace du Titan'],
  casque: ['Bonnet de cuir', "Casque d'aviateur", 'Heaume des orages', 'Couronne irradiée'],
  talisman: ['Pierre polie', 'Boussole bénie', 'Éclat de Lumérite', 'Cœur de mutant'],
};
const GEAR_MAXLVL = 10;
const gearName = g => GEAR_NAMES[g.slot]['CREL'.indexOf(g.r)];
const gearStat = g => { const S0 = GEAR_SLOTS[g.slot], k = GEAR_RAR[g.r] * (1 + 0.15 * (g.lvl - 1)); return { atk: S0.atk * k, hp: S0.hp * k }; };
const gearTxt = g => { const s = gearStat(g); return [s.atk ? `+${Math.round(s.atk * 100)} % dégâts` : '', s.hp ? `+${Math.round(s.hp * 100)} % PV` : ''].filter(Boolean).join(' · '); };
const gearUpCost = g => Math.round(300 * GEAR_RAR[g.r] * g.lvl);
function gearBonus(id) {
  let atk = 0, hp = 0;
  for (const g of S.gear || []) if (g.hero === id) { const s = gearStat(g); atk += s.atk; hp += s.hp; }
  return { atk: 1 + atk, hp: 1 + hp };
}
function addGear(r, slot) {
  slot = slot || pick(Object.keys(GEAR_SLOTS));
  const g = { id: S.gid++, slot, r, lvl: 1, hero: null };
  S.gear.push(g); return g;
}
function rollGearRarity(luck = 0) { const x = Math.random() - luck; return x < 0.04 ? 'L' : x < 0.2 ? 'E' : x < 0.55 ? 'R' : 'C'; }
const forgeOpen = () => levelOf('forge') >= 1;
const FORGE_COST = () => ({ cuivre: 1500, ether: 800 });

/* ---------------- Cuirassé céleste ---------------- */
const shipLvl = () => levelOf('chantier') >= 1 ? ((S.ship && S.ship.lvl) || 1) : 0;
const SHIP_MAX = 25;
const shipUpCost = l => ({ code: 6 + 4 * l, ether: 1500 * l });
const SHIP = { every: 20, dmg: l => 450 + 350 * l, radius: l => 1.6 + 0.15 * l, power: l => 150 * l };

/* ---------------- L'Extinction des mutants ---------------- */
const EXT = { planet: 'Nécrosa', heroId: 'ashka', need: 30 };
const EXT_FOES = ['Rôdeur irradié', 'Hurleuse des cendres', 'Colosse muté', 'Brute cristalline', 'Traqueur de Nécrosa', 'Dévoreur de cratère'];
const extFoe = st => ({ name: EXT_FOES[(st - 1) % EXT_FOES.length] + (st > 6 ? ' ' + ['', 'alpha', 'bêta', 'gamma', 'delta', 'oméga'][Math.min(5, Math.floor((st - 1) / 6))] : ''),
  hp: Math.round(380 * Math.pow(1.13, st - 1)), atk: Math.round(34 * Math.pow(1.12, st - 1)), kind: (st - 1) % 4 });
const extFoePow = st => { const f = extFoe(st); return Math.round(f.hp / 10 + f.atk); };
const extNeed = st => Math.round(extFoePow(st) * 0.75); // puissance minimale du héros
const extRew = st => {
  const r = { cuivre: 400 + 120 * st, ether: 300 + 100 * st };
  if (st % 3 === 0) r.manuel = 2 + Math.floor(st / 6);
  if (st % 10 === 0) r.perles = 100;
  r.code = st % 5 === 0 ? 3 : 1;
  return r;
};
function extInit() {
  if (!S.ext) S.ext = { stage: 1, shards: 0 };
  if (!S.gear) { S.gear = []; S.gid = 1; }
  if (!S.ship) S.ship = { lvl: 1 };
}
let extFight = null; // duel en cours
// position (en cases) de chaque combat sur la carte de Nécrosa : un chemin sinueux
const extNodePos = i => [16 + Math.sin(i * 0.7) * 7, 6 + i * 3];
const extChamp = () => (S.ext.champ && S.heroes[S.ext.champ]) ? S.ext.champ : (S.squad[0] || Object.keys(S.heroes)[0]);
function startExtFight(heroId) {
  extInit();
  const st = S.ext.stage, foe = extFoe(st), hs = heroStats(heroId);
  if (heroPower(heroId) < extNeed(st)) return toast(`Puissance insuffisante : il faut ⚡ ${fmt(extNeed(st))} pour affronter ce mutant`);
  S.ext.champ = heroId; closeModal();
  extFight = { st, foe, hero: heroId, hpH: hs.hp, maxH: hs.hp, hpF: foe.hp, maxF: foe.hp, atkH: hs.atk, done: false, win: false, turn: 'h', next: performance.now() + 900, lastHit: null };
  fitExtCam(true); sfx('alarm');
}
// un coup toutes les 0,65 s, chacun son tour : le héros, puis le mutant
function stepExtFight() {
  const f = extFight; if (!f || f.done || performance.now() < f.next) return;
  f.next = performance.now() + 650;
  const [nx, nz] = extNodePos(f.st);
  if (f.turn === 'h') {
    const crit = Math.random() < 0.18, dH = Math.round(f.atkH * (0.85 + Math.random() * 0.3) * (crit ? 1.8 : 1));
    f.hpF = Math.max(0, f.hpF - dH); f.lastHit = { who: 'h', t0: performance.now() }; sfx('hit');
    addFx({ type: 'text', x: nx, y: nz, text: (crit ? 'CRITIQUE ' : '') + '−' + fmt(dH), color: crit ? '#ffd34d' : '#ffffff', dur: 1 });
    f.turn = 'f';
  } else {
    const dF = Math.round(f.foe.atk * (0.85 + Math.random() * 0.3));
    f.hpH = Math.max(0, f.hpH - dF); f.lastHit = { who: 'f', t0: performance.now() }; sfx('hit');
    const [px, pz] = f.st > 1 ? extNodePos(f.st - 1) : [nx - 2, nz - 2], dl = Math.hypot(nx - px, nz - pz) || 1;
    addFx({ type: 'text', x: nx - (nx - px) / dl * 1.35, y: nz - (nz - pz) / dl * 1.35, text: '−' + fmt(dF), color: '#ff8a7a', dur: 1 });
    f.turn = 'h';
  }
  if (f.hpF <= 0 || f.hpH <= 0) {
    f.done = true; f.win = f.hpF <= 0;
    if (f.win) {
      const rew = extRew(f.st); giveRew(rew); f.rew = rew;
      if (S.ext.shards < EXT.need) S.ext.shards++;
      if (f.st % 5 === 0) f.gear = addGear(rollGearRarity(0.05 * Math.floor(f.st / 10)));
      stat('extinction');
      if (S.ext.shards >= EXT.need && !S.heroes[EXT.heroId]) { S.heroes[EXT.heroId] = { lvl: 1, xp: 0, stars: 1, shards: 0 }; f.unlock = true; }
      sfx('win');
    } else sfx('lose');
    save();
    setTimeout(showExtResult, 1100);
  }
}
setInterval(stepExtFight, 50);
function showExtResult() {
  const f = extFight; if (!f) return;
  openModal(() => (f.win ? `<p class="center big-res ok">Victoire !</p><p class="center">${rewTxt(f.rew)} · <b>+1 fragment d'Ashka</b> (${S.ext.shards}/${EXT.need})${f.gear ? `<br>Équipement trouvé : <b>${gearName(f.gear)}</b> (${RARITY[f.gear.r].name})` : ''}</p>`
      : `<p class="center big-res bad">Défaite…</p><p class="center desc">Le mutant était trop fort. Monte le niveau de tes héros, équipe-les à la Forge (Cœur niv. 9) ou choisis un champion plus puissant, puis retente ta chance.</p>`)
    + (f.unlock ? `<p class="center ok big-res">✨ Ashka Lamecendre rejoint tes héros !</p>` : '')
    + `<div class="actions center-row"><button class="btn go" data-act="extDone">${f.win ? 'Avancer au combat suivant ›' : 'Retour à la carte'}</button></div>`,
  { extDone: () => { const w = extFight && extFight.win; extFight = null; if (w) S.ext.stage++; save(); closeModal(); fitExtCam(); } }, { static: true });
}
// choix du champion avant un duel
function openExtPrep() {
  extInit();
  if (extFight) return;
  const st = S.ext.stage, foe = extFoe(st), need = extNeed(st);
  openModal(() => {
    let h = `<div class="ext-banner"><div class="ext-planet"></div><div><div class="expe-zone">Planète ${EXT.planet} · combat ${st}${st % 5 === 0 ? ' · BOSS' : ''}</div><h2>${foe.name}</h2><div class="expe-stage">PV ${fmt(foe.hp)} · ATQ ${fmt(foe.atk)}</div></div></div>`;
    h += `<div class="stats">${statBox('Puissance requise', '⚡ ' + fmt(need))}${statBox('Récompense', rewTxt(extRew(st)))}${statBox('Fragments d\u2019Ashka', `${S.ext.shards} / ${EXT.need}`)}</div><h3>Choisis ton champion</h3><div class="pulls">`;
    for (const id of Object.keys(S.heroes).sort((a, b) => heroPower(b) - heroPower(a))) {
      const ok = heroPower(id) >= need;
      h += `<div class="pull ${ok ? 'pick' : 'weak'}" data-act="${ok ? 'extGo:' + id : 'extWeak'}" style="border-color:${RARITY[HEROES[id].r].color}">${heroAvatar(id, 54)}<b>${HEROES[id].name.split(' ')[0]}</b><small class="${ok ? 'ok' : 'bad'}">⚡ ${fmt(heroPower(id))}</small></div>`;
    }
    return h + '</div>';
  }, { extGo: id => startExtFight(id), extWeak: () => toast(`Ce héros est trop faible : il faut ⚡ ${fmt(need)}`) });
}
function openExtinction() { extInit(); setScene('ext'); }
function fitExtCam(close) {
  const [x, z] = extNodePos(S.ext.stage), c = iso(x, z - (close ? 0.6 : 2));
  cam.z = clamp(close ? (W < 700 ? 1.6 : 2.2) : (W < 700 ? 0.8 : 1.1), 0.3, 3);
  cam.x = W / 2 - c[0] * cam.z; cam.y = H * 0.55 - c[1] * cam.z;
}
function tapExt(sx, sy) {
  if (extFight) return;
  const g = screenToGrid(sx, sy), [x, z] = extNodePos(S.ext.stage);
  for (let k = 0; k <= 6; k++) { const gg = screenToGrid(sx, sy + 12 * k * cam.z); if (Math.hypot(gg.x - x, gg.y - z) < 1.8) return openExtPrep(); }
  void g;
}
// rendu de la scène de Nécrosa : ciel rouge, carte 3D, barres de vie et dégâts par-dessus
const EXT_STARS = Array.from({ length: 90 }, () => [Math.random(), Math.random() * 0.6, Math.random() * 1.6]);
function renderExtScene(dt, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#120814'); sky.addColorStop(0.5, '#3a1420'); sky.addColorStop(1, '#8a3a2a');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  for (const [x, y, r] of EXT_STARS) { ctx.fillStyle = `rgba(255,230,220,${0.3 + Math.sin(t * 2 + x * 9) * 0.2})`; ctx.fillRect(x * W, y * H, r, r); }
  const mg = ctx.createRadialGradient(W * 0.82, H * 0.16, 4, W * 0.82, H * 0.16, 70); mg.addColorStop(0, '#d8ffe0'); mg.addColorStop(0.3, '#6af08a'); mg.addColorStop(1, 'rgba(60,200,90,0)');
  ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(W * 0.82, H * 0.16, 70, 0, Math.PI * 2); ctx.fill();
  if (!GL.ok) { ctx.fillStyle = '#fff'; ctx.fillText('La 3D est nécessaire pour cette planète.', 20, H / 2); return; }
  ctx.drawImage(GL.renderExt(t, dt, extChamp()), 0, 0, W, H);
  ctx.save(); ctx.translate(cam.x, cam.y); ctx.scale(cam.z, cam.z);
  const st = S.ext.stage, [nx, nz] = extNodePos(st);
  for (let i = 1; i <= Math.max(40, st + 10); i++) { const [x, z] = extNodePos(i), p = iso(x, z); if (i === st || i === st + 1 || i % 5 === 0 && i > st) pill(i % 5 === 0 ? `☠ ${i}` : `${i}`, p[0], p[1] + 34, i === st ? 'rgba(160,110,20,.95)' : i % 5 === 0 ? 'rgba(150,30,20,.9)' : 'rgba(30,20,30,.8)', '#fff', 11); }
  const f = extFight;
  if (f) {
    const [px, pz] = st > 1 ? extNodePos(st - 1) : [nx - 2, nz - 2], dl = Math.hypot(nx - px, nz - pz) || 1;
    const ph = iso(nx - (nx - px) / dl * 1.35, nz - (nz - pz) / dl * 1.35), pf = iso(nx, nz);
    bar(ph[0], ph[1] - 62, 60, f.hpH / f.maxH, '#7ef0a0'); label(HEROES[f.hero].name.split(' ')[0], ph[0], ph[1] - 68, '#ffe08a', 11);
    bar(pf[0], pf[1] - 92, 70, f.hpF / f.maxF, '#ff6b5a'); label(f.foe.name, pf[0], pf[1] - 98, '#ffb0a0', 11);
  } else { const p = iso(nx, nz); pill('⚔ Toucher pour combattre', p[0], p[1] - 100, 'rgba(160,110,20,.95)', '#fff', 12); }
  drawFx(dt);
  ctx.restore();
}
function updateExtHud() {
  const el = $('#hud-ext'); if (!el) return;
  const st = S.ext.stage;
  el.innerHTML = `<div class="chip"><b>☢ L'Extinction des mutants</b><br><small>Planète ${EXT.planet} · combat ${st}${st % 5 === 0 ? ' (boss)' : ''}</small></div>
    <div class="chip">Fragments d'Ashka : <b>${S.ext.shards} / ${EXT.need}</b><div class="mbar"><b style="width:${Math.min(100, S.ext.shards / EXT.need * 100)}%"></b></div></div>
    <div class="chip">Puissance requise : <b>⚡ ${fmt(extNeed(st))}</b></div>
    ${extFight ? '' : '<button class="chip btn-chip quest" id="ext-go">⚔ Combattre</button>'}`;
  const b = $('#ext-go'); if (b) b.onclick = openExtPrep;
}

/* ---------------- Forge des héros (panneau du bâtiment) ---------------- */
function forgePanel(b) {
  if (b.lvl < 1) return '<p class="desc">La forge sera utilisable une fois construite.</p>';
  const c = FORGE_COST(), inv = S.gear.slice().sort((a, z) => 'LERC'.indexOf(a.r) - 'LERC'.indexOf(z.r) || z.lvl - a.lvl);
  let h = `<h3>Forger une pièce</h3><p class="desc">Crée une pièce d'équipement au hasard. Plus la forge est haute, meilleures sont les chances d'obtenir du rare.</p>
    <div class="actions"><button class="btn go" data-act="forge" ${S.res.cuivre < c.cuivre || S.res.ether < c.ether ? 'disabled' : ''}>⚒ Forger · ${resIco('cuivre')} ${fmt(c.cuivre)} ${resIco('ether')} ${fmt(c.ether)}</button></div>
    <h3>Inventaire (${inv.length})</h3>`;
  if (!inv.length) h += '<p class="desc">Aucune pièce. Forge-en, ou gagne-en dans L’Extinction des mutants (tous les 5 combats).</p>';
  h += '<div class="gear-list">' + inv.map(g => `<div class="gear r${g.r}"><span class="gi">${GEAR_SLOTS[g.slot].ico}</span><div><b>${gearName(g)}</b> <small>niv. ${g.lvl}</small><br><small style="color:${RARITY[g.r].color}">${RARITY[g.r].name}</small> · <small>${gearTxt(g)}</small>${g.hero ? `<br><small class="ok">Porté par ${HEROES[g.hero].name.split(' ')[0]}</small>` : ''}</div>
    <button class="btn sm" data-act="gup:${g.id}" ${g.lvl >= GEAR_MAXLVL || S.res.cuivre < gearUpCost(g) ? 'disabled' : ''}>${g.lvl >= GEAR_MAXLVL ? 'Max' : `+1 · ${fmt(gearUpCost(g))}`}</button></div>`).join('') + '</div>';
  return h;
}
const forgeActs = b => ({
  forge: () => {
    const c = FORGE_COST(); if (S.res.cuivre < c.cuivre || S.res.ether < c.ether) return;
    S.res.cuivre -= c.cuivre; S.res.ether -= c.ether;
    const g = addGear(rollGearRarity(0.03 * b.lvl)); sfx('done'); evtAdd('research', 30); toast(`Forgé : ${gearName(g)} (${RARITY[g.r].name})`); save();
  },
  gup: id => { const g = S.gear.find(x => x.id === +id); if (!g || g.lvl >= GEAR_MAXLVL || S.res.cuivre < gearUpCost(g)) return; S.res.cuivre -= gearUpCost(g); g.lvl++; sfx('coin'); save(); },
});
// équipement dans la fiche d'un héros
function heroGearHtml(id) {
  if (!forgeOpen()) return `<h3>Équipement</h3><p class="desc">🔒 L'équipement se débloque au Cœur niv. 9, avec la Forge des héros.</p>`;
  let h = '<h3>Équipement</h3><div class="gear-slots">';
  for (const slot in GEAR_SLOTS) {
    const g = S.gear.find(x => x.hero === id && x.slot === slot);
    h += `<div class="gslot ${g ? 'r' + g.r : ''}" data-act="gslot:${slot}"><span class="gi">${GEAR_SLOTS[slot].ico}</span><small>${GEAR_SLOTS[slot].name}</small>${g ? `<b>${gearName(g)}</b><small>niv. ${g.lvl} · ${gearTxt(g)}</small>` : '<small class="dim">vide — toucher pour équiper</small>'}</div>`;
  }
  h += '</div>';
  if (gearPick && gearPick.hero === id) {
    const list = S.gear.filter(x => x.slot === gearPick.slot && x.hero !== id);
    h += `<p class="desc">Choisis un(e) ${GEAR_SLOTS[gearPick.slot].name.toLowerCase()} :</p><div class="gear-list">${list.map(g => `<div class="gear r${g.r}" data-act="gequip:${g.id}"><span class="gi">${GEAR_SLOTS[g.slot].ico}</span><div><b>${gearName(g)}</b> <small>niv. ${g.lvl}</small><br><small>${gearTxt(g)}</small>${g.hero ? ` <small class="warn">(porté par ${HEROES[g.hero].name.split(' ')[0]})</small>` : ''}</div></div>`).join('') || '<p class="desc">Aucune pièce de ce type. Va à la Forge !</p>'}</div>`;
    if (S.gear.some(x => x.hero === id && x.slot === gearPick.slot)) h += '<div class="actions"><button class="btn" data-act="gunequip">Retirer la pièce</button></div>';
  }
  return h;
}
let gearPick = null;
const gearActs = id => ({
  gslot: slot => { gearPick = gearPick && gearPick.slot === slot ? null : { hero: id, slot }; },
  gequip: gid => { const g = S.gear.find(x => x.id === +gid); if (!g) return; for (const o of S.gear) if (o.hero === id && o.slot === g.slot) o.hero = null; g.hero = id; gearPick = null; sfx('done'); save(); },
  gunequip: () => { for (const o of S.gear) if (o.hero === id && o.slot === gearPick.slot) o.hero = null; gearPick = null; save(); },
});

/* ---------------- Chantier naval (panneau du bâtiment) ---------------- */
function chantierPanel(b) {
  if (b.lvl < 1) return '<p class="desc">Le Cuirassé céleste sera prêt une fois le chantier construit.</p>';
  const l = shipLvl(), c = shipUpCost(l), max = l >= SHIP_MAX, codes = S.items.code || 0;
  return `<h3>Le Cuirassé céleste · niv. ${l}</h3><p class="desc">Ton cuirassé accompagne tes héros dans les raids. Toutes les ${SHIP.every} secondes, il tire une <b>Salve de Lumérite</b> qui inflige de lourds dégâts à toute une zone. Il ajoute aussi sa puissance à l'expédition. Améliore-le avec des <b>codes numériques</b>, gagnés dans tous les combats.</p>
    <div class="stats">${statBox('Dégâts de la Salve', fmt(SHIP.dmg(l)), max ? null : '→ ' + fmt(SHIP.dmg(l + 1)))}${statBox('Zone', SHIP.radius(l).toFixed(1) + ' cases')}${statBox('Rechargement', SHIP.every + ' s')}${statBox('Puissance en expédition', '⚡ ' + fmt(SHIP.power(l)))}${statBox('Codes numériques', itemIco('code') + ' ' + codes)}</div>
    <div class="actions">${max ? '<span class="desc why">Cuirassé au niveau maximum</span>' : `<button class="btn gem" data-act="shipUp" ${codes < c.code || S.res.ether < c.ether ? 'disabled' : ''}>Améliorer le cuirassé → niv. ${l + 1}<br><small>${itemIco('code')} ${c.code} · ${resIco('ether')} ${fmt(c.ether)}</small></button>${codes < c.code ? `<span class="desc why">Il manque ${c.code - codes} codes numériques</span>` : ''}`}</div>`;
}
const shipActs = () => ({
  shipUp: () => {
    const l = shipLvl(), c = shipUpCost(l);
    if (l >= SHIP_MAX || (S.items.code || 0) < c.code || S.res.ether < c.ether) return;
    S.items.code -= c.code; S.res.ether -= c.ether; S.ship.lvl = l + 1; sfx('done'); toast(`Cuirassé céleste niv. ${S.ship.lvl} !`); save();
  },
});

extInit();
