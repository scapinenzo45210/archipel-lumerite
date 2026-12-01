'use strict';
/* =========================================================
   L'ARCHIPEL DE LUMÉRITE — panneaux : bâtiments, colons, Champ de Lumérite, héros,
   recherche, quêtes, armée
   ========================================================= */

/* ---------------- Bâtiment ---------------- */
function openBuilding(b) {
  selected = b;
  openModal(() => {
    const d = BUILD[b.type], l = Math.max(1, b.lvl), nl = b.lvl + 1, canNext = nl <= d.max;
    const nx = f => canNext && !b.upg ? f(nl) : null;
    let st = statBox('Points de vie', fmt(d.hp(l)), nx(l2 => fmt(d.hp(l2))));
    if (d.prod) {
      st += statBox('Production max', fmt(d.rate(l)) + '/h', nx(l2 => fmt(d.rate(l2)) + '/h'));
      st += statBox('Production actuelle', fmt(prodRate(b)) + '/h');
      st += statBox('Réserve interne', `${fmt(b.store || 0)} / ${fmt(d.store(l))}`);
    }
    if (d.capRes) st += statBox(`Capacité ${RES[d.capRes].name.toLowerCase()}`, fmt(d.cap(l)), nx(l2 => fmt(d.cap(l2))));
    if (b.type === 'coeur') {
      st += statBox('Capacité (chaque ressource)', fmt(d.cap(l)), nx(l2 => fmt(d.cap(l2))));
      st += statBox('Puissance du Champ', l * SURV.fieldPerCore, nx(l2 => l2 * SURV.fieldPerCore));
    }
    if (b.type === 'cantine') {
      st += statBox('Places assises', d.seats(l), nx(l2 => d.seats(l2)));
      st += statBox('Repas par cuisinier', d.perCook(l) + ' colons', nx(l2 => d.perCook(l2) + ' colons'));
      st += statBox('Colons nourris (toutes cantines)', `${fedCount()} / ${S.pop.n}`);
    }
    if (d.housing) st += statBox('Logements', d.housing(l), nx(l2 => d.housing(l2)));
    if (d.heal) st += statBox('Soins', d.heal(l) + ' colon/min', nx(l2 => d.heal(l2) + ' colon/min'));
    if (b.type === 'phare') st += statBox('Niveau max des héros', 10 * l, nx(l2 => 10 * l2));
    if (d.def) {
      st += statBox('Dégâts / tir', d.def.dmg(l), nx(l2 => d.def.dmg(l2)));
      st += statBox('Portée', d.def.range + ' cases');
      st += statBox('Cibles', d.def.air ? 'Sol & air' : 'Sol uniquement');
    }
    if (b.type === 'quai') st += statBox("Capacité d'armée", d.army(l), nx(l2 => d.army(l2)));
    if (b.type === 'caserne') st += statBox("Bonus de l'escouade", `+${3 * l} % PV et dégâts`, nx(l2 => `+${3 * l2} %`));
    if (b.type === 'atelier') {
      const un = Object.values(TROOPS).filter(t => t.atelier <= l && t.tier < 8).reduce((m, t) => ((m[t.base] = !m[t.base] || m[t.base].tier < t.tier ? t : m[t.base]), m), {}), unTxt = Object.values(un).map(t => t.name).join(', ');
      const nt = Object.values(TROOPS).find(t => t.atelier === nl && t.tier < 8);
      st += statBox('Meilleures unités', unTxt, nt && !b.upg ? '+ ' + nt.name : null);
    }
    let h = `<h2>${d.name} <small class="dim">niv. ${b.lvl}</small></h2><p class="desc">${d.desc}</p><div class="stats">${st}</div>`;
    if (d.workers && b.lvl >= 1) h += workersPanel(b);
    if (b.type === 'caserne') h += squadPanel(casernes().indexOf(b), b);
    if (b.type === 'forge') h += forgePanel(b);
    if (b.type === 'chantier') h += chantierPanel(b);
    h += '<div class="actions">';
    if (b.upg) {
      const rem = (b.upg.end - now()) / 1000, k = (now() - b.upg.start) / (b.upg.end - b.upg.start);
      h = h.replace('<div class="actions">', `<p>${b.lvl === 0 ? 'Construction' : 'Amélioration vers niv. ' + b.upg.to} — reste ${fmtT(rem)}</p><div class="progress"><b style="width:${k * 100}%"></b></div><div class="actions">`);
      h += `<button class="btn ${gemCost(rem) ? 'gem' : 'go'}" data-act="finish">${finishLabel(rem)}</button>`;
    } else if (canNext && d.res !== 'perles') {
      const cost = costOf(b.type, nl), tm = timeOf(b.type, nl);
      let why = '';
      if (b.type !== 'coeur' && nl > coreLvl()) why = `Requiert Cœur niv. ${nl}`;
      else if (S.res[d.res] < cost) why = `Pas assez de ${RES[d.res].name.toLowerCase()}`;
      else if (tm > 0 && buildersBusy() >= buildersTotal()) why = 'Aucun bâtisseur libre';
      h += `<button class="btn go" data-act="upgrade" ${why ? 'disabled' : ''}>Améliorer → niv. ${nl}<br><small>${resIco(d.res)} ${fmt(cost)} · ${tm ? fmtT(tm) : 'instantané'}</small></button>`;
      if (why) h += `<span class="desc why">${why}</span>`;
    } else if (!canNext) h += '<span class="desc why">Niveau maximum atteint</span>';
    if (d.prod && b.lvl >= 1) h += `<button class="btn" data-act="collect">Récolter ${fmt(b.store || 0)}</button>`;
    if (b.type === 'coeur') h += `<button class="btn" data-act="field">Champ de Lumérite</button>`;
    if (b.type === 'atelier' && b.lvl >= 1) h += `<button class="btn" data-act="army">Former des troupes</button>`;
    if (b.type === 'academie' && b.lvl >= 1) h += `<button class="btn" data-act="research">Recherches</button>`;
    if (b.type === 'phare' && b.lvl >= 1) h += `<button class="btn" data-act="recruit">Recruter des héros</button>`;
    if ((b.type === 'cabane' || b.type === 'infirmerie') && b.lvl >= 1) h += `<button class="btn" data-act="pop">Colons</button>`;
    h += `<button class="btn" data-act="move">Déplacer</button></div>`;
    return h;
  }, {
    finish: () => finishNow(b),
    upgrade: () => {
      const d = BUILD[b.type], nl = b.lvl + 1, cost = costOf(b.type, nl), tm = timeOf(b.type, nl);
      S.res[d.res] -= cost;
      if (tm === 0) { b.lvl = nl; addFx({ type: 'spark', x: b.x + d.size / 2, y: b.y + d.size / 2 }); }
      else b.upg = { to: nl, start: now(), end: now() + tm * 1000 };
      save();
    },
    wm: () => { manualW(b); if (b.w > 0) b.w--; },
    wp: () => { manualW(b); if (b.w < slots(b) && healthy() > assigned()) b.w++; },
    wfill: () => { manualW(b); while (b.w < slots(b) && healthy() > assigned()) b.w++; },
    wempty: () => { manualW(b); b.w = 0; },
    acook: () => { S.pop.autoCook = S.pop.autoCook === false; fixWorkers(); },
    collect: () => collect(b),
    field: () => openField(),
    army: () => openArmy(),
    research: () => openResearch(),
    recruit: () => openHeroes('recruit'),
    pop: () => openPopulation(),
    move: () => startPlacing(b.type, b),
    sqAdd: id => { const i = casernes().indexOf(b); if (squadOf(id) >= 0 || S.squads[i].length >= 3) return; S.squads[i].push(id); save(); },
    sqDel: id => { const i = casernes().indexOf(b); S.squads[i] = S.squads[i].filter(x => x !== id); linkSquad(); save(); },
    sqAct: () => setActiveSquad(casernes().indexOf(b)),
    ...forgeActs(b),
    ...shipActs(),
  });
}
// postes de travail d'un bâtiment : une silhouette par poste, villageois affectés en vert
function workersPanel(b) {
  const free = healthy() - assigned(), cant = b.type === 'cantine', n = slots(b);
  let fig = ''; for (let i = 0; i < n; i++) fig += `<i class="vf ${i < b.w ? 'on' : ''}${cant ? ' cook' : ''}"></i>`;
  const what = cant ? `Chaque cuisinier nourrit ${BUILD.cantine.perCook(b.lvl)} colons.` : BUILD[b.type].prod ? `Production à ${Math.round(b.w / n * 100)} % (${fmt(prodRate(b))}/h).` : '';
  return `<h3>${cant ? 'Cuisiniers aux fourneaux' : 'Villageois au travail'}</h3><div class="workers wk">
    <div class="wk-t"><b>${b.w} / ${n}</b> <small>· villageois libres : <b class="${free > 0 ? 'ok' : 'warn'}">${free}</b> · ${what}</small><div class="vfs">${fig}</div></div>
    <div class="wk-b"><button class="btn sm" data-act="wm" ${b.w <= 0 ? 'disabled' : ''}>−</button>
    <button class="btn sm go" data-act="wp" ${b.w >= n || free <= 0 ? 'disabled' : ''}>+</button>
    <button class="btn sm go" data-act="wfill" ${b.w >= n || free <= 0 ? 'disabled' : ''}>Remplir</button>
    <button class="btn sm" data-act="wempty" ${b.w <= 0 ? 'disabled' : ''}>Vider</button></div></div>
    ${cant ? `<label class="toggle"><input type="checkbox" data-act="acook" ${S.pop.autoCook !== false ? 'checked' : ''}> Cuisiniers automatiques : toujours assez de cuisiniers pour que chaque colon mange</label>
      <p class="desc">Repas servis : <b class="${fedCount() < S.pop.n ? 'bad' : 'ok'}">${fedCount()} / ${S.pop.n}</b> colons${seats() < S.pop.n ? ' · <span class="warn">pas assez de places : améliore la cantine ou construis-en une autre</span>' : ''}${S.res.vivres <= 0 ? ' · <span class="bad">plus de vivres !</span>' : ''}</p>`
      : S.pop.auto ? '' : '<p class="desc">Affectation manuelle (réactivable dans le menu Colons).</p>'}`;
}
const manualW = b => { if (b.type === 'cantine') S.pop.autoCook = false; else S.pop.auto = false; };
// escouade d'une caserne : 3 emplacements, héros disponibles, escouade active
function squadPanel(i, b) {
  if (i < 0 || i >= squadsOpen() && b.lvl >= 1) return '<p class="desc">Cette caserne est en surplus : toutes les escouades disponibles sont déjà ouvertes.</p>';
  if (b.lvl < 1) return `<p class="desc">Escouade n°${i + 1} : disponible une fois la caserne construite.</p>`;
  const sq = S.squads[i], act = S.sqActive === i;
  let h = `<h3>Escouade n°${i + 1} ${act ? '<span class="ok">· active</span>' : ''}</h3><div class="squad-slots">`;
  for (let k = 0; k < 3; k++) {
    const id = sq[k];
    h += id ? `<div class="slot full" style="border-color:${RARITY[HEROES[id].r].color}">${heroAvatar(id, 64)}<b>${HEROES[id].name.split(' ')[0]}</b><small>Niv. ${S.heroes[id].lvl} · ⚡ ${heroPower(id)}</small><button class="btn sm" data-act="sqDel:${id}">Retirer</button></div>`
      : '<div class="slot empty"><span>+</span><small>Emplacement libre</small></div>';
  }
  h += '</div>';
  const free = Object.keys(S.heroes).filter(id => squadOf(id) < 0);
  if (sq.length < 3 && free.length) h += `<p class="desc">Héros disponibles :</p><div class="pulls">${free.map(id => `<div class="pull pick" data-act="sqAdd:${id}" style="border-color:${RARITY[HEROES[id].r].color}">${heroAvatar(id, 46)}<b>${HEROES[id].name.split(' ')[0]}</b><small>⚡ ${heroPower(id)}</small></div>`).join('')}</div>`;
  else if (sq.length < 3) h += '<p class="desc">Tous tes héros sont déjà dans une escouade. Recrute-en au Phare des héros !</p>';
  if (!act) h += '<div class="actions"><button class="btn go" data-act="sqAct">Rendre cette escouade active</button></div>';
  else h += "<p class=\"desc\">L'escouade active part en raid et en expédition, et ses talents renforcent toute ton armée.</p>";
  return h;
}
function finishNow(b) {
  const c = gemCost((b.upg.end - now()) / 1000);
  if (S.res.perles < c) return toast("Pas assez de perles d'orage");
  S.res.perles -= c; b.upg.end = now(); advance(); save();
}

