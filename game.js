'use strict';
/* =========================================================
   L'ARCHIPEL DE LUMÉRITE — moteur : état, survie, rendu de l'île, entrées
   ========================================================= */
const $ = s => document.querySelector(s);
const now = () => Date.now();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r10 = v => Math.round(v / 10) * 10;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[randi(0, a.length - 1)];
const fmt = n => { n = Math.floor(n); return n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e5 ? Math.floor(n / 1e3) + 'k' : n.toLocaleString('fr-FR'); };
const fmtT = s => {
  s = Math.max(0, Math.ceil(s));
  if (s < 60) return s + 's';
  const m = Math.floor(s / 60);
  if (m < 60) return m + 'm' + (s % 60 ? ' ' + (s % 60) + 's' : '');
  return Math.floor(m / 60) + 'h ' + (m % 60) + 'm';
};
const iso = (gx, gy) => [(gx - gy) * TW / 2, (gx + gy) * TH / 2];
const resIco = r => `<i class="ico sm ${r}"></i>`;
const itemIco = k => `<i class="ico sm it-${k}"></i>`;
const rewTxt = rew => Object.entries(rew).map(([k, v]) => `<span class="rw">${RES[k] ? resIco(k) : itemIco(k)} ${fmt(v)}</span>`).join(' ');
function giveRew(rew) {
  const lost = [];
  for (const [k, v] of Object.entries(rew)) {
    if (k === 'perles') S.res.perles += v;
    else if (RES[k]) { const g = gain(k, v); if (g < v) lost.push(k); }
    else S.items[k] = (S.items[k] || 0) + v;
  }
  if (lost.length) toast('Stockage plein : une partie des ressources est perdue');
}

/* ---------------- Sauvegarde / état ---------------- */
const SAVE_KEY = 'archipel-ether-v2';
let S = null;

function addB(type, x, y, lvl) {
  const b = { id: S.nid++, type, x, y, lvl, upg: null };
  if (BUILD[type].prod) b.store = 0;
  if (BUILD[type].workers) b.w = 0;
  S.b.push(b);
  return b;
}
function newGame() {
  S = {
    v: 2, res: { cuivre: 1500, ether: 1500, vivres: 1500, perles: 500 }, items: { manuel: 5, boussole: 3 }, trophies: 0,
    army: { mousse: 10, harponneur: 0, golem: 0, brulot: 0 }, queue: [], trainEnd: 0, b: [], nid: 1, t: now(), intro: false,
    pop: { n: 6, sick: 0, morale: 80, auto: true, acc: { arrive: 0, leave: 0, sick: 0, heal: 0 } },
    field: { on: true, over: false, auto: true },
    storm: { on: false, next: now() + SURV.stormEvery[0] * 60000, end: 0, warned: false },
    heroes: { pip: { lvl: 1, xp: 0, stars: 1, shards: 0 } }, squads: [['pip'], [], [], [], []], sqActive: 0, ship: { lvl: 1 }, pity: 0,
    research: {}, rsch: null, world: null,
    quests: { main: 0, day: '', prog: {}, claimed: [] },
    stats: { collect: 0, trained: 0, recruits: 0, research: 0, gathered: 0, gathers: 0, beasts: 0, raids: 0, raidWins: 0, storms: 0 },
    ev: { refT: 300, offer: null }, opts: { music: true, sfx: true },
  };
  const o = 4; // décalage : le centre de la grille est en 16
  addB('coeur', 10 + o, 10 + o, 1);
  addB('mine', 6 + o, 10 + o, 1).w = 2; addB('extracteur', 15 + o, 10 + o, 1).w = 2; addB('serre', 10 + o, 6 + o, 1).w = 2;
  addB('coffre', 13 + o, 6 + o, 1); addB('reservoir', 10 + o, 15 + o, 1); addB('grenier', 13 + o, 15 + o, 1);
  addB('atelier', 5 + o, 5 + o, 1); addB('quai', 15 + o, 15 + o, 1); addB('canon', 16 + o, 6 + o, 1); addB('hangar', 5 + o, 15 + o, 1);
  for (const k in TROOPS) if (S.army[k] == null) S.army[k] = 0;
  S.conv = [];
  addB('phare', 6 + o, 13 + o, 1); addB('cabane', 7 + o, 18 + o, 1); addB('cabane', 10 + o, 18 + o, 1);
  addB('cantine', 13 + o, 18 + o, 1).w = 2;
  S.gv = 32;
  linkSquad();
}
function save() { if (S) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* stockage indisponible */ } } }
function load() {
  try { const d = JSON.parse(localStorage.getItem(SAVE_KEY)); if (d && d.v === 2) { S = d; if (S.field.auto === undefined) S.field.auto = true; if (!S.opts) S.opts = { music: true, sfx: true }; if (!S.gv) { for (const b of S.b) { b.x += 4; b.y += 4; } S.gv = 32; } migrateSquads(); if (!S.b.some(b => b.type === 'cantine')) { const p = findSpot('cantine'); if (p) addB('cantine', p.x, p.y, 1); } return; } } catch (e) { /* sauvegarde illisible */ }
  newGame();
}

/* ---------------- Escouades ----------------
   4 escouades de 3 héros ; chaque Caserne d'escouade construite en ouvre une.
   S.squad désigne toujours l'escouade active (raids, expédition, talents). */
function linkSquad() { S.sqActive = clamp(S.sqActive || 0, 0, 4); S.squad = S.squads[S.sqActive]; }
function migrateSquads() {
  if (!S.squads) { S.squads = [(S.squad || []).slice(0, 3), [], [], []]; S.sqActive = 0; }
  while (S.squads.length < 5) S.squads.push([]);
  for (const k in TROOPS) if (S.army[k] == null) S.army[k] = 0;
  if (!S.conv) S.conv = [];
  if (!S.ship) S.ship = { lvl: 1 };
  linkSquad();
}
const casernes = () => S.b.filter(b => b.type === 'caserne').sort((a, b) => a.id - b.id);
const squadsOpen = () => Math.min(S.pack5 ? 5 : 4, casernes().filter(b => b.lvl >= 1).length);
const squadOf = id => S.squads.findIndex(sq => sq.includes(id));
// bonus de la caserne : +3 % PV et dégâts par niveau pour les héros de son escouade
const squadBonus = id => { const i = squadOf(id), c = casernes()[i]; return i >= 0 && c && c.lvl >= 1 && i < squadsOpen() ? 1 + 0.03 * c.lvl : 1; };
function setActiveSquad(i) { if (i < 0 || i >= squadsOpen()) return; S.sqActive = i; linkSquad(); save(); }

// centre la caméra sur un bâtiment
function focusB(b) { const s = BUILD[b.type].size, c = iso(b.x + s / 2, b.y + s / 2); cam.x = W / 2 - c[0] * cam.z; cam.y = H * 0.4 - c[1] * cam.z; }

/* ---------------- Règles ---------------- */
const coreLvl = () => (S.b.find(b => b.type === 'coeur') || { lvl: 1 }).lvl;
const countOf = type => S.b.filter(b => b.type === type).length;
const countBuilt = type => S.b.filter(b => b.type === type && b.lvl >= 1).length;
const levelOf = type => Math.max(0, ...S.b.filter(b => b.type === type).map(b => b.lvl));
const limitOf = type => LIMITS[type][Math.min(CORE_MAX, coreLvl()) - 1] + (type === 'caserne' && S.pack5 ? 1 : 0);
// palier visuel (1 à 6) : l'apparence évolue aux niveaux 3, 5, 9, 14 et 20
const tierOf = L => L <= 2 ? 1 : L <= 4 ? 2 : L <= 8 ? 3 : L <= 13 ? 4 : L <= 19 ? 5 : 6;
const rb = id => (S.research[id] || 0) * RESEARCH[id].per;
function heroBonus(k, ids = S.squad) {
  let v = 0;
  for (const id of ids) { const h = HEROES[id], o = S.heroes[id]; if (h && o && h.skill.k === k) v += h.skill.v * o.stars; }
  return v;
}
function costOf(type, lvl) {
  const d = BUILD[type];
  if (type === 'hangar') return 250 * Math.pow(2, countOf('hangar') - 1);
  return d.costs ? d.costs[lvl - 1] : r10(d.base * Math.pow(lvl, 2.1));
}
function timeOf(type, lvl) {
  const d = BUILD[type];
  if (d.instant || d.t === 0) return 0;
  const base = d.times ? d.times[lvl - 1] : d.t * lvl * lvl;
  return Math.max(1, Math.round(base / (1 + rb('build_speed') + (typeof vipLvl === 'function' && S.vip ? VIP_BONUS(vipLvl()).build : 0))));
}
function capOf(res) {
  if (res === 'perles') return Infinity;
  let c = BUILD.coeur.cap(coreLvl());
  for (const b of S.b) { const d = BUILD[b.type]; if (d.capRes === res && b.lvl >= 1) c += d.cap(b.lvl); }
  return c;
}
function gain(res, amt) { const before = S.res[res]; S.res[res] = Math.min(Math.max(capOf(res), before), before + amt); return S.res[res] - before; }
const buildersTotal = () => S.b.filter(b => b.type === 'hangar' && b.lvl >= 1).length;
const buildersBusy = () => S.b.filter(b => b.upg).length + (S.waste ? S.waste.filter(w => w.clean).length : 0);
const FREE_FINISH = 120; // s : en dessous, on termine gratuitement
const freeFinish = () => FREE_FINISH + (typeof vipLvl === 'function' && S.vip ? VIP_BONUS(vipLvl()).free : 0);
const gemCost = sec => sec <= freeFinish() ? 0 : Math.ceil(sec / 30);
const finishLabel = sec => gemCost(sec) === 0 ? 'Terminer gratuitement' : `Terminer maintenant ${resIco('perles')} ${gemCost(sec)}`;
const armyCap = () => S.b.filter(b => b.type === 'quai' && b.lvl >= 1).reduce((a, b) => a + BUILD.quai.army(b.lvl), 0);
const spaceOf = troops => Object.keys(troops).reduce((a, k) => a + (troops[k] || 0) * TROOPS[k].space, 0);
const marchingTroops = () => { const t = {}; for (const m of (S.world ? S.world.marches : [])) for (const k in m.troops) t[k] = (t[k] || 0) + m.troops[k]; return t; };
const armyUsed = () => spaceOf(S.army) + spaceOf(marchingTroops());
const queueUsed = () => S.queue.reduce((a, k) => a + TROOPS[k].space, 0);
const atelierLvl = () => levelOf('atelier');
const trainTime = k => TROOPS[k].time / (1 + rb('formation'));
// une troupe est-elle débloquée ? (niveau d'Atelier, et la recherche pour le rang 8)
const troopUnlocked = k => { const t = TROOPS[k]; return atelierLvl() >= t.atelier && (t.tier < 8 || (S.research.elite || 0) >= 1); };
// conversion : 40 % du temps et 60 % de la différence de coût
const convTime = (from, to) => Math.max(2, trainTime(to) * 0.4);
const convCost = (from, to) => Math.max(5, Math.round((TROOPS[to].cost - TROOPS[from].cost) * 0.6));

