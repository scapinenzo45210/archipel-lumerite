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
const shipLvl = () => levelOf('chantier');
const SHIP = { every: 20, dmg: l => 450 + 350 * l, radius: l => 1.6 + 0.15 * l, power: l => 150 * l };

/* ---------------- L'Extinction des mutants ---------------- */
const EXT = { planet: 'Nécrosa', heroId: 'ashka', need: 30 };
const EXT_FOES = ['Rôdeur irradié', 'Hurleuse des cendres', 'Colosse muté', 'Brute cristalline', 'Traqueur de Nécrosa', 'Dévoreur de cratère'];
const extFoe = st => ({ name: EXT_FOES[(st - 1) % EXT_FOES.length] + (st > 6 ? ' ' + ['', 'alpha', 'bêta', 'gamma', 'delta', 'oméga'][Math.min(5, Math.floor((st - 1) / 6))] : ''),
  hp: Math.round(380 * Math.pow(1.13, st - 1)), atk: Math.round(34 * Math.pow(1.12, st - 1)), kind: (st - 1) % 4 });
const extRew = st => {
  const r = { cuivre: 400 + 120 * st, ether: 300 + 100 * st };
  if (st % 3 === 0) r.manuel = 2 + Math.floor(st / 6);
  if (st % 10 === 0) r.perles = 100;
  return r;
};
function extInit() {
  if (!S.ext) S.ext = { stage: 1, shards: 0, tries: 5, day: '' };
  if (!S.gear) { S.gear = []; S.gid = 1; }
  if (S.ext.day !== new Date().toDateString()) { S.ext.day = new Date().toDateString(); S.ext.tries = 5; }
}
let extFight = null; // { foe, hero, log, hpH, hpF, maxH, maxF, t, win, done, st }
function startExtFight(heroId) {
  extInit();
  if (S.ext.tries <= 0) return toast('Plus de tickets de combat aujourd’hui : reviens demain !');
  const st = S.ext.stage, foe = extFoe(st), hs = heroStats(heroId);
  S.ext.tries--;
  extFight = { st, foe, hero: heroId, hpH: hs.hp, maxH: hs.hp, hpF: foe.hp, maxF: foe.hp, atkH: hs.atk, t: 0, log: [], done: false, win: false, next: performance.now() + 600 };
  sfx('alarm');
}
// combat au tour par tour, un échange toutes les 0,6 s
function stepExtFight() {
  const f = extFight; if (!f || f.done || performance.now() < f.next) return;
  f.next = performance.now() + 600;
  const crit = Math.random() < 0.18, dH = Math.round(f.atkH * (0.85 + Math.random() * 0.3) * (crit ? 1.8 : 1));
  f.hpF = Math.max(0, f.hpF - dH); f.log.unshift(`${HEROES[f.hero].name.split(' ')[0]} frappe : −${dH}${crit ? ' (critique !)' : ''}`); sfx('hit');
  if (f.hpF > 0) { const dF = Math.round(f.foe.atk * (0.85 + Math.random() * 0.3)); f.hpH = Math.max(0, f.hpH - dF); f.log.unshift(`${f.foe.name} riposte : −${dF}`); }
  f.log.length = Math.min(f.log.length, 5);
  if (f.hpF <= 0 || f.hpH <= 0) {
    f.done = true; f.win = f.hpF <= 0;
    if (f.win) {
      const rew = extRew(f.st); giveRew(rew); f.rew = rew;
      if (S.ext.shards < EXT.need) S.ext.shards++;
      if (f.st % 5 === 0) { const g = addGear(rollGearRarity(0.05 * Math.floor(f.st / 10))); f.gear = g; }
      S.ext.stage++; stat('extinction');
      if (S.ext.shards >= EXT.need && !S.heroes[EXT.heroId]) { S.heroes[EXT.heroId] = { lvl: 1, xp: 0, stars: 1, shards: 0 }; f.unlock = true; }
      sfx('win');
    } else { S.ext.tries++; sfx('lose'); } // une défaite ne consomme pas de ticket
    save();
  }
}
setInterval(() => { if (extFight && !extFight.done) { stepExtFight(); if (modalRender) refreshModal(true); } }, 100);