/* ---------------- Boutique ---------------- */
function openShop() {
  openModal(() => {
    const cl = coreLvl();
    let h = `<h2>Construire</h2><p class="desc">Bâtisseurs libres : ${buildersTotal() - buildersBusy()} / ${buildersTotal()}</p><div class="cards">`;
    for (const type of SHOP_ORDER) {
      const d = BUILD[type], n = countOf(type), lim = limitOf(type);
      const nextLvl = LIMITS[type].findIndex(v => v > lim);
      const cost = costOf(type, 1), tm = timeOf(type, 1), full = n >= lim;
      const th = GL.ok && GL.buildThumb ? GL.buildThumb(type) : null;
      const isNew = (type === 'caserne' || type === 'cantine') && !countOf(type) && lim > 0;
      h += `<div class="card bld ${isNew ? 'new' : ''}"><div class="sw sw3d" style="background:radial-gradient(circle at 50% 60%, ${d.top}55, #1a1230 75%)">${th ? `<img src="${th}" alt="">` : ''}${isNew ? '<em class="newtag">À construire !</em>' : ''}<i class="cnt">${n}/${lim}</i></div>
        <span class="t">${d.name}</span><span class="dim">${d.desc}</span><span>${n} / ${lim}</span>
        <span>${resIco(d.res)} ${fmt(cost)} · ${tm ? fmtT(tm) : 'instantané'}</span>
        ${full ? `<span class="lock">${lim === 0 ? '🔒 Se débloque au Cœur niv. ' + (nextLvl + 1) : nextLvl >= 0 ? `Limite atteinte (${n}/${lim}) · un de plus au Cœur niv. ${nextLvl + 1}` : 'Maximum atteint'}</span>` : S.res[d.res] < cost ? `<span class="lock">Pas assez de ${RES[d.res].name.toLowerCase()}</span>` : ''}
        <button class="btn go" data-act="buy:${type}" ${full || S.res[d.res] < cost ? 'disabled' : ''}>Placer</button></div>`;
    }
    return h + '</div>';
  }, { buy: type => startPlacing(type) });
}