/* Survie */
const housing = () => S.b.filter(b => b.type === 'cabane' && b.lvl >= 1).reduce((a, b) => a + BUILD.cabane.housing(b.lvl), 0);
const healthy = () => S.pop.n - S.pop.sick;
const producers = () => S.b.filter(b => BUILD[b.type].workers);
const slots = b => b.lvl >= 1 ? 2 + b.lvl : 0;
const assigned = () => producers().reduce((a, b) => a + (b.w || 0), 0);
const moraleMult = () => 0.5 + S.pop.morale / 200;
const fieldCons = () => coreLvl() * SURV.fieldCost * (S.field.over ? 2 : 1) * (1 + rb('champ_eco'));
const fieldStrength = () => (S.field.on && S.res.ether > 0) ? coreLvl() * SURV.fieldPerCore * (S.field.over ? 1.5 : 1) * (1 + rb('champ')) : 0;
const radiation = () => S.storm.on ? coreLvl() * SURV.fieldPerCore * SURV.stormFactor : SURV.radCalm;
const fieldOK = () => fieldStrength() >= radiation();
// Cantine : les cuisiniers aux fourneaux préparent les repas ; un colon nourri à la cantine mange 30 % de vivres en moins
const cantines = () => S.b.filter(b => b.type === 'cantine' && b.lvl >= 1);
const cooks = () => cantines().reduce((a, b) => a + (b.w || 0), 0);
const seats = () => cantines().reduce((a, b) => a + BUILD.cantine.seats(b.lvl), 0);
const mealsCap = () => cantines().reduce((a, b) => a + (b.w || 0) * BUILD.cantine.perCook(b.lvl), 0);
const fedCount = () => S.res.vivres > 0 ? Math.min(S.pop.n, seats(), mealsCap()) : 0;
const fedRatio = () => S.pop.n ? fedCount() / S.pop.n : 1;
const foodCons = () => fedCount() * SURV.foodPerColon * (1 + rb('ration')); // on ne mange qu'à la cantine
const unhoused = () => Math.max(0, S.pop.n - housing()); // colons sans lit pour dormir
const hungerPen = () => Math.round(40 * (1 - fedRatio()));
const sleepPen = () => S.pop.n ? Math.round(30 * unhoused() / S.pop.n) : 0;
const healRate = () => { const l = levelOf('infirmerie'); return (l ? BUILD.infirmerie.heal(l) : 0.2) * (1 + rb('soins')); };
function prodRate(b) {
  const d = BUILD[b.type];
  if (!d.prod || b.lvl < 1 || b.upg) return 0;
  return d.rate(b.lvl) * (b.w || 0) / slots(b) * moraleMult() * (1 + rb('prod_' + d.prod) + (typeof vipLvl === 'function' && S.vip ? VIP_BONUS(vipLvl()).prod : 0));
}
const totalProd = res => producers().filter(b => BUILD[b.type].prod === res).reduce((a, b) => a + prodRate(b), 0);
function moraleTarget() {
  let t = 100;
  if (!fieldOK()) t -= 35;
  t -= hungerPen(); // colons sans repas à la cantine
  t -= sleepPen();  // colons sans lit
  if (S.pop.sick > S.pop.n * 0.3) t -= 10;
  return clamp(t, 0, 100);
}
function fixWorkers() {
  for (const b of producers()) b.w = clamp(b.w || 0, 0, slots(b));
  let guard = 200;
  while (assigned() > healthy() && guard--) {
    const b = producers().reduce((m, b) => (b.w > (m ? m.w : 0) ? b : m), null);
    if (!b) break;
    b.w--;
  }
  // cuisiniers automatiques : juste assez de cuisiniers pour que chaque colon ait son repas
  if (S.pop.autoCook !== false && cantines().length) {
    const want = () => Math.min(S.pop.n, seats());
    let g2 = 300;
    while (mealsCap() < want() && g2--) {
      const c = cantines().filter(b => (b.w || 0) < slots(b)).sort((a, b) => BUILD.cantine.perCook(b.lvl) - BUILD.cantine.perCook(a.lvl))[0];
      if (!c) break;
      if (healthy() - assigned() <= 0) { // pas de villageois libre : on en prend un sur le poste le plus rempli
        const o = producers().filter(b => b.type !== 'cantine' && b.w > 0).sort((a, b) => b.w / slots(b) - a.w / slots(a))[0];
        if (!o) break; o.w--;
      }
      c.w = (c.w || 0) + 1;
    }
    g2 = 300;
    while (g2--) { // cuisiniers en trop : ils retournent au travail
      const c = cantines().filter(b => b.w > 0).sort((a, b) => BUILD.cantine.perCook(a.lvl) - BUILD.cantine.perCook(b.lvl))[0];
      if (!c || mealsCap() - BUILD.cantine.perCook(c.lvl) < want()) break;
      c.w--;
    }
  }
  if (!S.pop.auto) return;
  guard = 200;
  while (healthy() - assigned() > 0 && guard--) {
    const hungry = totalProd('vivres') < foodCons();
    const free = producers().filter(b => b.w < slots(b) && (b.type !== 'cantine' || S.pop.autoCook === false));
    if (!free.length) break;
    free.sort((a, b) => {
      const pa = hungry && a.type === 'serre' ? -1 : 0, pb = hungry && b.type === 'serre' ? -1 : 0;
      return pa - pb || a.w / slots(a) - b.w / slots(b);
    });
    free[0].w++;
  }
}
const maxHeroLvl = () => Math.max(0, ...Object.values(S.heroes).map(h => h.lvl));
function heroStats(id) {
  const H = HEROES[id], o = S.heroes[id];
  const m = (1 + 0.12 * (o.lvl - 1)) * (1 + 0.25 * (o.stars - 1)) * squadBonus(id), gb = typeof gearBonus === 'function' ? gearBonus(id) : { hp: 1, atk: 1 };
  return { hp: Math.round(H.hp * m * gb.hp), atk: Math.round(H.atk * m * gb.atk) };
}
const heroPower = id => { const s = heroStats(id); return Math.round(s.hp / 10 + s.atk); };
function power() {
  let p = 0;
  for (const b of S.b) p += b.lvl * b.lvl * 15 + (b.type === 'coeur' ? b.lvl * 100 : 0);
  p += (spaceOf(S.army) + spaceOf(marchingTroops())) * 4;
  for (const id in S.heroes) p += heroPower(id);
  for (const id in S.research) p += S.research[id] * 25;
  return Math.round(p);
}
function stat(k, n = 1) {
  S.stats[k] = (S.stats[k] || 0) + n;
  S.quests.prog[k] = (S.quests.prog[k] || 0) + n;
}

