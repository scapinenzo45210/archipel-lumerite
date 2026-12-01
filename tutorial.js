'use strict';
/* =========================================================
   L'ARCHIPEL DE LUMÉRITE — Elya (narratrice), tutoriel fléché, menu ⚙
   ========================================================= */
const NPC_SVG = `<svg viewBox="0 0 200 200" class="npc">
<defs>
  <radialGradient id="eSky" cx="50%" cy="85%" r="85%"><stop offset="0" stop-color="#ffb27a"/><stop offset=".35" stop-color="#c46a8a"/><stop offset=".7" stop-color="#5a3a86"/><stop offset="1" stop-color="#22184a"/></radialGradient>
  <radialGradient id="eSun" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff2c8" stop-opacity=".9"/><stop offset="1" stop-color="#ffb27a" stop-opacity="0"/></radialGradient>
  <linearGradient id="eSkin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e9b08c"/><stop offset=".45" stop-color="#f8d2b4"/><stop offset=".8" stop-color="#ffd9bc"/><stop offset="1" stop-color="#ffc49a"/></linearGradient>
  <linearGradient id="eSkinShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c98a68" stop-opacity="0"/><stop offset="1" stop-color="#b8735a" stop-opacity=".55"/></linearGradient>
  <linearGradient id="eNeck" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c88a6a"/><stop offset=".5" stop-color="#e9b08c"/></linearGradient>
  <linearGradient id="eHair" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e0773e"/><stop offset=".5" stop-color="#b24a26"/><stop offset="1" stop-color="#6a2414"/></linearGradient>
  <linearGradient id="eHairBack" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a3218"/><stop offset="1" stop-color="#4a160c"/></linearGradient>
  <linearGradient id="eCoat" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9a5e3a"/><stop offset=".55" stop-color="#6a3a22"/><stop offset="1" stop-color="#3a1e12"/></linearGradient>
  <linearGradient id="eCollar" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b8784a"/><stop offset="1" stop-color="#7a4428"/></linearGradient>
  <linearGradient id="eScarf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5ad0c0"/><stop offset=".6" stop-color="#2a9a8c"/><stop offset="1" stop-color="#16605a"/></linearGradient>
  <linearGradient id="eBrass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe6a0"/><stop offset=".5" stop-color="#c99a4a"/><stop offset="1" stop-color="#7a5420"/></linearGradient>
  <radialGradient id="eLens" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#e6fff8"/><stop offset=".35" stop-color="#6ad8c8"/><stop offset="1" stop-color="#1a5a5a"/></radialGradient>
  <radialGradient id="eIris" cx="50%" cy="45%" r="55%"><stop offset="0" stop-color="#d8ffe0"/><stop offset=".35" stop-color="#5ad88a"/><stop offset=".85" stop-color="#1f7a4a"/><stop offset="1" stop-color="#0e3a22"/></radialGradient>
  <radialGradient id="eGem" cx="40%" cy="30%" r="70%"><stop offset="0" stop-color="#f4fff6"/><stop offset=".45" stop-color="#5af08a"/><stop offset="1" stop-color="#147a3e"/></radialGradient>
  <radialGradient id="eGemGlow"><stop offset="0" stop-color="#7affa8" stop-opacity=".9"/><stop offset="1" stop-color="#7affa8" stop-opacity="0"/></radialGradient>
  <radialGradient id="eBlush"><stop offset="0" stop-color="#ff7a70" stop-opacity=".45"/><stop offset="1" stop-color="#ff7a70" stop-opacity="0"/></radialGradient>
  <linearGradient id="eRim" x1="0" y1="0" x2="1" y2="0"><stop offset=".6" stop-color="#ffb070" stop-opacity="0"/><stop offset="1" stop-color="#ffb070" stop-opacity=".55"/></linearGradient>
  <clipPath id="eFrame"><circle cx="100" cy="100" r="97"/></clipPath>
  <clipPath id="eFace"><path d="M71 86 Q70 117 84 129 Q93 137 100 137 Q107 137 116 129 Q130 117 129 86 Q128 58 100 57 Q72 58 71 86 Z"/></clipPath>
</defs>
<g clip-path="url(#eFrame)">
  <!-- ciel du couchant et île lointaine -->
  <rect width="200" height="200" fill="url(#eSky)"/>
  <circle cx="150" cy="150" r="60" fill="url(#eSun)"/>
  <g opacity=".55"><ellipse cx="38" cy="132" rx="26" ry="6" fill="#7a5a9a"/><path d="M14 132 Q38 160 62 132 Z" fill="#4a3468"/><path d="M33 128 L38 112 L43 128 Z" fill="#7affa8" opacity=".8"/></g>
  <g fill="#ffd9e8" opacity=".25"><ellipse cx="160" cy="48" rx="30" ry="7"/><ellipse cx="178" cy="42" rx="16" ry="6"/><ellipse cx="30" cy="40" rx="22" ry="5"/></g>

  <g class="npc-body">
    <!-- cheveux arrière -->
    <g class="npc-hair">
      <path d="M62 84 Q56 40 100 34 Q146 38 140 86 Q146 126 150 150 Q132 158 120 150 L80 150 Q66 158 50 150 Q56 124 62 84 Z" fill="url(#eHairBack)"/>
    </g>
    <!-- corps : manteau de cuir -->
    <path d="M18 200 Q22 160 58 148 Q78 142 88 140 L112 140 Q122 142 142 148 Q178 160 182 200 Z" fill="url(#eCoat)"/>
    <path d="M58 148 Q70 170 72 200 M142 148 Q130 170 128 200" stroke="#2e180e" stroke-opacity=".5" stroke-width="2" fill="none"/>
    <path d="M150 152 Q170 162 178 200" stroke="#ffb070" stroke-opacity=".35" stroke-width="3" fill="none"/>
    <!-- sangle de sacoche -->
    <path d="M60 150 L146 200" stroke="#3a2214" stroke-width="7"/><path d="M60 150 L146 200" stroke="#7a4a2a" stroke-width="4"/>
    <circle cx="102" cy="174" r="3" fill="url(#eBrass)"/>
    <!-- cou -->
    <path d="M89 126 L89 146 Q100 152 111 146 L111 126 Z" fill="url(#eNeck)"/>
    <path d="M89 132 Q100 140 111 132 L111 128 L89 128 Z" fill="#b8735a" opacity=".45"/>
    <!-- col du manteau -->
    <path d="M70 146 Q80 136 92 144 L100 162 L84 168 Q72 160 70 146 Z" fill="url(#eCollar)"/>
    <path d="M130 146 Q120 136 108 144 L100 162 L116 168 Q128 160 130 146 Z" fill="url(#eCollar)"/>
    <path d="M100 162 L84 168 M100 162 L116 168" stroke="#3a1e12" stroke-width="1.2" opacity=".6"/>
    <!-- écharpe -->
    <path d="M78 142 Q100 156 122 142 Q126 150 120 156 Q100 166 80 156 Q74 150 78 142 Z" fill="url(#eScarf)"/>
    <path d="M84 148 Q100 158 116 148" stroke="#a8fff0" stroke-opacity=".45" stroke-width="1.5" fill="none"/>
    <path d="M108 156 Q114 172 110 188 L100 186 Q104 172 100 160 Z" fill="url(#eScarf)"/>
    <path d="M104 166 L109 168 M103 174 L108 176" stroke="#16605a" stroke-width="1"/>
    <!-- boutons de laiton -->
    <circle cx="80" cy="182" r="2.6" fill="url(#eBrass)"/><circle cx="82" cy="194" r="2.6" fill="url(#eBrass)"/>
    <!-- pendentif de Lumérite -->
    <path d="M92 150 Q96 166 100 170 Q104 166 108 150" stroke="#c99a4a" stroke-width="1" fill="none"/>
    <circle cx="100" cy="178" r="13" fill="url(#eGemGlow)" class="npc-glow"/>
    <path d="M100 168 L106 177 L100 189 L94 177 Z" fill="url(#eGem)" stroke="#0e5a2a" stroke-width=".8"/>
    <path d="M100 168 L102 177 L100 189" stroke="#ffffff" stroke-opacity=".7" stroke-width=".8" fill="none"/>

    <!-- oreilles et boucle d'oreille -->
    <path d="M71 92 Q64 90 65 98 Q66 106 72 106 Z" fill="#e2a582"/>
    <path d="M129 92 Q136 90 135 98 Q134 106 128 106 Z" fill="#f6c6a4"/>
    <path d="M131 106 L133 112 L131 116 L129 112 Z" fill="url(#eGem)"/>

    <!-- visage -->
    <path d="M71 86 Q70 117 84 129 Q93 137 100 137 Q107 137 116 129 Q130 117 129 86 Q128 58 100 57 Q72 58 71 86 Z" fill="url(#eSkin)"/>
    <g clip-path="url(#eFace)">
      <rect x="60" y="56" width="80" height="90" fill="url(#eRim)"/>
      <path d="M60 110 Q78 132 100 138 L60 140 Z" fill="#c07a5a" opacity=".35"/>
      <ellipse cx="100" cy="66" rx="34" ry="10" fill="#7a2a14" opacity=".28"/>
    </g>
    <!-- joues et taches de rousseur -->
    <ellipse cx="82" cy="113" rx="9" ry="5" fill="url(#eBlush)"/><ellipse cx="118" cy="113" rx="9" ry="5" fill="url(#eBlush)"/>
    <g fill="#b0603e" opacity=".55"><circle cx="79" cy="108" r=".9"/><circle cx="83" cy="110" r=".8"/><circle cx="86" cy="107" r=".7"/><circle cx="114" cy="107" r=".7"/><circle cx="117" cy="110" r=".8"/><circle cx="121" cy="108" r=".9"/><circle cx="98" cy="106" r=".6"/><circle cx="103" cy="105" r=".6"/></g>
    <!-- sourcils -->
    <path d="M78 86 Q86 80 94 84" stroke="#7a2a14" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <path d="M106 84 Q114 80 122 86" stroke="#7a2a14" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <!-- yeux -->
    <g class="npc-eyes">
      <path d="M78 97 Q86 89 95 96 Q87 103 78 97 Z" fill="#fffaf4"/>
      <path d="M105 96 Q114 89 122 97 Q113 103 105 96 Z" fill="#fffaf4"/>
      <circle cx="87" cy="96.5" r="5.2" fill="url(#eIris)"/><circle cx="113" cy="96.5" r="5.2" fill="url(#eIris)"/>
      <circle cx="87" cy="96.8" r="2.2" fill="#0a1c12"/><circle cx="113" cy="96.8" r="2.2" fill="#0a1c12"/>
      <circle cx="88.8" cy="94.6" r="1.5" fill="#fff"/><circle cx="114.8" cy="94.6" r="1.5" fill="#fff"/>
      <circle cx="85.6" cy="98.6" r=".7" fill="#fff" opacity=".8"/><circle cx="111.6" cy="98.6" r=".7" fill="#fff" opacity=".8"/>
      <path d="M77 97 Q86 88 96 95.5" stroke="#2a1410" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M104 95.5 Q114 88 123 97" stroke="#2a1410" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M77 97 L74.5 95.5 M123 97 L125.5 95.5" stroke="#2a1410" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M80 99.5 Q87 102.5 94 99" stroke="#9a5a44" stroke-width=".8" fill="none" opacity=".7"/>
      <path d="M106 99 Q113 102.5 120 99.5" stroke="#9a5a44" stroke-width=".8" fill="none" opacity=".7"/>
      <path d="M80 91 Q87 86 94 90" stroke="#c07a5a" stroke-width=".8" fill="none" opacity=".6"/>
      <path d="M106 90 Q113 86 120 91" stroke="#c07a5a" stroke-width=".8" fill="none" opacity=".6"/>
    </g>
    <!-- nez -->
    <path d="M99 99 Q98 108 96 111 Q99 114 103 112" stroke="#b8735a" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".85"/>
    <ellipse cx="101.5" cy="109" rx="1.6" ry="2.4" fill="#fff" opacity=".35"/>
    <!-- bouche -->
    <g class="npc-mouth">
      <path d="M91 121 Q96 119 100 120.5 Q104 119 109 121 Q105 123 100 123 Q95 123 91 121 Z" fill="#c8584e"/>
      <path d="M91.5 121.2 Q100 129 108.5 121.2 Q104 123.4 100 123.4 Q96 123.4 91.5 121.2 Z" fill="#e07a6a"/>
      <path d="M96 125.2 Q100 126.4 104 125.2" stroke="#fff" stroke-opacity=".5" stroke-width=".8" fill="none"/>
      <path d="M90 120.5 Q100 124 110 120.5" stroke="#8a3a30" stroke-width="1" fill="none" stroke-linecap="round"/>
    </g>
    <path d="M94 131 Q100 133 106 131" stroke="#c07a5a" stroke-width="1" fill="none" opacity=".5"/>

    <!-- cheveux avant : frange en mèches, tresse sur l'épaule -->
    <g class="npc-hair">
      <path d="M68 92 Q60 52 100 46 Q142 50 132 94 Q128 74 116 66 Q118 76 112 82 Q108 70 98 66 Q96 76 86 80 Q88 70 84 66 Q72 74 68 92 Z" fill="url(#eHair)"/>
      <path d="M68 92 Q62 116 66 140 Q60 120 62 100 Z" fill="url(#eHair)"/>
      <path d="M132 94 Q140 120 134 146 Q144 120 138 98 Z" fill="url(#eHair)"/>
      <path d="M78 60 Q92 50 112 54" stroke="#ffb27a" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>
      <path d="M86 70 Q96 62 110 64" stroke="#ff9a5a" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".6"/>
      <path d="M116 66 Q124 72 126 84" stroke="#ffb27a" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".6"/>
      <!-- tresse -->
      <g>
        <ellipse cx="138" cy="118" rx="7" ry="9" fill="url(#eHair)"/><ellipse cx="140" cy="132" rx="7" ry="9" fill="url(#eHair)"/>
        <ellipse cx="141" cy="146" rx="6.5" ry="8.5" fill="url(#eHair)"/><ellipse cx="141" cy="159" rx="6" ry="8" fill="url(#eHair)"/>
        <path d="M134 114 Q140 120 144 116 M136 128 Q142 134 146 130 M137 142 Q142 148 146 144 M137 155 Q142 161 146 157" stroke="#5a1e0e" stroke-width="1.2" fill="none"/>
        <path d="M135 166 L147 166 L146 171 L136 171 Z" fill="#2a9a8c"/>
        <path d="M138 171 Q136 180 139 186 M141 171 Q141 182 141 188 M144 171 Q146 180 143 186" stroke="#b24a26" stroke-width="2" fill="none" stroke-linecap="round"/>
      </g>
    </g>
    <!-- lunettes d'aviatrice relevées sur le front -->
    <path d="M64 70 Q100 52 136 70 L136 76 Q100 60 64 76 Z" fill="#4a2c1a"/>
    <path d="M64 72 Q100 56 136 72" stroke="#7a4a2a" stroke-width="1" fill="none"/>
    <g>
      <circle cx="84" cy="64" r="11.5" fill="url(#eBrass)"/><circle cx="84" cy="64" r="8.2" fill="url(#eLens)"/>
      <path d="M79 60 Q82 57 86 58" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".85"/>
      <circle cx="116" cy="64" r="11.5" fill="url(#eBrass)"/><circle cx="116" cy="64" r="8.2" fill="url(#eLens)"/>
      <path d="M111 60 Q114 57 118 58" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".85"/>
      <rect x="95" y="62" width="10" height="4" rx="1.5" fill="url(#eBrass)"/>
      <circle cx="84" cy="64" r="11.5" fill="none" stroke="#5a3a14" stroke-width=".8"/><circle cx="116" cy="64" r="11.5" fill="none" stroke="#5a3a14" stroke-width=".8"/>
    </g>
  </g>
</g>
<circle cx="100" cy="100" r="97" fill="none" stroke="#e8c070" stroke-width="3"/>
<circle cx="100" cy="100" r="93.5" fill="none" stroke="#7affa8" stroke-opacity=".35" stroke-width="1.5"/>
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
  { sel: '[data-b="shop"]', txt: "Construire : place de nouveaux bâtiments. Commence par ta Caserne d'escouade : c'est là que tu placeras tes héros pour qu'ils partent au combat !" },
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
  document.body.classList.add('hud-open'); // le tutoriel montre chaque cadre du menu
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
    <h3>Graphismes</h3>
    <div class="actions">
      <button class="btn ${S.opts.fx !== false ? 'go' : ''}" data-act="fxT">✨ Effets lumineux : ${S.opts.fx !== false ? 'activés' : 'coupés (plus fluide)'}</button>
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
    fxT: () => { S.opts.fx = S.opts.fx === false; save(); },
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