/* ---------------- Colons ---------------- */
function openPopulation() {
  openModal(() => {
    const fp = totalProd('vivres'), fc = foodCons(), net = fp - fc;
    const mt = moraleTarget();
    const reasons = [];
    if (!fieldOK()) reasons.push('Champ trop faible contre les radiations (−35)');
    if (S.pop.sick > S.pop.n * 0.3) reasons.push('trop de malades (−10)');
    if (unhoused()) reasons.push(`${unhoused()} colon${unhoused() > 1 ? 's' : ''} sans lit pour dormir (−${sleepPen()})`);
    if (fedRatio() < 1) reasons.push(`${S.pop.n - fedCount()} colon${S.pop.n - fedCount() > 1 ? 's' : ''} sans repas à la cantine (−${hungerPen()})`);
    let h = `<h2>Colons</h2><p class="desc">Tes colons travaillent dans les foreuses, puits et serres, et aux fourneaux de la cantine. Ils ne mangent qu'à la cantine et dorment dans les cabanes (un lit chacun). Ils mangent des vivres et sont irradiés si le Champ de Lumérite ne les protège pas des radiations.</p>
      <div class="stats">
      ${statBox('Colons', `${S.pop.n} / ${housing()} lits`, unhoused() ? `${unhoused()} sans lit` : null)}
      ${statBox('En bonne santé', healthy())}
      ${statBox('Malades', S.pop.sick, S.pop.sick ? `soins : ${healRate().toFixed(1)}/min` : null)}
      ${statBox('Travailleurs', `${assigned()} (${healthy() - assigned()} libres)`)}
      ${statBox('Moral', Math.round(S.pop.morale) + ' %', `tend vers ${mt} %`)}
      ${statBox('Vivres', `${net >= 0 ? '+' : ''}${fmt(net)}/h`, `prod. ${fmt(fp)} · conso. ${fmt(fc)}`)}
      ${statBox('Repas à la cantine', `${fedCount()} / ${S.pop.n} colons`, cantines().length ? `${cooks()} cuisinier${cooks() > 1 ? 's' : ''} · ${seats()} places` : 'construis une Cantine')}
      </div>`;
    h += `<p class="desc">${reasons.length ? 'Le moral baisse : ' + reasons.join(', ') + '.' : 'Tout va bien : les colons sont nourris et protégés.'}
      ${S.pop.morale >= 60 && S.pop.n < housing() ? ' De nouveaux colons arrivent régulièrement.' : S.pop.n >= housing() ? ' Construis des cabanes pour accueillir plus de colons.' : ' Il faut 60 % de moral pour attirer de nouveaux colons.'}
      ${S.pop.morale < 20 ? ' <span class="bad">Des colons quittent l\'île !</span>' : ''} La production est multipliée par ${moraleMult().toFixed(2)} selon le moral.</p>`;
    h += `<label class="toggle"><input type="checkbox" data-act="auto" ${S.pop.auto ? 'checked' : ''}> Affectation automatique des colons libres</label><h3>Postes de travail</h3><div class="rows">`;
    for (const b of producers()) {
      const d = BUILD[b.type];
      h += `<div class="row"><span>${d.prod ? resIco(d.prod) : '🍲'} ${d.name} niv. ${b.lvl}</span><span class="dim">${d.prod ? fmt(prodRate(b)) + '/h' : (b.w || 0) * d.perCook(b.lvl) + ' repas'}</span>
        <span><button class="btn sm" data-act="wm:${b.id}" ${b.w <= 0 ? 'disabled' : ''}>−</button> <b>${b.w}/${slots(b)}</b>
        <button class="btn sm" data-act="wp:${b.id}" ${b.w >= slots(b) || healthy() - assigned() <= 0 ? 'disabled' : ''}>+</button></span></div>`;
    }
    return h + '</div>';
  }, {
    auto: () => { S.pop.auto = !S.pop.auto; fixWorkers(); },
    wm: id => { const b = S.b.find(x => x.id === +id); S.pop.auto = false; if (b.w > 0) b.w--; },
    wp: id => { const b = S.b.find(x => x.id === +id); S.pop.auto = false; if (b.w < slots(b) && healthy() > assigned()) b.w++; },
  });
}

