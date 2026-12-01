'use strict';
/* =========================================================
   L'ARCHIPEL DE LUMÉRITE — écrans de jeu : missions par chapitre, écran de victoire,
   file des marches sur la carte, interface de bataille
   ========================================================= */

/* ---------------- Tuiles d'objets (fond selon la rareté, quantité en bas à droite) ---------------- */
const RARE_OF = k => k === 'perles' || k === 'frag' ? 'ep' : k === 'boussole' ? 'le' : k === 'manuel' || k === 'code' ? 'ra' : 'co';
const itemName = k => k === 'frag' ? "Fragment d'Ashka" : (RES[k] || ITEMS[k] || {}).name || k;
function itemTile(k, n) {
  const ic = k === 'frag' ? `<img src="${heroPortraitURL('ashka')}" alt="">` : `<i class="ico ${RES[k] ? k : 'it-' + k}"></i>`;
  return `<div class="it ${RARE_OF(k)}" title="${itemName(k)}">${ic}<b>${fmt(n)}</b></div>`;
}
const rewTiles = rew => Object.entries(rew).filter(([, v]) => v > 0).map(([k, v]) => itemTile(k, v)).join('');

/* ---------------- Missions par chapitre ---------------- */
const CHAP_SIZE = 4;
const CHAPTERS = ['Un foyer sous le couchant', 'Les premiers colons', "L'éveil du Cœur", 'Lames et escouades', 'La brume recule', 'Les forges de Lumérite', 'Le ciel en armes', 'Le dernier Éclat'];
const nChapters = () => Math.ceil(MAIN_QUESTS.length / CHAP_SIZE);
const chapRew = c => ({ perles: 60 + c * 40, cuivre: 800 * (c + 1) * (c + 1), ether: 600 * (c + 1) * (c + 1), manuel: 2 + c });
const curChapter = () => { S.quests.chap = S.quests.chap || []; for (let c = 0; c < nChapters(); c++) if (!S.quests.chap.includes(c)) return c; return -1; };
// « Aller » : emmène le joueur là où la mission se joue
function questGo(q) {
  const t = q.txt.toLowerCase();
  const typeIn = () => Object.keys(BUILD).find(k => t.includes(BUILD[k].name.toLowerCase().split(' ')[0].toLowerCase()) || t.includes(BUILD[k].name.toLowerCase()));
  if (scene !== 'home' && !/raid|attaque|pille|mutant|marche|gisement|récolte \d/.test(t)) setScene('home');
  if (/construis/.test(t)) return openShop();
  if (/amélior|atteins le niveau|niv\./.test(t)) { const k = typeIn(); const b = k && S.b.filter(x => x.type === k).sort((a, c) => a.lvl - c.lvl)[0]; if (b) { closeModal(); focusB(b); return openBuilding(b); } return openShop(); }
  if (/forme|troupe/.test(t)) return openArmy();
  if (/recrute|héros/.test(t)) return openHeroes('recruit');
  if (/recherche/.test(t)) return openResearch();
  if (/colon/.test(t)) return openPopulation();
  if (/raid|attaque|pille|mutant|marche|gisement|carte/.test(t)) { closeModal(); return setScene('world'); }
  if (/extinction/.test(t)) { closeModal(); return openExtinction(); }
  closeModal();
}
function openQuests(tab = 'chap') {
  openModal(() => {
    let h = `<h2>Missions</h2><div class="tabs"><button class="tab ${tab === 'chap' ? 'on' : ''}" data-act="tab:chap">Chapitre</button><button class="tab ${tab === 'day' ? 'on' : ''}" data-act="tab:day">Missions du jour</button></div>`;
    if (tab === 'day') return h + dailyHtml();
    const c = curChapter();
    if (c < 0) return h + '<p class="desc center">Tu as terminé tous les chapitres. Bravo, capitaine !</p>';
    const i0 = c * CHAP_SIZE, i1 = Math.min(MAIN_QUESTS.length, i0 + CHAP_SIZE), done = S.quests.main >= i1;
    const th = n => GL.ok && GL.buildThumb ? GL.buildThumb(n) : null;
    h += `<div class="chap-banner"><div class="chap-art">${['cabane', 'coeur', 'cantine'].map((k, i) => th(k) ? `<img class="ca${i}" src="${th(k)}" alt="">` : '').join('')}</div>
      <div class="chap-t"><b>Chapitre ${c + 1}</b><span>${CHAPTERS[c] || ''}</span></div></div>`;
    for (let i = i0; i < i1; i++) {
      const q = MAIN_QUESTS[i];
      if (i < S.quests.main) { h += `<div class="mis done"><div class="mis-t">✦ ${q.txt}</div><span class="ok">✔ Accomplie</span></div>`; continue; }
      if (i > S.quests.main) { h += `<div class="mis locked"><span>🔒 Mission verrouillée</span></div>`; continue; }
      const [v, n] = q.check(), ok = v >= n;
      h += `<div class="mis"><div class="mis-t">✦ ${q.txt} <span class="${ok ? 'ok' : 'dim'}">(${fmt(Math.min(v, n))} / ${fmt(n)})</span></div>
        <div class="mis-r"><div class="it-row">${rewTiles(q.rew)}</div>${ok ? '<button class="btn warn big" data-act="main">Récupérer</button>' : '<button class="btn go big" data-act="go">Aller</button>'}</div></div>`;
    }
    h += `<div class="rw-sep"><span>Récompenses du chapitre</span></div><div class="mis-r"><div class="it-row">${rewTiles(chapRew(c))}</div>
      <button class="btn ${done ? 'warn' : ''} big" data-act="chapClaim" ${done ? '' : 'disabled'}>Récupérer</button></div>`;
    return h;
  }, {
    tab: k => { openQuests(k); return 'keep'; },
    go: () => { const q = MAIN_QUESTS[S.quests.main]; if (q) questGo(q); return 'keep'; },
    main: () => { const q = MAIN_QUESTS[S.quests.main]; if (!q) return; const [v, n] = q.check(); if (v < n) return; giveRew(q.rew); S.quests.main++; sfx('done'); toast('Mission accomplie !'); save(); },
    chapClaim: () => { const c = curChapter(); if (c < 0 || S.quests.main < Math.min(MAIN_QUESTS.length, (c + 1) * CHAP_SIZE)) return; giveRew(chapRew(c)); S.quests.chap.push(c); sfx('win'); toast(`Chapitre ${c + 1} terminé !`); save(); },
    chest: i => { i = +i; if (S.quests.claimed.includes(i)) return; giveRew(DAILY_CHESTS[i].rew); addVip(15); S.quests.claimed.push(i); toast('Coffre ouvert !'); save(); },
  });
}
function dailyHtml() {
  const p = dailyPts();
  let h = `<h3>Coffres du jour <small class="dim">(${p} points)</small></h3><div class="chests">${DAILY_CHESTS.map((c, i) => {
    const done = S.quests.claimed.includes(i), ready = p >= c.pts && !done;
    return `<button class="chest ${ready ? 'ready' : ''} ${done ? 'done' : ''}" data-act="${ready ? 'chest:' + i : ''}"><b>${c.pts} pts</b><div class="it-row sm">${rewTiles(c.rew)}</div>${done ? '<span class="ok">✔</span>' : ''}</button>`;
  }).join('')}</div><div class="progress"><b style="width:${Math.min(100, p / 80 * 100)}%"></b></div>`;
  for (const d of DAILY) {
    const v = Math.min(S.quests.prog[d.k] || 0, d.n);
    h += `<div class="mis ${v >= d.n ? 'done' : ''}"><div class="mis-t">✦ ${d.txt} <span class="dim">(${v} / ${d.n})</span></div><span class="${v >= d.n ? 'ok' : 'pw'}">${v >= d.n ? '✔ ' : ''}${d.pts} pts</span></div>`;
  }
  return h + '<p class="desc">Les missions du jour se renouvellent chaque jour à minuit.</p>';
}

