'use strict';
/* =========================================================
   L'ARCHIPEL DE LUMÉRITE — boucles de jeu quotidiennes
   · Expédition dans la Brume : étapes de combat + butin accumulé hors ligne
   · Calendrier des vents : récompense de connexion sur 7 jours
   · Colis de ravitaillement : un colis gratuit à intervalles croissants
   ========================================================= */

/* ---------------- Données ---------------- */
const EXPE = {
  idleMax: 12 * 3600,            // le butin s'accumule au maximum 12 h
  fastCost: 50, fastPerDay: 3,   // ravitaillement express : 2 h de butin pour 50 perles, 3 fois par jour
  req: st => Math.round(160 * Math.pow(1.2, st - 1)),           // puissance conseillée de l'étape
  rate: st => ({ cuivre: 120 + 45 * st, ether: 120 + 45 * st, vivres: 90 + 35 * st }), // butin par heure
  first: st => (st % 5 === 0 ? { perles: 60, boussole: 1, code: 2 } : st % 2 === 0 ? { perles: 20, manuel: 2, code: 1 } : { manuel: 1, cuivre: 300 * st, code: 1 }),
};
const EXPE_FOES = [
  { name: 'Pillards des nuées', col: '#c0392b' }, { name: 'Automates rouillés', col: '#8a8a9a' },
  { name: 'Essaim de méduses', col: '#ff8ad8' }, { name: 'Corsaires de la Brume', col: '#5a4a8a' },
  { name: 'Colosse de cumulus', col: '#7ad890' }, { name: 'Gardiens irradiés', col: '#b6e04a' },
];
const EXPE_ZONES = ['Brume basse', 'Récifs flottants', 'Mer de nuages', 'Couloir des orages', 'Cratère du Grand Éclair', 'Cieux pourpres'];
const LOGIN = [
  { cuivre: 1000 }, { vivres: 1500 }, { boussole: 1 }, { ether: 2000 }, { manuel: 5 }, { perles: 100 }, { boussole: 3, perles: 200 },
];
const SUPPLY_MIN = [2, 5, 10, 20, 30, 45, 60]; // minutes d'attente entre deux colis (la dernière se répète)

/* ---------------- État (migration des anciennes sauvegardes) ---------------- */
function initFeatures() {
  if (!S.expe) S.expe = { stage: 1, t: now(), fast: 0, fday: '' };
  if (!S.login) S.login = { n: 0, last: '' };
  if (!S.supply) S.supply = { i: 0, next: now() + SUPPLY_MIN[0] * 60000 };
}
const today = () => new Date().toDateString();