/* ---------------- Champ de Lumérite ---------------- */
function openField() {
  openModal(() => {
    const fs = fieldStrength(), br = radiation(), ok = fieldOK();
    const st = S.storm, tl = ((st.on ? st.end : st.next) - now()) / 1000;
    const stormBr = coreLvl() * SURV.fieldPerCore * SURV.stormFactor;
    const base = coreLvl() * SURV.fieldPerCore * (1 + rb('champ'));
    return `<h2>Champ de Lumérite</h2>
      <p class="desc">Le cristal de Lumérite du Cœur absorbe les radiations laissées par le Grand Éclair. Si le Champ est plus faible que les radiations, tes colons sont irradiés et le moral chute. Il est alimenté en éther en continu.</p>
      <div class="meter"><div class="mf" style="width:${Math.min(100, fs / Math.max(fs, br, stormBr) * 100)}%"></div><div class="mk" style="left:${Math.min(100, br / Math.max(fs, br, stormBr) * 100)}%"></div></div>
      <div class="stats">
      ${statBox('Puissance du Champ', Math.round(fs))}
      ${statBox('Radiations ☢', Math.round(br), st.on ? 'vague en cours !' : `pendant une vague : ${Math.round(stormBr)}`)}
      ${statBox('Protection', ok ? '<span class="ok">Suffisante</span>' : '<span class="bad">Insuffisante</span>')}
      ${statBox('Consommation', fmt(fieldCons()) + ' Lumérite/h', S.res.ether > 0 ? `réserve : ${fmtT(S.res.ether / fieldCons() * 3600)}` : 'plus de Lumérite !')}
      ${statBox(st.on ? 'Fin de la vague' : 'Prochaine vague', fmtT(tl))}
      ${statBox('En surcharge', Math.round(base * 1.5), base * 1.5 >= stormBr ? 'résiste aux vagues' : 'trop faible : fais des recherches')}
      </div>
      <div class="actions">
      </div>
      <h3>Mode de gestion</h3>
      <div class="tabs">
        <button class="tab ${S.field.auto ? 'on' : ''}" data-act="mode:auto">Automatique</button>
        <button class="tab ${S.field.auto ? '' : 'on'}" data-act="mode:manuel">Manuel</button>
      </div>
      <p class="desc">${S.field.auto
        ? 'Automatique : le Champ reste allumé et passe tout seul en surcharge pendant les vagues de radiations, même quand tu n\'es pas connecté.'
        : 'Manuel : c\'est toi qui allumes, éteins et surcharges le Champ. Tu économises de la Lumérite, mais gare aux vagues quand tu n\'es pas là !'}</p>
      <div class="actions">
        <button class="btn ${S.field.on ? 'warn' : 'go'}" data-act="on" ${S.field.auto ? 'disabled' : ''}>${S.field.on ? 'Éteindre le Champ' : 'Allumer le Champ'}</button>
        <button class="btn ${S.field.over ? '' : 'gem'}" data-act="over" ${S.field.auto ? 'disabled' : ''}>${S.field.over ? 'Arrêter la surcharge' : 'Surcharge (×1,5 puissance, ×2 conso.)'}</button>
      </div>`;
  }, {
    on: () => { S.field.on = !S.field.on; save(); },
    over: () => { S.field.over = !S.field.over; save(); },
    mode: m => { S.field.auto = m === 'auto'; if (S.field.auto) { S.field.on = true; S.field.over = S.storm.on; } save(); },
  });
}

/* ---------------- Naufragés ---------------- */
function openRefugees() {
  if (!S.ev.offer) return;
  openModal(() => {
    const o = S.ev.offer; if (!o) return '<p>Le radeau a dérivé au loin…</p>';
    const room = housing() - S.pop.n;
    return `<h2>Naufragés en vue !</h2><p class="desc">Un radeau de fortune transporte ${o.n} survivants épuisés. Ils demandent à rejoindre ton île.</p>
      <div class="stats">${statBox('Survivants', o.n)}${statBox('Logements libres', Math.max(0, room))}${statBox('Vivres en plus', '+' + fmt(o.n * SURV.foodPerColon) + '/h')}</div>
      ${room < o.n ? '<p class="desc bad">Pas assez de logements : le surpeuplement fera baisser le moral.</p>' : ''}
      <div class="actions"><button class="btn go" data-act="yes">Les accueillir</button><button class="btn" data-act="no">Refuser</button></div>`;
  }, {
    yes: () => { S.pop.n += S.ev.offer.n; toast(`${S.ev.offer.n} colons ont rejoint ton île !`); S.ev.offer = null; closeModal(); save(); return 'keep'; },
    no: () => { S.ev.offer = null; closeModal(); return 'keep'; },
  });
}