/* ---------------- Écran de victoire / défaite ---------------- */
// o : { win, title, stars, sub, rew, extra, a: { label, fn }, b: { label, fn } }
function rewardScreen(o) {
  const ids = (S.squad && S.squad.length ? S.squad : Object.keys(S.heroes)).slice(0, 4);
  // pas de silhouettes : cristal de Lumérite entouré d'éclats
  const sil = '<i class="shard k0"></i><i class="shard k1"></i><i class="shard k2"></i><i class="shard k3"></i>';
  const run = f => () => { modalOnClose = null; closeModal(); if (f) f(); return 'keep'; };
  openModal(() => `<div class="vic ${o.win ? 'win' : 'lose'}"><div class="vic-top"><div class="vic-rays"></div>${sil}<div class="vic-cup"><i></i></div></div>
      <div class="vic-band"><span>${o.title}</span></div></div>
    ${o.stars != null ? `<div class="big-stars">${[0, 1, 2].map(i => `<span class="${i < o.stars ? 'on' : ''}">★</span>`).join('')}</div>` : ''}
    ${o.sub ? `<p class="center">${o.sub}</p>` : ''}
    ${Object.values(o.rew || {}).some(v => v > 0) ? `<div class="rw-sep"><span>Récompenses</span></div><div class="it-grid">${rewTiles(o.rew)}</div>` : ''}
    ${o.extra || ''}
    <div class="vic-btns">${o.a ? `<button class="btn big" data-act="a">${o.a.label}</button>` : ''}${o.b ? `<button class="btn go big" data-act="b">${o.b.label}</button>` : ''}</div>
    <p class="desc center dim">Touche n'importe où pour quitter</p>`,
  { a: run(o.a && o.a.fn), b: run(o.b && o.b.fn) }, { static: true, vic: true, onClose: o.close || (o.a && o.a.fn) });
}