/* ---------------- Simulation (temps réel + hors-ligne) ---------------- */
function stormTick(ts, live) {
  const st = S.storm;
  if (!st.on) {
    if (!st.warned && st.next - ts < SURV.warnBefore * 1000) { st.warned = true; if (live) toast(S.field.auto ? '☢ Vague de radiations dans 5 minutes ! Le Champ passera en surcharge automatiquement.' : '☢ Vague de radiations dans 5 minutes ! Pense à activer la surcharge du Champ.', 4000, () => openField()); }
    if (ts >= st.next) { st.on = true; st.end = st.next + SURV.stormDur * 1000; if (live) sfx('alarm'); if (live) toast('☢ Les retombées du Grand Éclair s\'abattent sur l\'île !', 3000, () => openField()); }
  } else if (ts >= st.end) {
    st.on = false; st.warned = false;
    st.next = st.end + rand(SURV.stormEvery[0], SURV.stormEvery[1]) * 60000;
    stat('storms');
    if (live) toast('La vague de radiations est passée.');
  }
}
function trainTick(ts) {
  let guard = 500;
  while (S.queue.length && S.trainEnd <= ts && guard--) {
    const k = S.queue[0];
    if (armyUsed() + TROOPS[k].space > armyCap()) { S.trainEnd = ts; break; }
    S.army[k]++; stat('trained');
    S.queue.shift();
    if (S.queue.length) S.trainEnd += trainTime(S.queue[0]) * 1000;
  }
}
function tick(dt, ts, live) {
  // conversions en cours
  if (S.conv && S.conv.length) for (const c of S.conv.slice()) if (ts >= c.end) { S.army[c.to] = (S.army[c.to] || 0) + c.n; S.conv.splice(S.conv.indexOf(c), 1); if (live) toast(`${c.n} × ${TROOPS[c.to].name} prêts !`, 3000, () => openArmy()); }
  for (const b of S.b) {
    if (b.upg && ts >= b.upg.end) {
      b.lvl = b.upg.to; b.upg = null;
      if (typeof evtAdd === 'function') evtAdd('build', (b.lvl * b.lvl - (b.lvl - 1) * (b.lvl - 1)) * 15 + (b.type === 'coeur' ? 100 : 0));
      if (live) { sfx('done'); toast(`${BUILD[b.type].name} niv. ${b.lvl} terminé !`, 3000, () => { if (scene !== 'home') setScene('home'); focusB(b); openBuilding(b); }); addFx({ type: 'spark', x: b.x + BUILD[b.type].size / 2, y: b.y + BUILD[b.type].size / 2 }); }
    }
  }
  if (S.rsch && ts >= S.rsch.end) {
    S.research[S.rsch.id] = S.rsch.to;
    if (live) toast(`Recherche terminée : ${RESEARCH[S.rsch.id].name} niv. ${S.rsch.to}`, 3500, () => openResearch());
    S.rsch = null; stat('research');
  }
  for (const b of producers()) { const r = prodRate(b); if (r) b.store = Math.min(BUILD[b.type].store(b.lvl), b.store + r * dt / 3600); }
  if (S.field.on && S.res.ether > 0) S.res.ether = Math.max(0, S.res.ether - fieldCons() * dt / 3600);
  S.res.vivres = Math.max(0, S.res.vivres - foodCons() * dt / 3600);
  stormTick(ts, live);
  // Mode automatique : le Champ reste allumé et passe en surcharge pendant les vagues
  if (S.field.auto) { S.field.on = true; S.field.over = S.storm.on; }
  const diff = moraleTarget() - S.pop.morale;
  S.pop.morale += Math.sign(diff) * Math.min(Math.abs(diff), 8 * dt / 60);
  const A = S.pop.acc;
  if (!fieldOK()) {
    A.sick += dt;
    if (A.sick >= SURV.sickEvery) { A.sick = 0; if (healthy() > 0) { S.pop.sick++; if (live) toast('☢ Un colon a été irradié !', 3500, () => openPopulation()); } }
  } else A.sick = 0;
  if (S.pop.sick > 0) { A.heal += dt * healRate() / 60; while (A.heal >= 1 && S.pop.sick > 0) { A.heal--; S.pop.sick--; } } else A.heal = 0;
  if (S.pop.morale >= 60 && S.pop.n < housing() && S.res.vivres > 0) {
    A.arrive += dt;
    if (A.arrive >= SURV.arriveEvery) { A.arrive = 0; S.pop.n++; if (live) toast('Un nouveau colon rejoint ton île !', 3500, () => openPopulation()); }
  } else A.arrive = 0;
  if (S.pop.morale < 20 && S.pop.n > 1) {
    A.leave += dt;
    if (A.leave >= SURV.leaveEvery) { A.leave = 0; S.pop.n--; S.pop.sick = Math.min(S.pop.sick, S.pop.n); if (live) toast('Un colon a quitté ton île… (moral trop bas)', 3500, () => openPopulation()); }
  } else A.leave = 0;
  fixWorkers();
  S.ev.refT -= dt;
  if (S.ev.offer && ts > S.ev.offer.exp) S.ev.offer = null;
  if (S.ev.refT <= 0) {
    S.ev.refT = rand(420, 720);
    if (!S.ev.offer) { S.ev.offer = { n: randi(2, 4), exp: ts + 180000 }; if (live) toast('Des naufragés dérivent vers ton île !', 3000, () => openRefugees()); }
  }
  trainTick(ts);
  worldTick(ts, live);
}
function advance() {
  const t = now();
  let dt = (t - S.t) / 1000;
  const day = new Date().toDateString();
  if (S.quests.day !== day) { S.quests.day = day; S.quests.prog = {}; S.quests.claimed = []; }
  if (dt <= 0) { S.t = t; return; }
  const live = dt < 5;
  dt = Math.min(dt, 86400);
  let ts = t - dt * 1000;
  while (dt > 0) { const s = Math.min(dt, 10); ts += s * 1000; dt -= s; tick(s, ts, live); }
  S.t = t;
}

/* ---------------- Canvas & caméra ---------------- */
const cv = $('#cv');
let ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1;
const cam = { x: 0, y: 0, z: 1 };
let scene = 'home';
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  cv.width = W * DPR; cv.height = H * DPR;
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
}
function fitCam() {
  if (scene === 'world') return fitWorldCam();
  if (scene === 'ext') return fitExtCam();
  const B = islandBounds(scene === 'battle' && Bt ? Bt.b : null), n = B.hi - B.lo;
  const iw = n * TW, ih = n * TH;
  let z = Math.min(W / iw * 1.1, H / (ih + 240));
  if (W < 700) z = Math.max(z, 0.42);
  cam.z = clamp(z, 0.3, 2.2);
  const c = iso((B.lo + B.hi) / 2, (B.lo + B.hi) / 2);
  cam.x = W / 2 - c[0] * cam.z;
  cam.y = H / 2 - c[1] * cam.z - 10;
}
function screenToGrid(sx, sy) {
  const wx = (sx - cam.x) / cam.z, wy = (sy - cam.y) / cam.z;
  return { x: (wx / (TW / 2) + wy / (TH / 2)) / 2, y: (wy / (TH / 2) - wx / (TW / 2)) / 2 };
}
function zoomAt(sx, sy, nz) {
  nz = clamp(nz, 0.25, 2.5);
  const wx = (sx - cam.x) / cam.z, wy = (sy - cam.y) / cam.z;
  cam.z = nz; cam.x = sx - wx * nz; cam.y = sy - wy * nz;
}

/* ---------------- Décor : île, nuages, retombées ---------------- */
const ISLETS = [[-760, 140, 0.9], [800, 80, 0.7], [-560, 660, 0.6], [680, 720, 0.8]];
const CLOUDS = Array.from({ length: 9 }, () => ({ x: Math.random(), y: Math.random(), s: rand(0.6, 1.6), v: rand(4, 12) }));
const ASH = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), s: rand(1, 3.2), v: rand(30, 90), d: rand(-20, 20), g: Math.random() < 0.3 }));