/* ---------------- Armée ---------------- */
function openArmy() {
  openModal(() => {
    const cap = armyCap(), used = armyUsed(), q = queueUsed(), al = atelierLvl(), mt = marchingTroops();
    let h = `<h2>Armée</h2><p class="desc">Places : ${used} occupées + ${q} en formation / ${cap}</p>`;
    h += '<h3>Troupes à la maison</h3><div class="queue">';
    h += Object.keys(TROOPS).filter(k => S.army[k] > 0).map(k => `<span class="q static">${TROOPS[k].name} ×${S.army[k]}</span>`).join('') || '<span class="desc">Aucune troupe.</span>';
    h += '</div>';
    if (Object.keys(mt).length) h += '<h3>En marche</h3><div class="queue">' + Object.keys(mt).map(k => `<span class="q static">${TROOPS[k].name} ×${mt[k]}</span>`).join('') + '</div>';
    if (S.queue.length) {
      h += `<h3>En formation (touche pour annuler)</h3><div class="queue">`;
      h += S.queue.map((k, i) => `<span class="q" data-act="cancel:${i}">${TROOPS[k].name}${i === 0 ? ' — ' + fmtT((S.trainEnd - now()) / 1000) : ''}</span>`).join('');
      h += '</div>';
    }
    const atk = rb('atk') + heroBonus('atk'), hp = rb('hp') + heroBonus('hp');
    if (S.conv && S.conv.length) h += '<h3>Conversions en cours</h3><div class="queue">' + S.conv.map(c => `<span class="q static">${c.n} × ${TROOPS[c.from].name} → ${TROOPS[c.to].name} — ${fmtT((c.end - now()) / 1000)}</span>`).join('') + '</div>';
    h += `<h3>Former</h3><p class="desc">Bonus actifs (recherche + escouade) : dégâts +${Math.round(atk * 100)} %, PV +${Math.round(hp * 100)} %. Chaque classe a 8 rangs : les rangs 1 à 7 se débloquent avec l'Atelier de guerre, le rang 8 avec la recherche « Doctrine d'Éclat ».</p>`;
    for (const base of [...Object.keys(TROOP_CLASSES), 'brulot']) {
      const ids = Object.keys(TROOPS).filter(k => TROOPS[k].base === base).sort((x, z) => TROOPS[x].tier - TROOPS[z].tier);
      const open = ids.filter(troopUnlocked), best = open[open.length - 1], next = ids.find(k => !troopUnlocked(k));
      h += `<h3>${base === 'brulot' ? 'Aérien' : TROOP_CLASSES[base].cls} <small class="dim">${base === 'brulot' ? '' : `rang ${best ? TROOPS[best].tier : 0} / 8`}</small></h3><div class="cards">`;
      for (const k of [...open.slice(-2), ...(next ? [next] : [])]) {
        const t = TROOPS[k], locked = !troopUnlocked(k), noRoom = used + q + t.space > cap, poor = S.res.ether < t.cost;
        const olds = ids.filter(o => TROOPS[o].tier < t.tier && S.army[o] > 0);
        h += `<div class="card"><div class="sw tier" style="background:radial-gradient(circle at 50% 60%,${t.color},#2d2357 70%)"><b class="rank">${'★'.repeat(Math.min(t.tier, 8))}</b></div>
          <span class="t">${t.name}</span><span class="dim">${base === 'brulot' ? t.desc : TROOP_CLASSES[base].cls + ' · rang ' + t.tier}</span>
          <span>PV ${fmt(t.hp)} · Dégâts ${fmt(t.dmg)} · ${t.air ? 'Aérien' : 'Sol'}</span><span>Place ${t.space} · ${fmtT(trainTime(k))}</span>
          ${locked ? `<span class="lock">🔒 ${t.tier === 8 ? "Recherche « Doctrine d'Éclat » (Académie)" : `Atelier de guerre niv. ${t.atelier}`}</span>` : ''}
          <div class="duo"><button class="btn go" data-act="train:${k}" ${locked || noRoom || poor ? 'disabled' : ''}>×1 ${resIco('ether')} ${fmt(t.cost)}</button>
          <button class="btn go" data-act="train5:${k}" ${locked || used + q + t.space * 5 > cap || S.res.ether < t.cost * 5 ? 'disabled' : ''}>×5</button></div>
          ${!locked && olds.length ? olds.map(o => `<button class="btn gem sm" data-act="conv:${o}>${k}">Convertir ${S.army[o]} × ${TROOPS[o].name}<br><small>${resIco('ether')} ${fmt(convCost(o, k) * S.army[o])} · ${fmtT(convTime(o, k))}</small></button>`).join('') : ''}</div>`;
      }
      h += '</div>';
    }
    return h;
  }, {
    train: k => trainTroop(k, 1),
    train5: k => trainTroop(k, 5),
    conv: s => {
      const [from, to] = s.split('>'), n = S.army[from] || 0, c = convCost(from, to) * n;
      if (!n || !troopUnlocked(to)) return;
      if (S.res.ether < c) return toast('Pas assez de Lumérite pour la conversion');
      S.res.ether -= c; S.army[from] = 0;
      S.conv.push({ from, to, n, end: now() + convTime(from, to) * 1000 }); sfx('build'); evtAdd('train', 2 * n);
      toast(`Conversion lancée : ${n} × ${TROOPS[to].name}`); save();
    },
    cancel: i => {
      i = +i; const k = S.queue[i]; if (!k) return;
      S.queue.splice(i, 1); gain('ether', TROOPS[k].cost);
      if (i === 0 && S.queue.length) S.trainEnd = now() + trainTime(S.queue[0]) * 1000;
      save();
    },
  });
}
function trainTroop(k, n) {
  const t = TROOPS[k];
  for (let i = 0; i < n; i++) {
    if (S.res.ether < t.cost) return toast('Pas assez de Lumérite');
    if (armyUsed() + queueUsed() + t.space > armyCap()) return toast('Quai plein');
    S.res.ether -= t.cost;
    if (!S.queue.length) S.trainEnd = now() + trainTime(k) * 1000;
    S.queue.push(k);
  }
  save();
}

