'use strict';
/* =========================================================
   L'ARCHIPEL DE LUMÉRITE — vie de la base et événements
   · Déchets radioactifs à nettoyer avec un bâtisseur
   · Cadeaux des colons heureux
   · VIP (points via le calendrier et les missions du jour ; achats plus tard)
   · Événements tournants : un nouveau toutes les 3 heures
   ========================================================= */

/* ---------------- Déchets radioactifs ---------------- */
const WASTE = { every: 20 * 60 * 1000, max: 6, kinds: [
  { name: 'Fûts irradiés', time: 60, size: 1 },
  { name: 'Débris du Grand Éclair', time: 150, size: 2 },
  { name: 'Carcasse de dirigeable', time: 300, size: 2 },
] };
const wasteRew = w => { const k = 1 + w.kind, c = Math.max(1, coreLvl()); return { cuivre: 150 * k * c, ether: 120 * k * c, vivres: 120 * k * c, manuel: k }; };
function wasteOcc(x, y, s) {
  const o = occupancy(S.b);
  for (let j = y; j < y + s; j++) for (let i = x; i < x + s; i++) if (i < 0 || j < 0 || i >= GRID || j >= GRID || o[j * GRID + i]) return true;
  return S.waste.some(w => x < w.x + WASTE.kinds[w.kind].size && w.x < x + s && y < w.y + WASTE.kinds[w.kind].size && w.y < y + s);
}
function spawnWaste() {
  const B = islandBounds(), kind = Math.random() < 0.55 ? 0 : Math.random() < 0.7 ? 1 : 2, s = WASTE.kinds[kind].size;
  for (let k = 0; k < 80; k++) {
    const x = randi(B.lo, B.hi - s), y = randi(B.lo, B.hi - s);
    if (!wasteOcc(x, y, s)) { S.waste.push({ id: S.wid++, kind, x, y, clean: null }); return true; }
  }
  return false;
}
function wasteTick(ts, live) {
  if (!S.waste) return;
  while (ts >= S.wasteNext) { S.wasteNext += WASTE.every; if (S.waste.length < WASTE.max) spawnWaste(); }
  for (const w of S.waste.slice()) if (w.clean && ts >= w.clean.end) {
    const rew = wasteRew(w); giveRew(rew); S.waste.splice(S.waste.indexOf(w), 1); stat('cleaned'); evtAdd('clean', 30 * (1 + w.kind));
    if (live) { sfx('done'); toast(`${WASTE.kinds[w.kind].name} nettoyés ! ${rewTxtPlain(rew)}`, 3500); addFx({ type: 'spark', x: w.x + 0.5, y: w.y + 0.5 }); }
  }
}
const wasteAt = (gx, gy) => S.waste && S.waste.find(w => { const s = WASTE.kinds[w.kind].size; return gx >= w.x - 0.2 && gx < w.x + s + 0.2 && gy >= w.y - 0.2 && gy < w.y + s + 0.2; });
function openWaste(w) {
  openModal(() => {
    if (!S.waste.includes(w)) return '<p class="desc">Ce site a été nettoyé.</p>';
    const K = WASTE.kinds[w.kind], busy = buildersBusy() >= buildersTotal();
    let h = `<h2>☢ ${K.name}</h2><p class="desc">Des restes radioactifs du Grand Éclair polluent ton île. Envoie un bâtisseur les nettoyer : il récupère des matériaux et des manuels de bord.</p>
      <div class="stats">${statBox('Durée', fmtT(K.time))}${statBox('Récompense', rewTxt(wasteRew(w)))}</div>`;
    if (w.clean) { const k = (now() - w.clean.start) / (w.clean.end - w.clean.start); h += `<p>Nettoyage en cours — reste ${fmtT((w.clean.end - now()) / 1000)}</p><div class="progress"><b style="width:${k * 100}%"></b></div>`; }
    else h += `<div class="actions"><button class="btn go" data-act="clean" ${busy ? 'disabled' : ''}>🧹 Nettoyer</button>${busy ? '<span class="desc why">Aucun bâtisseur libre</span>' : ''}</div>`;
    return h;
  }, { clean: () => { if (w.clean || buildersBusy() >= buildersTotal()) return; w.clean = { start: now(), end: now() + WASTE.kinds[w.kind].time * 1000 }; sfx('build'); save(); } });
}

