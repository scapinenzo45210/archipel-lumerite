'use strict';
/* =========================================================
   L'ARCHIPEL DE LUMÉRITE — Elya (narratrice), tutoriel fléché, menu ⚙
   ========================================================= */
const NPC_SVG = `<svg viewBox="0 0 200 200" class="npc">
<defs>
  <radialGradient id="nbg" cx="50%" cy="38%" r="70%"><stop offset="0" stop-color="#3f7a62"/><stop offset="1" stop-color="#1a1430"/></radialGradient>
  <linearGradient id="nhair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8603a"/><stop offset="1" stop-color="#6a2618"/></linearGradient>
  <linearGradient id="nskin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f8d8b8"/><stop offset="1" stop-color="#e8b08a"/></linearGradient>
  <linearGradient id="ncoat" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a4a30"/><stop offset="1" stop-color="#3e2418"/></linearGradient>
  <radialGradient id="ngem"><stop offset="0" stop-color="#f0fff4"/><stop offset=".5" stop-color="#5af08a"/><stop offset="1" stop-color="#1f8a4c"/></radialGradient>
  <radialGradient id="nlens"><stop offset="0" stop-color="#c8fff0"/><stop offset="1" stop-color="#2f9a8a"/></radialGradient>
</defs>
<circle cx="100" cy="100" r="100" fill="url(#nbg)"/>
<circle cx="100" cy="100" r="96" fill="none" stroke="#5af08a" stroke-opacity=".35" stroke-width="2"/>
<path d="M50 98 Q44 38 100 32 Q156 38 150 98 L160 175 Q100 192 40 175 Z" fill="url(#nhair)"/>
<path d="M86 126 L86 152 L114 152 L114 126 Z" fill="#dfa07a"/>
<path d="M30 200 Q36 158 80 147 L100 165 L120 147 Q164 158 170 200 Z" fill="url(#ncoat)"/>
<path d="M60 170 L80 147 L88 160 Z M140 170 L120 147 L112 160 Z" fill="#a8683e"/>
<path d="M76 145 Q100 172 124 145 L132 156 Q100 190 68 156 Z" fill="#2f9a8a"/>
<path d="M84 160 Q100 174 116 160" fill="none" stroke="#1f6a5e" stroke-width="2"/>
<line x1="100" y1="168" x2="100" y2="176" stroke="#c9a25a" stroke-width="2"/>
<circle cx="100" cy="184" r="12" fill="#5af08a" opacity=".35" class="npc-glow"/>
<path d="M100 174 L107 184 L100 196 L93 184 Z" fill="url(#ngem)" stroke="#1a5a36" stroke-width="1"/>
<ellipse cx="68" cy="102" rx="6" ry="9" fill="#e8b08a"/><ellipse cx="132" cy="102" rx="6" ry="9" fill="#e8b08a"/>
<ellipse cx="100" cy="98" rx="32" ry="38" fill="url(#nskin)"/>
<ellipse cx="82" cy="112" rx="7" ry="4" fill="#ff8a8a" opacity=".35"/><ellipse cx="118" cy="112" rx="7" ry="4" fill="#ff8a8a" opacity=".35"/>
<g fill="#b86a4a" opacity=".6"><circle cx="80" cy="108" r="1"/><circle cx="85" cy="110" r="1"/><circle cx="115" cy="110" r="1"/><circle cx="120" cy="108" r="1"/><circle cx="100" cy="106" r=".9"/></g>
<path d="M66 94 Q62 52 100 52 Q140 52 134 94 Q126 70 108 70 Q100 82 84 76 Q74 84 66 94 Z" fill="url(#nhair)"/>
<path d="M66 92 Q58 130 64 160 Q56 130 58 100 Z" fill="#a84a2a"/><path d="M134 92 Q142 130 136 160 Q144 130 142 100 Z" fill="#a84a2a"/>
<rect x="60" y="56" width="80" height="9" rx="4.5" fill="#4a3020"/>
<circle cx="83" cy="60" r="12" fill="#c9a25a" stroke="#4a3020" stroke-width="2.5"/><circle cx="83" cy="60" r="7.5" fill="url(#nlens)"/><circle cx="80" cy="57" r="2" fill="#fff" opacity=".8"/>
<circle cx="117" cy="60" r="12" fill="#c9a25a" stroke="#4a3020" stroke-width="2.5"/><circle cx="117" cy="60" r="7.5" fill="url(#nlens)"/><circle cx="114" cy="57" r="2" fill="#fff" opacity=".8"/>
<path d="M77 86 Q85 81 93 85" stroke="#6a2618" stroke-width="3" fill="none" stroke-linecap="round"/>
<path d="M107 85 Q115 81 123 86" stroke="#6a2618" stroke-width="3" fill="none" stroke-linecap="round"/>
<g class="npc-eyes">
  <ellipse cx="86" cy="97" rx="6.5" ry="7.5" fill="#fff"/><circle cx="87" cy="98" r="4.6" fill="#2fbf6a"/><circle cx="87" cy="98" r="2.2" fill="#0d2a1a"/><circle cx="88.6" cy="96" r="1.5" fill="#fff"/>
  <ellipse cx="114" cy="97" rx="6.5" ry="7.5" fill="#fff"/><circle cx="115" cy="98" r="4.6" fill="#2fbf6a"/><circle cx="115" cy="98" r="2.2" fill="#0d2a1a"/><circle cx="116.6" cy="96" r="1.5" fill="#fff"/>
  <path d="M79 92 Q86 88 93 92 M107 92 Q114 88 121 92" stroke="#3a1a10" stroke-width="2" fill="none" stroke-linecap="round"/>
</g>
<path d="M100 103 Q103 111 99 113" stroke="#c98a6a" stroke-width="1.8" fill="none" stroke-linecap="round"/>
<path class="npc-mouth" d="M91 121 Q100 128 109 121" stroke="#a8453a" stroke-width="2.6" fill="none" stroke-linecap="round"/>
</svg>`;