/* ---------------- Héros ---------------- */
const heroCap = () => 10 * Math.max(1, levelOf('phare'));
const xpNeed = l => 50 * l;
const starNeed = s => 10 * s;
function heroAvatar(id, size = 54) {
  const H = HEROES[id], img = typeof heroPortraitURL === 'function' ? heroPortraitURL(id) : null;
  return `<div class="avatar" style="width:${size}px;height:${size}px;background:radial-gradient(circle at 50% 35%,${H.color},#1d1538 75%);border-color:${RARITY[H.r].color}">${img ? `<img src="${img}" alt="">` : `<span>${H.name[0]}</span>`}</div>`;
}
const starsTxt = n => '★'.repeat(n) + '<span class="dim">' + '★'.repeat(5 - n) + '</span>';
let heroTab = 'list', heroSel = null, lastPulls = [];
function openHeroes(tab) {
  if (tab) heroTab = tab;
  openModal(() => {
    let h = `<h2>Héros</h2><div class="tabs">
      <button class="tab ${heroTab === 'list' ? 'on' : ''}" data-act="tab:list">Mes héros</button>
      <button class="tab ${heroTab === 'recruit' ? 'on' : ''}" data-act="tab:recruit">Recrutement</button></div>`;
    if (heroTab === 'detail' && heroSel) return heroDetail(heroSel);
    if (heroTab === 'recruit') {
      const ok = levelOf('phare') >= 1;
      h += `<p class="desc">Le Phare des héros attire les aventuriers de l'Archipel. Un héros en double donne des fragments pour monter ses étoiles. Un héros Épique ou mieux est garanti au moins tous les 10 recrutements (${10 - S.pity} restants).</p>
        <div class="stats">${statBox('Boussoles des vents', itemIco('boussole') + ' ' + (S.items.boussole || 0))}${statBox("Perles d'orage", resIco('perles') + ' ' + fmt(S.res.perles))}</div>
        <div class="rates">${Object.entries(RARITY).map(([k, r]) => `<span style="color:${r.color}">${r.name} ${Math.round(r.rate * 100)} %</span>`).join(' · ')}</div>
        <div class="actions">
          <button class="btn gem" data-act="pull:1" ${!ok ? 'disabled' : ''}>Recruter ×1<br><small>${S.items.boussole >= 1 ? itemIco('boussole') + ' 1' : resIco('perles') + ' ' + RECRUIT_GEMS}</small></button>
          <button class="btn gem" data-act="pull:10" ${!ok ? 'disabled' : ''}>Recruter ×10<br><small>${S.items.boussole >= 10 ? itemIco('boussole') + ' 10' : resIco('perles') + ' ' + RECRUIT_GEMS * 9}</small></button>
        </div>`;
      if (lastPulls.length) h += `<h3>Résultat</h3><div class="pulls">${lastPulls.map(p => `<div class="pull" style="border-color:${RARITY[HEROES[p.id].r].color}">${heroAvatar(p.id, 46)}<b>${HEROES[p.id].name}</b><small>${p.isNew ? '<span class="ok">Nouveau !</span>' : '+' + p.shards + ' fragments'}</small></div>`).join('')}</div>`;
      return h;
    }
    h += `<p class="desc">Escouades ouvertes : ${squadsOpen()}/${S.pack5 ? 5 : 4} (une par Caserne d'escouade) · active : n°${S.sqActive + 1}. Niveau max : ${heroCap()} (Phare niv. ${levelOf('phare')}). Manuels : ${itemIco('manuel')} ${S.items.manuel || 0}</p>`;
    h += `<div class="squad-bar">${[0, 1, 2, 3, 4].map(i => i < squadsOpen()
      ? `<button class="sqb ${S.sqActive === i ? 'on' : ''}" data-act="sqSet:${i}"><b>Escouade ${i + 1}</b><span>${S.squads[i].map(id => HEROES[id].name.split(' ')[0]).join(', ') || 'vide'}</span></button>`
      : `<div class="sqb lock"><b>Escouade ${i + 1}</b><span>🔒 ${i === 4 ? 'Pack Escouade (bientôt)' : `Caserne n°${i + 1} (Cœur niv. ${[1, 4, 9, 16][i]})`}</span></div>`).join('')}</div><div class="hgrid">`;
    const ids = Object.keys(HEROES).sort((a, b) => (S.heroes[b] ? 1 : 0) - (S.heroes[a] ? 1 : 0) || 'LERC'.indexOf(HEROES[a].r) - 'LERC'.indexOf(HEROES[b].r));
    const CLS_IC = { assaut: '⚔', garde: '🛡', eclaireur: '🏹' };
    for (const id of ids) {
      const H = HEROES[id], o = S.heroes[id], need = o ? (o.stars >= 5 ? 0 : starNeed(o.stars)) : 10, sh = o ? o.shards : 0;
      h += `<div class="hc r${H.r} ${o ? '' : 'locked'}" data-act="${o ? 'sel:' + id : ''}">
        <img src="${heroPortraitURL(id)}" alt=""><span class="hc-cls" title="${CLASSES[H.cls]}">${CLS_IC[H.cls] || '⚔'}</span>
        ${o ? `<span class="hc-lv">${o.lvl}</span>` : ''}${squadOf(id) >= 0 ? `<span class="hc-sq">${squadOf(id) + 1}</span>` : ''}
        <span class="hc-name">${H.name.split(' ')[0]}</span>
        <span class="hc-bar"><b style="width:${need ? Math.min(100, sh / need * 100) : 100}%"></b><i>${need ? `${sh}/${need}` : 'MAX'}</i></span></div>`;
    }
    h += '</div><div class="actions center-row"><button class="btn gem big" data-act="tab:recruit">Recruter un héros</button>';
    return h + '</div>';
  }, {
    tab: t => { heroTab = t; },
    sel: id => { heroSel = id; heroTab = 'detail'; },
    hnav: d => { const own = Object.keys(HEROES).filter(x => S.heroes[x]); heroSel = own[(own.indexOf(heroSel) + +d + own.length) % own.length]; },
    hsub: k => { heroSub = k; },
    pull: n => recruit(+n),
    xp: n => useManuals(heroSel, n === 'max' ? 999 : +n),
    star: () => {
      const o = S.heroes[heroSel]; const need = starNeed(o.stars);
      if (o.stars >= 5 || o.shards < need) return;
      o.shards -= need; o.stars++; evtAdd('heroes', 80); toast(`${HEROES[heroSel].name} passe à ${o.stars} étoiles !`); save();
    },
    squad: () => {
      const i = squadOf(heroSel);
      if (i >= 0) S.squads[i] = S.squads[i].filter(x => x !== heroSel);
      else if (S.squad.length >= 3) return toast("L'escouade active est complète (3 héros max)");
      else S.squad.push(heroSel);
      linkSquad(); save();
    },
    sqSet: i => setActiveSquad(+i),
    gslot: s => gearActs(heroSel).gslot(s), gequip: x => gearActs(heroSel).gequip(x), gunequip: () => gearActs(heroSel).gunequip(),
  });
}
const RSHORT = { L: 'LÉGENDE', E: 'ÉPIQUE', R: 'RARE', C: 'COMMUN' };
let heroSub = 'stats';
function heroDetail(id) {
  const H = HEROES[id], o = S.heroes[id], s = heroStats(id), cap = heroCap(), sk = H.skill;
  const big = GL.ok && GL.heroBig ? GL.heroBig(id) : null, need = o.stars >= 5 ? 0 : starNeed(o.stars);
  const canStar = o.stars < 5 && o.shards >= need, canXp = S.items.manuel > 0 && o.lvl < cap;
  let h = `<div class="hd r${H.r}">
    <div class="hd-top"><button class="hd-back" data-act="tab:list">‹</button><div class="hd-name"><b>${H.name}</b>
      <div class="hd-tags"><span class="hd-tag">${CLASSES[H.cls]}</span><span class="hd-tag">${H.range > 1.5 ? 'Distance' : 'Mêlée'}</span></div></div></div>
    <div class="hd-rar r${H.r}">${RSHORT[H.r]}</div>
    <div class="hd-stage">${big ? `<img src="${big}" alt="">` : heroAvatar(id, 160)}
      <button class="hd-nav l" data-act="hnav:-1">‹</button><button class="hd-nav r" data-act="hnav:1">›</button>
      <div class="hd-pow">⚡ ${fmt(heroPower(id))}</div></div>
    <div class="hd-lvl">Niv. <b>${o.lvl}</b> / ${cap} · ${starsTxt(o.stars)}</div>
    <div class="hd-frag"><div class="hd-fico">${heroAvatar(id, 40)}</div><div class="hd-fbar"><b style="width:${o.stars >= 5 ? 100 : Math.min(100, o.shards / need * 100)}%"></b><span>${o.stars >= 5 ? 'Éveil maximum' : `${o.shards} / ${need}`}</span></div><button class="hd-plus" data-act="tab:recruit" title="Recruter">+</button></div>
    <div class="hd-main">${canStar ? '<button class="btn gem big" data-act="star">Éveiller ★</button>' : `<button class="btn go big" data-act="xp:max" ${canXp ? '' : 'disabled'}>Améliorer <small>(${itemIco('manuel')} ${S.items.manuel || 0})</small></button>`}
      <button class="btn ${squadOf(id) >= 0 ? 'warn' : ''}" data-act="squad">${squadOf(id) >= 0 ? `Escouade ${squadOf(id) + 1} ✓` : `+ Escouade ${S.sqActive + 1}`}</button></div>
    <div class="hd-tabs"><button class="${heroSub === 'stats' ? 'on' : ''}" data-act="hsub:stats">Stats</button><button class="${heroSub === 'skill' ? 'on' : ''}" data-act="hsub:skill">Talent</button><button class="${heroSub === 'gear' ? 'on' : ''}" data-act="hsub:gear">Équipement</button></div>
    <div class="hd-body">`;
  if (heroSub === 'skill') h += `<p class="desc"><i>${H.lore}</i></p><div class="stats">${statBox('Talent', `${SKILLS[sk.k]} +${Math.round(sk.v * o.stars * 100)} %`, o.stars < 5 ? `+${Math.round(sk.v * (o.stars + 1) * 100)} % à ${o.stars + 1}★` : null)}${statBox('Éveil', `${o.stars} / 5 ★`)}</div><p class="desc">Les talents des héros de l'escouade active renforcent toute ton armée.</p>`;
  else if (heroSub === 'gear') h += heroGearHtml(id);
  else h += `<div class="stats">${statBox('PV', fmt(s.hp))}${statBox('Attaque', fmt(s.atk))}${statBox('Expérience', o.lvl >= cap ? 'max' : `${o.xp} / ${xpNeed(o.lvl)}`)}${statBox('Fragments', `${o.shards}`)}</div>
    <div class="actions"><button class="btn go sm" data-act="xp:1" ${canXp ? '' : 'disabled'}>Manuel ×1</button>${o.stars < 5 && !canStar ? `<button class="btn gem sm" data-act="star" disabled>Éveiller (${o.shards}/${need})</button>` : ''}</div>`;
  return h + '</div></div>';
}
function useManuals(id, n) {
  const o = S.heroes[id], cap = heroCap();
  let used = 0;
  while (used < n && S.items.manuel > 0 && o.lvl < cap) {
    S.items.manuel--; used++; o.xp += 100;
    while (o.xp >= xpNeed(o.lvl) && o.lvl < cap) { o.xp -= xpNeed(o.lvl); o.lvl++; evtAdd('heroes', 10); }
  }
  if (o.lvl >= cap) o.xp = 0;
  if (used) toast(`${HEROES[id].name} : niveau ${o.lvl}`);
  save();
}
function rollHero() {
  let r;
  if (S.pity >= 9) r = Math.random() < 0.15 ? 'L' : 'E';
  else {
    let x = Math.random(); r = 'C';
    for (const k of ['L', 'E', 'R', 'C']) { if (x < RARITY[k].rate) { r = k; break; } x -= RARITY[k].rate; }
  }
  S.pity = (r === 'E' || r === 'L') ? 0 : S.pity + 1;
  return pick(Object.keys(HEROES).filter(id => HEROES[id].r === r && !HEROES[id].special));
}
function recruit(n) {
  const useB = S.items.boussole >= n, gems = n === 10 ? RECRUIT_GEMS * 9 : RECRUIT_GEMS;
  if (!useB && S.res.perles < gems) return toast("Pas assez de boussoles ni de perles");
  if (useB) S.items.boussole -= n; else S.res.perles -= gems;
  sfx('recruit');
  lastPulls = [];
  for (let i = 0; i < n; i++) {
    const id = rollHero();
    if (!S.heroes[id]) { S.heroes[id] = { lvl: 1, xp: 0, stars: 1, shards: 0 }; lastPulls.push({ id, isNew: true }); if (S.squad.length < 3 && squadOf(id) < 0) S.squad.push(id); }
    else { const sh = RARITY[HEROES[id].r].dup; S.heroes[id].shards += sh; lastPulls.push({ id, shards: sh }); }
  }
  stat('recruits', n);
  save();
}