/* ---------------- Cadeaux des colons heureux ---------------- */
const GIFT_EVERY = 6 * 60 * 1000;
function giftTick(ts) {
  if (!S.gift) S.gift = { next: ts + GIFT_EVERY };
  if (ts < S.gift.next) return;
  S.gift.next = ts + GIFT_EVERY;
  if (S.pop.morale < 70 || scene !== 'home' || !WALKERS.length) return;
  const w = pick(WALKERS); if (!w.gift) w.gift = true;
}
const giftRew = () => { const c = Math.max(1, coreLvl()), r = pick(['cuivre', 'ether', 'vivres']); return Math.random() < 0.1 ? { [r]: 100 * c, perles: 5 } : { [r]: 100 * c + randi(0, 60 * c) }; };
function tapGift(sx, sy) {
  for (const w of WALKERS) {
    if (!w.gift) continue;
    const p = iso(w.x, w.y), px = cam.x + p[0] * cam.z, py = cam.y + (p[1] - 70) * cam.z;
    if (Math.hypot(sx - px, sy - py) < 34 * Math.max(0.7, cam.z)) {
      w.gift = false; const rew = giftRew(); giveRew(rew); sfx('coin');
      toast(`Un colon heureux t'offre ${rewTxtPlain(rew)} 💛`, 2500); addFx({ type: 'spark', x: w.x, y: w.y }); save(); return true;
    }
  }
  return false;
}
function drawGifts(t) {
  for (const w of WALKERS) {
    if (!w.gift) continue;
    const p = iso(w.x, w.y), y = p[1] - 66 + Math.sin(t * 3 + w.sp * 9) * 4;
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(p[0], y + 26, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
    circ(p[0], y, 15, '#fff', 'rgba(40,20,40,.6)', 1.5);
    poly([[p[0] - 5, y + 12], [p[0] + 5, y + 12], [p[0], y + 19]], '#fff', null);
    ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🎁', p[0], y + 1); ctx.textBaseline = 'alphabetic';
  }
}

/* ---------------- VIP ---------------- */
const VIP_LV = [0, 100, 300, 700, 1500, 3000, 6000, 12000, 25000, 50000, 100000];
const vipLvl = () => { let l = 0; for (let i = 0; i < VIP_LV.length; i++) if ((S.vip.pts || 0) >= VIP_LV[i]) l = i; return l; };
const VIP_BONUS = l => ({ prod: 0.03 * l, build: 0.03 * l, free: 60 * l, march: l >= 5 ? 1 : 0 });
const vipChest = l => ({ cuivre: 1000 * (l + 1), ether: 800 * (l + 1), manuel: 2 + l, perles: l >= 3 ? 10 * l : 0 });
function addVip(n) { const before = vipLvl(); S.vip.pts = (S.vip.pts || 0) + n; const after = vipLvl(); if (after > before) toast(`👑 VIP ${after} débloqué !`, 3500, () => openVip()); }
function openVip() {
  openModal(() => {
    const l = vipLvl(), nx = VIP_LV[l + 1], b = VIP_BONUS(l), today = new Date().toDateString();
    let h = `<div class="vip-head"><div class="vip-badge">VIP ${l}</div><div><h2>Statut VIP</h2><p class="desc">Gagne des points VIP chaque jour avec le Calendrier des vents et les missions du jour. Bientôt : des packs pour en obtenir davantage.</p></div></div>`;
    h += nx ? `<p>${fmt(S.vip.pts)} / ${fmt(nx)} points vers VIP ${l + 1}</p><div class="progress"><b style="width:${Math.min(100, (S.vip.pts - VIP_LV[l]) / (nx - VIP_LV[l]) * 100)}%"></b></div>` : '<p class="ok">VIP maximum atteint !</p>';
    h += `<div class="stats">${statBox('Production', '+' + Math.round(b.prod * 100) + ' %')}${statBox('Vitesse de construction', '+' + Math.round(b.build * 100) + ' %')}${statBox('Fin gratuite des chantiers', fmtT(FREE_FINISH + b.free))}${statBox('Marche supplémentaire', b.march ? 'oui' : 'dès VIP 5')}</div>`;
    h += `<h3>Coffre VIP du jour</h3><div class="actions"><span class="why">${rewTxt(vipChest(l))}</span><button class="btn gem" data-act="vipChest" ${S.vip.day === today ? 'disabled' : ''}>${S.vip.day === today ? 'Déjà récupéré' : 'Ouvrir'}</button></div>`;
    h += `<h3>Paliers</h3><div class="vip-list">${VIP_LV.map((p, i) => { const bb = VIP_BONUS(i); return `<div class="${i === l ? 'on' : i < l ? 'done' : ''}"><b>VIP ${i}</b><small>${fmt(p)} pts</small><small>+${Math.round(bb.prod * 100)} % prod · +${Math.round(bb.build * 100)} % const.${bb.march ? ' · +1 marche' : ''}</small></div>`; }).join('')}</div>`;
    h += '<div class="actions"><button class="btn" disabled>💳 Acheter des points VIP (bientôt)</button></div>';
    return h;
  }, { vipChest: () => { const t = new Date().toDateString(); if (S.vip.day === t) return; S.vip.day = t; giveRew(vipChest(vipLvl())); sfx('done'); toast('Coffre VIP ouvert !'); save(); } });
}

/* ---------------- Événements tournants (toutes les 3 heures) ---------------- */
const EVT_PERIOD = 3 * 3600 * 1000;
const EVENTS = [
  { k: 'build', name: 'Bâtisseurs de puissance', ico: '🏗', desc: 'Améliore tes bâtiments : chaque point de puissance gagné rapporte des points.', how: 'Amélioration de bâtiment : 1 point par puissance gagnée', goal: [300, 1200, 4000] },
  { k: 'heroes', name: 'Éveil des héros', ico: '⭐', desc: 'Fais progresser tes héros pendant l’événement.', how: 'Niveau de héros : 10 pts · Éveil ★ : 80 pts · Recrutement : 20 pts', goal: [100, 400, 1200] },
  { k: 'train', name: 'Grande mobilisation', ico: '⚔', desc: 'Forme et convertis des troupes.', how: 'Troupe formée : 4 pts par place · Conversion : 2 pts par troupe', goal: [100, 400, 1200] },
  { k: 'hunt', name: 'Chasse aux mutants', ico: '☢', desc: 'Abats des mutants sur la carte et sur Nécrosa, gagne des raids.', how: 'Mutant : 50 pts · Duel de Nécrosa : 40 pts · Raid gagné : 60 pts', goal: [100, 350, 900] },
  { k: 'gather', name: 'Grande récolte', ico: '🌾', desc: 'Récolte sur ton île et sur la carte.', how: 'Bulle récoltée : 5 pts · 100 ressources récoltées sur la carte : 10 pts', goal: [100, 400, 1200] },
  { k: 'research', name: 'Course au savoir', ico: '📜', desc: 'Termine des recherches à l’Académie des vents.', how: 'Recherche terminée : 100 pts · Forge d’équipement : 30 pts', goal: [100, 300, 700] },
  { k: 'clean', name: 'Grand nettoyage', ico: '🧹', desc: 'Nettoie les déchets radioactifs de ton île.', how: 'Déchet nettoyé : 30 à 90 pts selon sa taille', goal: [60, 180, 400] },
];
const evtIndex = () => Math.floor(now() / EVT_PERIOD);
const curEvt = () => EVENTS[evtIndex() % EVENTS.length];
const evtRew = (i, l) => [{ cuivre: 1500 * l, ether: 1000 * l, manuel: 3 }, { perles: 40 + 10 * l, boussole: 1, code: 2 }, { perles: 120 + 20 * l, boussole: 2, code: 5 }][i];
function evtSync() { const i = evtIndex(); if (!S.evt || S.evt.id !== i) S.evt = { id: i, pts: 0, claimed: [] }; }
function evtAdd(k, n) { if (!S || !S.vip) return; evtSync(); if (curEvt().k === k && n > 0) S.evt.pts += Math.round(n); }
function openEvent() {
  evtSync();
  openModal(() => {
    const E = curEvt(), left = (evtIndex() + 1) * EVT_PERIOD - now(), nxt = EVENTS[(evtIndex() + 1) % EVENTS.length], l = Math.max(1, coreLvl());
    let h = `<div class="expe-banner evt"><div class="expe-zone">Événement · se termine dans ${fmtT(left / 1000)}</div><h2>${E.ico} ${E.name}</h2><div class="expe-stage">${fmt(S.evt.pts)} points</div></div>`;
    h += `<p class="desc">${E.desc}<br><b>${E.how}</b></p><div class="chests">`;
    E.goal.forEach((g, i) => { const done = S.evt.claimed.includes(i), ready = S.evt.pts >= g && !done; h += `<button class="chest ${ready ? 'ready' : ''} ${done ? 'done' : ''}" data-act="${ready ? 'evtClaim:' + i : ''}"><b>${fmt(g)} pts</b><small>${rewTxt(evtRew(i, l))}</small>${done ? '<span class="ok">✔</span>' : ''}</button>`; });
    h += `</div><div class="progress"><b style="width:${Math.min(100, S.evt.pts / E.goal[2] * 100)}%"></b></div><p class="desc">Prochain événement : ${nxt.ico} ${nxt.name}</p>`;
    return h;
  }, { evtClaim: i => { i = +i; const E = curEvt(); if (S.evt.claimed.includes(i) || S.evt.pts < E.goal[i]) return; S.evt.claimed.push(i); giveRew(evtRew(i, Math.max(1, coreLvl()))); sfx('done'); toast('Récompense d’événement récupérée !'); save(); } });
}
// points d'événement à partir des statistiques du jeu
const EVT_STAT = { recruits: ['heroes', 20], trained: ['train', 4], beasts: ['hunt', 50], extinction: ['hunt', 40], raidWins: ['hunt', 60], collect: ['gather', 5], gathered: ['gather', 0.1], research: ['research', 100] };

/* ---------------- Branchements ---------------- */
function liveInit() {
  if (!S.waste) { S.waste = []; S.wid = 1; S.wasteNext = now() + 60 * 1000; for (let i = 0; i < 3; i++) spawnWaste(); }
  if (!S.vip) S.vip = { pts: 0, day: '' };
  evtSync();
}
liveInit();
{ const st0 = stat; stat = function (k, n = 1) { st0(k, n); const m = EVT_STAT[k]; if (m) evtAdd(m[0], m[1] * n); }; }
setInterval(() => { if (!S) return; wasteTick(now(), true); giftTick(now()); }, 1000);