const STORY = [
  "Ah, te voilà enfin, capitaine ! Je suis Elya, archiviste des vents. Avant que tu prennes la barre, laisse-moi te raconter comment notre monde en est arrivé là…",
  "Il y a cinquante ans, le Grand Éclair a tout embrasé. Une explosion nucléaire si violente qu'elle a brisé la terre en mille morceaux.",
  "Mais de ses cendres est née la Lumérite, un cristal vert qui soulève la roche. C'est grâce à elle que nos îles flottent dans le ciel : bienvenue dans l'Archipel de Lumérite !",
  "Hélas, les radiations du Grand Éclair dérivent toujours. Toutes les deux heures, une vague de retombées s'abat sur l'archipel pendant quinze minutes.",
  "Ton île tient grâce à son Cœur de Lumérite : son Champ absorbe les radiations et protège tes colons. Viens, je vais te faire visiter !",
];
const STEPS = [
  { sel: '#hud-top', txt: "Tes ressources : le cuivre pour bâtir, la Lumérite pour alimenter le Champ et former l'armée, les vivres pour nourrir tes colons. Les perles d'orage sont rares, garde-les précieusement !" },
  { b: 'coeur', txt: "Le Cœur de Lumérite, le bâtiment le plus important. L'améliorer débloque de nouveaux bâtiments et renforce le Champ qui vous protège." },
  { sel: '#c-field', txt: "La puissance de ton Champ face aux radiations ☢. Si le Champ devient plus faible, tes colons sont irradiés et leur moral chute." },
  { sel: '#c-mode', txt: "Le mode du Champ. En automatique, il passe en surcharge tout seul pendant les vagues. En manuel, c'est toi qui décides, pour économiser de la Lumérite." },
  { sel: '#c-storm', txt: "Le compte à rebours avant la prochaine vague de radiations. Je te préviendrai 5 minutes avant." },
  { sel: '#c-pop', txt: "Tes colons : leur nombre, leur santé et leur moral. Touche ce cadre pour les affecter aux foreuses, aux puits et aux serres." },
  { b: 'mine', txt: "Les bâtiments de production. Quand une bulle apparaît au-dessus, touche-la pour récolter ! Et quand un chantier a moins de 2 minutes, tu peux le terminer gratuitement." },
  { sel: '[data-b="shop"]', txt: "Construire : place de nouveaux bâtiments. Chaque chantier occupe un bâtisseur." },
  { sel: '[data-b="army"]', txt: "L'armée : forme des troupes pour chasser les Mutants et piller les îles rivales." },
  { sel: '[data-b="heroes"]', txt: "Les héros : recrute des aventuriers au Phare et fais-les progresser. Tu as déjà 3 Boussoles des vents pour commencer !" },
  { sel: '[data-b="world"]', txt: "La carte du ciel : gisements à récolter, Mutants irradiés à chasser et îles rivales à piller." },
  { sel: '#hud-right', txt: "Ici, les rendez-vous du capitaine : le Calendrier des vents (un cadeau par jour), les Colis de ravitaillement gratuits et l'Expédition dans la Brume, où tes éclaireurs ramènent du butin même quand tu dors !" },
  { sel: '#c-quest', txt: "Et voici ta quête en cours. Suis-les, elles rapportent de belles récompenses. Bon vent, capitaine !" },
];