/* ---------------- Recherche ---------------- */
let rTab = 'eco';
function researchCost(id, L) {
  const R = RESEARCH[id], m = Math.pow(1.9, L - 1);
  return { cuivre: r10(R.c[0] * m), ether: r10(R.c[1] * m), time: Math.round(R.t * Math.pow(2.3, L - 1)) };
}
function openResearch() {
  openModal(() => {
    const al = levelOf('academie');
    let h = `<h2>Académie des vents <small class="dim">niv. ${al}</small></h2>`;
    if (!al) return h + '<p class="desc">Construis et termine une Académie des vents pour lancer des recherches.</p>';
    if (S.rsch) {
      const R = RESEARCH[S.rsch.id], rem = (S.rsch.end - now()) / 1000, k = (now() - S.rsch.start) / (S.rsch.end - S.rsch.start);
      h += `<p>En cours : <b>${R.name}</b> niv. ${S.rsch.to} — reste ${fmtT(rem)}</p><div class="progress"><b style="width:${k * 100}%"></b></div>
        <div class="actions"><button class="btn ${gemCost(rem) ? 'gem' : 'go'}" data-act="rfinish">${finishLabel(rem)}</button></div>`;
    }
    h += `<div class="tabs">${Object.entries(RCAT).map(([k, n]) => `<button class="tab ${rTab === k ? 'on' : ''}" data-act="rtab:${k}">${n}</button>`).join('')}</div><div class="cards">`;
    for (const id in RESEARCH) {
      const R = RESEARCH[id]; if (R.cat !== rTab) continue;
      const lv = S.research[id] || 0, nl = lv + 1, max = lv >= R.max;
      const c = researchCost(id, nl);
      const val = v => R.flat ? `+${v}` : `${R.per > 0 ? '+' : '−'}${Math.round(Math.abs(v) * 100)} %`;
      let why = '';
      if (max) why = 'Niveau max';
      else if (nl > al) why = `Académie niv. ${nl} requise`;
      else if (S.rsch) why = 'Une recherche est déjà en cours';
      else if (S.res.cuivre < c.cuivre || S.res.ether < c.ether) why = 'Ressources insuffisantes';
      h += `<div class="card"><span class="t">${R.name}</span><span class="dim">${R.txt}</span>
        <span>Niv. ${lv}/${R.max} · actuel ${val(lv * R.per)}${max ? '' : ` → <span class="ok">${val(nl * R.per)}</span>`}</span>
        ${max ? '' : `<span>${resIco('cuivre')} ${fmt(c.cuivre)} ${resIco('ether')} ${fmt(c.ether)} · ${fmtT(c.time)}</span>`}
        ${why ? `<span class="lock">${why}</span>` : ''}
        <button class="btn go" data-act="rstart:${id}" ${why ? 'disabled' : ''}>Rechercher</button></div>`;
    }
    return h + '</div>';
  }, {
    rtab: k => { rTab = k; },
    rstart: id => {
      const nl = (S.research[id] || 0) + 1, c = researchCost(id, nl);
      if (S.rsch || S.res.cuivre < c.cuivre || S.res.ether < c.ether) return;
      S.res.cuivre -= c.cuivre; S.res.ether -= c.ether;
      S.rsch = { id, to: nl, start: now(), end: now() + c.time * 1000 };
      save();
    },
    rfinish: () => {
      const c = gemCost((S.rsch.end - now()) / 1000);
      if (S.res.perles < c) return toast("Pas assez de perles d'orage");
      S.res.perles -= c; S.rsch.end = now(); advance(); save();
    },
  });
}