function drawClouds(dt) {
  // halo du soleil couchant
  const sg = ctx.createRadialGradient(W * 0.18, H * 1.05, 10, W * 0.18, H * 1.05, Math.max(W, H) * 0.7);
  sg.addColorStop(0, 'rgba(255,200,120,.45)'); sg.addColorStop(0.4, 'rgba(255,140,110,.15)'); sg.addColorStop(1, 'rgba(255,140,110,0)');
  ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
  for (const c of CLOUDS) {
    c.x += c.v * dt / Math.max(W, 1);
    if (c.x > 1.25) c.x = -0.25;
    const x = c.x * W, y = c.y * H, s = c.s * 60, k = c.y; // plus bas = plus éclairé par le couchant
    const g = ctx.createLinearGradient(0, y - s, 0, y + s * 0.5);
    g.addColorStop(0, `rgba(255,${210 + 30 * k | 0},${220 - 40 * k | 0},${0.22 + 0.2 * k})`);
    g.addColorStop(1, `rgba(${120 + 100 * k | 0},90,${150 - 20 * k | 0},${0.12 + 0.15 * k})`);
    ctx.fillStyle = g; ctx.beginPath();
    for (const [dx, dy, r] of [[0, 0, 1], [0.8, -0.25, 0.75], [-0.85, 0.05, 0.7], [0.35, -0.55, 0.6], [-0.4, -0.35, 0.65], [1.5, 0.05, 0.5], [-1.5, 0.15, 0.45]]) { ctx.moveTo(x + dx * s + r * s * 0.7, y + dy * s); ctx.arc(x + dx * s, y + dy * s, r * s * 0.7, 0, Math.PI * 2); }
    ctx.fill();
  }
}
// Retombées radioactives : voile jaune-vert, cendres qui tombent, grésillements
function drawFallout(dt, strength) {
  const flick = Math.random() < 0.04 * strength ? 0.08 : 0;
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.2, W / 2, H / 2, Math.max(W, H) * 0.75);
  g.addColorStop(0, `rgba(150,190,40,${0.10 * strength + flick})`);
  g.addColorStop(1, `rgba(70,110,20,${0.38 * strength + flick})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (const a of ASH) {
    a.y += a.v * dt / Math.max(H, 1) * (0.4 + strength);
    a.x += a.d * dt / Math.max(W, 1);
    if (a.y > 1.05) { a.y = -0.05; a.x = Math.random(); }
    if (a.g) { ctx.shadowColor = '#b6ff6a'; ctx.shadowBlur = 6; ctx.fillStyle = `rgba(190,255,120,${0.75 * strength})`; }
    else ctx.fillStyle = `rgba(200,200,180,${0.5 * strength})`;
    ctx.fillRect(a.x * W, a.y * H, a.s, a.s);
    ctx.shadowBlur = 0;
  }
}
function drawIslet(x, y, k) {
  ctx.save(); ctx.translate(x, y); ctx.scale(k * 1.6, k * 1.6);
  miniIsland(0, 0, 40);
  glow(0, -14, 30, '120,255,160', 0.3); gem(0, 0, 26, 6, '#f0fff4', '#5af08a', '#1f8a4c');
  ctx.restore();
}
function tilePath(x, y, s) {
  const a = iso(x, y), b = iso(x + s, y), c = iso(x + s, y + s), d = iso(x, y + s);
  ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath();
}
function drawIsland(battle) {
  if (!ISLAND_IMG) buildIsland();
  const T = iso(0, 0), Bo = iso(GRID, GRID);
  for (const [x, y, k] of ISLETS) drawIslet(T[0] + x, Bo[1] / 2 + y, k);
  ctx.drawImage(ISLAND_IMG, -GRID * TW / 2 - ISL.pad, -ISL.top);
  if (!battle && !fieldOK()) {
    const R = iso(GRID, 0), L = iso(0, GRID);
    poly([T, R, Bo, L], `rgba(190,180,50,${0.22 + Math.sin(performance.now() / 300) * 0.04})`, null);
  }
  if (placing) {
    ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i <= GRID; i++) { const a1 = iso(i, 0), a2 = iso(i, GRID), b1 = iso(0, i), b2 = iso(GRID, i); ctx.moveTo(a1[0], a1[1]); ctx.lineTo(a2[0], a2[1]); ctx.moveTo(b1[0], b1[1]); ctx.lineTo(b2[0], b2[1]); }
    ctx.stroke();
  }
}
// Champ de Lumérite autour du Cœur : dôme à facettes + éclats de cristal en orbite
function drawField(t, back) {
  const core = S.b.find(b => b.type === 'coeur');
  const fs = fieldStrength();
  if (!core || fs <= 0) return;
  const c = iso(core.x + 1.5, core.y + 1.5);
  const rx = (6 + coreLvl()) * TW / 2, ry = rx / 2, hy = rx * 0.85;
  const ok = fieldOK(), over = S.field.over;
  const pulse = 0.55 + Math.sin(t * (over ? 5 : 2)) * 0.2;
  const col = !ok ? (Math.random() < 0.15 ? '255,60,60' : '255,120,90') : over ? '200,255,90' : '90,255,150';
  if (back) {
    const g = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], rx);
    g.addColorStop(0, `rgba(${col},${0.14 * pulse})`); g.addColorStop(1, `rgba(${col},0.02)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(c[0], c[1], rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(${col},${0.5 * pulse})`; ctx.lineWidth = 2.5;
    ctx.setLineDash([14, 8]); ctx.lineDashOffset = -t * (over ? 40 : 15); ctx.stroke(); ctx.setLineDash([]);
    return;
  }
  // dôme à facettes
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = `rgba(${col},${0.16 * pulse})`;
  for (let i = 1; i < 4; i++) {
    const k = i / 4, f = Math.sqrt(1 - k * k);
    ctx.beginPath(); ctx.ellipse(c[0], c[1] - hy * k, rx * f, ry * f, 0, Math.PI, 0); ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI + t * 0.15, ex = Math.cos(a) * rx;
    ctx.beginPath(); ctx.moveTo(c[0] + ex, c[1]); ctx.quadraticCurveTo(c[0] + ex * 0.55, c[1] - hy * 1.2, c[0], c[1] - hy); ctx.stroke();
  }
  ctx.strokeStyle = `rgba(${col},${0.35 * pulse})`; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(c[0], c[1], rx, hy, 0, Math.PI, 0); ctx.stroke();
  // éclats de Lumérite en orbite
  const n = 6 + coreLvl();
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + t * (over ? 1.2 : 0.4);
    const x = c[0] + Math.cos(a) * rx * 0.92, y = c[1] + Math.sin(a) * ry * 0.92 - 18 - Math.sin(t * 2 + i) * 6;
    ctx.fillStyle = `rgba(${col},${0.55 + 0.3 * Math.sin(t * 3 + i)})`;
    ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x + 3, y); ctx.lineTo(x, y + 4); ctx.lineTo(x - 3, y); ctx.closePath(); ctx.fill();
  }
}

/* ---------------- Dessin des bâtiments ---------------- */
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) * f, 0, 255), g = clamp(((n >> 8) & 255) * f, 0, 255), b = clamp((n & 255) * f, 0, 255);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
function drawBox(x, y, s, h, top, side, alpha = 1) {
  const i = s === 1 ? 0.04 : 0.1, x0 = x + i, y0 = y + i, s0 = s - 2 * i;
  const T = iso(x0, y0), R = iso(x0 + s0, y0), B = iso(x0 + s0, y0 + s0), L = iso(x0, y0 + s0);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = shade(side, 0.8);
  ctx.beginPath(); ctx.moveTo(L[0], L[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(B[0], B[1] - h); ctx.lineTo(L[0], L[1] - h); ctx.fill();
  ctx.fillStyle = side;
  ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.lineTo(R[0], R[1]); ctx.lineTo(R[0], R[1] - h); ctx.lineTo(B[0], B[1] - h); ctx.fill();
  ctx.fillStyle = top;
  ctx.beginPath(); ctx.moveTo(T[0], T[1] - h); ctx.lineTo(R[0], R[1] - h); ctx.lineTo(B[0], B[1] - h); ctx.lineTo(L[0], L[1] - h); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
  return [T, R, B, L];
}
let selected = null;
function drawBuilding(b, t, opt = {}) {
  const d = BUILD[b.type], s = d.size;
  const c = iso(b.x + s / 2, b.y + s / 2);
  if (b.dead) { if (!opt.noArt) drawRubble(b); return; }
  if (opt.selected) {
    const k = 0.5 + Math.sin(t * 6) * 0.3;
    poly([P(b.x - 0.05, b.y - 0.05), P(b.x + s + 0.05, b.y - 0.05), P(b.x + s + 0.05, b.y + s + 0.05), P(b.x - 0.05, b.y + s + 0.05)], `rgba(255,255,255,${0.12 * k})`, `rgba(255,255,255,${k})`, 2.5);
  }
  const top = opt.noArt ? opt.top * 0.8 : b.lvl === 0 ? drawConstruction(b, t, opt.alpha ?? 1) : drawBuildingArt(b, t, opt.alpha ?? 1);
  const ty = c[1] - top;
  if (b.upg) {
    const rem = (b.upg.end - now()) / 1000, k = clamp((now() - b.upg.start) / (b.upg.end - b.upg.start), 0, 1);
    buildTimer(c[0], ty - 18, k, rem, gemCost(rem) === 0);
  }
  if (scene === 'home' && d.workers && b.lvl >= 1 && !b.upg && b.w === 0) pill('Aucun travailleur', c[0], ty - 10, 'rgba(150,40,40,.9)');
  if (scene === 'home' && d.prod && b.lvl >= 1 && b.store >= Math.max(10, d.store(b.lvl) * 0.03)) {
    const bob = Math.sin(t * 3 + b.id) * 3, y = ty - 22 + bob;
    poly([[c[0] - 5, y + 10], [c[0] + 5, y + 10], [c[0], y + 17]], '#fff', null);
    circ(c[0], y, 14, '#fff', OUT, 1.5);
    circ(c[0], y, 9, grad(c[0], y - 9, c[0], y + 9, [shade(RES[d.prod].color, 1.3), RES[d.prod].color, shade(RES[d.prod].color, 0.7)]), null);
  }
  if (opt.hp != null && opt.hp < 1) bar(c[0], ty - 8, 44, opt.hp, opt.hp > 0.5 ? '#7ef0a0' : opt.hp > 0.25 ? '#ffd34d' : '#ff6b5a');
  if (scene === 'home' && b.lvl >= 1 && b.type !== 'mur') levelPlaque(b, t);
}
// le bâtiment peut-il être amélioré tout de suite ? (ressources, bâtisseur, niveau du Cœur)
function canUpgradeNow(b) {
  const d = BUILD[b.type], nl = b.lvl + 1;
  if (b.upg || b.lvl < 1 || nl > d.max || d.res === 'perles') return false;
  if (b.type !== 'coeur' && nl > coreLvl()) return false;
  if (S.res[d.res] < costOf(b.type, nl)) return false;
  return timeOf(b.type, nl) === 0 || buildersBusy() < buildersTotal();
}
// plaque de pierre gravée du niveau, plantée devant le bâtiment, et flèche verte si on peut l'améliorer
function levelPlaque(b, t) {
  const s = BUILD[b.type].size, p = iso(b.x + 0.25, b.y + s + 0.1), x = p[0] - 4, y = p[1] - 4;
  const w = 20, h = 22, txt = String(b.lvl);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(x, y + 2, 13, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(x, y); ctx.transform(1, -0.18, 0, 1, 0, 0);
  // tranche de la pierre puis face avant
  ctx.fillStyle = '#4e4854'; ctx.beginPath(); ctx.roundRect(-w / 2 + 3, -h - 2, w, h, 4); ctx.fill();
  const g = ctx.createLinearGradient(0, -h, 0, 0); g.addColorStop(0, '#b8b2bc'); g.addColorStop(0.55, '#8e8894'); g.addColorStop(1, '#6a6470');
  ctx.fillStyle = g; ctx.strokeStyle = '#2a2430'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(-w / 2, -h, w, h, 4); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-w / 2 + 3, -h + 2); ctx.lineTo(w / 2 - 3, -h + 2); ctx.stroke();
  ctx.fillStyle = 'rgba(60,50,60,.35)'; ctx.fillRect(-w / 2 + 4, -7, 3, 2); ctx.fillRect(w / 2 - 7, -h + 6, 2, 3); // éclats
  ctx.font = `900 ${txt.length > 1 ? 12 : 14}px Fredoka, Trebuchet MS, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(30,20,30,.75)'; ctx.fillText(txt, 0.8, -h / 2 + 1.2); // gravure
  ctx.fillStyle = '#fff4dc'; ctx.fillText(txt, 0, -h / 2);
  ctx.restore();
  if (canUpgradeNow(b)) {
    const ax = x + 13, ay = y - h - 4 + Math.sin(t * 5 + b.id) * 2.5;
    ctx.save(); ctx.translate(ax, ay);
    ctx.fillStyle = '#3bd46a'; ctx.strokeStyle = '#0e4a22'; ctx.lineWidth = 2; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(8, -1); ctx.lineTo(3.5, -1); ctx.lineTo(3.5, 8); ctx.lineTo(-3.5, 8); ctx.lineTo(-3.5, -1); ctx.lineTo(-8, -1); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(4, -3); ctx.lineTo(0, -3); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
// minuteur de chantier : marteau, temps restant et barre de progression
function buildTimer(x, y, k, rem, free) {
  const w = 104, h = 24, x0 = x - w / 2, y0 = y - h / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(14,10,24,.88)'; ctx.strokeStyle = free ? '#7ef0a0' : 'rgba(243,220,148,.6)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 8); ctx.fill(); ctx.stroke();
  // barre de progression au fond de la pastille
  ctx.save(); ctx.beginPath(); ctx.roundRect(x0 + 2, y0 + 2, w - 4, h - 4, 6); ctx.clip();
  const g = ctx.createLinearGradient(0, y0, 0, y0 + h); g.addColorStop(0, free ? '#6af09a' : '#58c878'); g.addColorStop(1, free ? '#1f9a52' : '#2a7a44');
  ctx.globalAlpha = 0.85; ctx.fillStyle = g; ctx.fillRect(x0 + 2, y0 + 2, (w - 4) * clamp(k, 0, 1), h - 4); ctx.restore();
  // marteau
  ctx.save(); ctx.translate(x0 + 13, y); ctx.rotate(-0.6);
  ctx.fillStyle = '#c8a070'; ctx.fillRect(-1.5, -2, 3, 11);
  ctx.fillStyle = '#d8dce4'; ctx.strokeStyle = '#2a2430'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(-6, -7, 12, 6, 1.5); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.moveTo(x0 + 25, y0 + 5); ctx.lineTo(x0 + 25, y0 + h - 5); ctx.stroke();
  ctx.font = '800 13px Fredoka, Trebuchet MS, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.6)'; const tx = free ? 'Gratuit ' + fmtT(rem) : fmtT(rem);
  ctx.strokeText(tx, x0 + 25 + (w - 25) / 2, y + 0.5); ctx.fillStyle = '#fff'; ctx.fillText(tx, x0 + 25 + (w - 25) / 2, y + 0.5);
  ctx.restore();
}
function bar(x, y, w, k, col) {
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 7);
  ctx.fillStyle = col; ctx.fillRect(x - w / 2, y, w * clamp(k, 0, 1), 5);
}
function label(txt, x, y, col = '#fff', size = 12) {
  ctx.font = `bold ${size}px Trebuchet MS, sans-serif`; ctx.textAlign = 'center';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText(txt, x, y);
  ctx.fillStyle = col; ctx.fillText(txt, x, y);
}

/* ---------------- Colons qui se promènent ---------------- */
let WALKERS = [];
const WCOL = ['#ffd9b0', '#e8b890', '#c99070', '#a87050', '#f0c8a0'];
function updateWalkers(dt) {
  const want = Math.min(24, Math.max(0, healthy()));
  while (WALKERS.length < want) {
    const b = pick(S.b);
    WALKERS.push({ x: b.x + 0.5, y: b.y + BUILD[b.type].size + 0.3, tx: 0, ty: 0, wait: rand(0, 3), sp: rand(0.6, 1), c: pick(WCOL), shirt: pick(['#5a7ac8', '#c85a5a', '#4a9a6a', '#c8a85a', '#8a5ac8', '#d07a3a']), carry: Math.random() < 0.25 ? pick(['#c8925a', '#b07848', '#a8c0d0']) : null });
  }
  WALKERS.length = want;
  for (const w of WALKERS) {
    if (w.inside > 0) { w.inside -= dt; if (w.inside <= 0) { w.inside = 0; w.home = null; w.wait = rand(0.5, 2); } continue; }
    if (w.wait > 0) {
      w.wait -= dt;
      if (w.wait <= 0) {
        // routine : aller manger à la cantine, aller dormir dans une cabane, ou flâner
        const r = Math.random(), cant = S.b.filter(b => b.type === 'cantine' && b.lvl >= 1), cab = S.b.filter(b => b.type === 'cabane' && b.lvl >= 1);
        let b, go = null;
        if (!w.gift && r < 0.22 && cant.length && S.res.vivres > 0) { b = pick(cant); go = 'eat'; }
        else if (!w.gift && r < 0.4 && cab.length) { b = pick(cab); go = 'sleep'; }
        else b = pick(S.b);
        const s = BUILD[b.type].size;
        if (go) { w.tx = b.x + s * 0.5; w.ty = b.y + s + 0.25; w.go = go; w.home = b.id; }
        else { w.tx = b.x + rand(-0.4, s + 0.4); w.ty = b.y + s + rand(0.2, 0.6); w.go = null; }
      }
      continue;
    }
    const dx = w.tx - w.x, dy = w.ty - w.y, d = Math.hypot(dx, dy);
    if (d < 0.1) { if (w.go) { w.inside = w.go === 'sleep' ? rand(14, 28) : rand(6, 11); w.go = null; } else w.wait = rand(1, 5); continue; }
    const sp = w.sp * (S.storm.on ? 1.6 : 1);
    w.x += dx / d * sp * dt; w.y += dy / d * sp * dt;
  }
}
// apparence d'un colon, tirée au hasard une fois pour toutes
const HAIRS = ['#3a2418', '#6a3a1e', '#b8682e', '#e0b860', '#1e1a22', '#a8a0a0'];
function randLook(rnd = Math.random) {
  const pk = a => a[Math.floor(rnd() * a.length)];
  return {
    coat: pk(['#5a7ac8', '#c85a4a', '#4a9a6a', '#c8a050', '#8a5ac8', '#d07a3a', '#3a8a9a', '#a85a7a']),
    pants: pk(['#4a4258', '#5a4a3a', '#3a4a5a', '#5a5a48']),
    skin: pk(['#ffd9b8', '#f0c098', '#d8a07a', '#a8704a', '#7a4a30']),
    hair: pk(HAIRS), hs: pk(['short', 'short', 'long', 'bun']),
    hat: pk([null, null, 'beanie', 'cap', 'goggles']), hatCol: pk(['#c84a3a', '#3a6aa8', '#e8d8b0', '#4a8a5a', '#8a5a9a']),
    scarf: pk(['#c84a3a', '#e8c060', '#4a8ac8', '#f0f0e8', '#6aa84a']),
  };
}
function drawWalker(w, t) {
  if (!w.look) w.look = randLook();
  const p = iso(w.x, w.y), moving = w.wait <= 0;
  // direction à l'écran : x de l'écran = gx - gy, y de l'écran = gx + gy
  const sdx = (w.tx - w.x) - (w.ty - w.y), sdy = (w.tx - w.x) + (w.ty - w.y);
  if (moving) { w.dir = sdx >= 0 ? 1 : -1; w.back = sdy < 0; }
  drawPerson(p[0], p[1], Object.assign({}, w.look, { dir: w.dir || 1, back: moving && w.back, moving, ph: t * 9 * w.sp + w.sp * 10, carry: w.carry, s: 0.95 }));
}
// ouvriers postés devant les bâtiments de production
const JOBS = { cantine: { tool: 'ladle', spots: [[1.35, 1.62], [1.95, 1.5]] }, mine: { tool: 'pickaxe', spots: [[1.95, 1.05], [1.55, 1.7]] }, serre: { tool: 'can', spots: [[2.05, 1.3], [1.2, 2.05]] }, extracteur: { tool: 'wrench', spots: [[1.95, 1.4], [0.6, 1.95]] } };
function workerItems(list, t) {
  const out = [];
  for (const b of list) {
    const job = JOBS[b.type]; if (!job || !b.w || b.lvl < 1 || b.upg) continue;
    for (let i = 0; i < Math.min(b.w, job.spots.length); i++) {
      const [ox, oy] = job.spots[i], gx = b.x + ox, gy = b.y + oy, look = randLook(seeded(b.id * 17 + i));
      const ph = t * (job.tool === 'pickaxe' ? 4 : 2) + i * 1.7;
      let toolA, armB;
      if (job.tool === 'pickaxe') { const k = (Math.sin(ph) + 1) / 2; toolA = 0.5 + k * 2.3; armB = toolA * 0.8; }
      else if (job.tool === 'can') { toolA = 1.25 + Math.sin(ph) * 0.12; armB = 0.3; }
      else { toolA = 1.35 + Math.sin(ph * 2) * 0.35; armB = 0.9 + Math.sin(ph * 2) * 0.2; }
      out.push({ d: gx + gy, f: () => { const p = iso(gx, gy); drawPerson(p[0], p[1], Object.assign(look, { dir: i % 2 ? 1 : -1, tool: job.tool, toolA, armB, s: 0.95 })); } });
    }
  }
  return out;
}

/* ---------------- Effets ---------------- */
let FX = [];
function addFx(f) { f.t = 0; f.dur = f.dur || (f.type === 'text' ? 1.2 : 0.6); FX.push(f); }
function drawFx(dt) {
  FX = FX.filter(f => (f.t += dt) < f.dur);
  for (const f of FX) {
    const k = f.t / f.dur, p = iso(f.x, f.y);
    if (f.type === 'text') label(f.text, p[0], p[1] - 40 - k * 30, f.color, 15);
    else if (f.type === 'boom') {
      ctx.fillStyle = `rgba(255,${150 + 80 * k | 0},60,${1 - k})`; ctx.beginPath(); ctx.arc(p[0], p[1] - (f.h || 10), 6 + 24 * k * (f.r || 1), 0, Math.PI * 2); ctx.fill();
    } else if (f.type === 'puff') {
      ctx.fillStyle = `rgba(220,220,230,${0.7 * (1 - k)})`; ctx.beginPath(); ctx.arc(p[0], p[1] - 10 - k * 10, 5 + 10 * k, 0, Math.PI * 2); ctx.fill();
    } else if (f.type === 'spark') {
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2, r = 10 + 40 * k;
        ctx.fillStyle = `rgba(255,240,150,${1 - k})`; ctx.fillRect(p[0] + Math.cos(a) * r, p[1] - 30 + Math.sin(a) * r * 0.6, 3, 3);
      }
    }
  }
}

/* ---------------- Placement ---------------- */
let placing = null; // {type, x, y, moveId}
function occupancy(list, ignoreId) {
  const o = new Array(GRID * GRID).fill(null);
  for (const b of list) {
    if (b.id === ignoreId) continue;
    const s = BUILD[b.type].size;
    for (let y = b.y; y < b.y + s; y++) for (let x = b.x; x < b.x + s; x++) if (x >= 0 && y >= 0 && x < GRID && y < GRID) o[y * GRID + x] = b;
  }
  return o;
}
// L'île s'agrandit avec le niveau du Cœur : 18 cases de côté au niv. 1, toute la grille (32) au niv. 5
function islandBounds(list) {
  if (list && list !== S.b) { // île rivale : autour de ses bâtiments
    let lo = GRID, hi = 0;
    for (const b of list) { lo = Math.min(lo, b.x, b.y); hi = Math.max(hi, b.x + BUILD[b.type].size, b.y + BUILD[b.type].size); }
    const m = Math.max(GRID / 2 - lo, hi - GRID / 2) + 2;
    return { lo: Math.max(0, Math.floor(GRID / 2 - m)), hi: Math.min(GRID, Math.ceil(GRID / 2 + m)) };
  }
  const h = Math.min(GRID / 2, 9 + Math.floor((coreLvl() - 1) / 2)); // pleine taille au Cœur niv. 15
  return { lo: GRID / 2 - h, hi: GRID / 2 + h };
}
function canPlace(type, x, y, ignoreId) {
  const s = BUILD[type].size, B = islandBounds();
  if (x < B.lo || y < B.lo || x + s > B.hi || y + s > B.hi) return false;
  const o = occupancy(S.b, ignoreId);
  for (let j = y; j < y + s; j++) for (let i = x; i < x + s; i++) if (o[j * GRID + i]) return false;
  return true;
}
function findSpot(type, nx = GRID / 2, ny = GRID / 2) {
  let best = null, bd = 1e9;
  const s = BUILD[type].size;
  for (let y = 0; y <= GRID - s; y++) for (let x = 0; x <= GRID - s; x++) {
    const d = Math.hypot(x - nx, y - ny);
    if (d < bd && canPlace(type, x, y)) { bd = d; best = { x, y }; }
  }
  return best;
}
function startPlacing(type, moveB) {
  closeModal(); selected = null;
  if (moveB) placing = { type, x: moveB.x, y: moveB.y, moveId: moveB.id };
  else {
    const spot = findSpot(type);
    if (!spot) return toast("Plus de place sur l'île !");
    placing = { type, ...spot, moveId: null };
  }
  $('#hud-bottom').classList.add('hidden');
  $('#place-bar').classList.remove('hidden');
  const d = BUILD[type];
  $('#place-info').innerHTML = moveB ? `Déplacer : ${d.name}` : `${d.name} — ${resIco(d.res)} ${fmt(costOf(type, 1))}`;
}
function stopPlacing() {
  placing = null;
  $('#hud-bottom').classList.remove('hidden');
  $('#place-bar').classList.add('hidden');
}
function confirmPlacing() {
  if (!placing) return;
  const { type, x, y, moveId } = placing;
  if (!canPlace(type, x, y, moveId)) return toast('Emplacement occupé');
  if (moveId) { const b = S.b.find(b => b.id === moveId); b.x = x; b.y = y; stopPlacing(); save(); return; }
  const d = BUILD[type], cost = costOf(type, 1), tm = timeOf(type, 1);
  if (countOf(type) >= limitOf(type)) { stopPlacing(); return toast('Limite atteinte pour ce niveau de Cœur'); }
  sfx('build');
  if (S.res[d.res] < cost) return toast(`Pas assez de ${RES[d.res].name.toLowerCase()}`);
  if (tm > 0 && buildersBusy() >= buildersTotal()) return toast('Aucun bâtisseur libre');
  S.res[d.res] -= cost;
  const b = addB(type, x, y, tm > 0 ? 0 : 1);
  if (tm > 0) b.upg = { to: 1, start: now(), end: now() + tm * 1000 };
  else addFx({ type: 'spark', x: x + d.size / 2, y: y + d.size / 2 });
  save();
  if (type === 'mur' && countOf('mur') < limitOf('mur') && S.res[d.res] >= costOf('mur', 1)) {
    if (canPlace('mur', x + 1, y)) { placing = { type, x: x + 1, y, moveId: null }; return; }
    if (canPlace('mur', x, y + 1)) { placing = { type, x, y: y + 1, moveId: null }; return; }
  }
  stopPlacing();
}
function buildingAt(list, sx, sy) {
  const sorted = [...list].sort((a, b) => (b.x + b.y + BUILD[b.type].size) - (a.x + a.y + BUILD[a.type].size));
  for (const b of sorted) {
    const d = BUILD[b.type];
    // on teste toute la hauteur du bâtiment (modèle 3D), du sol jusqu'au toit
    const top = (GL.ok ? GL.topOf(b) : d.h) * cam.z;
    for (let k = 0; k <= 8; k++) {
      const g = screenToGrid(sx, sy + top * 0.85 * k / 8);
      if (g.x >= b.x - 0.1 && g.x < b.x + d.size + 0.1 && g.y >= b.y - 0.1 && g.y < b.y + d.size + 0.1) return b;
    }
  }
  return null;
}
function collect(b) {
  const d = BUILD[b.type];
  const got = gain(d.prod, b.store);
  b.store -= got;
  if (got < 1) { toast(`Stockage de ${RES[d.prod].name.toLowerCase()} plein !`, 3500, () => openBuilding(b)); return false; }
  addFx({ type: 'text', x: b.x + 1, y: b.y + 1, text: '+' + fmt(got), color: RES[d.prod].color });
  stat('collect'); sfx('collect');
  save();
  return true;
}

/* ---------------- Modale générique ---------------- */
let modalRender = null, modalActs = null, modalStatic = false;
let modalHtml = '', modalPress = false, modalOpenedAt = 0, modalOnClose = null;
function openModal(render, acts = {}, opts = {}) {
  if (!modalRender) sfx('open');
  modalRender = render; modalActs = acts; modalStatic = !!opts.static; modalHtml = '';
  modalOpenedAt = performance.now(); modalOnClose = opts.onClose || null;
  $('#modal .sheet').classList.toggle('vic-sheet', !!opts.vic);
  $('#modal').classList.remove('hidden');
  refreshModal(true);
}
// force = true après une action ; sinon on ne touche pas au contenu s'il n'a pas changé
// ou si le joueur est en train d'appuyer (sinon le clic se perd et les animations se relancent)
function refreshModal(force) {
  if (!modalRender) return;
  if (modalPress && !force) return;
  const html = modalRender();
  if (html === modalHtml && !force) return;
  modalHtml = html;
  const body = $('#modal-body'), sc = body.parentElement.scrollTop;
  body.innerHTML = html;
  body.parentElement.scrollTop = sc;
}
$('#modal').addEventListener('pointerdown', () => { modalPress = true; });
addEventListener('pointerup', () => { modalPress = false; });
addEventListener('pointercancel', () => { modalPress = false; });
function closeModal() { const wasOpen = !!modalRender; modalRender = null; $('#modal').classList.add('hidden'); if (scene === 'home') selected = null; const f = modalOnClose; modalOnClose = null; if (wasOpen && f) f(); }
$('#modal-body').addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled || !modalActs) return;
  const i = el.dataset.act.indexOf(':');
  const name = i < 0 ? el.dataset.act : el.dataset.act.slice(0, i), arg = i < 0 ? undefined : el.dataset.act.slice(i + 1);
  if (modalActs[name]) { const r = modalActs[name](arg, el); if (r !== 'keep') refreshModal(true); }
});
$('#modal-body').addEventListener('input', e => { if (modalActs && modalActs.__input) modalActs.__input(e.target); });
$('#modal-close').onclick = closeModal;
// sur téléphone, le « clic » qui suit le toucher ayant ouvert la fenêtre tombe sur le fond : on l'ignore
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && performance.now() - modalOpenedAt > 450) closeModal(); });
const statBox = (lbl, val, next) => `<div class="stat">${lbl}<b>${val}</b>${next != null ? `<span class="nx">→ ${next}</span>` : ''}</div>`;