/* ---------------- Expédition ---------------- */
// puissance engagée : toutes les troupes à la maison + l'escouade de héros
function expePower() {
  let p = troopPower(S.army, null) + (shipLvl() ? SHIP.power(shipLvl()) : 0);
  for (const id of S.squad) if (S.heroes[id]) { const s = heroStats(id); p += Math.round(Math.sqrt(s.hp * s.atk) * 2 * (1 + rb('atk'))); }
  return p;
}
const zoneOf = st => EXPE_ZONES[Math.floor((st - 1) / 10) % EXPE_ZONES.length];
const foeOf = st => EXPE_FOES[(st * 7) % EXPE_FOES.length];
function expePending() {
  const sec = Math.min(EXPE.idleMax, (now() - S.expe.t) / 1000), cleared = Math.max(1, S.expe.stage - 1), r = EXPE.rate(cleared), out = {};
  for (const k in r) out[k] = Math.floor(r[k] * sec / 3600);
  return { sec, rew: out };
}
function expeChance() {
  const ratio = expePower() / EXPE.req(S.expe.stage);
  return clamp((ratio - 0.75) / 0.5, 0.03, 0.97);
}
let expeFight = null; // { st, win, t0 }
function openExpedition() {
  openModal(() => {
    const st = expeFight ? expeFight.st : S.expe.stage, foe = foeOf(st), req = EXPE.req(st), pw = expePower(), ch = expeChance();
    const pend = expePending(), full = pend.sec >= EXPE.idleMax;
    if (S.expe.fday !== today()) { S.expe.fday = today(); S.expe.fast = 0; }
    let h = `<div class="expe-banner"><div class="expe-zone">${zoneOf(st)}</div><h2>Expédition dans la Brume</h2><div class="expe-stage">Étape ${st}</div></div>`;
    if (expeFight) {
      const k = clamp((performance.now() - expeFight.t0) / 1800, 0, 1);
      const me = expeFight.win ? 1 - k * 0.45 : 1 - k * 0.95, them = expeFight.win ? 1 - k : 1 - k * 0.5;
      h += `<div class="expe-vs"><div class="side"><b>Ton escouade</b><div class="hpbar"><b style="width:${me * 100}%"></b></div></div>
        <div class="vs ${k < 1 ? 'shake' : ''}">⚔</div>
        <div class="side"><b style="color:${foe.col}">${foe.name}</b><div class="hpbar foe"><b style="width:${them * 100}%"></b></div></div></div>`;
      if (k >= 1) {
        h += expeFight.win ? `<p class="center big-res ok">Victoire !</p><p class="center">Récompense de première victoire : ${rewTxt(EXPE.first(expeFight.st))}</p>`
          : `<p class="center big-res bad">Défaite…</p><p class="center desc">Aucune troupe n'est perdue en expédition. Forme des troupes, améliore tes héros ou fais des recherches militaires, puis réessaie.</p>`;
        h += `<div class="actions center-row"><button class="btn go" data-act="expeDone">Continuer</button></div>`;
      }
      return h;
    }
    if (squadsOpen() > 1) h += `<div class="squad-bar">${[0, 1, 2, 3, 4].filter(i => i < squadsOpen()).map(i => `<button class="sqb ${S.sqActive === i ? 'on' : ''}" data-act="sqSet:${i}"><b>Escouade ${i + 1}</b><span>${S.squads[i].map(id => HEROES[id].name.split(' ')[0]).join(', ') || 'vide'}</span></button>`).join('')}</div>`;
    h += `<div class="expe-vs"><div class="side"><b>Ta puissance</b><span class="pw big">⚔ ${fmt(pw)}</span><small class="dim">troupes à la maison + escouade de héros</small></div>
      <div class="vs">VS</div>
      <div class="side"><b style="color:${foe.col}">${foe.name}</b><span class="pw big">⚔ ${fmt(req)}</span><small class="dim">puissance conseillée</small></div></div>`;
    h += `<p class="center">Chances de victoire : <b class="${ch > 0.6 ? 'ok' : ch > 0.3 ? 'warn' : 'bad'}">${Math.round(ch * 100)} %</b></p>`;
    h += `<p class="center desc">Première victoire : ${rewTxt(EXPE.first(st))}</p>`;
    h += `<div class="actions center-row"><button class="btn warn big" data-act="expeFight">⚔ Combattre</button></div>`;
    // butin accumulé
    const r = EXPE.rate(Math.max(1, st - 1));
    h += `<h3>Butin d'expédition ${full ? '<span class="warn">(plein !)</span>' : ''}</h3>
      <p class="desc">Tes éclaireurs ramènent du butin en continu, même quand tu n'es pas là (12 h maximum). Plus tu avances, plus il est gros.<br>
      Par heure : ${rewTxt(r)}</p>
      <div class="progress"><b style="width:${pend.sec / EXPE.idleMax * 100}%"></b></div>
      <div class="actions"><span class="why">${fmtT(pend.sec)} accumulées · ${rewTxt(pend.rew)}</span></div>
      <div class="actions"><button class="btn go" data-act="expeClaim" ${pend.sec < 60 ? 'disabled' : ''}>Récupérer le butin</button>
      <button class="btn gem" data-act="expeFast" ${S.expe.fast >= EXPE.fastPerDay || S.res.perles < EXPE.fastCost ? 'disabled' : ''}>Ravitaillement express : 2 h de butin · ${EXPE.fastCost} perles (${EXPE.fastPerDay - S.expe.fast}/${EXPE.fastPerDay})</button></div>`;
    return h;
  }, {
    expeFight: () => {
      if (expeFight) return;
      const st = S.expe.stage, win = Math.random() < expeChance();
      expeFight = { st, win, t0: performance.now() };
      if (win) { S.expe.stage++; giveRew(EXPE.first(st)); stat('expe'); }
      setTimeout(() => sfx(win ? 'win' : 'lose'), 1800); sfx('shoot');
      save();
    },
    expeDone: () => { expeFight = null; },
    sqSet: i => setActiveSquad(+i),
    expeClaim: () => {
      const p = expePending(); if (p.sec < 60) return;
      giveRew(p.rew); S.expe.t = now(); sfx('coin'); toast('Butin récupéré !'); save();
    },
    expeFast: () => {
      if (S.expe.fast >= EXPE.fastPerDay || S.res.perles < EXPE.fastCost) return;
      S.res.perles -= EXPE.fastCost; S.expe.fast++;
      const r = EXPE.rate(Math.max(1, S.expe.stage - 1)), out = {};
      for (const k in r) out[k] = r[k] * 2;
      giveRew(out); toast('Ravitaillement express livré !'); save();
    },
  });
}
// pendant le combat, la fenêtre se redessine en continu pour animer les barres
setInterval(() => { if (expeFight && modalRender) refreshModal(true); }, 60);