/* ---------------- Quêtes ---------------- */
function dailyPts() { return DAILY.reduce((a, d) => a + ((S.quests.prog[d.k] || 0) >= d.n ? d.pts : 0), 0); }
function questsReady() {
  let n = 0;
  const q = MAIN_QUESTS[S.quests.main];
  if (q) { const [v, m] = q.check(); if (v >= m) n++; }
  const p = dailyPts();
  DAILY_CHESTS.forEach((c, i) => { if (p >= c.pts && !S.quests.claimed.includes(i)) n++; });
  return n;
}
function openQuests() {
  openModal(() => {
    const q = MAIN_QUESTS[S.quests.main];
    let h = `<h2>Quêtes</h2><h3>Quête principale ${q ? `(${S.quests.main + 1}/${MAIN_QUESTS.length})` : ''}</h3>`;
    if (q) {
      const [v, n] = q.check();
      h += `<div class="quest"><div><b>${q.txt}</b><div class="progress sm"><b style="width:${Math.min(100, v / n * 100)}%"></b></div><span class="dim">${fmt(Math.min(v, n))} / ${fmt(n)}</span></div>
        <div class="qr">${rewTxt(q.rew)}<button class="btn go" data-act="main" ${v < n ? 'disabled' : ''}>Récupérer</button></div></div>`;
    } else h += '<p class="desc">Tu as terminé toutes les quêtes principales. Bravo, capitaine !</p>';
    const p = dailyPts();
    h += `<h3>Missions du jour <small class="dim">(${p} points)</small></h3>`;
    h += `<div class="chests">${DAILY_CHESTS.map((c, i) => {
      const done = S.quests.claimed.includes(i), ready = p >= c.pts && !done;
      return `<button class="chest ${ready ? 'ready' : ''} ${done ? 'done' : ''}" data-act="${ready ? 'chest:' + i : ''}"><b>${c.pts} pts</b><small>${rewTxt(c.rew)}</small>${done ? '<span class="ok">✔</span>' : ''}</button>`;
    }).join('')}</div><div class="progress"><b style="width:${Math.min(100, p / 80 * 100)}%"></b></div>`;
    for (const d of DAILY) {
      const v = Math.min(S.quests.prog[d.k] || 0, d.n);
      h += `<div class="quest"><div><b>${d.txt}</b><span class="dim"> ${v}/${d.n}</span></div><div class="qr">${v >= d.n ? '<span class="ok">✔</span>' : ''} ${d.pts} pts</div></div>`;
    }
    return h + '<p class="desc">Les missions du jour se renouvellent chaque jour à minuit.</p>';
  }, {
    main: () => {
      const q = MAIN_QUESTS[S.quests.main]; if (!q) return;
      const [v, n] = q.check(); if (v < n) return;
      giveRew(q.rew); S.quests.main++; toast('Quête accomplie !', 2500, () => openQuests()); save();
    },
    chest: i => { i = +i; if (S.quests.claimed.includes(i)) return; giveRew(DAILY_CHESTS[i].rew); addVip(15); S.quests.claimed.push(i); toast('Coffre ouvert !'); save(); },
  });
}
