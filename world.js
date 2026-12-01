'use strict';
/* =========================================================
   L'ARCHIPEL DE LUMÉRITE — carte du monde (Ciel ouvert) et marches
   ========================================================= */
const TS = WORLD.tile, WN = WORLD.size, HOME = [WN / 2, WN / 2];
const wdist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function spawnNode(type) {
  const W_ = S.world;
  for (let tries = 0; tries < 400; tries++) {
    const x = rand(2, WN - 2), y = rand(2, WN - 2), d = wdist([x, y], HOME);
    if (d < 3.5) continue;
    if (W_.nodes.some(n => wdist([n.x, n.y], [x, y]) < 1.8)) continue;
    const n = { id: W_.nid++, type, x, y };
    if (type === 'res') {
      n.kind = pick(['cuivre', 'cuivre', 'ether', 'ether', 'vivres']);
      n.lvl = clamp(1 + Math.floor(d / 6) + randi(-1, 1), 1, 5);
      n.max = n.amount = 2000 * n.lvl;
      n.name = NODE_NAMES[n.kind];
    } else if (type === 'beast') {
      n.kind = randi(0, 3);
      n.lvl = clamp(1 + Math.floor(d / 3.5) + randi(-1, 1), 1, 10);
      n.name = BEASTS[n.kind].name;
    } else {
      n.lvl = clamp(1 + Math.floor(d / 6) + randi(-1, 0), 1, 6);
      n.name = pick(ISLE_A) + ' ' + pick(ISLE_B);
    }
    W_.nodes.push(n);
    return n;
  }
  return null;
}
function genWorld() {
  S.world = { nodes: [], marches: [], nid: 1, mid: 1, reports: [] };
  for (let i = 0; i < 40; i++) spawnNode('res');
  for (let i = 0; i < 28; i++) spawnNode('beast');
  for (let i = 0; i < 12; i++) spawnNode('rival');
  // Quelques cibles faciles près de chez soi
  for (const [type, lvl, dx, dy] of [['beast', 1, 4, 1], ['res', 1, -3, 3], ['rival', 1, 2, -5]]) {
    const n = spawnNode(type);
    if (n) { n.x = HOME[0] + dx; n.y = HOME[1] + dy; n.lvl = lvl; if (n.type === 'res') n.max = n.amount = 2000; }
  }
}
// Titan du Grand Éclair : boss unique, apparaît à partir du Cœur niv. 3, revient 6 h après sa défaite
const titanPower = l => Math.round(beastPower(l) * 1.8);
function ensureTitan() {
  if (coreLvl() < 3 || S.world.nodes.some(n => n.boss) || now() < (S.world.titanNext || 0)) return;
  const lvl = 8 + coreLvl() * 2;
  S.world.nodes.push({ id: S.world.nid++, type: 'beast', boss: true, kind: 4, lvl, name: BEASTS[4].name, x: clamp(HOME[0] + 7, 2, WN - 2), y: clamp(HOME[1] - 6, 2, WN - 2) });
  if (typeof toast === 'function') toast('☢ Le Titan du Grand Éclair est apparu sur la carte !', 4000, () => { setScene('world'); const n = S.world.nodes.find(n => n.boss); if (n) { cam.x = W / 2 - n.x * TS * cam.z; cam.y = H / 2 - n.y * TS * cam.z; openNode(n); } });
}
function removeNode(node) {
  if (!node || !S.world) return;
  if (node.boss) { S.world.nodes = S.world.nodes.filter(n => n !== node); return; }
  const i = S.world.nodes.indexOf(node);
  const j = i >= 0 ? i : S.world.nodes.findIndex(n => n.id === node.id);
  if (j >= 0) { S.world.nodes.splice(j, 1); spawnNode(node.type); }
}
const beastPower = l => Math.round(150 * Math.pow(l, 1.5));
const maxMarches = () => 1 + (S.research.marche || 0) + (typeof vipLvl === 'function' && S.vip ? VIP_BONUS(vipLvl()).march : 0);
const heroBusy = id => S.world.marches.some(m => m.hero === id);
function troopPower(troops, hero) {
  let p = 0;
  for (const k in troops) p += (troops[k] || 0) * Math.sqrt(TROOPS[k].hp * TROOPS[k].dmg);
  const hs = hero ? [hero] : [];
  if (hero) { const s = heroStats(hero); p += Math.sqrt(s.hp * s.atk) * 2; }
  return Math.round(p * (1 + (rb('atk') + rb('hp')) / 2 + (heroBonus('atk', hs) + heroBonus('hp', hs)) / 2));
}
function travelTime(node, hero) { return wdist([node.x, node.y], HOME) * 3 / (1 + rb('vitesse') + heroBonus('speed', hero ? [hero] : [])); }
const gatherCap = (troops, hero) => Math.round(spaceOf(troops) * 60 * (1 + rb('charge')));
const gatherRate = (node, hero) => (8 + 4 * node.lvl) * (1 + heroBonus('gather', hero ? [hero] : []));