let toastT = 0;
// toast(message, durée, action) : toucher la notification mène au sujet concerné
let toastGo = null;
function toast(msg, ms = 2000, go = null) {
  const el = $('#toast'); el.innerHTML = msg + (go ? ' <b class="tgo">›</b>' : ''); el.classList.add('show'); el.classList.toggle('link', !!go);
  toastGo = go; if (go) ms = Math.max(ms, 3500);
  clearTimeout(toastT); toastT = setTimeout(() => { el.classList.remove('show'); toastGo = null; }, ms);
}
$('#toast').addEventListener('click', () => { const go = toastGo; if (!go) return; $('#toast').classList.remove('show'); toastGo = null; go(); });

/* ---------------- HUD ---------------- */
const BOTTOM = {
  home: [['shop', 'Construire'], ['army', 'Armée'], ['heroes', 'Héros'], ['quests', 'Quêtes'], ['world', 'Carte']],
  world: [['home', 'Mon île'], ['marches', 'Marches'], ['army', 'Armée'], ['heroes', 'Héros']],
  ext: [['home', 'Mon île'], ['heroes', 'Héros']],
};
function setBottom() {
  const list = BOTTOM[scene] || [];
  $('#hud-bottom').innerHTML = list.map(([k, t]) => `<button data-b="${k}" class="${k === 'world' || k === 'home' ? 'primary' : ''}">${icon(k)}<span>${t}</span><em class="badge hidden"></em></button>`).join('');
}
$('#hud-bottom').addEventListener('click', e => {
  const el = e.target.closest('[data-b]'); if (!el) return;
  ({ shop: openShop, army: openArmy, heroes: openHeroes, quests: openQuests, world: () => setScene('world'), home: () => setScene('home'), marches: openMarches })[el.dataset.b]();
});
function setScene(name) {
  scene = name; selected = null; FX = [];
  if (placing) stopPlacing();
  closeModal();
  const battle = name === 'battle';
  $('#battle-ui').classList.toggle('hidden', !battle);
  $('#hud-bottom').classList.toggle('hidden', battle);
  $('#hud-left').classList.toggle('hidden', name !== 'home');
  $('#hud-world').classList.toggle('hidden', name !== 'world');
  $('#hud-ext').classList.toggle('hidden', name !== 'ext');
  $('#hud-top').classList.toggle('hidden', battle);
  setBottom();
  fitCam();
}
function updateHud() {
  for (const r of ['cuivre', 'ether', 'vivres']) {
    const el = $('#r-' + r), cap = capOf(r);
    el.querySelector('.val').textContent = fmt(S.res[r]);
    el.querySelector('.cap').textContent = 'max ' + fmt(cap);
    el.querySelector('.bar b').style.width = Math.min(100, S.res[r] / cap * 100) + '%';
  }
  $('#r-perles .val').textContent = fmt(S.res.perles);
  if (scene === 'home') {
    $('#c-core').innerHTML = `Cœur niv. ${coreLvl()} · <span class="pw">⚡ ${fmt(power())}</span>`;
    { const st0 = S.storm, tl0 = ((st0.on ? st0.end : st0.next) - now()) / 1000;
      $('#c-more').innerHTML = `<span>Cœur ${coreLvl()} · <span class="pw">⚡ ${fmt(power())}</span> · 👥 ${S.pop.n} · ☢ ${st0.on ? '<span class="bad">' + fmtT(tl0) + '</span>' : fmtT(tl0)}</span><span class="arrow">▾</span>`; }
    $('#c-builders').textContent = `Bâtisseurs ${buildersTotal() - buildersBusy()}/${buildersTotal()}`;
    const idle = healthy() - assigned();
    $('#c-pop').innerHTML = `Colons ${S.pop.n}/${housing()}${S.pop.sick ? ` · <span class="bad">${S.pop.sick} malade${S.pop.sick > 1 ? 's' : ''}</span>` : ''}${idle > 0 ? ` · ${idle} libre${idle > 1 ? 's' : ''}` : ''}<br><small>Moral ${Math.round(S.pop.morale)} %</small><div class="mbar"><b style="width:${S.pop.morale}%"></b></div>`;
    const fs = fieldStrength(), br = radiation();
    $('#c-field').className = 'chip btn-chip ' + (fieldOK() ? '' : 'alert');
    $('#c-field').innerHTML = `Champ de Lumérite ${Math.round(fs)} / ☢ ${Math.round(br)}${S.field.over ? ' · <span class="warn">Surcharge</span>' : ''}${!S.field.on ? ' · <span class="bad">Éteint</span>' : ''}`;
    const st = S.storm, tl = ((st.on ? st.end : st.next) - now()) / 1000;
    $('#c-mode').innerHTML = `Mode du Champ : <b class="${S.field.auto ? 'ok' : 'warn'}">${S.field.auto ? 'Automatique' : 'Manuel'}</b> <small>(changer)</small>`;
    $('#c-storm').className = 'chip ' + (st.on ? 'alert' : tl < SURV.warnBefore ? 'warnc' : '');
    $('#c-storm').textContent = st.on ? `☢ Vague de radiations ! fin dans ${fmtT(tl)}` : `☢ Prochaine vague : ${fmtT(tl)}`;
    $('#c-ref').classList.toggle('hidden', !S.ev.offer);
    if (S.ev.offer) $('#c-ref').textContent = `⛵ ${S.ev.offer.n} naufragés ! (${fmtT((S.ev.offer.exp - now()) / 1000)})`;
    const q = MAIN_QUESTS[S.quests.main];
    if (q) { const [v, n] = q.check(); $('#c-quest').innerHTML = `<small>Quête</small> ${q.txt} <b>${fmt(Math.min(v, n))}/${fmt(n)}</b>${v >= n ? ' <span class="ok">✔ Récupérer</span>' : ''}`; }
    else $('#c-quest').textContent = 'Toutes les quêtes principales sont terminées !';
  }
  if (scene === 'world') updateWorldHud();
  if (scene === 'ext' && typeof updateExtHud === 'function') updateExtHud();
  if (scene === 'battle') updateBattleHud();
  const qb = document.querySelector('#hud-bottom [data-b="quests"] .badge');
  if (qb) { const n = questsReady(); qb.classList.toggle('hidden', !n); qb.textContent = n; }
}