function openExtinction() {
  extInit();
  openModal(() => {
    const st = S.ext.stage, foe = extFoe(st), owned = Object.keys(S.heroes);
    let h = `<div class="ext-banner"><div class="ext-planet"></div><div><div class="expe-zone">Planète ${EXT.planet}</div><h2>L'Extinction des mutants</h2><div class="expe-stage">Combat ${st}</div></div></div>`;
    if (extFight) {
      const f = extFight;
      h += `<div class="duel"><div class="side">${heroAvatar(f.hero, 86)}<b>${HEROES[f.hero].name}</b><div class="hpbar"><b style="width:${f.hpH / f.maxH * 100}%"></b></div><small>${fmt(f.hpH)} / ${fmt(f.maxH)}</small></div>
        <div class="vs ${f.done ? '' : 'shake'}">⚔</div>
        <div class="side"><div class="mutant-ico k${f.foe.kind}"></div><b style="color:#ff9a8a">${f.foe.name}</b><div class="hpbar foe"><b style="width:${f.hpF / f.maxF * 100}%"></b></div><small>${fmt(f.hpF)} / ${fmt(f.maxF)}</small></div></div>
        <div class="duel-log">${f.log.map(l => `<div>${l}</div>`).join('')}</div>`;
      if (f.done) {
        h += f.win ? `<p class="center big-res ok">Victoire !</p><p class="center">${rewTxt(f.rew)} · <b>+1 fragment d'Ashka</b>${f.gear ? `<br>Équipement trouvé : <b>${gearName(f.gear)}</b> (${RARITY[f.gear.r].name})` : ''}</p>`
          : `<p class="center big-res bad">Défaite…</p><p class="center desc">Ton ticket t'est rendu. Monte le niveau de tes héros, équipe-les à la Forge ou choisis un héros plus fort.</p>`;
        if (f.unlock) h += `<p class="center ok big-res">✨ Ashka Lamecendre rejoint tes héros !</p>`;
        h += `<div class="actions center-row"><button class="btn go" data-act="extDone">Continuer</button></div>`;
      }
      return h;
    }
    h += `<p class="desc">Sur la planète ${EXT.planet}, les mutants sont nés du premier Grand Éclair. Envoie un héros affronter leurs champions en duel, un par un. Chaque victoire rapporte des ressources et un fragment d'<b>Ashka Lamecendre</b>, une héroïne épique qui ne se recrute nulle part ailleurs.</p>
      <div class="stats">${statBox('Fragments d’Ashka', `${S.ext.shards} / ${EXT.need}`, S.heroes[EXT.heroId] ? 'Ashka a rejoint tes héros !' : `encore ${EXT.need - S.ext.shards} victoires`)}${statBox('Tickets du jour', `${S.ext.tries} / 5`)}${statBox('Adversaire', foe.name, `PV ${fmt(foe.hp)} · ATQ ${fmt(foe.atk)}`)}${statBox('Récompense', rewTxt(extRew(st)))}</div>
      <div class="progress"><b style="width:${Math.min(100, S.ext.shards / EXT.need * 100)}%"></b></div>
      <h3>Choisis ton champion</h3><div class="pulls">${owned.map(id => { const s = heroStats(id); return `<div class="pull pick" data-act="extGo:${id}" style="border-color:${RARITY[HEROES[id].r].color}">${heroAvatar(id, 54)}<b>${HEROES[id].name.split(' ')[0]}</b><small>PV ${fmt(s.hp)} · ATQ ${fmt(s.atk)}</small></div>`; }).join('')}</div>`;
    return h;
  }, {
    extGo: id => startExtFight(id),
    extDone: () => { extFight = null; },
  });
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
    const g = addGear(rollGearRarity(0.03 * b.lvl)); sfx('done'); toast(`Forgé : ${gearName(g)} (${RARITY[g.r].name})`); save();
  },
  gup: id => { const g = S.gear.find(x => x.id === +id); if (!g || g.lvl >= GEAR_MAXLVL || S.res.cuivre < gearUpCost(g)) return; S.res.cuivre -= gearUpCost(g); g.lvl++; sfx('coin'); save(); },
});
// équipement dans la fiche d'un héros
function heroGearHtml(id) {
  if (!forgeOpen()) return `<h3>Équipement</h3><p class="desc">🔒 Construis la Forge des héros (Cœur niv. 3) pour équiper tes héros.</p>`;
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
  const l = Math.max(1, b.lvl);
  return `<h3>Le Cuirassé céleste</h3><p class="desc">Ton cuirassé accompagne tes héros dans les raids. Toutes les ${SHIP.every} secondes, il tire une <b>Salve de Lumérite</b> qui inflige de lourds dégâts à toute une zone. Il ajoute aussi sa puissance à l'expédition.</p>
    <div class="stats">${statBox('Dégâts de la Salve', fmt(SHIP.dmg(l)), b.lvl < BUILD.chantier.max ? '→ ' + fmt(SHIP.dmg(l + 1)) : null)}${statBox('Zone', SHIP.radius(l).toFixed(1) + ' cases')}${statBox('Rechargement', SHIP.every + ' s')}${statBox('Puissance en expédition', '⚡ ' + fmt(SHIP.power(l)))}</div>`;
}

extInit();