let tuto = null; // {phase:'story'|'steps', i, shown, full, t0}
function startIntro() {
  closeModal(); if (scene !== 'home') setScene('home');
  tuto = { phase: 'story', i: 0 };
  $('#tuto-face').innerHTML = NPC_SVG;
  $('#tuto').classList.remove('hidden');
  showLine();
}
function curText() { return tuto.phase === 'story' ? STORY[tuto.i] : STEPS[tuto.i].txt; }
function showLine() {
  tuto.full = curText(); tuto.shown = 0; tuto.t0 = performance.now();
  $('#tuto').className = tuto.phase === 'story' ? 'story' : 'steps';
  const total = tuto.phase === 'story' ? STORY.length : STEPS.length;
  $('#tuto-count').textContent = `${tuto.i + 1} / ${total}`;
  $('#tuto-next').textContent = tuto.phase === 'steps' && tuto.i === STEPS.length - 1 ? 'Terminer ✓' : 'Suivant ▸';
  const st = tuto.phase === 'steps' ? STEPS[tuto.i] : null;
  if (st && st.b) {
    const b = S.b.find(x => x.type === st.b);
    if (b) { const c = iso(b.x + BUILD[b.type].size / 2, b.y + BUILD[b.type].size / 2); cam.x = W / 2 - c[0] * cam.z; cam.y = H * 0.42 - c[1] * cam.z; }
  } else if (tuto.phase === 'steps') fitCam();
}
function nextLine() {
  if (!tuto) return;
  if (tuto.shown < tuto.full.length) { tuto.shown = tuto.full.length; return; }
  tuto.i++;
  if (tuto.phase === 'story' && tuto.i >= STORY.length) { tuto.phase = 'steps'; tuto.i = 0; }
  if (tuto.phase === 'steps' && tuto.i >= STEPS.length) return endTuto();
  showLine();
}
function endTuto() {
  tuto = null; $('#tuto').classList.add('hidden'); S.intro = true; save(); fitCam();
  toast('Bon vent, capitaine ! Suis ta quête en haut à gauche.', 3000);
}
function targetRect() {
  const st = STEPS[tuto.i];
  if (st.sel) { const el = document.querySelector(st.sel); if (!el || !el.getClientRects().length) return null; const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }
  const b = S.b.find(x => x.type === st.b); if (!b) return null;
  const s = BUILD[b.type].size, pts = [iso(b.x, b.y), iso(b.x + s, b.y), iso(b.x + s, b.y + s), iso(b.x, b.y + s)].map(p => [p[0] * cam.z + cam.x, p[1] * cam.z + cam.y]);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), hgt = (b.type === 'coeur' ? 120 : 70) * cam.z;
  return { x: Math.min(...xs), y: Math.min(...ys) - hgt, w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) + hgt };
}
function updateTuto() {
  if (!tuto) return;
  const n = Math.min(tuto.full.length, Math.floor((performance.now() - tuto.t0) / 22));
  if (n !== tuto.shown && tuto.shown < tuto.full.length) { tuto.shown = n; }
  $('#tuto-text').textContent = tuto.full.slice(0, tuto.shown);
  $('#tuto').classList.toggle('talking', tuto.shown < tuto.full.length);
  const hole = $('#tuto-hole'), arrow = $('#tuto-arrow'), box = $('#tuto-box');
  if (tuto.phase !== 'steps') { hole.style.display = 'none'; arrow.style.display = 'none'; box.style.top = ''; box.style.bottom = ''; return; }
  const r = targetRect();
  if (!r) { hole.style.display = 'none'; arrow.style.display = 'none'; return; }
  const pad = 8;
  Object.assign(hole.style, { display: 'block', left: r.x - pad + 'px', top: r.y - pad + 'px', width: r.w + pad * 2 + 'px', height: r.h + pad * 2 + 'px' });
  const cx = r.x + r.w / 2, below = r.y + r.h / 2 < H / 2;
  const ax = clamp(cx, 30, W - 30);
  arrow.style.display = 'block';
  arrow.className = below ? 'up' : 'down';
  arrow.style.left = ax - 22 + 'px';
  arrow.style.top = (below ? r.y + r.h + pad + 6 : r.y - pad - 62) + 'px';
  // la bulle de dialogue se place du côté opposé à la cible
  if (below) { box.style.top = ''; box.style.bottom = '16px'; }
  else { box.style.bottom = ''; box.style.top = '16px'; }
}
$('#tuto-next').onclick = e => { e.stopPropagation(); nextLine(); };
$('#tuto-skip').onclick = e => { e.stopPropagation(); endTuto(); };
$('#tuto').addEventListener('click', e => { if (e.target.closest('#tuto-box') && !e.target.closest('button')) nextLine(); });