// fin d'un raid : même calcul qu'avant, nouvel écran
function endBattle() {
  if (Bt.over) return;
  Bt.over = true;
  const st = stars();
  sfx(st > 0 ? 'win' : 'lose');
  const dTroph = Bt.started ? (st > 0 ? 6 + st * 7 + Bt.L : -Math.min(S.trophies, 8)) : 0;
  const got = {};
  for (const r of ['cuivre', 'ether', 'vivres']) got[r] = gain(r, Bt.loot[r]);
  for (const u of Bt.units) if (u.k !== 'hero' && u.hp > 0) S.army[u.k]++;
  S.trophies += dTroph;
  if (st > 0) { stat('raidWins'); removeNode(Bt.node); }
  const xp = st * 2;
  if (xp) S.items.manuel = (S.items.manuel || 0) + xp;
  const codes = st ? st + Math.floor(Bt.L / 2) : 0; if (codes) S.items.code = (S.items.code || 0) + codes; Bt.codes = codes;
  save();
  const lost = ['cuivre', 'ether', 'vivres'].some(r => got[r] < Bt.loot[r]);
  setTimeout(() => rewardScreen({
    win: st > 0, title: st > 0 ? 'Victoire !' : Bt.started ? 'Défaite…' : 'Retraite', stars: st, sub: `${Bt.pct} % de destruction · Blasons ${dTroph >= 0 ? '+' : ''}${dTroph}`,
    rew: { ...got, manuel: xp, code: codes },
    extra: `${lost ? '<p class="desc center">Une partie du butin a été perdue : tes stockages sont pleins.</p>' : ''}<p class="desc center">Les troupes survivantes rentrent au quai.</p>`,
    a: { label: 'Retour à la base', fn: () => { Bt = null; setScene('home'); } },
    b: { label: 'Continuer', fn: () => { Bt = null; setScene('world'); } },
  }), 900);
}

// fin d'un duel de l'Extinction
function showExtResult() {
  const f = extFight; if (!f) return;
  const next = () => { const w = extFight && extFight.win; extFight = null; if (w) S.ext.stage++; save(); fitExtCam(); };
  rewardScreen({
    win: f.win, title: f.win ? 'Victoire !' : 'Défaite…',
    rew: f.win ? { ...f.rew, frag: 1 } : {},
    sub: f.win ? `Fragments d'Ashka : <b>${S.ext.shards} / ${EXT.need}</b>` : '',
    extra: (f.win && f.gear ? `<p class="center">Équipement trouvé : <b>${gearName(f.gear)}</b> (${RARITY[f.gear.r].name})</p>` : '')
      + (!f.win ? '<p class="desc center">Le mutant était trop fort. Monte le niveau de tes héros, équipe-les à la Forge (Cœur niv. 9) ou choisis un champion plus puissant.</p>' : '')
      + (f.unlock ? '<p class="center ok big-res">✨ Ashka Lamecendre rejoint tes héros !</p>' : ''),
    a: { label: 'Retour à la base', fn: () => { next(); setScene('home'); } },
    b: { label: f.win ? 'Combat suivant' : 'Réessayer', fn: next },
    close: next,
  });
}