/* ---------------- Entrées (souris / tactile) ---------------- */
const ptrs = new Map();
let drag = null, pinch = null, hold = null;
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 1) {
    drag = { sx: e.clientX, sy: e.clientY, cx: cam.x, cy: cam.y, moved: false, ghost: false, repeated: false };
    if (placing) {
      const g = screenToGrid(e.clientX, e.clientY), s = BUILD[placing.type].size;
      if (g.x >= placing.x - 0.5 && g.x < placing.x + s + 0.5 && g.y >= placing.y - 0.5 && g.y < placing.y + s + 0.5) {
        drag.ghost = true; drag.off = [g.x - placing.x, g.y - placing.y];
      }
    }
    if (scene === 'battle') hold = { x: e.clientX, y: e.clientY, t: performance.now(), last: 0 };
  } else if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.z };
    drag = null; hold = null;
  }
});
cv.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && ptrs.size === 2) {
    const [a, b] = [...ptrs.values()];
    zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d);
    return;
  }
  if (!drag) return;
  const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
  if (!drag.moved && Math.hypot(dx, dy) > (e.pointerType === 'touch' ? 14 : 8)) { drag.moved = true; hold = null; }
  if (!drag.moved) return;
  if (drag.ghost && placing) {
    const g = screenToGrid(e.clientX, e.clientY), s = BUILD[placing.type].size;
    const B = islandBounds();
    placing.x = clamp(Math.floor(g.x - drag.off[0] + 0.5), B.lo, B.hi - s);
    placing.y = clamp(Math.floor(g.y - drag.off[1] + 0.5), B.lo, B.hi - s);
  } else { cam.x = drag.cx + dx; cam.y = drag.cy + dy; }
});
cv.addEventListener('pointerup', e => {
  ptrs.delete(e.pointerId);
  if (ptrs.size < 2) pinch = null;
  if (drag && !drag.moved && ptrs.size === 0 && !drag.repeated) tap(e.clientX, e.clientY);
  if (ptrs.size === 0) { drag = null; hold = null; }
});
cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); drag = null; hold = null; pinch = null; });
cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, cam.z * (e.deltaY < 0 ? 1.12 : 1 / 1.12)); }, { passive: false });