/* ---------------- Calendrier des vents ---------------- */
const loginReady = () => S.login.last !== today();
function openLogin() {
  openModal(() => {
    const ready = loginReady(), cur = S.login.n % 7;
    let h = `<h2>Calendrier des vents</h2><p class="desc">Reviens chaque jour pour récupérer une récompense. Le 7e jour est le plus généreux !</p><div class="cal">`;
    LOGIN.forEach((r, i) => {
      const isToday = i === cur && ready;
      h += `<div class="cal-day ${isToday ? 'today' : ''} ${i < cur ? 'done' : ''} ${i === 6 ? 'big' : ''}"><b>Jour ${i + 1}</b><div class="cal-rew">${rewTxt(r)}</div>${i < cur ? '<span class="ok">✔</span>' : ''}</div>`;
    });
    h += '</div>';
    h += ready ? `<div class="actions center-row"><button class="btn go big" data-act="loginClaim">Récupérer le jour ${cur + 1}</button></div>`
      : '<p class="center desc">Récompense du jour récupérée. Reviens demain, capitaine !</p>';
    return h;
  }, {
    loginClaim: () => {
      if (!loginReady()) return;
      giveRew(LOGIN[S.login.n % 7]); sfx('done'); addVip(20); S.login.n++; S.login.last = today();
      if (S.login.n % 7 === 0) S.login.n = 0; // nouveau cycle après le 7e jour
      toast('Récompense du jour récupérée !'); save(); closeModal();
    },
  });
}

/* ---------------- Colis de ravitaillement ---------------- */
const supplyReady = () => now() >= S.supply.next;
function supplyReward() {
  const c = Math.max(1, coreLvl()), pick3 = ['cuivre', 'ether', 'vivres'][Math.floor(Math.random() * 3)];
  const rew = { [pick3]: 250 * c + Math.floor(Math.random() * 150 * c) };
  if (Math.random() < 0.15) rew.perles = 10;
  if (Math.random() < 0.1) rew.manuel = 1;
  return rew;
}
function claimSupply() {
  if (!supplyReady()) { toast(`Prochain colis dans ${fmtT((S.supply.next - now()) / 1000)}`); return; }
  const rew = supplyReward(); giveRew(rew); sfx('coin');
  S.supply.i++; S.supply.next = now() + SUPPLY_MIN[Math.min(S.supply.i, SUPPLY_MIN.length - 1)] * 60000;
  toast('Colis récupéré : ' + Object.entries(rew).map(([k, v]) => `${fmt(v)} ${(RES[k] || ITEMS[k]).name}`).join(', '), 2600);
  addFx({ type: 'spark', x: 12, y: 12 }); save();
}