/* ---------------- Carte du monde : file des marches et trajets fléchés ---------------- */
(() => {
  const hw = $('#hud-world'); if (!hw) return;
  const box = document.createElement('div'); box.id = 'w-marches'; hw.appendChild(box);
  box.addEventListener('click', e => {
    const el = e.target.closest('[data-m]'); if (!el) return;
    const [act, id] = el.dataset.m.split(':'), m = S.world.marches.find(x => x.id === +id);
    if (act === 'list') { box.classList.toggle('shut'); return; }
    if (act === 'add') return toast('Touche un gisement ou un mutant sur la carte pour envoyer une marche');
    if (!m) return;
    if (act === 'fast') {
      const rem = (m.t1 - now()) / 1000, c = Math.max(1, Math.ceil(gemCost(rem) / 2));
      if (S.res.perles < c) return toast(`Il faut ${c} perles d'orage`);
      S.res.perles -= c; const d = m.t1 - now(); m.t0 -= d; m.t1 -= d; save(); toast('Marche accélérée !');
    }
  });
})();
const _updWorldHud = updateWorldHud;
updateWorldHud = function () {
  _updWorldHud();
  const box = $('#w-marches'); if (!box) return;
  const ms = S.world.marches, mx = maxMarches();
  let h = `<div class="wm-head" data-m="list:0"><span class="arrow">▾</span> En marche <b>${ms.length}/${mx}</b></div>`;
  for (const m of ms) {
    const k = clamp((now() - m.t0) / Math.max(1, m.t1 - m.t0), 0, 1), rem = Math.max(0, (m.t1 - now()) / 1000);
    const st = m.state === 'back' ? 'Retour' : m.state === 'work' ? 'Récolte' : m.kind === 'beast' ? 'Attaque' : 'Aller';
    const hero = m.hero && HEROES[m.hero] ? `<img src="${heroPortraitURL(m.hero)}" alt="">` : '<i class="ico it-boussole"></i>';
    h += `<div class="wm"><div class="wm-av">${hero}</div><div class="wm-b"><small>${st} · X:${Math.round(m.to[0])} Y:${Math.round(m.to[1])}</small>
      <div class="wm-bar"><b style="width:${k * 100}%"></b><span>${fmtT(rem)}</span></div></div><button class="wm-fast" data-m="fast:${m.id}" title="Accélérer">»</button></div>`;
  }
  if (ms.length < mx) h += `<div class="wm-add" data-m="add:0">＋ Ajouter une marche</div>`;
  if (box.dataset.h !== h) { box.innerHTML = h; box.dataset.h = h; }
};
// trajets en chevrons et épingle de destination, dessinés par-dessus la carte 3D
const _renderWorld = renderWorld;
renderWorld = function (dt, t) {
  _renderWorld(dt, t);
  ctx.save(); ctx.translate(cam.x, cam.y); ctx.scale(cam.z, cam.z);
  for (const m of S.world.marches) {
    const [px, py] = marchPos(m), back = m.state === 'back';
    const [ax, ay] = [px * TS, py * TS], [bx, by] = back ? [HOME[0] * TS, HOME[1] * TS] : [m.to[0] * TS, m.to[1] * TS];
    const col = back ? '#7ef0a0' : m.kind === 'beast' ? '#ff7a5a' : '#ffd36a', L = Math.hypot(bx - ax, by - ay), ang = Math.atan2(by - ay, bx - ax);
    const step = 18, off = (t * 30) % step;
    ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let d = off; d < L - 6; d += step) {
      const x = ax + Math.cos(ang) * d, y = ay + Math.sin(ang) * d, a = 0.45 + 0.55 * Math.min(1, d / 40);
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.globalAlpha = a;
      ctx.strokeStyle = 'rgba(20,10,30,.55)'; ctx.lineWidth = 5.5; ctx.beginPath(); ctx.moveTo(-4, -5); ctx.lineTo(2, 0); ctx.lineTo(-4, 5); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-4, -5); ctx.lineTo(2, 0); ctx.lineTo(-4, 5); ctx.stroke(); ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (!back && m.state !== 'work') { // épingle de destination
      const y = by - 34 + Math.sin(t * 4) * 3;
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(bx, by, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = m.kind === 'beast' ? '#c83a2a' : '#3a9a5a'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(bx, y, 13, Math.PI * 0.8, Math.PI * 2.2); ctx.lineTo(bx, y + 24); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.font = '14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(m.kind === 'beast' ? '☠' : '⛏', bx, y); ctx.textBaseline = 'alphabetic';
    }
  }
  ctx.restore();
};