function tap(sx, sy) {
  if (scene === 'battle') return deploy(sx, sy);
  if (scene === 'world') return tapWorld(sx, sy);
  if (scene === 'ext') return tapExt(sx, sy);
  if (placing) {
    const g = screenToGrid(sx, sy), s = BUILD[placing.type].size;
    const B = islandBounds();
    placing.x = clamp(Math.floor(g.x - s / 2 + 0.5), B.lo, B.hi - s);
    placing.y = clamp(Math.floor(g.y - s / 2 + 0.5), B.lo, B.hi - s);
    return;
  }
  if (typeof tapGift === 'function' && tapGift(sx, sy)) return;
  const b = buildingAt(S.b, sx, sy);
  if (!b) { const gg = screenToGrid(sx, sy), w = typeof wasteAt === 'function' && wasteAt(gg.x, gg.y); if (w) return openWaste(w); closeModal(); return; }
  const d = BUILD[b.type];
  // une touche : on récolte ce qui est prêt ET on ouvre le menu du bâtiment (améliorer, etc.)
  if (d.prod && b.lvl >= 1 && b.store >= Math.max(10, d.store(b.lvl) * 0.03)) collect(b);
  openBuilding(b);
}
$('#place-ok').onclick = confirmPlacing;
$('#place-cancel').onclick = stopPlacing;
$('#c-pop').onclick = () => openPopulation();
$('#c-field').onclick = () => openField();
$('#c-mode').onclick = () => { S.field.auto = !S.field.auto; if (S.field.auto) { S.field.on = true; S.field.over = S.storm.on; } toast(S.field.auto ? 'Champ en mode automatique' : 'Champ en mode manuel'); save(); updateHud(); };
$('#c-ref').onclick = () => openRefugees();
$('#c-quest').onclick = () => openQuests();
$('#c-more').onclick = () => { document.body.classList.toggle('hud-open'); S.opts.hudOpen = document.body.classList.contains('hud-open'); save(); };
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (placing) stopPlacing(); else closeModal(); }
  if (e.key === 'Enter' && placing) confirmPlacing();
});