function sendMarch(node, troops, hero) {
  if (S.world.marches.length >= maxMarches()) return toast(`Toutes tes marches sont occupées (${maxMarches()} max)`);
  if (!Object.values(troops).some(v => v > 0)) return toast('Choisis au moins une troupe');
  for (const k in troops) if ((troops[k] || 0) > S.army[k]) return toast('Pas assez de troupes');
  if (node.type === 'res' && node.busy) return toast('Ce gisement est déjà exploité');
  for (const k in troops) S.army[k] -= troops[k] || 0;
  const tr = travelTime(node, hero) * 1000, t = now();
  const m = { id: S.world.mid++, nodeId: node.id, kind: node.type === 'res' ? 'gather' : 'beast', name: node.name, lvl: node.lvl,
    troops: { ...troops }, hero, state: 'go', t0: t, t1: t + tr, travel: tr, to: [node.x, node.y], load: {} };
  if (node.type === 'res') node.busy = m.id;
  S.world.marches.push(m);
  save();
  toast('La marche est partie !');
}
function report(txt) { S.world.reports.unshift({ t: now(), txt }); S.world.reports.length = Math.min(S.world.reports.length, 15); }
function resolveBeast(m, node) {
  const P = troopPower(m.troops, m.hero), BP = node.boss ? titanPower(node.lvl) : beastPower(node.lvl);
  const r = P / BP * rand(0.9, 1.1), win = r >= 1;
  const lossFrac = win ? clamp(0.3 / (r * r), 0.02, 0.4) : clamp(0.4 + 0.4 * (1 - r), 0.4, 0.8);
  let lost = 0;
  for (const k in m.troops) { const l = Math.min(m.troops[k], Math.round(m.troops[k] * lossFrac + Math.random() * 0.5)); m.troops[k] -= l; lost += l; }
  m.win = win; m.lost = lost;
  if (win) {
    const L = node.lvl;
    m.load = { cuivre: 250 * L, ether: 250 * L, vivres: 200 * L, manuel: L + randi(0, 2), perles: 5 * L };
    if (Math.random() < 0.15 + 0.03 * L) m.load.boussole = 1;
    m.load.code = 1 + Math.floor(L / 4);
    stat('beasts');
    if (node.boss) {
      m.load = { cuivre: 6000 * L / 10, ether: 6000 * L / 10, vivres: 5000 * L / 10, manuel: 15, perles: 300, boussole: 5, code: 15 };
      stat('titans'); S.world.titanNext = now() + 6 * 3600 * 1000;
    }
    removeNode(node);
  }
}
function worldTick(ts, live) {
  if (!S.world) return;
  ensureTitan();
  for (const m of [...S.world.marches]) {
    if (m.state === 'go' && ts >= m.t1) {
      const node = S.world.nodes.find(n => n.id === m.nodeId);
      if (!node) { m.state = 'back'; m.t0 = m.t1; m.t1 = m.t0 + m.travel; m.lostTarget = true; continue; }
      if (m.kind === 'gather') {
        const amt = Math.min(gatherCap(m.troops, m.hero), node.amount);
        m.amt = amt; m.state = 'work'; m.t0 = m.t1; m.t1 = m.t0 + amt / gatherRate(node, m.hero) * 1000;
      } else {
        resolveBeast(m, node);
        m.state = 'back'; m.t0 = m.t1; m.t1 = m.t0 + m.travel;
      }
    } else if (m.state === 'work' && ts >= m.t1) {
      const node = S.world.nodes.find(n => n.id === m.nodeId);
      if (node) {
        node.amount -= m.amt; node.busy = null;
        m.load[node.kind] = m.amt;
        if (node.amount <= 0) removeNode(node);
      }
      m.state = 'back'; m.t0 = m.t1; m.t1 = m.t0 + m.travel;
    } else if (m.state === 'back' && ts >= m.t1) {
      for (const k in m.troops) S.army[k] += m.troops[k];
      const loadTxt = Object.keys(m.load).length ? rewTxtPlain(m.load) : 'rien';
      for (const [k, v] of Object.entries(m.load)) {
        if (k === 'perles') S.res.perles += v;
        else if (RES[k]) { gain(k, v); if (m.kind === 'gather') stat('gathered', v); }
        else S.items[k] = (S.items[k] || 0) + v;
      }
      if (m.kind === 'gather' && !m.lostTarget) stat('gathers');
      const txt = m.kind === 'gather' ? `Récolte à ${m.name} : ${loadTxt}`
        : m.lostTarget ? `${m.name} avait disparu à l'arrivée.`
        : m.win ? `Victoire contre ${m.name} niv. ${m.lvl} : ${loadTxt} (${m.lost} pertes)` : `Défaite contre ${m.name} niv. ${m.lvl} (${m.lost} pertes)`;
      report(txt);
      if (live) toast(txt, 3000, () => { setScene('world'); openMarches(); });
      S.world.marches.splice(S.world.marches.indexOf(m), 1);
    }
  }
}
const rewTxtPlain = rew => Object.entries(rew).map(([k, v]) => `${fmt(v)} ${(RES[k] || ITEMS[k]).name.toLowerCase()}`).join(', ');
function recallMarch(m) {
  const t = now();
  if (m.state === 'back') return;
  const node = S.world.nodes.find(n => n.id === m.nodeId);
  if (m.state === 'work' && node) {
    const k = clamp((t - m.t0) / (m.t1 - m.t0), 0, 1), got = Math.floor(m.amt * k);
    node.amount -= got; node.busy = null; m.load[node.kind] = got;
    if (node.amount <= 0) removeNode(node);
    m.state = 'back'; m.t0 = t; m.t1 = t + m.travel;
  } else if (m.state === 'go') {
    if (node && node.busy === m.id) node.busy = null;
    const done = t - m.t0;
    m.state = 'back'; m.t0 = t; m.t1 = t + done; m.lostTarget = true;
  }
  save();
}
function marchPos(m) {
  const t = now(), k = clamp((t - m.t0) / Math.max(1, m.t1 - m.t0), 0, 1);
  const [a, b] = m.state === 'back' ? [m.to, HOME] : [HOME, m.to];
  if (m.state === 'work') return m.to;
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}