/* ---------------- Fin du jeu : l'Archipel est sauvé ---------------- */
function checkVictory() {
  if (S.won || coreLvl() < CORE_MAX || !(S.stats.titans >= 1)) return;
  S.won = true; save();
  if (typeof sfx === 'function') sfx('win');
  openModal(() => `<div class="victory"><div class="v-face">${NPC_SVG}</div>
    <h2>L'Archipel de Lumérite est sauvé !</h2>
    <p>Capitaine… tu l'as fait. Ton Cœur brille si fort que son Champ protège désormais tout l'archipel, et le Titan du Grand Éclair est tombé.</p>
    <p>Les colons dansent sur les ponts, les dirigeables s'envolent vers de nouvelles îles. Les archives des vents raconteront ton histoire pendant des siècles.</p>
    <p class="desc">Merci d'avoir joué ! Tu peux continuer : le Titan revient régulièrement, l'expédition continue sans fin et ton île peut encore grandir en puissance.</p>
    <div class="actions center-row"><button class="btn go big" data-act="vClose">Continuer l'aventure</button></div></div>`, { vClose: () => closeModal() }, { static: true });
}

/* ---------------- Interface : colonne d'événements à droite ---------------- */
function buildFeatHud() {
  const d = document.createElement('div'); d.id = 'hud-right';
  d.innerHTML = `
    <button class="ev-btn" id="ev-evt"><i class="ev-ico evt-ico"></i><span id="ev-evt-t">Événement</span><em class="dot hidden"></em></button>
    <button class="ev-btn" id="ev-login"><i class="ev-ico cal-ico"></i><span>Calendrier</span><em class="dot hidden"></em></button>
    <button class="ev-btn" id="ev-supply"><i class="ev-ico box-ico"></i><span id="ev-supply-t">Colis</span><em class="dot hidden"></em></button>
    <button class="ev-btn" id="ev-expe"><i class="ev-ico expe-ico"></i><span id="ev-expe-t">Expédition</span><em class="dot hidden"></em></button>
    <button class="ev-btn" id="ev-ext"><i class="ev-ico ext-ico"></i><span>Extinction</span><em class="dot hidden"></em></button>`;
  document.body.appendChild(d);
  $('#ev-login').onclick = openLogin;
  $('#ev-evt').onclick = () => openEvent();
  $('#ev-supply').onclick = claimSupply;
  $('#ev-expe').onclick = openExpedition;
  $('#ev-ext').onclick = () => openExtinction();
}
function updateFeatHud() {
  const el = $('#hud-right'); if (!el) return;
  el.classList.toggle('hidden', scene !== 'home');
  $('#ev-login .dot').classList.toggle('hidden', !loginReady());
  if (typeof curEvt === 'function') { evtSync(); const E = curEvt(); $('#ev-evt .evt-ico').textContent = E.ico; $('#ev-evt-t').textContent = fmtT(((evtIndex() + 1) * EVT_PERIOD - now()) / 1000); $('#ev-evt .dot').classList.toggle('hidden', !E.goal.some((g2, i) => S.evt.pts >= g2 && !S.evt.claimed.includes(i))); }
  const vb = $('#vip-btn'); if (vb && S.vip) vb.textContent = 'VIP ' + vipLvl();
  const sr = supplyReady();
  $('#ev-supply').classList.toggle('ready', sr);
  $('#ev-supply-t').textContent = sr ? 'Colis prêt !' : fmtT((S.supply.next - now()) / 1000);
  $('#ev-supply .dot').classList.toggle('hidden', !sr);
  const p = expePending();
  $('#ev-expe-t').textContent = `Étape ${S.expe.stage}`;
  $('#ev-expe .dot').classList.toggle('hidden', p.sec < EXPE.idleMax * 0.5);
  if (S.ext) $('#ev-ext .dot').classList.toggle('hidden', !Object.keys(S.heroes).some(id => heroPower(id) >= extNeed(S.ext.stage)));
}
initFeatures();
buildFeatHud();
{ const base = updateHud; updateHud = function () { base(); updateFeatHud(); if (scene === 'home') checkVictory(); }; }