/* ---------------- Rendu de l'île ---------------- */
function renderIsland(dt, t) {
  const battle = scene === 'battle';
  const list = battle ? Bt.b : S.b;
  if (GL.ok) return renderIsland3D(dt, t, battle, list);
  ctx.save();
  ctx.translate(cam.x, cam.y); ctx.scale(cam.z, cam.z);
  drawIsland(battle);
  drawGround(list, t);
  if (!battle) drawField(t, true);
  if (battle) {
    ctx.fillStyle = `rgba(255,80,80,${0.07 + Bt.flash * 0.25})`;
    ctx.beginPath();
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) if (Bt.forbid[y * GRID + x]) tilePath(x, y, 1);
    ctx.fill();
  }
  if (placing) {
    const ok = canPlace(placing.type, placing.x, placing.y, placing.moveId);
    ctx.fillStyle = ok ? 'rgba(120,255,160,.4)' : 'rgba(255,90,90,.45)';
    ctx.beginPath(); tilePath(placing.x, placing.y, BUILD[placing.type].size); ctx.fill();
  }
  const items = [];
  for (const b of list) {
    if (placing && b.id === placing.moveId) continue;
    items.push({ d: b.x + b.y + BUILD[b.type].size, f: () => drawBuilding(b, t, { selected: b === selected, hp: battle ? b.hp / b.maxhp : null }) });
  }
  if (placing) {
    const g = { id: -1, type: placing.type, x: placing.x, y: placing.y, lvl: 1, upg: null, ang: 0.6, w: 1 };
    items.push({ d: g.x + g.y + BUILD[g.type].size + 0.01, f: () => drawBuilding(g, t, { alpha: 0.7 }) });
  }
  if (battle) for (const u of Bt.units) items.push({ d: u.x + u.y + (u.air ? 100 : 0), f: () => drawUnit(u, t) });
  else { updateWalkers(dt); for (const w of WALKERS) if (!(w.inside > 0)) items.push({ d: w.x + w.y, f: () => drawWalker(w, t) }); items.push(...workerItems(list, t)); }
  const occ = occupancy(list);
  for (const p of PROPS) {
    const cell = occ[Math.floor(p.y) * GRID + Math.floor(p.x)];
    if (cell || (placing && p.x >= placing.x - 0.3 && p.x < placing.x + BUILD[placing.type].size + 0.3 && p.y >= placing.y - 0.3 && p.y < placing.y + BUILD[placing.type].size + 0.3)) continue;
    items.push({ d: p.x + p.y, f: () => drawProp(p, t) });
  }
  items.sort((a, b) => a.d - b.d);
  for (const it of items) it.f();
  if (battle) for (const p of Bt.proj) drawProj(p);
  else drawField(t, false);
  drawFx(dt);
  ctx.restore();
  if (!battle) {
    const st = S.storm, warn = !st.on && st.next - now() < SURV.warnBefore * 1000;
    const k = st.on ? 1 : warn ? 0.3 : !fieldOK() ? 0.5 : 0;
    if (k) drawFallout(dt, k);
  }
}

// Rendu 3D : l'île et ses bâtiments sont dessinés par Three.js, puis l'interface 2D par-dessus
function renderIsland3D(dt, t, battle, list) {
  const B = islandBounds(battle ? list : null);
  ctx.drawImage(GL.render(list, t, dt, battle), 0, 0, W, H);
  // léger vignettage : le regard va vers le centre de l'île
  { const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75); vg.addColorStop(0, 'rgba(20,10,40,0)'); vg.addColorStop(1, 'rgba(20,10,40,.38)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H); }
  ctx.save(); ctx.translate(cam.x, cam.y); ctx.scale(cam.z, cam.z);
  if (battle) {
    ctx.fillStyle = `rgba(255,80,80,${0.07 + Bt.flash * 0.25})`;
    ctx.beginPath();
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) if (Bt.forbid[y * GRID + x]) tilePath(x, y, 1);
    ctx.fill();
  }
  if (placing) {
    const ok = canPlace(placing.type, placing.x, placing.y, placing.moveId);
    ctx.fillStyle = ok ? 'rgba(120,255,160,.3)' : 'rgba(255,90,90,.4)';
    ctx.beginPath(); tilePath(placing.x, placing.y, BUILD[placing.type].size); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = B.lo; i <= B.hi; i++) { const a1 = iso(i, B.lo), a2 = iso(i, B.hi), b1 = iso(B.lo, i), b2 = iso(B.hi, i); ctx.moveTo(a1[0], a1[1]); ctx.lineTo(a2[0], a2[1]); ctx.moveTo(b1[0], b1[1]); ctx.lineTo(b2[0], b2[1]); }
    ctx.stroke();
  }
  // contour du bâtiment sélectionné
  if (selected && !battle) {
    const s = BUILD[selected.type].size, k = 0.5 + Math.sin(t * 6) * 0.3;
    poly([P(selected.x - 0.05, selected.y - 0.05), P(selected.x + s + 0.05, selected.y - 0.05), P(selected.x + s + 0.05, selected.y + s + 0.05), P(selected.x - 0.05, selected.y + s + 0.05)], null, `rgba(255,255,255,${k})`, 2.5);
  }
  // bulles, minuteurs, barres de vie (au-dessus des modèles 3D)
  for (const b of list) {
    if (placing && b.id === placing.moveId) continue;
    drawBuilding(b, t, { noArt: true, top: GL.topOf(b), hp: battle ? b.hp / b.maxhp : null });
  }
  if (battle) {
    for (const u of Bt.units) if (u.hp > 0) drawUnitHud(u);
    for (const p of Bt.proj) drawProj(p);
  }
  if (!battle && typeof drawGifts === 'function') {
    drawGifts(t);
    // Zzz au-dessus des cabanes où des colons dorment, assiettes au-dessus de la cantine
    for (const b of S.b) {
      if (b.type !== 'cabane' && b.type !== 'cantine') continue;
      const n = WALKERS.filter(w => w.inside > 0 && w.home === b.id).length; if (!n) continue;
      const s = BUILD[b.type].size, c = iso(b.x + s / 2, b.y + s / 2), top = GL.topOf ? GL.topOf(b) : 50;
      ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,10,40,.7)';
      if (b.type === 'cabane') for (let i = 0; i < 3; i++) { const k = (t * 0.5 + i / 3) % 1; ctx.globalAlpha = Math.sin(k * Math.PI); ctx.font = `bold ${10 + i * 3}px Fredoka, sans-serif`; const x = c[0] + 10 + k * 14, y = c[1] - top - 10 - k * 26; ctx.strokeText('z', x, y); ctx.fillStyle = '#cfe0ff'; ctx.fillText('z', x, y); }
      else { ctx.globalAlpha = 0.9; pill('🍽 ' + n, c[0] + 22, c[1] - top - 6); }
      ctx.globalAlpha = 1;
    }
    for (const w of S.waste || []) { const s = WASTE.kinds[w.kind].size, c = iso(w.x + s / 2, w.y + s / 2); if (w.clean) { bar(c[0], c[1] - 46, 46, (now() - w.clean.start) / (w.clean.end - w.clean.start), '#7ef0a0'); pill('🧹 ' + fmtT((w.clean.end - now()) / 1000), c[0], c[1] - 58); } }
  }
  drawFx(dt);
  ctx.restore();
  if (!battle) {
    const st = S.storm, warn = !st.on && st.next - now() < SURV.warnBefore * 1000;
    const k = st.on ? 1 : warn ? 0.3 : !fieldOK() ? 0.5 : 0;
    if (k) drawFallout(dt, k);
  }
}

/* ---------------- Boucle ---------------- */
let last = performance.now(), saveT = 0, hudT = 0;
function loop(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000); last = ts;
  const t = ts / 1000;
  advance();
  if (scene === 'battle' && Bt) {
    for (let i = 0; i < 2; i++) battleStep(dt / 2);
    if (hold && performance.now() - hold.t > 350 && performance.now() - hold.last > 120) {
      hold.last = performance.now(); if (drag) drag.repeated = true; deploy(hold.x, hold.y);
    }
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (scene === 'world') renderWorld(dt, t);
  else if (scene === 'ext') renderExtScene(dt, t);
  else { drawClouds(dt); renderIsland(dt, t); }
  updateTuto();
  if ((saveT += dt) > 3) { saveT = 0; save(); }
  if (ts - hudT > 400) { hudT = ts; updateHud(); if (modalRender && !modalStatic && scene !== 'battle') refreshModal(); }
  requestAnimationFrame(loop);
}