/* ---------------- Caméra & rendu ---------------- */
function fitWorldCam() {
  cam.z = clamp(Math.min(W, H) / (16 * TS), 0.4, 1.6);
  cam.x = W / 2 - HOME[0] * TS * cam.z;
  cam.y = H / 2 - HOME[1] * TS * cam.z;
}
const screenToWorld = (sx, sy) => [(sx - cam.x) / cam.z / TS, (sy - cam.y) / cam.z / TS];
const WCLOUDS = Array.from({ length: 40 }, () => ({ x: rand(0, WN), y: rand(0, WN), r: rand(1.5, 4), a: rand(0.05, 0.12), v: rand(0.05, 0.15) }));

function renderWorld(dt, t) {
  if (!WORLD_IMG) buildWorldBg();
  ctx.save();
  ctx.translate(cam.x, cam.y); ctx.scale(cam.z, cam.z);
  ctx.drawImage(WORLD_IMG, 0, 0);
  ctx.strokeStyle = 'rgba(255,180,220,.35)'; ctx.lineWidth = 4; ctx.setLineDash([20, 12]); ctx.strokeRect(0, 0, WN * TS, WN * TS); ctx.setLineDash([]);
  // Trajets des marches
  for (const m of S.world.marches) {
    const col = m.state === 'back' ? '126,240,160' : m.kind === 'beast' ? '255,120,100' : '255,210,120';
    ctx.strokeStyle = `rgba(${col},.75)`; ctx.setLineDash([8, 8]); ctx.lineDashOffset = -t * 25; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(HOME[0] * TS, HOME[1] * TS); ctx.lineTo(m.to[0] * TS, m.to[1] * TS); ctx.stroke(); ctx.setLineDash([]);
  }
  if (GL.ok) {
    // tout le décor de la carte est en 3D : îlots, îles rivales, mutants, mon île, dirigeables
    ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.drawImage(GL.renderMap(t), 0, 0, W, H);
    ctx.restore();
    for (const n of S.world.nodes) { if (n.type === 'res') drawResLabel(n, t); else if (n.type === 'beast') drawBeastLabel(n); else drawRivalLabel(n, t); }
    pill('Mon île', HOME[0] * TS, HOME[1] * TS + 72, 'rgba(30,90,60,.9)', '#eaffef', 12);
    for (const m of S.world.marches) { const [x, y] = marchPos(m); if (m.state === 'work') pill('Récolte ' + fmtT((m.t1 - now()) / 1000), x * TS, y * TS - 40, 'rgba(40,120,70,.9)'); }
  } else {
    // Cibles triées par profondeur
    const list = [...S.world.nodes].sort((a, b) => a.y - b.y);
    let homeDrawn = false;
    for (const n of list) {
      if (!homeDrawn && n.y > HOME[1]) { drawHomeIsland(t); homeDrawn = true; }
      if (n.type === 'res') drawResNode(n, t); else if (n.type === 'beast') drawBeastNode(n, t); else drawRivalNode(n, t);
    }
    if (!homeDrawn) drawHomeIsland(t);
    // Aéronefs en marche
    for (const m of S.world.marches) {
      const [x, y] = marchPos(m), dir = (m.state === 'back' ? HOME[0] - m.to[0] : m.to[0] - HOME[0]) >= 0 ? 1 : -1;
      drawAirship(x * TS, y * TS - 14, dir, t, m.state === 'back' ? '#7ef0a0' : m.kind === 'beast' ? '#ff7a5a' : '#ffcf5a');
      if (m.state === 'work') pill('Récolte ' + fmtT((m.t1 - now()) / 1000), x * TS, y * TS - 40, 'rgba(40,120,70,.9)');
    }
  }
  // Nuages au premier plan
  for (const c of WCLOUDS) {
    c.x += dt * c.v; if (c.x > WN + 4) c.x = -4;
    ctx.fillStyle = `rgba(255,225,245,${c.a})`;
    ctx.beginPath(); ctx.ellipse(c.x * TS, c.y * TS, c.r * TS, c.r * TS * 0.35, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x * TS + c.r * 20, c.y * TS - c.r * 8, c.r * TS * 0.6, c.r * TS * 0.28, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
function updateWorldHud() {
  $('#w-info').innerHTML = `Marches ${S.world.marches.length}/${maxMarches()} · ⚡ ${fmt(power())} · Blasons ${S.trophies}`;
}

/* ---------------- Interaction ---------------- */
function tapWorld(sx, sy) {
  const [x, y] = screenToWorld(sx, sy);
  if (wdist([x, y], HOME) < 1.4) return setScene('home');
  let best = null, bd = 1.1;
  for (const n of S.world.nodes) {
    // un mutant est grand : on vise toute sa silhouette (des pieds à la tête), pas seulement ses pieds
    let d;
    if (n.type === 'beast') { const h = n.boss ? 2.6 : 1.5, yy = clamp(y, n.y - h, n.y + 0.4); d = wdist([x, y], [n.x, yy]) * 0.9; }
    else d = wdist([x, y], [n.x, n.y + 0.1]);
    if (d < bd) { bd = d; best = n; }
  }
  if (best) openNode(best);
}
function openNode(n) {
  openModal(() => {
    if (!S.world.nodes.includes(n)) return '<p>Cette cible a disparu.</p>';
    const tr = travelTime(n);
    if (n.type === 'res') {
      return `<h2>${n.name} <small class="dim">niv. ${n.lvl}</small></h2><p class="desc">Envoie des troupes récolter ce gisement. Plus elles prennent de place, plus elles rapportent.</p>
        <div class="stats">${statBox('Reste', resIco(n.kind) + ' ' + fmt(n.amount))}${statBox('Vitesse', fmt(gatherRate(n) * 60) + '/min')}${statBox('Trajet', fmtT(tr))}</div>
        <div class="actions"><button class="btn go" data-act="send" ${n.busy ? 'disabled' : ''}>${n.busy ? 'Déjà exploité' : 'Récolter'}</button></div>`;
    }
    if (n.type === 'beast' && n.boss) {
      const bp = titanPower(n.lvl);
      return `<h2>☢ ${n.name} <small class="dim">niv. ${n.lvl}</small></h2><p class="desc">Le premier survivant touché par le Grand Éclair. La Lumérite a envahi son corps et l'a rendu colossal. Il faut une armée entière et tes meilleurs héros pour l'abattre. Il revient 6 heures après sa défaite.</p>
        <div class="stats">${statBox('Puissance', '⚡ ' + fmt(bp))}${statBox('Ta meilleure armée', '⚡ ' + fmt(troopPower(S.army, bestFreeHero())))}${statBox('Trajet', fmtT(tr))}
        ${statBox('Butin', `${resIco('perles')} 300 · ${itemIco('boussole')} 5 · ${itemIco('manuel')} 15`)}</div>
        ${armyHome() ? '<div class="actions"><button class="btn warn" data-act="send">Attaquer le Titan</button></div>' : noTroopsHtml()}`;
    }
    if (n.type === 'beast') {
      const bp = beastPower(n.lvl);
      return `<h2>${n.name} <small class="dim">niv. ${n.lvl}</small></h2><p class="desc">Un survivant transformé par les radiations rôde. Vaincs-la pour obtenir des Manuels de bord, des ressources et parfois une Boussole des vents.</p>
        <div class="stats">${statBox('Puissance', '⚡ ' + fmt(bp))}${statBox('Ta meilleure armée', '⚡ ' + fmt(troopPower(S.army, bestFreeHero())))}${statBox('Trajet', fmtT(tr))}
        ${statBox('Butin', `${itemIco('manuel')} ${n.lvl}+ · ${resIco('cuivre')} ${fmt(250 * n.lvl)} · ${resIco('perles')} ${5 * n.lvl}`)}</div>
        ${armyHome() ? '<div class="actions"><button class="btn warn" data-act="send">Attaquer</button></div>' : noTroopsHtml()}`;
    }
    return `<h2>${n.name} <small class="dim">niv. ${n.lvl}</small></h2><p class="desc">Une île rivale gorgée de ressources. Lance un raid : déploie tes troupes et ton escouade de héros pour la piller.</p>
      ${squadsOpen() > 1 ? `<div class="squad-bar">${[0, 1, 2, 3, 4].filter(i => i < squadsOpen()).map(i => `<button class="sqb ${S.sqActive === i ? 'on' : ''}" data-act="sqSet:${i}"><b>Escouade ${i + 1}</b><span>${S.squads[i].map(id => HEROES[id].name.split(' ')[0]).join(', ') || 'vide'}</span></button>`).join('')}</div>` : ''}
      <div class="stats">${statBox('Niveau du Cœur ennemi', n.lvl)}${statBox('Escouade ' + (S.sqActive + 1), S.squad.map(id => HEROES[id].name.split(' ')[0]).join(', ') || 'aucune')}
      ${statBox('Troupes prêtes', Object.values(S.army).reduce((a, b) => a + b, 0))}</div>
      ${armyHome() || S.squad.some(id => !heroBusy(id)) ? '<div class="actions"><button class="btn warn" data-act="raid">Lancer un raid</button></div>' : noTroopsHtml()}`;
  }, {
    send: () => { openDispatch(n); return 'keep'; },
    raid: () => { startRaid(n); return 'keep'; },
    army: () => { setScene('home'); openArmy(); return 'keep'; },
    sqSet: i => setActiveSquad(+i),
  });
}
// pas de troupes à la maison : on le dit clairement et on propose d'aller en former
const armyHome = () => Object.values(S.army).reduce((a, b) => a + b, 0);
const noTroopsHtml = () => `<p class="desc bad">⚠ Aucune troupe à la maison : tes troupes sont en marche ou n'ont pas encore été formées.</p><div class="actions"><button class="btn go" data-act="army">⚔ Former des troupes</button></div>`;
const bestFreeHero = () => Object.keys(S.heroes).filter(id => !heroBusy(id)).sort((a, b) => heroPower(b) - heroPower(a))[0] || null;
function openDispatch(n) {
  const D = { troops: {}, hero: bestFreeHero() };
  for (const k in TROOPS) D.troops[k] = S.army[k];
  const summary = () => {
    const tr = travelTime(n, D.hero);
    if (n.type === 'res') {
      const cap = gatherCap(D.troops), amt = Math.min(cap, n.amount);
      return `Capacité ${fmt(cap)} · récolte ${fmt(amt)} en ${fmtT(amt / gatherRate(n, D.hero))} · trajet ${fmtT(tr)}`;
    }
    const p = troopPower(D.troops, D.hero), bp = beastPower(n.lvl);
    return `Puissance ⚡ ${fmt(p)} contre ⚡ ${fmt(bp)} — <b class="${p >= bp * 1.1 ? 'ok' : p >= bp * 0.9 ? 'warn' : 'bad'}">${p >= bp * 1.1 ? 'Victoire probable' : p >= bp * 0.9 ? 'Combat serré' : 'Trop risqué'}</b> · trajet ${fmtT(tr)}`;
  };
  openModal(() => {
    let h = `<h2>Préparer la marche</h2><p class="desc">Cible : ${n.name} niv. ${n.lvl} · Marches : ${S.world.marches.length}/${maxMarches()}</p><div class="sliders">`;
    for (const k in TROOPS) {
      if (!S.army[k]) continue;
      h += `<label><span>${TROOPS[k].name}</span><input type="range" min="0" max="${S.army[k]}" value="${D.troops[k]}" data-k="${k}"><b id="dv-${k}">${D.troops[k]}</b></label>`;
    }
    if (!Object.values(S.army).some(v => v)) h += '<p class="desc bad">Aucune troupe à la maison. Forme des troupes à l\'Atelier.</p>';
    h += `</div><label class="sel">Héros <select data-hero>${['<option value="">Aucun</option>', ...Object.keys(S.heroes).filter(id => !heroBusy(id)).map(id => `<option value="${id}" ${D.hero === id ? 'selected' : ''}>${HEROES[id].name} (⚡ ${heroPower(id)})</option>`)].join('')}</select></label>
      <p id="d-sum" class="sum">${summary()}</p>
      <div class="actions"><button class="btn go" data-act="go">Envoyer</button><button class="btn" data-act="back">Annuler</button></div>`;
    return h;
  }, {
    __input: el => {
      if (el.dataset.k) { D.troops[el.dataset.k] = +el.value; $('#dv-' + el.dataset.k).textContent = el.value; }
      if (el.hasAttribute('data-hero')) D.hero = el.value || null;
      $('#d-sum').innerHTML = summary();
    },
    go: () => { const before = S.world.marches.length; sendMarch(n, D.troops, D.hero); if (S.world.marches.length > before) closeModal(); return 'keep'; },
    back: () => { closeModal(); return 'keep'; },
  }, { static: true });
}
function openMarches() {
  openModal(() => {
    let h = `<h2>Marches <small class="dim">${S.world.marches.length}/${maxMarches()}</small></h2>`;
    if (!S.world.marches.length) h += '<p class="desc">Aucune marche en cours. Touche un gisement ou un mutant sur la carte.</p>';
    for (const m of S.world.marches) {
      const st = { go: 'En route', work: 'Récolte', back: 'Retour' }[m.state];
      const k = clamp((now() - m.t0) / Math.max(1, m.t1 - m.t0), 0, 1);
      const tr = Object.keys(m.troops).filter(x => m.troops[x]).map(x => `${TROOPS[x].name} ×${m.troops[x]}`).join(', ');
      h += `<div class="quest"><div><b>${m.kind === 'gather' ? 'Récolte' : 'Chasse'} : ${m.name} niv. ${m.lvl}</b><br><span class="dim">${st} — ${fmtT((m.t1 - now()) / 1000)} · ${tr}${m.hero ? ' · ' + HEROES[m.hero].name : ''}</span>
        <div class="progress sm"><b style="width:${k * 100}%"></b></div></div>
        <div class="qr">${m.state !== 'back' ? `<button class="btn sm" data-act="recall:${m.id}">Rappeler</button>` : ''}</div></div>`;
    }
    if (S.world.reports.length) h += '<h3>Rapports</h3>' + S.world.reports.map(r => `<p class="desc">• ${r.txt}</p>`).join('');
    return h;
  }, { recall: id => { const m = S.world.marches.find(x => x.id === +id); if (m) recallMarch(m); } });
}