/* ---------------- Menu ⚙ : options et outils de test ---------------- */
let resetAsk = false;
function openSettings() {
  resetAsk = false;
  openModal(() => `<h2>Options</h2>
    <h3>Son</h3>
    <div class="actions">
      <button class="btn ${S.opts.music ? 'go' : ''}" data-act="music">♫ Musique : ${S.opts.music ? 'activée' : 'coupée'}</button>
      <button class="btn ${S.opts.sfx ? 'go' : ''}" data-act="sfxT">🔊 Bruitages : ${S.opts.sfx ? 'activés' : 'coupés'}</button>
    </div>
    <h3>Aide</h3>
    <div class="actions"><button class="btn go" data-act="intro">Revoir l'histoire et le tutoriel</button></div>
    <h3>Outils de test</h3>
    <p class="desc">Pour essayer le jeu sans attendre.</p>
    <div class="actions">
      <button class="btn warn" data-act="wave">☢ Déclencher une vague maintenant</button>
      <button class="btn" data-act="waveEnd" ${S.storm.on ? '' : 'disabled'}>Arrêter la vague</button>
      <button class="btn" data-act="build">Terminer tous les chantiers</button>
      <button class="btn" data-act="res">+5 000 de chaque ressource</button>
      <button class="btn" data-act="items">+10 boussoles, +20 manuels, +500 perles</button>
      <button class="btn" data-act="troops">+20 mousses, +10 harponneuses</button>
      <button class="btn" data-act="ref">Faire venir des naufragés</button>
    </div>
    <h3>Partie</h3>
    <div class="actions">${resetAsk
      ? '<span class="desc why bad">Tout effacer ? C\'est définitif.</span><button class="btn warn" data-act="resetYes">Oui, recommencer à zéro</button><button class="btn" data-act="resetNo">Annuler</button>'
      : '<button class="btn" data-act="reset">Recommencer une nouvelle partie</button>'}</div>`, {
    intro: () => { startIntro(); return 'keep'; },
    music: () => { S.opts.music = !S.opts.music; audioInit(); audioApply(); save(); },
    sfxT: () => { S.opts.sfx = !S.opts.sfx; audioInit(); audioApply(); save(); },
    wave: () => { S.storm.next = now(); S.storm.warned = true; advance(); toast('☢ Vague de radiations déclenchée !'); },
    waveEnd: () => { if (S.storm.on) { S.storm.end = now(); advance(); } },
    build: () => { for (const b of S.b) if (b.upg) b.upg.end = now(); if (S.rsch) S.rsch.end = now(); S.trainEnd = Math.min(S.trainEnd, now()); advance(); toast('Chantiers terminés'); },
    res: () => { for (const r of ['cuivre', 'ether', 'vivres']) gain(r, 5000); toast('+5 000 ressources'); },
    items: () => { S.items.boussole = (S.items.boussole || 0) + 10; S.items.manuel = (S.items.manuel || 0) + 20; S.res.perles += 500; toast('Objets ajoutés'); },
    troops: () => { S.army.mousse += 20; S.army.harponneur += 10; toast('Troupes ajoutées (au-delà de la capacité du quai si besoin)'); },
    ref: () => { S.ev.offer = { n: randi(2, 4), exp: now() + 180000 }; closeModal(); openRefugees(); return 'keep'; },
    reset: () => { resetAsk = true; },
    resetNo: () => { resetAsk = false; },
    resetYes: () => { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* rien */ } location.reload(); return 'keep'; },
  });
}
$('#btn-gear').innerHTML = icon('gear');
$('#btn-gear').onclick = openSettings;
