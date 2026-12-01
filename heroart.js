'use strict';
/* =========================================================
   L'ARCHIPEL DE LUMÉRITE — portraits illustrés des héros
   Bustes adultes au style peint (même direction artistique qu'Elya) :
   visages aux traits marqués, regards déterminés, armures, capes,
   cicatrices, barbes, armes à l'épaule. Designs originaux.
   ========================================================= */
const HERO_ART = {
  lys:    { jaw: 0.1, skin: '#f6d2b8', hair: '#f2e2ee', hs: 'long', eye: '#c84a7a', brow: '#d8b8c8', coat: '#b8325a', coat2: '#6a1430', armor: '#e8e4f0', cape: '#5a0e2a', gear: 'circlet', weapon: 'rapier', mark: 'beauty', lip: '#b83a5a' },
  orvan:  { jaw: 1, skin: '#dca07c', hair: '#c8c4c4', hs: 'slick', eye: '#3a6aa8', brow: '#a8a4a4', beard: 'full', coat: '#1e3a7a', coat2: '#0e1a3a', armor: '#c9a25a', cape: '#0e1e4a', gear: 'tricorne', weapon: 'saber', scar: 'eye', age: 1 },
  selene: { jaw: 0.15, skin: '#f0dccc', hair: '#e6ecf8', hs: 'long', eye: '#6a8ad8', brow: '#c8ccd8', coat: '#5a6aa8', coat2: '#2a3060', armor: '#c8d0e8', cape: '#3a4880', gear: 'goggles', weapon: 'harpoon' },
  bram:   { jaw: 1, skin: '#c48a62', hair: '#3a2214', hs: 'bald', eye: '#6a4a2a', brow: '#3a2214', beard: 'braided', coat: '#6a3a1e', coat2: '#2e180c', armor: '#7a7e8a', fur: '#8a6a4a', weapon: 'hammer', scar: 'cheek', age: 1 },
  mira:   { jaw: 0.1, skin: '#ffd2b0', hair: '#ff6a2a', hs: 'bun', eye: '#e8a02a', brow: '#c84a1a', coat: '#d8a020', coat2: '#6a4a10', armor: '#c07838', gear: 'goggles', weapon: 'launcher', mark: 'freckles' },
  tobi:   { jaw: 0.6, skin: '#e8b890', hair: '#6a3a1e', hs: 'messy', eye: '#2a8a7a', brow: '#4a2a14', beard: 'stubble', coat: '#2a8a7a', coat2: '#123a34', armor: '#a07a4a', fur: '#e8dcc0', gear: 'cap', weapon: 'saber' },
  noor:   { jaw: 0.9, skin: '#8a5a3a', hair: '#1a1418', hs: 'short', eye: '#c88a3a', brow: '#140e10', beard: 'goatee', coat: '#3a5a6a', coat2: '#16262e', armor: '#8a929e', gear: 'band', weapon: 'anchor' },
  kael:   { jaw: 0.75, skin: '#d8a078', hair: '#1e120c', hs: 'long', eye: '#c84a2a', brow: '#1e120c', beard: 'stubble', coat: '#a8401e', coat2: '#4a1a0c', armor: '#5a4a40', cape: '#2a1a14', gear: 'bandana', weapon: 'daggers', scar: 'cheek' },
  pip:    { jaw: 0.4, skin: '#ffd9b8', hair: '#b8682e', hs: 'messy', eye: '#3a8ac8', brow: '#8a4a1e', coat: '#3a5a9a', coat2: '#1a2a4a', armor: '#c9a25a', gear: 'beanie', weapon: 'cutlass', mark: 'freckles', young: 1 },
  vesna:  { jaw: 0.2, skin: '#eec49c', hair: '#4a2a18', hs: 'braid', eye: '#4a9a4a', brow: '#3a2010', coat: '#4a7a3a', coat2: '#1e3a18', armor: '#8a6a4a', cape: '#2e4a22', gear: 'hood', weapon: 'harpoon' },
  ashka:  { jaw: 0.25, skin: '#e8b898', hair: '#1a1014', hs: 'long', eye: '#ff7a3a', brow: '#1a1014', coat: '#3a1a1a', coat2: '#140808', armor: '#5a3a3a', cape: '#7a1a10', gear: 'circlet', weapon: 'flameblade', scar: 'eye', glow: '#ff6a3a' },
};
const RAR_BG = { L: ['#ffcf6a', '#a8641a', '#3a2008'], E: ['#c89aff', '#5a2aa8', '#1a0c3a'], R: ['#8ac8ff', '#2a5aa8', '#0c1a3a'], C: ['#c8ccd8', '#5a6070', '#1a1c24'] };
const PORTRAITS = {};
function shadeHex(h, f) { const n = parseInt(h.slice(1), 16), c = v => Math.max(0, Math.min(255, Math.round(v * f))).toString(16).padStart(2, '0'); return '#' + c(n >> 16 & 255) + c(n >> 8 & 255) + c(n & 255); }
function heroSVG(id) {
  const A = HERO_ART[id] || HERO_ART.pip, H = HEROES[id], bg = RAR_BG[H.r], j = A.jaw, w = 28 + 3 * j, y0 = A.young ? 2 : 0;
  const sk = A.skin, skD = shadeHex(sk, 0.78), skL = shadeHex(sk, 1.08), hr = A.hair, hrD = shadeHex(hr, 0.6), hrL = shadeHex(hr, 1.35);
  const p = id; // préfixe des identifiants (évite les collisions)
  const face = `M${100 - w} 84 Q${100 - w} ${114 + j * 5} ${100 - w + 12 - j * 3} ${126 + j * 3} Q${94 - j * 3} ${135 + j} 100 ${136 + j * 1.5} Q${106 + j * 3} ${135 + j} ${100 + w - 12 + j * 3} ${126 + j * 3} Q${100 + w} ${114 + j * 5} ${100 + w} 84 Q${100 + w - 2} 56 100 55 Q${100 - w + 2} 56 ${100 - w} 84 Z`;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs>
  <radialGradient id="${p}bg" cx="50%" cy="80%" r="90%"><stop offset="0" stop-color="${bg[0]}"/><stop offset=".45" stop-color="${bg[1]}"/><stop offset="1" stop-color="${bg[2]}"/></radialGradient>
  <linearGradient id="${p}sk" x1="0" x2="1"><stop offset="0" stop-color="${skD}"/><stop offset=".45" stop-color="${sk}"/><stop offset="1" stop-color="${skL}"/></linearGradient>
  <linearGradient id="${p}hr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hrL}"/><stop offset=".5" stop-color="${hr}"/><stop offset="1" stop-color="${hrD}"/></linearGradient>
  <linearGradient id="${p}co" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shadeHex(A.coat, 1.25)}"/><stop offset=".55" stop-color="${A.coat}"/><stop offset="1" stop-color="${A.coat2}"/></linearGradient>
  <linearGradient id="${p}ar" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shadeHex(A.armor, 1.45)}"/><stop offset=".45" stop-color="${A.armor}"/><stop offset="1" stop-color="${shadeHex(A.armor, 0.45)}"/></linearGradient>
  <radialGradient id="${p}ir" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="${shadeHex(A.eye, 1.6)}"/><stop offset=".6" stop-color="${A.eye}"/><stop offset="1" stop-color="${shadeHex(A.eye, 0.4)}"/></radialGradient>
  <linearGradient id="${p}rim" x1="0" x2="1"><stop offset=".55" stop-color="#ffc890" stop-opacity="0"/><stop offset="1" stop-color="#ffc890" stop-opacity=".5"/></linearGradient>
  <radialGradient id="${p}vg" cx="50%" cy="45%" r="60%"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
  <clipPath id="${p}fr"><circle cx="100" cy="100" r="98"/></clipPath><clipPath id="${p}fc"><path d="${face}"/></clipPath></defs>
  <g clip-path="url(#${p}fr)"><rect width="200" height="200" fill="url(#${p}bg)"/>`;
  // rayons de lumière derrière le héros
  s += `<g opacity=".18" fill="#fff">${[0, 1, 2, 3, 4, 5].map(i => `<path d="M100 120 L${20 + i * 32} -10 L${34 + i * 32} -10 Z"/>`).join('')}</g>`;
  if (A.glow) s += `<circle cx="100" cy="120" r="80" fill="${A.glow}" opacity=".25"/>`;
  // arme derrière l'épaule
  const W2 = {
    rapier: `<path d="M150 200 L162 40" stroke="#e8ecf4" stroke-width="3.5"/><path d="M150 200 L162 40" stroke="#fff" stroke-width="1" opacity=".8"/><path d="M146 168 Q160 156 170 172" stroke="#e8c070" stroke-width="3" fill="none"/>`,
    saber: `<path d="M152 200 Q170 110 150 36" stroke="#d8dde8" stroke-width="6" fill="none"/><path d="M152 200 Q170 110 150 36" stroke="#fff" stroke-width="1.5" fill="none" opacity=".7"/><rect x="140" y="160" width="26" height="6" rx="2" fill="#c9a25a"/>`,
    harpoon: `<path d="M156 200 L164 30" stroke="#8a5a34" stroke-width="5"/><path d="M164 18 L172 40 L164 36 L156 40 Z" fill="#dfe4ec" stroke="#5a6070"/>`,
    hammer: `<path d="M154 200 L160 60" stroke="#6a4428" stroke-width="7"/><rect x="138" y="34" width="46" height="30" rx="4" fill="url(#${p}ar)" stroke="#2a2a30" stroke-width="1.5"/><rect x="138" y="44" width="46" height="5" fill="#c9a25a"/>`,
    launcher: `<rect x="134" y="62" width="22" height="120" rx="8" transform="rotate(12 145 120)" fill="#8a6a3a" stroke="#3a2a18"/><circle cx="160" cy="66" r="12" fill="#3a2a18"/><circle cx="160" cy="66" r="7" fill="#ffb060" opacity=".8"/>`,
    anchor: `<path d="M158 200 L158 54" stroke="#5a606c" stroke-width="7"/><circle cx="158" cy="46" r="9" fill="none" stroke="#5a606c" stroke-width="5"/><path d="M134 74 Q158 96 182 74" stroke="#5a606c" stroke-width="6" fill="none"/>`,
    daggers: `<path d="M150 200 L170 76" stroke="#d8dde8" stroke-width="4"/><path d="M40 200 L28 80" stroke="#d8dde8" stroke-width="4"/><rect x="160" y="150" width="20" height="5" fill="#5a4030" transform="rotate(10 170 152)"/>`,
    cutlass: `<path d="M152 200 Q174 120 158 60" stroke="#d8dde8" stroke-width="7" fill="none"/><path d="M146 168 Q162 150 174 168" stroke="#c9a25a" stroke-width="4" fill="none"/>`,
    flameblade: `<path d="M150 200 L166 36" stroke="#ff8a3a" stroke-width="7"/><path d="M150 200 L166 36" stroke="#ffe0a0" stroke-width="2.5"/><circle cx="163" cy="70" r="22" fill="#ff6a20" opacity=".35"/><path d="M160 40 Q172 60 162 80 Q176 62 166 36 Z" fill="#ffd060" opacity=".8"/>`,
  }[A.weapon] || '';
  s += W2;
  // cheveux arrière
  if (A.hs === 'long' || A.hs === 'braid') s += `<path d="M${100 - w - 8} 86 Q${100 - w - 10} 38 100 34 Q${100 + w + 10} 38 ${100 + w + 8} 86 Q${100 + w + 14} 128 ${100 + w + 10} 160 L${100 - w - 10} 160 Q${100 - w - 14} 128 ${100 - w - 8} 86 Z" fill="url(#${p}hr)"/>`;
  // cape et corps
  if (A.cape) s += `<path d="M30 200 Q36 150 62 140 L138 140 Q164 150 170 200 Z" fill="${A.cape}"/>`;
  s += `<path d="M${16 + j * -4} 200 Q22 156 ${60 - j * 4} 146 Q80 140 90 138 L110 138 Q120 140 ${140 + j * 4} 146 Q178 156 ${184 + j * 4} 200 Z" fill="url(#${p}co)"/>`;
  s += `<path d="M90 138 L100 168 L110 138" fill="${A.coat2}" opacity=".7"/>`;
  // épaulières d'armure
  s += `<ellipse cx="${56 - j * 4}" cy="156" rx="${24 + j * 4}" ry="16" fill="url(#${p}ar)" stroke="#1a1418" stroke-width="1.5"/><ellipse cx="${144 + j * 4}" cy="156" rx="${24 + j * 4}" ry="16" fill="url(#${p}ar)" stroke="#1a1418" stroke-width="1.5"/>`;
  s += `<path d="M${40 - j * 4} 152 Q${56 - j * 4} 142 ${74 - j * 4} 150 M${126 + j * 4} 150 Q${144 + j * 4} 142 ${160 + j * 4} 152" stroke="#fff" stroke-opacity=".45" stroke-width="2" fill="none"/>`;
  if (A.fur) s += `<path d="M62 146 Q80 128 100 140 Q120 128 138 146 Q120 156 100 152 Q80 156 62 146 Z" fill="${A.fur}"/><path d="M68 146 Q84 136 100 144 Q116 136 132 146" stroke="#fff" stroke-opacity=".4" stroke-width="1.5" fill="none"/>`;
  // plastron et emblème de Lumérite
  s += `<path d="M78 160 Q100 152 122 160 L118 200 L82 200 Z" fill="url(#${p}ar)" opacity=".9" stroke="#1a1418"/><path d="M100 168 L106 178 L100 192 L94 178 Z" fill="#5af08a" stroke="#0e5a2a"/><circle cx="100" cy="180" r="12" fill="#7affa8" opacity=".25"/>`;
  // cou
  s += `<path d="M${90 - j * 2} 124 L${90 - j * 2} 146 Q100 151 ${110 + j * 2} 146 L${110 + j * 2} 124 Z" fill="${skD}"/>`;
  // oreilles + visage
  s += `<path d="M${100 - w} 92 Q${92 - w} 90 ${93 - w} 99 Q${94 - w} 106 ${100 - w + 1} 106 Z" fill="${skD}"/><path d="M${100 + w} 92 Q${108 + w} 90 ${107 + w} 99 Q${106 + w} 106 ${100 + w - 1} 106 Z" fill="${sk}"/>`;
  s += `<path d="${face}" fill="url(#${p}sk)"/>`;
  s += `<g clip-path="url(#${p}fc)"><rect x="50" y="50" width="100" height="100" fill="url(#${p}rim)"/><path d="M60 ${108 + j * 4} Q78 134 100 140 L60 142 Z" fill="${skD}" opacity=".5"/><ellipse cx="100" cy="66" rx="34" ry="9" fill="#000" opacity=".18"/>`;
  if (j > 0.5) s += `<path d="M${100 - w + 6} 108 Q${100 - w + 10} 124 ${92} 132" stroke="${skD}" stroke-width="3" fill="none" opacity=".5"/>`;
  s += `</g>`;
  // pommettes, rides
  s += `<path d="M${76 - j} 106 Q82 110 88 108" stroke="${skD}" stroke-width="1.2" fill="none" opacity=".6"/><path d="M${124 + j} 106 Q118 110 112 108" stroke="${skD}" stroke-width="1.2" fill="none" opacity=".5"/>`;
  if (A.age) s += `<path d="M77 91 L72 89 M77 94 L72 94 M123 91 L128 89 M123 94 L128 94" stroke="${skD}" stroke-width="1" opacity=".7"/><path d="M90 75 Q100 72 110 75" stroke="${skD}" stroke-width="1" fill="none" opacity=".6"/>`;
  if (A.mark === 'freckles') s += `<g fill="${shadeHex(sk, 0.62)}" opacity=".7">${[[80, 107], [84, 109], [87, 106], [113, 106], [116, 109], [120, 107], [98, 104], [103, 104]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".9"/>`).join('')}</g>`;
  if (A.mark === 'beauty') s += `<circle cx="117" cy="114" r="1.1" fill="#4a2a2a"/>`;
  // sourcils : regard déterminé (bout intérieur plus bas)
  s += `<path d="M76 ${85 + y0} Q85 ${79 + y0} 95 ${86 + y0}" stroke="${A.brow}" stroke-width="${2.6 + j * 1.2}" fill="none" stroke-linecap="round"/><path d="M105 ${86 + y0} Q115 ${79 + y0} 124 ${85 + y0}" stroke="${A.brow}" stroke-width="${2.6 + j * 1.2}" fill="none" stroke-linecap="round"/>`;
  // yeux : en amande, plus étroits (visage adulte)
  const eyeH = A.young ? 5 : 3.8;
  for (const [cx, sd] of [[86, -1], [114, 1]]) {
    s += `<path d="M${cx - 8} 96 Q${cx} ${96 - eyeH - 1} ${cx + 8} 96 Q${cx} ${96 + eyeH - 0.5} ${cx - 8} 96 Z" fill="#fbf4ec"/>`;
    s += `<circle cx="${cx + sd * 0.5}" cy="95.6" r="3.9" fill="url(#${p}ir)"/><circle cx="${cx + sd * 0.5}" cy="95.8" r="1.7" fill="#0a0a0c"/><circle cx="${cx + 1.4}" cy="94.2" r="1" fill="#fff"/>`;
    s += `<path d="M${cx - 8.5} 96 Q${cx} ${95 - eyeH - 1.5} ${cx + 8.5} 95.5" stroke="#1a0e0c" stroke-width="${A.jaw < 0.5 ? 2 : 1.6}" fill="none" stroke-linecap="round"/>`;
    s += `<path d="M${cx - 7} ${98.5} Q${cx} ${100.5} ${cx + 7} 98.5" stroke="${skD}" stroke-width=".9" fill="none" opacity=".8"/>`;
    s += `<path d="M${cx - 7} ${91 - eyeH * 0.4} Q${cx} ${88 - eyeH * 0.4} ${cx + 7} ${91 - eyeH * 0.4}" stroke="${skD}" stroke-width=".9" fill="none" opacity=".6"/>`;
  }
  if (A.jaw < 0.5) s += `<path d="M77.5 96 L74.5 94.3 M122.5 96 L125.5 94.3" stroke="#1a0e0c" stroke-width="1.4" stroke-linecap="round"/>`;
  // nez
  s += `<path d="M99 97 Q97 109 95 ${112 + j} Q99 ${115 + j} 104 ${113 + j}" stroke="${skD}" stroke-width="${1.4 + j * 0.6}" fill="none" stroke-linecap="round"/><path d="M101.5 99 L102.5 109" stroke="#fff" stroke-width="1.6" opacity=".25"/>`;
  // bouche : léger sourire en coin
  s += `<path d="M${92 - j} ${122 + j} Q100 ${124 + j} ${108 + j} ${121 + j}" stroke="${shadeHex(A.lip || skD, 0.85)}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  if (A.lip) s += `<path d="M93 122 Q100 127 107 121.5 Q100 124 93 122 Z" fill="${A.lip}" opacity=".85"/>`;
  else s += `<path d="M95 ${125.5 + j} Q100 ${127 + j} 105 ${125.5 + j}" stroke="${skD}" stroke-width="1" fill="none" opacity=".6"/>`;
  // cicatrices
  if (A.scar === 'eye') s += `<path d="M110 82 L117 106" stroke="#b86a5a" stroke-width="1.8" stroke-linecap="round"/><path d="M110 82 L117 106" stroke="#ffd8c8" stroke-width=".6" opacity=".7"/>`;
  if (A.scar === 'cheek') s += `<path d="M76 112 L86 118 M78 110 L80 115" stroke="#a85a4a" stroke-width="1.6" stroke-linecap="round"/>`;
  // barbe
  const bc = A.hair === '#c8c4c4' ? '#d8d4d4' : hr;
  if (A.beard === 'full') s += `<path d="M${100 - w + 2} 102 Q${100 - w + 4} 130 ${88} 142 Q100 150 112 142 Q${100 + w - 4} 130 ${100 + w - 2} 102 Q${108 + w * 0.2} 116 100 117 Q${92 - w * 0.2} 116 ${100 - w + 2} 102 Z" fill="${bc}"/><path d="M88 119 Q100 114 112 119 Q106 122 100 121 Q94 122 88 119 Z" fill="${shadeHex(bc, 0.85)}"/><path d="M92 132 Q100 136 108 132" stroke="${shadeHex(bc, 1.25)}" stroke-width="1" fill="none"/>`;
  if (A.beard === 'braided') s += `<path d="M${100 - w + 2} 104 Q${100 - w + 6} 132 90 140 L94 172 L106 172 L110 140 Q${100 + w - 6} 132 ${100 + w - 2} 104 Q100 120 ${100 - w + 2} 104 Z" fill="${hr}"/><path d="M88 119 Q100 113 112 119 Q100 123 88 119 Z" fill="${hrD}"/>${[148, 156, 164].map(y => `<path d="M94 ${y} Q100 ${y + 4} 106 ${y}" stroke="${hrD}" stroke-width="1.5" fill="none"/>`).join('')}<rect x="95" y="160" width="10" height="4" fill="#c9a25a"/>`;
  if (A.beard === 'goatee') s += `<path d="M93 128 Q100 ${140 + j * 2} 107 128 Q100 131 93 128 Z" fill="${hr}"/><path d="M90 119 Q100 115 110 119 Q100 121 90 119 Z" fill="${hr}"/>`;
  if (A.beard === 'stubble') s += `<g clip-path="url(#${p}fc)"><rect x="60" y="111" width="80" height="40" fill="${hr}" opacity=".22"/><path d="M88 119 Q100 115 112 119 Q100 121 88 119 Z" fill="${hr}" opacity=".55"/></g>`;
  // cheveux avant
  const HS = {
    long: `<path d="M${100 - w - 2} 92 Q${100 - w - 8} 50 100 44 Q${100 + w + 8} 50 ${100 + w + 2} 92 Q${100 + w - 2} 70 114 62 Q114 74 106 80 Q104 66 94 62 Q90 72 80 76 Q84 66 82 62 Q${100 - w + 2} 72 ${100 - w - 2} 92 Z" fill="url(#${p}hr)"/><path d="M${100 - w - 2} 92 Q${100 - w - 6} 120 ${100 - w} 146 Q${100 - w - 12} 120 ${100 - w - 8} 98 Z" fill="url(#${p}hr)"/>`,
    braid: `<path d="M${100 - w - 2} 92 Q${100 - w - 6} 50 100 45 Q${100 + w + 6} 50 ${100 + w + 2} 92 Q${100 + w - 4} 68 100 64 Q${100 - w + 4} 68 ${100 - w - 2} 92 Z" fill="url(#${p}hr)"/>${[118, 132, 146, 160].map((y, i) => `<ellipse cx="${100 + w + 8 + i}" cy="${y}" rx="6.5" ry="8.5" fill="url(#${p}hr)" stroke="${hrD}"/>`).join('')}`,
    bun: `<circle cx="100" cy="40" r="14" fill="url(#${p}hr)"/><path d="M${100 - w - 1} 90 Q${100 - w - 4} 50 100 46 Q${100 + w + 4} 50 ${100 + w + 1} 90 Q${100 + w - 4} 66 106 62 Q100 70 94 62 Q${100 - w + 4} 66 ${100 - w - 1} 90 Z" fill="url(#${p}hr)"/>`,
    slick: `<path d="M${100 - w} 86 Q${100 - w - 2} 48 100 46 Q${100 + w + 2} 48 ${100 + w} 86 Q${100 + w - 6} 62 100 60 Q${100 - w + 6} 62 ${100 - w} 86 Z" fill="url(#${p}hr)"/><path d="M80 56 Q100 50 120 58 M84 62 Q100 56 116 62" stroke="${hrL}" stroke-width="1.5" fill="none" opacity=".7"/>`,
    short: `<path d="M${100 - w} 88 Q${100 - w - 2} 50 100 48 Q${100 + w + 2} 50 ${100 + w} 88 Q${100 + w - 4} 66 112 62 Q100 60 88 62 Q${100 - w + 4} 66 ${100 - w} 88 Z" fill="url(#${p}hr)"/>`,
    messy: `<path d="M${100 - w - 2} 90 Q${100 - w - 6} 50 100 44 Q${100 + w + 6} 50 ${100 + w + 2} 90 L${100 + w - 2} 76 L118 70 L114 78 L106 64 L102 76 L94 64 L90 76 L82 68 L80 78 L${100 - w + 2} 74 Z" fill="url(#${p}hr)"/>`,
    bald: `<ellipse cx="94" cy="64" rx="12" ry="5" fill="#fff" opacity=".2"/>`,
  };
  s += HS[A.hs] || '';
  // couvre-chefs
  const G = {
    tricorne: `<path d="M50 70 Q100 34 150 70 Q130 56 100 54 Q70 56 50 70 Z" fill="#14182a" stroke="#c9a25a" stroke-width="2"/><path d="M66 62 Q100 18 134 62 Q100 50 66 62 Z" fill="#1e2a4a"/><circle cx="100" cy="50" r="4" fill="#c9a25a"/><path d="M104 46 Q120 30 126 40" stroke="#e8e4f0" stroke-width="3" fill="none"/>`,
    goggles: `<path d="M${100 - w - 4} 70 Q100 54 ${100 + w + 4} 70 L${100 + w + 4} 76 Q100 60 ${100 - w - 4} 76 Z" fill="#3a2418"/><circle cx="86" cy="64" r="10" fill="#c9a25a" stroke="#5a3a14"/><circle cx="86" cy="64" r="7" fill="#6ad8c8"/><circle cx="114" cy="64" r="10" fill="#c9a25a" stroke="#5a3a14"/><circle cx="114" cy="64" r="7" fill="#6ad8c8"/><path d="M82 60 Q85 58 88 59 M110 60 Q113 58 116 59" stroke="#fff" stroke-width="1.5" fill="none"/>`,
    circlet: `<path d="M${100 - w} 74 Q100 62 ${100 + w} 74" stroke="#e8c060" stroke-width="2.5" fill="none"/><path d="M100 62 L104 70 L100 78 L96 70 Z" fill="${A.glow || '#5af08a'}" stroke="#7a5a1a"/>`,
    bandana: `<path d="M${100 - w - 2} 78 Q${100 - w - 4} 46 100 44 Q${100 + w + 4} 46 ${100 + w + 2} 78 Q100 64 ${100 - w - 2} 78 Z" fill="#a8241a"/><path d="M${100 + w} 70 Q${100 + w + 16} 74 ${100 + w + 20} 92 Q${100 + w + 10} 84 ${100 + w + 2} 80 Z" fill="#8a1a12"/><g fill="#fff" opacity=".6"><circle cx="90" cy="56" r="1.5"/><circle cx="104" cy="52" r="1.5"/><circle cx="114" cy="60" r="1.5"/></g>`,
    cap: `<path d="M${100 - w - 1} 74 Q${100 - w - 2} 44 100 42 Q${100 + w + 2} 44 ${100 + w + 1} 74 Z" fill="#e8c060" stroke="#8a6a20"/><path d="M${100 - w - 4} 72 Q100 80 ${100 + w + 18} 70 Q100 66 ${100 - w - 4} 72 Z" fill="#c89a3a"/><circle cx="100" cy="54" r="4" fill="#5af08a"/>`,
    beanie: `<path d="M${100 - w - 2} 76 Q${100 - w - 2} 38 100 36 Q${100 + w + 2} 38 ${100 + w + 2} 76 Z" fill="#c84a3a"/><rect x="${100 - w - 3}" y="68" width="${2 * w + 6}" height="10" rx="4" fill="#a83a2a"/><circle cx="100" cy="34" r="7" fill="#f4ecdc"/>`,
    band: `<rect x="${100 - w - 1}" y="66" width="${2 * w + 2}" height="7" rx="3" fill="#c8a050"/>`,
    hood: `<path d="M${100 - w - 14} 140 Q${100 - w - 18} 40 100 32 Q${100 + w + 18} 40 ${100 + w + 14} 140 Q${100 + w + 6} 90 ${100 + w} 74 Q100 50 ${100 - w} 74 Q${100 - w - 6} 90 ${100 - w - 14} 140 Z" fill="${A.cape || '#2e4a22'}"/><path d="M${100 - w} 74 Q100 50 ${100 + w} 74" stroke="#fff" stroke-opacity=".25" stroke-width="2" fill="none"/>`,
  };
  s += G[A.gear] || '';
  s += `<rect width="200" height="200" fill="url(#${p}vg)"/></g>`;
  s += `<circle cx="100" cy="100" r="97" fill="none" stroke="${bg[0]}" stroke-width="3"/></svg>`;
  return s;
}
function heroPortraitURL(id) {
  if (!PORTRAITS[id]) PORTRAITS[id] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(heroSVG(id));
  return PORTRAITS[id];
}