/* ---------------- Bataille : bandeau des puissances, cartes des héros et troupes, x2, pause ---------------- */
(() => {
  const ui = $('#battle-ui'); if (!ui) return;
  const vs = document.createElement('div'); vs.id = 'b-vs';
  vs.innerHTML = '<div class="vs-me"><div class="vs-av" id="vs-me-av"></div><div class="vs-p"><i>⚡</i><b id="vs-me-p"></b></div></div><div class="vs-mid"><b id="vs-time"></b><small id="vs-pct"></small></div><div class="vs-foe"><div class="vs-p"><b id="vs-foe-p"></b><i>⚡</i></div><div class="vs-av foe" id="vs-foe-av">☠</div></div>';
  ui.appendChild(vs);
  const acts = $('#b-actions');
  const x2 = document.createElement('button'); x2.id = 'b-x2'; x2.className = 'b-round gold'; x2.textContent = 'x2';
  const pz = document.createElement('button'); pz.id = 'b-pause'; pz.className = 'b-round blue'; pz.innerHTML = 'II';
  acts.prepend(x2); ui.appendChild(pz);
  x2.onclick = () => { if (!Bt) return; Bt.x2 = !Bt.x2; x2.classList.toggle('on', !!Bt.x2); };
  pz.onclick = () => { if (!Bt) return; Bt.paused = !Bt.paused; pz.innerHTML = Bt.paused ? '▶' : 'II'; pz.classList.toggle('on', !!Bt.paused); };
})();
const _battleStep = battleStep;
battleStep = function (dt) { if (Bt && Bt.paused && !Bt.over) return; _battleStep(Bt && Bt.x2 ? dt * 2 : dt); };
const foePower = () => Bt ? Math.round(Bt.b.reduce((a, b) => a + b.lvl * b.lvl * 15 + (b.type === 'coeur' ? b.lvl * 100 : 0) + (BUILD[b.type].def ? b.lvl * 40 : 0), 0)) : 0;
function renderTroopBar() {
  if (!Bt) return;
  let h = Object.keys(TROOPS).filter(k => S.army[k] > 0).map(k => {
    const T = TROOPS[k];
    return `<button class="troop tcard ${Bt.sel === k ? 'sel' : ''}" data-k="${k}" style="--tc:${T.color}"><span class="tc-art"><span class="dot" style="background:${T.color}"></span><em>${'★'.repeat(Math.min(T.tier || 1, 8))}</em></span><span class="tc-n">${S.army[k]}</span><span class="tc-name">${T.name}</span></button>`;
  }).join('');
  h += Bt.heroes.map(id => `<button class="troop tcard hero-t ${Bt.sel === 'hero:' + id ? 'sel' : ''}" data-k="hero:${id}" style="--tc:${RARITY[HEROES[id].r].color}"><img src="${heroPortraitURL(id)}" alt=""><span class="tc-n">${S.heroes[id].lvl}</span><span class="tc-hp"><i data-hp="${id}"></i></span></button>`).join('');
  h += Bt.units.filter(u => u.k === 'hero' && !Bt.heroes.includes(u.hid)).map(u => `<button class="troop tcard hero-t out ${u.hp <= 0 ? 'ko' : ''}" style="--tc:${RARITY[HEROES[u.hid].r].color}"><img src="${heroPortraitURL(u.hid)}" alt=""><span class="tc-n">${S.heroes[u.hid].lvl}</span><span class="tc-hp"><i data-hp="${u.hid}"></i></span></button>`).join('');
  $('#b-troops').innerHTML = h;
}
const _updBattleHud = updateBattleHud;
updateBattleHud = function () {
  _updBattleHud();
  if (!Bt) return;
  const lead = (S.squad || [])[0];
  const av = $('#vs-me-av'); if (av && lead && !av.dataset.id) { av.innerHTML = `<img src="${heroPortraitURL(lead)}" alt="">`; av.dataset.id = lead; }
  $('#vs-me-p').textContent = fmt(power()); $('#vs-foe-p').textContent = fmt(foePower());
  $('#vs-time').textContent = Bt.started ? fmtT(Math.max(0, Bt.time)) : 'Prêt'; $('#vs-pct').textContent = Bt.pct + ' %';
  for (const el of document.querySelectorAll('#b-troops [data-hp]')) {
    const u = Bt.units.find(x => x.k === 'hero' && x.hid === el.dataset.hp);
    el.style.width = (u ? Math.max(0, u.hp / u.max) * 100 : 100) + '%';
  }
  // un héros vient d'être déployé : sa carte passe dans la file des héros au combat
  const nOut = Bt.units.filter(u => u.k === 'hero').length;
  if (Bt._nOut !== nOut) { Bt._nOut = nOut; renderTroopBar(); }
};
