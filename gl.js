'use strict';
/* =========================================================
   L'ARCHIPEL DE LUMÉRITE — rendu 3D de l'île (Three.js)
   La caméra orthographique reproduit exactement la projection
   isométrique du jeu : les clics, le placement et l'interface 2D
   (barres, bulles, minuteurs) restent alignés sur les modèles 3D.
   Monde : X = case gx, Z = case gy, Y = hauteur (1 unité = 39,19 px).
   ========================================================= */
const GL = { ok: false };
(function () {
  if (!window.THREE) return;
  let R;
  try { R = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return; }
  if (!R.getContext()) return;
  GL.ok = true; GL.canvas = R.domElement;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  R.setClearColor(0x000000, 0);

  /* ---------- post-traitement : lueur (bloom) + étalonnage ----------
     scène → cible HDR → extraction des zones lumineuses → flou à 2 échelles → composition
     (tonemapping ACES, sRGB, saturation, teinte chaude). Désactivable dans les options. */
  const fxOk = R.capabilities.isWebGL2 && (R.extensions.has('EXT_color_buffer_float') || R.extensions.has('EXT_color_buffer_half_float'));
  const fsScene = new THREE.Scene(), fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; fsScene.add(quad);
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const mBright = new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, th: { value: 1.35 } }, vertexShader: VS, depthTest: false, depthWrite: false,
    fragmentShader: 'uniform sampler2D tDiffuse; uniform float th; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); float l = max(max(c.r, c.g), c.b); float k = smoothstep(th, th + 1.2, l); gl_FragColor = vec4(c.rgb * k, 1.0); }' });
  const mBlur = new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, dir: { value: new THREE.Vector2() } }, vertexShader: VS, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 dir; varying vec2 vUv;
      void main(){ vec3 s = texture2D(tDiffuse, vUv).rgb * 0.227027;
        s += texture2D(tDiffuse, vUv + dir * 1.3846).rgb * 0.316216; s += texture2D(tDiffuse, vUv - dir * 1.3846).rgb * 0.316216;
        s += texture2D(tDiffuse, vUv + dir * 3.2308).rgb * 0.070270; s += texture2D(tDiffuse, vUv - dir * 3.2308).rgb * 0.070270;
        gl_FragColor = vec4(s, 1.0); }` });
  const mComp = new THREE.ShaderMaterial({ uniforms: { tScene: { value: null }, tB1: { value: null }, tB2: { value: null }, exposure: { value: 1.0 }, strength: { value: 1.0 } }, vertexShader: VS, depthTest: false, depthWrite: false, transparent: false,
    fragmentShader: `uniform sampler2D tScene, tB1, tB2; uniform float exposure, strength; varying vec2 vUv;
      vec3 aces(vec3 x){ x *= 0.6; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      void main(){
        vec4 s = texture2D(tScene, vUv); float a = s.a;
        vec3 c = a > 0.001 ? s.rgb / a : vec3(0.0);
        c = aces(c * exposure);
        float L = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(L), c, 0.9);
        c = mix(c * vec3(0.92, 0.96, 1.06), c * vec3(1.05, 1.0, 0.9), smoothstep(0.15, 0.7, L));
        c = (c - 0.5) * 1.12 + 0.5; c = max(c, 0.0);
        c = srgb(clamp(c, 0.0, 1.0)) * a;
        vec3 bl = (texture2D(tB1, vUv).rgb * 0.9 + texture2D(tB2, vUv).rgb * 0.8) * strength;
        vec3 b = srgb(aces(bl * 0.9));
        float ba = clamp(max(max(b.r, b.g), b.b), 0.0, 1.0);
        gl_FragColor = vec4(c + b * (1.0 - a * 0.35), clamp(a + ba * (1.0 - a), 0.0, 1.0)); }` });
  let rtS = null, rtA, rtB, rtC, rtD, rtW = 0, rtH = 0;
  function ensureRT() {
    const w = Math.max(2, Math.floor(W * R.getPixelRatio())), h = Math.max(2, Math.floor(H * R.getPixelRatio()));
    if (rtS && w === rtW && h === rtH) return;
    for (const r of [rtS, rtA, rtB, rtC, rtD]) if (r) r.dispose();
    const o = { type: THREE.HalfFloatType, depthBuffer: false };
    rtS = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    rtA = new THREE.WebGLRenderTarget(w >> 1, h >> 1, o); rtB = new THREE.WebGLRenderTarget(w >> 1, h >> 1, o);
    rtC = new THREE.WebGLRenderTarget(w >> 2, h >> 2, o); rtD = new THREE.WebGLRenderTarget(w >> 2, h >> 2, o);
    rtW = w; rtH = h;
  }
  function pass(m, target) { quad.material = m; R.setRenderTarget(target); R.render(fsScene, fsCam); }
  function blur(src, tmp, dst, w, h, k) {
    mBlur.uniforms.tDiffuse.value = src.texture; mBlur.uniforms.dir.value.set(k / w, 0); pass(mBlur, tmp);
    mBlur.uniforms.tDiffuse.value = tmp.texture; mBlur.uniforms.dir.value.set(0, k / h); pass(mBlur, dst);
  }
  GL.fxOk = fxOk;
  function present(sc, cm, bloomK = 1) {
    if (!fxOk || (window.S && S.opts && S.opts.fx === false)) { R.toneMapping = THREE.ACESFilmicToneMapping; R.setRenderTarget(null); R.render(sc, cm); return; }
    ensureRT();
    R.toneMapping = THREE.NoToneMapping;
    R.setRenderTarget(rtS); R.clear(); R.render(sc, cm);
    mBright.uniforms.tDiffuse.value = rtS.texture; pass(mBright, rtA);
    blur(rtA, rtB, rtA, rtA.width, rtA.height, 1.2);
    blur(rtA, rtD, rtC, rtC.width, rtC.height, 1.6);   // échelle large : l'image demi-taille est floutée dans le quart de taille
    blur(rtC, rtD, rtC, rtC.width, rtC.height, 2.2);
    mComp.uniforms.tScene.value = rtS.texture; mComp.uniforms.tB1.value = rtA.texture; mComp.uniforms.tB2.value = rtC.texture;
    mComp.uniforms.exposure.value = 1.0; mComp.uniforms.strength.value = bloomK * 0.6;
    pass(mComp, null);
  }

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
  const K = 32 * Math.SQRT2, C30 = Math.cos(Math.PI / 6);
  const FWD = new THREE.Vector3(-C30 / Math.SQRT2, -0.5, -C30 / Math.SQRT2);
  const PX = 1 / 39.19; // pixels → unités de hauteur

  /* ---------- lumière : couchant chaud à gauche, ciel violet ---------- */
  const hemi = new THREE.HemisphereLight(0xc8c4dc, 0x4a4434, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffd8b0, 3.0);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0x8a7aff, 0.55); scene.add(fill, fill.target);
  const coreLight = new THREE.PointLight(0x70ffa0, 6, 9, 1.4); scene.add(coreLight);
  // reflets : un ciel de couchant (violet en haut, orangé à l'horizon) sert d'environnement aux métaux et au verre
  {
    const es = new THREE.Scene(), sg = new THREE.SphereGeometry(50, 32, 16), cols = [], p = sg.attributes.position;
    const top = new THREE.Color('#3a2a6a'), mid = new THREE.Color('#b06a8a'), hor = new THREE.Color('#ffb070'), low = new THREE.Color('#4a5a3a');
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50, c = y > 0.25 ? mid.clone().lerp(top, (y - 0.25) / 0.75) : y > -0.05 ? hor.clone().lerp(mid, (y + 0.05) / 0.3) : low; cols.push(c.r, c.g, c.b); }
    sg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    es.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const sunDisk = new THREE.Mesh(new THREE.SphereGeometry(4, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff0c0' })); sunDisk.position.set(-30, 12, 30); es.add(sunDisk);
    const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(es, 0.04).texture; pm.dispose();
  }

  /* ---------- textures procédurales ---------- */
  function texCanvas(size, draw, rep = true) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    t.anisotropy = 4; return t;
  }
  const rnd0 = seeded(1234);
  const noise = (g, s, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd0() < 0.5 ? '0,0,0' : '255,255,255'},${rnd0() * a})`; g.fillRect(rnd0() * s, rnd0() * s, 1 + rnd0() * 3, 1 + rnd0() * 3); } };
  const TEX = {
    planks: texCanvas(256, (g, s) => { g.fillStyle = '#e8e0d8'; g.fillRect(0, 0, s, s); noise(g, s, 1500, 0.06);
      for (let i = 0; i < 6; i++) { const y = i * s / 6; g.fillStyle = 'rgba(60,40,30,.35)'; g.fillRect(0, y, s, 2); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, y + 2, s, 1);
        for (let k = 0; k < 3; k++) { g.strokeStyle = 'rgba(90,60,40,.12)'; g.beginPath(); g.moveTo(0, y + 8 + k * 9); g.bezierCurveTo(s * 0.3, y + 4 + k * 9, s * 0.6, y + 12 + k * 9, s, y + 7 + k * 9); g.stroke(); }
        const off = (i % 2) * s / 2; g.fillStyle = 'rgba(60,40,30,.3)'; g.fillRect((off + s * 0.45) % s, y, 2, s / 6); } }),
    stone: texCanvas(256, (g, s) => { g.fillStyle = '#d0ccd4'; g.fillRect(0, 0, s, s); const rows = 4, rh = s / rows;
      for (let r = 0; r < rows; r++) { let x = (r % 2) * -30; while (x < s) { const w = 50 + rnd0() * 40; const v = 200 + rnd0() * 40 | 0;
        g.fillStyle = `rgb(${v},${v - 4},${v + 6})`; g.fillRect(x + 3, r * rh + 3, w - 6, rh - 6); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x + 3, r * rh + 3, w - 6, 3); x += w; } }
      noise(g, s, 2500, 0.08); }),
    tiles: texCanvas(256, (g, s) => { g.fillStyle = '#e4dcd8'; g.fillRect(0, 0, s, s); const rows = 6, rh = s / rows;
      for (let r = 0; r < rows; r++) for (let i = -1; i < 9; i++) { const x = i * 32 + (r % 2) * 16, y = r * rh;
        const gr = g.createLinearGradient(0, y, 0, y + rh); gr.addColorStop(0, '#f4ece8'); gr.addColorStop(1, '#b8aca8');
        g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 32, y); g.lineTo(x + 32, y + rh - 6); g.quadraticCurveTo(x + 16, y + rh + 4, x, y + rh - 6); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(60,40,40,.35)'; g.lineWidth = 1.5; g.stroke(); }
      noise(g, s, 1500, 0.06); }),
    brick: texCanvas(256, (g, s) => { g.fillStyle = '#b8b0b0'; g.fillRect(0, 0, s, s); const rows = 8, rh = s / rows;
      for (let r = 0; r < rows; r++) for (let i = -1; i < 5; i++) { const x = i * 64 + (r % 2) * 32, v = 215 + rnd0() * 35 | 0; g.fillStyle = `rgb(${v},${v - 8},${v - 8})`; g.fillRect(x + 2, r * rh + 2, 60, rh - 4); }
      noise(g, s, 2000, 0.07); }),
    metal: texCanvas(128, (g, s) => { g.fillStyle = '#e0e2e8'; g.fillRect(0, 0, s, s); noise(g, s, 800, 0.05); g.fillStyle = 'rgba(40,40,60,.35)';
      for (let i = 8; i < s; i += 24) { g.beginPath(); g.arc(i, 6, 2.2, 0, 7); g.arc(i, s - 6, 2.2, 0, 7); g.fill(); } g.fillRect(0, s / 2, s, 1.5); }),
    grass: texCanvas(512, (g, s) => {
      g.fillStyle = '#6cb262'; g.fillRect(0, 0, s, s);
      const r = seeded(77);
      for (let i = 0; i < 90; i++) { const x = r() * s, y = r() * s, rr = 20 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rr);
        const c = r() < 0.5 ? '50,115,60' : '175,225,120'; gr.addColorStop(0, `rgba(${c},.32)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
      for (let i = 0; i < 9000; i++) { const x = r() * s, y = r() * s, v = r(); g.strokeStyle = v < 0.4 ? 'rgba(45,110,55,.55)' : v < 0.85 ? 'rgba(150,215,115,.5)' : 'rgba(225,250,170,.55)';
        g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 2 - r() * 4); g.stroke(); }
      for (let i = 0; i < 16; i++) { const x = r() * s, y = r() * s, col = ['#fff6d0', '#ffd35a', '#ff9ac0', '#c8b0ff', '#ff7a6a'][Math.floor(r() * 5)];
        for (let j = 0; j < 10; j++) { g.fillStyle = col; g.beginPath(); g.arc(x + (r() - 0.5) * 26, y + (r() - 0.5) * 26, 1.8, 0, 7); g.fill(); } }
    }),
    glow: texCanvas(128, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); }, false),
  };

  /* ---------- matériaux photoréalistes (textures CC0 intégrées dans tex.js) ---------- */
  const texCache = {}, TEX_IMG = {};
  // préchargement : toutes les images décodées dès le lancement
  if (typeof TEX_DATA !== 'undefined') for (const k in TEX_DATA) { const im = new Image(); im.src = TEX_DATA[k]; TEX_IMG[k] = im; }
  function ptex(key, srgb, rep) {
    const id = key + rep[0] + 'x' + rep[1];
    if (texCache[id]) return texCache[id];
    if (typeof TEX_DATA === 'undefined' || !TEX_DATA[key]) return null;
    const im = TEX_IMG[key], t = new THREE.Texture(im);
    if (im.complete && im.naturalWidth) t.needsUpdate = true; else im.addEventListener('load', () => { t.needsUpdate = true; });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return (texCache[id] = t);
  }
  function pbr(name, rep = [1, 1], o = {}) {
    const map = ptex(name + 'diff', true, rep);
    if (!map) return new THREE.MeshStandardMaterial({ color: o.color || '#777', roughness: 0.9 });
    const m = new THREE.MeshStandardMaterial({ map, normalMap: ptex(name + 'nor', false, rep), roughness: 0.92, envMapIntensity: 0.35, normalScale: new THREE.Vector2(o.ns || 1.2, o.ns || 1.2), metalness: 0 });
    // multiplicateur de luminosité en espace linéaire (les textures réalistes sont sombres)
    const k = o.k || [1.8, 1.8, 1.8]; m.color.setRGB(k[0], k[1], k[2], THREE.LinearSRGBColorSpace);
    return m;
  }
  // rocher organique : icosaèdre subdivisé, bosselé, ombrage lisse
  function rockGeo(r, seed, flat = 0.75) {
    const geo = new THREE.IcosahedronGeometry(r, 2), p = geo.attributes.position, rr = seeded(seed);
    const ph = [rr() * 6, rr() * 6, rr() * 6];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = 1 + Math.sin(x * 3.1 + ph[0]) * 0.12 + Math.sin(y * 4.3 + ph[1]) * 0.1 + Math.sin(z * 5.7 + ph[2]) * 0.08;
      p.setXYZ(i, x * n, (y > 0 ? y * flat : y * 0.35) * n, z * n);
    }
    geo.computeVertexNormals();
    // coordonnées de texture par projection (pas d'étirement)
    const uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 0.8 + p.getY(i) * 0.3, p.getZ(i) * 0.8 + p.getY(i) * 0.5);
    return geo;
  }

  /* ---------- matériaux et géométries ---------- */
  const MATS = new Map();
  function mat(color, o = {}) {
    const key = color + '|' + (o.tex || '') + '|' + (o.em || '') + '|' + (o.op || '') + '|' + (o.flat ? 1 : 0) + '|' + (o.rough ?? '') + '|' + (o.metal ?? '');
    if (MATS.has(key)) return MATS.get(key);
    const m = new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.85, metalness: o.metal ?? 0, flatShading: !!o.flat });
    if (o.tex) m.map = TEX[o.tex];
    if (o.em) { m.emissive = new THREE.Color(o.em); m.emissiveIntensity = o.ei ?? 1.4; }
    if (o.op) { m.transparent = true; m.opacity = o.op; m.depthWrite = false; }
    MATS.set(key, m); return m;
  }
  function boxGeo(w, h, d) {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const j = f * 4 + i; uv.setXY(j, uv.getX(j) * dims[f][0], uv.getY(j) * dims[f][1]); }
    return g;
  }
  function mesh(geo, m, x = 0, y = 0, z = 0, sh = true) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = sh; o.receiveShadow = true; return o; }
  // boîte posée au sol (y = bas)
  // boîte aux arêtes biseautées (accroche la lumière comme un vrai modèle), mise en cache par taille
  const BEV = new Map();
  function bevelGeo(w, h, d) {
    const k = w.toFixed(3) + h.toFixed(3) + d.toFixed(3);
    if (BEV.has(k)) return BEV.get(k);
    const b = Math.min(0.035, Math.min(w, h, d) * 0.18), sh = new THREE.Shape();
    sh.moveTo(-w / 2 + b, -h / 2 + b); sh.lineTo(w / 2 - b, -h / 2 + b); sh.lineTo(w / 2 - b, h / 2 - b); sh.lineTo(-w / 2 + b, h / 2 - b); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1 });
    geo.translate(0, 0, -(d - 2 * b) / 2); geo.computeVertexNormals();
    BEV.set(k, geo); return geo;
  }
  const box = (g, w, h, d, m, x = 0, y = 0, z = 0) => { const big = Math.min(w, h, d) > 0.09 && !(m && m.transparent); const o = mesh(big ? bevelGeo(w, h, d) : boxGeo(w, h, d), m, x, y + h / 2, z); g.add(o); return o; };
  const cyl = (g, rt, rb, h, m, x = 0, y = 0, z = 0, seg = 20) => { const o = mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y + h / 2, z); g.add(o); return o; };
  const sph = (g, r, m, x = 0, y = 0, z = 0, seg = 16) => { const o = mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.75 | 0)), m, x, y, z); g.add(o); return o; };
  const dome = (g, r, m, x = 0, y = 0, z = 0) => { const o = mesh(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), m, x, y, z); g.add(o); return o; };
  const cone = (g, r, h, m, x = 0, y = 0, z = 0, seg = 16) => { const o = mesh(new THREE.ConeGeometry(r, h, seg), m, x, y + h / 2, z); g.add(o); return o; };
  function glowSprite(color, size, op = 0.8) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
    sp.scale.set(size, size, 1); return sp;
  }
  // toit à deux pans : len = longueur du faîte, span = largeur, axis 'x' ou 'z'
  function roof(g, len, span, rh, color, axis, y, x = 0, z = 0, gableCol = null) {
    const sh = new THREE.Shape(); sh.moveTo(-span / 2 - 0.08, 0); sh.lineTo(span / 2 + 0.08, 0); sh.lineTo(0, rh); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: len + 0.16, bevelEnabled: false });
    geo.translate(0, 0, -(len + 0.16) / 2);
    if (axis === 'x') geo.rotateY(Math.PI / 2);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.2, uv.getY(i) * 1.6);
    const o = mesh(geo, [mat(gableCol || shade(color, 0.85), { tex: 'planks' }), mat(color, { tex: 'tiles' })], x, y, z);
    g.add(o);
    // faîtière
    const rg = mesh(new THREE.CylinderGeometry(0.045, 0.045, len + 0.2, 8), mat(shade(color, 0.6)), x, y + rh, z);
    if (axis === 'x') rg.rotation.z = Math.PI / 2; else rg.rotation.x = Math.PI / 2;
    g.add(rg); return o;
  }
  // fenêtres et portes sur les faces visibles (+X et +Z)
  const WIN_ON = () => mat('#ffcf80', { em: '#ff9a30', ei: 1.6 }), WIN_OFF = () => mat('#2a3040', { rough: 0.3 });
  function win(g, face, hw, hd, u, v, w, h, on = true) {
    const fr = mat('#5a3d2a'), pane = on ? WIN_ON() : WIN_OFF();
    if (face === 'x') { box(g, 0.03, h + 0.06, w + 0.06, fr, hw + 0.01, v - 0.03, u); box(g, 0.035, h, w, pane, hw + 0.02, v, u); box(g, 0.05, 0.03, w + 0.1, mat('#c8b8a0'), hw + 0.03, v - 0.04, u); }
    else { box(g, w + 0.06, h + 0.06, 0.03, fr, u, v - 0.03, hd + 0.01); box(g, w, h, 0.035, pane, u, v, hd + 0.02); box(g, w + 0.1, 0.03, 0.05, mat('#c8b8a0'), u, v - 0.04, hd + 0.03); }
    if (on) { const sp = glowSprite(0xffa040, 0.9, 0.35); sp.position.set(face === 'x' ? hw + 0.15 : u, v + h / 2, face === 'x' ? u : hd + 0.15); g.add(sp); }
  }
  function door(g, face, hw, hd, u, w, h, color = '#7a4a2a', glowing = false) {
    const m = glowing ? mat('#ffcf80', { em: '#ff7a20', ei: 1.8 }) : mat(color, { tex: 'planks' });
    if (face === 'x') { box(g, 0.03, h + 0.05, w + 0.08, mat('#3e2818'), hw + 0.01, 0, u); box(g, 0.04, h, w, m, hw + 0.02, 0, u); }
    else { box(g, w + 0.08, h + 0.05, 0.03, mat('#3e2818'), u, 0, hd + 0.01); box(g, w, h, 0.04, m, u, 0, hd + 0.02); }
  }
  function lantern(g, x, z, y = 0) {
    cyl(g, 0.025, 0.03, 0.55, mat('#3e2a1e'), x, y, z, 6);
    box(g, 0.09, 0.12, 0.09, mat('#ffd27a', { em: '#ffaa40', ei: 2 }), x, y + 0.55, z);
    const sp = glowSprite(0xffb050, 0.9, 0.55); sp.position.set(x, y + 0.62, z); g.add(sp);
  }
  function banner(g, x, z, h, color) {
    cyl(g, 0.025, 0.03, h, mat('#4a3a30'), x, 0, z, 6); sph(g, 0.05, mat('#e8c070', { metal: 0.6, rough: 0.4 }), x, h, z, 8);
    const fl = mesh(new THREE.PlaneGeometry(0.42, 0.55, 6, 1), new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.9 }), x + 0.22, h - 0.32, z);
    fl.rotation.y = -Math.PI / 4; fl.userData.keep = true; g.add(fl);
    const gemM = mat('#7af0a0', { em: '#3af07a', ei: 1.2 }), gm = mesh(new THREE.OctahedronGeometry(0.07), gemM, 0, 0, 0.01, false); fl.add(gm);
    g.userData.anim.push(t => { const p = fl.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const xx = p.getX(i); p.setZ(i, Math.sin(t * 3 + xx * 8 + x) * 0.05 * (xx + 0.21)); } p.needsUpdate = true; });
  }
  function crystal(g, h, r, x, y, z, rot = 0, col = '#5af08a') {
    const geo = new THREE.CylinderGeometry(0, r, h * 0.75, 6); geo.translate(0, h * 0.375 + h * 0.125, 0);
    const bot = new THREE.CylinderGeometry(r, 0, h * 0.25, 6); bot.translate(0, h * 0.125, 0);
    const m = new THREE.MeshPhysicalMaterial({ color: col, emissive: '#22c060', emissiveIntensity: 0.9, roughness: 0.08, metalness: 0.1, clearcoat: 1, flatShading: true });
    const a = mesh(geo, m, x, y, z), b = mesh(bot, m, x, y, z); a.rotation.z = b.rotation.z = rot; g.add(a, b); return [a, b];
  }
  function barrel(g, x, z, col = '#8a5a34') { cyl(g, 0.11, 0.1, 0.28, mat(col, { tex: 'planks' }), x, 0, z, 12); for (const y of [0.06, 0.2]) cyl(g, 0.115, 0.115, 0.025, mat('#4a4a52', { metal: 0.6, rough: 0.5 }), x, y, z, 12); }
  function crate(g, x, z, s = 0.22, y = 0) { box(g, s, s, s, mat('#c09060', { tex: 'planks' }), x, y, z); }

  /* ---------- bâtiments ---------- */
  const ROOFC = ['#b0503a', '#8a4a9a', '#3a6aa8', '#2f8a5a', '#c98a2a', '#9a2a4a'];
  function plinth(g, s) {
    box(g, s - 0.1, 0.12, s - 0.1, mat('#b4aca4', { tex: 'stone' }));
  }
  // Cuirassé céleste : coque profilée, cockpit, ailerons, réacteurs de Lumérite (plus de réacteurs avec le niveau)
  function makeShip(L) {
    const g = new THREE.Group(), hullM = mat('#5a6a8a', { tex: 'metal', metal: 0.6, rough: 0.4 }), trim = mat('#c9a25a', { metal: 0.85, rough: 0.3 });
    const hull = mesh(new THREE.SphereGeometry(1, 24, 14), hullM, 0, 0, 0); hull.scale.set(1.3, 0.32, 0.42); g.add(hull);
    const keel = mesh(new THREE.ConeGeometry(0.3, 1.1, 10), mat('#3a4458', { metal: 0.6, rough: 0.45 }), 1.35, 0, 0); keel.rotation.z = -Math.PI / 2; keel.scale.set(1, 1, 0.7); g.add(keel);
    g.add(mesh(boxGeo(1.6, 0.06, 0.5), trim, -0.1, 0.22, 0));
    const cp = mesh(new THREE.SphereGeometry(0.22, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#9af0ff', roughness: 0.05, metalness: 0.2, clearcoat: 1, emissive: '#1a6a7a', emissiveIntensity: 0.5 }), 0.55, 0.26, 0); cp.scale.set(1.4, 0.9, 1); g.add(cp);
    for (const sd of [-1, 1]) {
      const wing = mesh(boxGeo(0.7, 0.04, 0.6), hullM, -0.2, 0, sd * 0.55); wing.rotation.y = sd * 0.35; wing.rotation.x = sd * 0.12; g.add(wing);
      const fin = mesh(boxGeo(0.35, 0.4, 0.03), mat('#6a3fb0'), -1.0, 0.25, sd * 0.18); fin.rotation.x = sd * 0.25; g.add(fin);
    }
    const eng = [];
    const nE = 2 + Math.min(4, Math.floor(L / 2)) * 2;
    for (let i = 0; i < nE; i++) {
      const sd = i % 2 ? 1 : -1, row = Math.floor(i / 2), z = sd * (0.32 + row * 0.22), y = -0.05 - row * 0.08;
      const e = mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.45, 12), mat('#3a4458', { metal: 0.7, rough: 0.35 }), -1.05 - row * 0.05, y, z); e.rotation.z = Math.PI / 2; g.add(e);
      const n = mesh(new THREE.CircleGeometry(0.1, 12), mat('#9affc0', { em: '#40ff90', ei: 3 }), -1.29 - row * 0.05, y, z, false); n.rotation.y = -Math.PI / 2; g.add(n);
      const gl = glowSprite(0x60ff90, 0.7, 0.8); gl.position.set(-1.4 - row * 0.05, y, z); g.add(gl); eng.push(gl);
    }
    const can = mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.5, 10), trim, 1.0, -0.2, 0); can.rotation.z = Math.PI / 2; g.add(can);
    const tip = glowSprite(0x7affa8, 0.5, 0.9); tip.position.set(1.28, -0.2, 0); g.add(tip);
    for (let i = 0; i < 5; i++) g.add(mesh(new THREE.SphereGeometry(0.03, 6, 5), mat('#ffd27a', { em: '#ffaa40', ei: 2 }), -0.6 + i * 0.3, 0.05, 0.4, false));
    g.userData.eng = eng; g.userData.tip = tip;
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  }
  const BUILDERS = {
    coeur(g, b, L) {
      cyl(g, 1.45, 1.5, 0.12, mat('#c8bcb0', { tex: 'stone' }), 0, 0.12, 0, 40);
      cyl(g, 1.15, 1.2, 0.14, mat('#a89cb0', { tex: 'stone' }), 0, 0.24, 0, 40);
      for (let i = 0; i < 3; i++) box(g, 0.5, 0.12, 0.25, mat('#d0c4b8', { tex: 'stone' }), 0.95 + i * 0.16, 0.12 + i * 0.0, 0.95 + i * 0.16).rotation.y = Math.PI / 4;
      const H = 1.05 + L * 0.08, y0 = 0.38;
      cyl(g, 0.8, 0.86, H, mat('#8a8498', { tex: 'stone' }), 0, y0, 0, 32);
      for (const y of [y0 + 0.08, y0 + H - 0.2]) cyl(g, 0.88, 0.88, 0.08, mat('#c07838', { metal: 0.7, rough: 0.35 }), 0, y, 0, 32);
      for (let i = 0; i < 7; i++) { const a = Math.PI / 4 + (i - 3) * 0.42; const w = mesh(boxGeo(0.14, 0.32, 0.04), mat('#b0ffc8', { em: '#40ff80', ei: 1.5 }), Math.cos(a) * 0.84, y0 + 0.45, Math.sin(a) * 0.84); w.rotation.y = -a + Math.PI / 2; g.add(w); }
      // vasque de cuivre
      const prof = [[0.55, 0], [0.95, 0.12], [1.08, 0.38], [1.02, 0.42], [0.88, 0.2], [0.5, 0.12]].map(p => new THREE.Vector2(p[0], p[1]));
      const bowl = mesh(new THREE.LatheGeometry(prof, 40), mat('#d08a48', { metal: 0.75, rough: 0.3 }), 0, y0 + H, 0); bowl.material.side = THREE.DoubleSide; g.add(bowl);
      const pool = mesh(new THREE.CircleGeometry(0.9, 32), mat('#4ad884', { em: '#20b060', ei: 0.7 }), 0, y0 + H + 0.28, 0, false); pool.rotation.x = -Math.PI / 2; g.add(pool);
      // griffes
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; const cl = mesh(new THREE.TorusGeometry(0.5, 0.04, 8, 16, Math.PI * 0.55), mat('#d89050', { metal: 0.7, rough: 0.35 }), Math.cos(a) * 0.45, y0 + H + 0.3, Math.sin(a) * 0.45); cl.rotation.y = -a; cl.rotation.z = Math.PI * 0.45; g.add(cl); }
      // cristal
      const cg = new THREE.Group(); cg.position.y = y0 + H + 0.5; g.add(cg);
      const big = 2.1 + L * 0.18;
      crystal(cg, big, 0.38, 0, 0, 0); crystal(cg, big * 0.5, 0.15, -0.35, 0, 0.1, 0.35); crystal(cg, big * 0.55, 0.16, 0.3, 0, -0.1, -0.3);
      const ring = mesh(new THREE.TorusGeometry(0.85, 0.02, 6, 48), mat('#c8ffd8', { em: '#80ffb0', ei: 2 }), 0, big * 0.45, 0, false); ring.rotation.x = Math.PI / 2 - 0.25; cg.add(ring);
      const gl1 = glowSprite(0x60ff90, 4.5, 0.55); gl1.position.y = big * 0.5; cg.add(gl1);
      const orbs = []; for (let i = 0; i < 4; i++) { const o = mesh(new THREE.SphereGeometry(0.05, 8, 6), mat('#eaffef', { em: '#aaffcc', ei: 3 }), 0, 0, 0, false); cg.add(o); orbs.push(o); }
      g.userData.anim.push(t => { cg.position.y = y0 + H + 0.5 + Math.sin(t * 2) * 0.06; cg.rotation.y = t * 0.3; for (let i = 0; i < 4; i++) { const a = t * 1.5 + i * Math.PI / 2; orbs[i].position.set(Math.cos(a) * 0.85, big * 0.45 + Math.sin(a) * 0.2, Math.sin(a) * 0.85); } });
      for (const [x, z] of [[-1.3, 1.3], [1.3, -1.3]]) banner(g, x, z, 1.5, '#6a3fb0');
      for (const [x, z] of [[1.35, 0.2], [0.2, 1.35], [-1.0, -1.0]]) lantern(g, x, z, 0.12);
      g.userData.top = (y0 + H + 0.5 + big) / PX; g.userData.light = [0, y0 + H + 1.2, 0];
    },
    cabane(g, b, L) {
      const w = 1.45, d = 1.2, h = 0.62, x0 = -0.08, z0 = -0.05;
      box(g, w + 0.04, 0.16, d + 0.04, mat('#9a96a0', { tex: 'stone' }), x0, 0.12, z0);
      box(g, w, h, d, mat('#ecd6ae', { tex: 'planks' }), x0, 0.28, z0);
      for (const [px, pz] of [[1, 1], [1, -1], [-1, 1]]) box(g, 0.07, h, 0.07, mat('#6a4428'), x0 + px * w / 2, 0.28, z0 + pz * d / 2);
      box(g, w + 0.02, 0.07, d + 0.02, mat('#6a4428'), x0, 0.28 + h - 0.07, z0);
      win(g, 'z', 0, 0, x0 + 0.35, 0.48, 0.24, 0.22); win(g, 'x', x0 + w / 2, 0, z0 - 0.25, 0.48, 0.22, 0.22); win(g, 'x', x0 + w / 2, 0, z0 + 0.25, 0.48, 0.22, 0.22);
      door(g, 'z', 0, z0 + d / 2, x0 - 0.35, 0.24, 0.4, '#7a4a2a');
      box(g, 0.2, 0.55, 0.2, mat('#8a7a7a', { tex: 'stone' }), x0 + 0.4, 0.28 + h, z0 - 0.25);
      roof(g, w, d, 0.5, ROOFC[L - 1], 'x', 0.28 + h, x0, z0);
      g.userData.smoke = [x0 + 0.4, 0.28 + h + 0.6, z0 - 0.25];
      // bois de chauffage, clôture
      for (let i = 0; i < 3; i++) { const l = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.35, 8), mat('#c89a62'), -0.75, 0.17 + (i % 2) * 0.08, 0.6 + i * 0.1); l.rotation.z = Math.PI / 2; g.add(l); }
      for (let i = 0; i < 5; i++) box(g, 0.05, 0.3, 0.05, mat('#8a6040'), 0.82, 0.12, -0.75 + i * 0.37);
      box(g, 0.03, 0.04, 1.5, mat('#8a6040'), 0.82, 0.32, 0);
      g.userData.top = 1.6 / PX;
    },
    mine(g, b) {
      const sx = -0.25, sz = 0.35;
      box(g, 1.15, 0.16, 0.9, mat('#9a96a0', { tex: 'stone' }), sx, 0.12, sz);
      box(g, 1.1, 0.55, 0.85, mat('#b07a4c', { tex: 'planks' }), sx, 0.28, sz);
      win(g, 'x', sx + 0.55, 0, sz, 0.45, 0.24, 0.2); door(g, 'z', 0, sz + 0.425, sx - 0.2, 0.26, 0.4, '#5a3a22');
      roof(g, 1.1, 0.85, 0.45, '#6e4a3a', 'x', 0.83, sx, sz);
      // chevalement
      const fx = 0.45, fz = -0.45, H = 1.9, wm = mat('#6e4a30');
      for (const [a, c] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) { const p = mesh(boxGeo(0.07, H, 0.07), wm, fx + a * 0.55, 0.12 + H / 2, fz + c * 0.55); p.rotation.z = -a * 0.25; p.rotation.x = c * 0.25; g.add(p); }
      for (let i = 1; i < 5; i++) { const y = 0.12 + H * i / 5, s = 0.55 - i * 0.07; box(g, s, 0.04, 0.04, wm, fx, y, fz + s / 2); box(g, 0.04, 0.04, s, wm, fx + s / 2, y, fz); }
      const wheel = new THREE.Group(); wheel.position.set(fx, 0.12 + H, fz); g.add(wheel);
      wheel.add(mesh(new THREE.TorusGeometry(0.28, 0.035, 8, 24), mat('#3a2a20')));
      for (let i = 0; i < 4; i++) { const sp = mesh(boxGeo(0.56, 0.03, 0.03), mat('#3a2a20')); sp.rotation.z = i * Math.PI / 4; wheel.add(sp); }
      wheel.rotation.y = Math.PI / 4;
      g.userData.anim.push(t => { wheel.rotation.x = b.w ? t * 2 : 0; });
      // minerai et wagonnet
      for (const [x, z, r] of [[0.75, 0.2, 0.17], [0.6, 0.35, 0.13], [0.85, 0.45, 0.12]]) sph(g, r, mat('#e8873a', { flat: true, rough: 0.6, metal: 0.3 }), x, 0.12 + r * 0.6, z, 6);
      box(g, 0.4, 0.22, 0.3, mat('#5d6270', { tex: 'metal', metal: 0.5, rough: 0.5 }), 0.3, 0.16, 0.85);
      for (const x of [0.2, 0.4]) sph(g, 0.09, mat('#ffb060', { flat: true, metal: 0.3 }), x, 0.42, 0.85, 5);
      lantern(g, -0.85, 0.85, 0.12);
      g.userData.top = 2.2 / PX;
    },
    extracteur(g) {
      const m = mat('#7d8aa8', { tex: 'metal', metal: 0.55, rough: 0.45 });
      cyl(g, 0.82, 0.86, 0.5, m, -0.1, 0.12, 0.05, 32);
      for (const y of [0.18, 0.5]) cyl(g, 0.88, 0.88, 0.06, mat('#c07838', { metal: 0.7, rough: 0.35 }), -0.1, y, 0.05, 32);
      const glass = new THREE.MeshPhysicalMaterial({ color: '#b8ffd8', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.4, depthWrite: false });
      const dm = dome(g, 0.75, glass, -0.1, 0.62, 0.05); dm.castShadow = false;
      const sw = new THREE.Group(); sw.position.set(-0.1, 0.85, 0.05); g.add(sw);
      for (let i = 0; i < 3; i++) { const tr = mesh(new THREE.TorusGeometry(0.45 - i * 0.12, 0.035, 6, 32, Math.PI * 1.4), mat('#5af08a', { em: '#18a050', ei: 1 }), 0, i * 0.12, 0, false); tr.rotation.x = Math.PI / 2; sw.add(tr); }
      const gs = glowSprite(0x60ff90, 2.2, 0.5); gs.position.y = 0.1; sw.add(gs);
      // cristaux de Lumérite extraits, visibles sous le dôme
      crystal(g, 0.75, 0.15, -0.1, 0.62, 0.05); crystal(g, 0.45, 0.1, -0.35, 0.62, 0.2, 0.4); crystal(g, 0.5, 0.11, 0.15, 0.62, -0.15, -0.35);
      g.userData.anim.push(t => { sw.rotation.y = t * 2; });
      cyl(g, 0.17, 0.2, 1.5, mat('#56627c', { tex: 'metal', metal: 0.5 }), 0.65, 0.12, -0.6, 16);
      cyl(g, 0.22, 0.22, 0.08, mat('#c07838', { metal: 0.7 }), 0.65, 1.2, -0.6, 16);
      cyl(g, 0.25, 0.28, 0.55, m, 0.65, 0.12, 0.6, 16);
      const pipe = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8), mat('#4a5468', { metal: 0.6 }), 0.35, 0.5, 0.35); pipe.rotation.z = Math.PI / 2; pipe.rotation.y = Math.PI / 4; g.add(pipe);
      g.userData.smoke = [0.65, 1.7, -0.6]; g.userData.smokeCol = '#d0ffe0';
      g.userData.top = 1.9 / PX;
    },
    // Cantine : réfectoire en bois, cheminée des fourneaux, auvent, tables dehors et grande marmite sur le feu
    cantine(g, b, L) {
      const w = 1.55, d = 1.0, h = 0.62, x0 = -0.12, z0 = -0.38;
      box(g, w + 0.06, 0.16, d + 0.06, mat('#9a96a0', { tex: 'stone' }), x0, 0.12, z0);
      box(g, w, h, d, mat('#dcbc92', { tex: 'planks' }), x0, 0.28, z0);
      for (const [px, pz] of [[1, 1], [1, -1], [-1, 1]]) box(g, 0.07, h, 0.07, mat('#5a3a22'), x0 + px * w / 2, 0.28, z0 + pz * d / 2);
      box(g, w + 0.02, 0.07, d + 0.02, mat('#5a3a22'), x0, 0.28 + h - 0.07, z0);
      win(g, 'z', 0, z0 + d / 2, x0 - 0.42, 0.5, 0.32, 0.22); win(g, 'z', 0, z0 + d / 2, x0 + 0.42, 0.5, 0.32, 0.22);
      door(g, 'x', x0 + w / 2, 0, z0 + 0.05, 0.3, 0.44, '#7a4a2a', true);
      roof(g, w, d, 0.46, '#9a3f2a', 'x', 0.28 + h, x0, z0);
      // cheminée des fourneaux (fumée de cuisine)
      box(g, 0.26, 0.8, 0.26, mat('#8a7a7a', { tex: 'stone' }), x0 - 0.5, 0.28 + h, z0 - 0.18);
      box(g, 0.32, 0.06, 0.32, mat('#6a5a5a', { tex: 'stone' }), x0 - 0.5, 0.28 + h + 0.8, z0 - 0.18);
      g.userData.smoke = [x0 - 0.5, 0.28 + h + 0.95, z0 - 0.18]; g.userData.smokeCol = '#e8e0d8';
      // enseigne : bol fumant
      const sg = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 20), mat('#f0e0c0'), x0, 0.28 + h + 0.12, z0 + d / 2 + 0.04); sg.rotation.x = Math.PI / 2; g.add(sg);
      const bowl = mesh(new THREE.SphereGeometry(0.08, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('#c8452a'), x0, 0.28 + h + 0.12, z0 + d / 2 + 0.07); g.add(bowl);
      // auvent rayé au-dessus de la terrasse
      const aw = mesh(boxGeo(1.3, 0.03, 0.55), mat('#c84a3a', { rough: 0.8 }), x0, 0.28 + h - 0.05, z0 + d / 2 + 0.27); aw.rotation.x = 0.28; g.add(aw);
      for (let i = 0; i < 4; i++) { const st = mesh(boxGeo(0.12, 0.035, 0.56), mat('#f4ead8', { rough: 0.8 }), x0 - 0.48 + i * 0.32, 0.28 + h - 0.04, z0 + d / 2 + 0.27); st.rotation.x = 0.28; g.add(st); }
      for (const sx of [-0.6, 0.6]) cyl(g, 0.025, 0.025, 0.72, mat('#5a3a22'), x0 + sx, 0.12, z0 + d / 2 + 0.5, 6);
      // tables et bancs
      const tab = mat('#a8784a', { tex: 'planks' }), nT = L >= 5 ? 2 : 1;
      for (let k = 0; k < nT; k++) {
        const tx = x0 - 0.3 + k * 0.62, tz = z0 + d / 2 + 0.42;
        box(g, 0.5, 0.04, 0.24, tab, tx, 0.36, tz);
        for (const [lx, lz] of [[-0.2, -0.08], [0.2, -0.08], [-0.2, 0.08], [0.2, 0.08]]) box(g, 0.035, 0.22, 0.035, mat('#5a3a22'), tx + lx, 0.12, tz + lz);
        for (const bz of [-0.2, 0.2]) { box(g, 0.48, 0.03, 0.09, tab, tx, 0.24, tz + bz); box(g, 0.03, 0.1, 0.07, mat('#5a3a22'), tx - 0.2, 0.12, tz + bz); box(g, 0.03, 0.1, 0.07, mat('#5a3a22'), tx + 0.2, 0.12, tz + bz); }
        for (const [px, pz] of [[-0.12, -0.04], [0.14, 0.05]]) { cyl(g, 0.035, 0.03, 0.035, mat('#e8dcc8'), tx + px, 0.38, tz + pz, 10); cyl(g, 0.028, 0.028, 0.005, mat('#c86a2a', { em: '#6a2a0a', ei: 0.4 }), tx + px, 0.413, tz + pz, 10); }
      }
      // marmite sur le feu de bois
      const mx = 0.55, mz = 0.55;
      for (let i = 0; i < 3; i++) { const lg = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.36, 7), mat('#5a3a22'), mx, 0.15, mz); lg.rotation.z = Math.PI / 2; lg.rotation.y = i * 1.05; g.add(lg); }
      for (let i = 0; i < 3; i++) { const a = i * 2.1; const leg = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.62, 5), mat('#3a3a42', { metal: 0.6, rough: 0.5 }), mx + Math.cos(a) * 0.18, 0.4, mz + Math.sin(a) * 0.18); leg.rotation.z = Math.cos(a) * 0.3; leg.rotation.x = -Math.sin(a) * 0.3; g.add(leg); }
      const pot = mesh(new THREE.SphereGeometry(0.17, 16, 10, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65), mat('#2e2e34', { metal: 0.7, rough: 0.45 }), mx, 0.36, mz); g.add(pot);
      const stew = mesh(new THREE.CircleGeometry(0.15, 16), mat('#d8782a', { em: '#a8400a', ei: 0.9 }), mx, 0.43, mz, false); stew.rotation.x = -Math.PI / 2; g.add(stew);
      const fire = glowSprite(0xff8a30, 0.9, 0.9); fire.position.set(mx, 0.2, mz); g.add(fire);
      const steam = glowSprite(0xfff4e0, 0.6, 0.35); steam.position.set(mx, 0.62, mz); g.add(steam);
      g.userData.anim.push(t => { fire.material.opacity = 0.7 + Math.sin(t * 13) * 0.15 + Math.sin(t * 7.3) * 0.1; steam.position.y = 0.6 + ((t * 0.4) % 0.35); steam.material.opacity = 0.4 * (1 - ((t * 0.4) % 0.35) / 0.35); });
      barrel(g, -0.85, 0.75, '#8a5a34'); crate(g, -0.85, 0.48, 0.2); sph(g, 0.08, mat('#e8c860'), -0.62, 0.2, 0.82, 8);
      lantern(g, 0.88, -0.6, 0.12);
      g.userData.top = 1.7 / PX;
    },
    serre(g) {
      box(g, 1.7, 0.12, 1.6, mat('#6a4a30', { tex: 'planks' }), 0, 0.12, 0);
      for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) { sph(g, 0.15, mat(i % 2 ? '#4fa04a' : '#5fb85a', { flat: true }), -0.6 + i * 0.4, 0.32, -0.5 + r * 0.5, 6); sph(g, 0.05, mat(['#ff6b5a', '#ffd34d', '#ff9a4a'][(i + r) % 3]), -0.55 + i * 0.4, 0.42, -0.45 + r * 0.5, 6); }
      const glass = new THREE.MeshPhysicalMaterial({ color: '#d8fff0', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide });
      const gb = mesh(boxGeo(1.7, 0.6, 1.6), glass, 0, 0.54, 0, false); g.add(gb);
      const fm = mat('#f0f6f2', { rough: 0.5 });
      for (let i = 0; i <= 4; i++) { box(g, 0.035, 0.6, 0.035, fm, -0.85 + i * 0.425, 0.24, 0.8); box(g, 0.035, 0.6, 0.035, fm, 0.85, 0.24, -0.8 + i * 0.4); }
      box(g, 1.72, 0.035, 0.035, fm, 0, 0.84, 0.8); box(g, 0.035, 0.035, 1.62, fm, 0.85, 0.84, 0);
      const sh = new THREE.Shape(); sh.moveTo(-0.82, 0); sh.lineTo(0.82, 0); sh.lineTo(0, 0.5); sh.closePath();
      const rg = new THREE.ExtrudeGeometry(sh, { depth: 1.72, bevelEnabled: false }); rg.translate(0, 0, -0.86); rg.rotateY(Math.PI / 2);
      g.add(mesh(rg, glass, 0, 0.84, 0, false));
      for (let i = 0; i <= 5; i++) { const x = -0.85 + i * 0.34; for (const s of [-1, 1]) { const rf = mesh(boxGeo(0.03, 0.03, 0.95), fm, x, 1.09, s * 0.4); rf.rotation.x = s * 0.55; g.add(rf); } }
      barrel(g, 0.95, 0.95, '#5a7a9a');
      g.userData.top = 1.5 / PX;
    },
    coffre(g, b, L) {
      box(g, 1.45, 0.75, 1.45, mat('#c4b294', { tex: 'stone' }), 0, 0.12, 0);
      const dr = mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.06, 24), mat('#9aa0ac', { metal: 0.85, rough: 0.3 }), 0, 0.48, 0.74); dr.rotation.x = Math.PI / 2; g.add(dr);
      const wh = mesh(new THREE.TorusGeometry(0.15, 0.025, 6, 16), mat('#e8c070', { metal: 0.8, rough: 0.3 }), 0, 0.48, 0.78); wh.userData.keep = true; g.add(wh);
      g.userData.anim.push(t => { wh.rotation.z = t * 0.4; });
      win(g, 'x', 0.725, 0, -0.3, 0.45, 0.16, 0.22); win(g, 'x', 0.725, 0, 0.3, 0.45, 0.16, 0.22);
      box(g, 1.55, 0.1, 1.55, mat('#a89878', { tex: 'stone' }), 0, 0.87, 0);
      dome(g, 0.62, mat('#d08440', { metal: 0.75, rough: 0.3 }), 0, 0.97, 0);
      cone(g, 0.08, 0.3, mat('#ffd060', { metal: 0.8, rough: 0.25 }), 0, 1.55, 0, 8);
      for (let i = 0; i < 5; i++) cyl(g, 0.09, 0.09, 0.03, mat('#ffd34d', { metal: 0.9, rough: 0.2 }), -0.6 + (i % 3) * 0.12, 0.12 + Math.floor(i / 3) * 0.03, 0.85, 12);
      lantern(g, 0.85, -0.85, 0.12);
      g.userData.top = 2.0 / PX;
    },
    reservoir(g) {
      const lv = Math.min(1, S.res.ether / capOf('ether'));
      for (const [x, z, h, r] of [[-0.35, -0.3, 1.0, 0.42], [0.4, 0.4, 0.8, 0.4]]) {
        cyl(g, r, r, h, mat('#5d7f9f', { tex: 'metal', metal: 0.5, rough: 0.45 }), x, 0.12, z, 24);
        for (const y of [0.2, h - 0.08]) cyl(g, r + 0.03, r + 0.03, 0.06, mat('#c07838', { metal: 0.7 }), x, y, z, 24);
        dome(g, r, mat('#7a9ab8', { metal: 0.5, rough: 0.4 }), x, 0.12 + h, z);
        const gauge = mesh(boxGeo(0.1, (h - 0.3) * lv + 0.01, 0.02), mat('#80ffb0', { em: '#30e080', ei: 2 }), x + r * 0.7, 0.3 + ((h - 0.3) * lv) / 2, z + r * 0.72, false); gauge.rotation.y = Math.PI / 4; g.add(gauge);
      }
      const p = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 8), mat('#3a4a5a', { metal: 0.6 }), 0.02, 0.55, 0.05); p.rotation.z = Math.PI / 2; p.rotation.y = -Math.PI / 4; g.add(p);
      barrel(g, 0.75, -0.6, '#4a8aa8');
      g.userData.top = 1.6 / PX;
    },
    grenier(g) {
      box(g, 1.5, 0.16, 1.35, mat('#9a96a0', { tex: 'stone' }), 0, 0.12, -0.05);
      box(g, 1.45, 0.75, 1.3, mat('#c89a62', { tex: 'planks' }), 0, 0.28, -0.05);
      box(g, 0.6, 0.5, 0.04, mat('#8a4a2a', { tex: 'planks' }), 0, 0.28, 0.61);
      for (const s of [-1, 1]) { const x = mesh(boxGeo(0.75, 0.04, 0.03), mat('#e8c080'), 0, 0.53, 0.64); x.rotation.z = s * 0.7; g.add(x); }
      roof(g, 1.3, 1.45, 0.6, '#a8452f', 'z', 1.03, 0, -0.05, '#d0a26a');
      for (const [x, z] of [[0.8, 0.75], [0.55, 0.85]]) { const hb = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.24, 14), mat('#e8c860'), x, 0.27, z); hb.rotation.z = Math.PI / 2; g.add(hb); }
      for (const x of [-0.7, -0.55]) sph(g, 0.11, mat('#d8c8a0'), x, 0.24, 0.8, 8);
      g.userData.top = 1.8 / PX;
    },
    infirmerie(g) {
      box(g, 1.55, 0.16, 1.4, mat('#9a96a0', { tex: 'stone' }), -0.05, 0.12, -0.05);
      box(g, 1.5, 0.6, 1.35, mat('#f2f6f4', { tex: 'planks' }), -0.05, 0.28, -0.05);
      win(g, 'z', 0, 0.625, -0.5, 0.48, 0.2, 0.22); win(g, 'z', 0, 0.625, 0.4, 0.48, 0.2, 0.22); win(g, 'x', 0.7, 0, -0.1, 0.48, 0.3, 0.22);
      door(g, 'z', 0, 0.625, -0.05, 0.26, 0.42, '#3a7a6a', true);
      roof(g, 1.5, 1.35, 0.45, '#3aa88a', 'x', 0.88, -0.05, -0.05, '#e8eeec');
      const sg = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 20), mat('#3fb37a'), -0.05, 1.02, 0.62); sg.rotation.x = Math.PI / 2; g.add(sg);
      box(g, 0.05, 0.2, 0.02, mat('#ffffff', { em: '#ffffff', ei: 0.4 }), -0.05, 0.92, 0.65); box(g, 0.2, 0.05, 0.02, mat('#ffffff', { em: '#ffffff', ei: 0.4 }), -0.05, 0.995, 0.65);
      cone(g, 0.35, 0.5, mat('#f0f4f2'), 0.75, 0.12, 0.75, 4).rotation.y = Math.PI / 4;
      g.userData.top = 1.6 / PX;
    },
    academie(g, b, L) {
      box(g, 2.3, 0.18, 1.8, mat('#9a96a0', { tex: 'stone' }), 0.2, 0.12, 0.45);
      box(g, 2.25, 0.75, 1.75, mat('#ddd0b6', { tex: 'stone' }), 0.2, 0.3, 0.45);
      for (let i = 0; i < 5; i++) cyl(g, 0.07, 0.08, 0.72, mat('#fff8ea'), -0.75 + i * 0.47, 0.3, 1.36, 12);
      box(g, 2.3, 0.08, 0.2, mat('#c8b89a', { tex: 'stone' }), 0.2, 1.0, 1.33);
      for (const u of [-0.5, -0.05, 0.4, 0.85]) win(g, 'z', 0, 1.33, u + 0.2, 0.55, 0.18, 0.3);
      for (const u of [-0.1, 0.5, 1.0]) win(g, 'x', 1.325, 0, u, 0.55, 0.2, 0.3);
      roof(g, 2.25, 1.75, 0.6, '#3c4e8a', 'x', 1.05, 0.2, 0.45, '#ddd0b6');
      cyl(g, 0.48, 0.52, 1.7, mat('#e4dac4', { tex: 'stone' }), -0.6, 0.12, -0.75, 24);
      cyl(g, 0.54, 0.54, 0.08, mat('#c9a25a', { metal: 0.7 }), -0.6, 1.6, -0.75, 24);
      dome(g, 0.5, mat('#4c62a8', { metal: 0.4, rough: 0.4 }), -0.6, 1.82, -0.75);
      const tel = mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.7, 12), mat('#e0c070', { metal: 0.8, rough: 0.3 }), -0.45, 2.2, -0.6); tel.rotation.z = -0.9; tel.userData.keep = true; g.add(tel);
      g.userData.anim.push(t => { tel.rotation.z = -0.9 + Math.sin(t * 0.4) * 0.3; });
      banner(g, 1.35, 1.35, 1.3, '#3c4e8a');
      g.userData.top = 2.7 / PX;
    },
    phare(g) {
      box(g, 1.2, 0.22, 1.2, mat('#8a8496', { tex: 'stone' }), 0, 0.12, 0);
      const H = 2.2, segs = 6;
      for (let i = 0; i < segs; i++) { const r0 = 0.42 - i * 0.03; cyl(g, r0 - 0.03, r0, H / segs, mat(i % 2 ? '#c94a3a' : '#f0e9da'), 0, 0.34 + i * H / segs, 0, 24); }
      win(g, 'z', 0, 0.36, 0, 1.0, 0.12, 0.2);
      cyl(g, 0.55, 0.55, 0.06, mat('#5a4a4a'), 0, 0.34 + H, 0, 24);
      cyl(g, 0.26, 0.26, 0.35, mat('#fff0b0', { em: '#ffd060', ei: 2.5 }), 0, 0.4 + H, 0, 16);
      cone(g, 0.36, 0.4, mat('#c94a3a'), 0, 0.75 + H, 0, 16);
      const lg = glowSprite(0xffe090, 3.2, 0.7); lg.position.set(0, 0.58 + H, 0); g.add(lg);
      const beamM = new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const bg = new THREE.ConeGeometry(0.5, 3.5, 16, 1, true); bg.translate(0, -1.75, 0); bg.rotateZ(Math.PI / 2);
      const beam = new THREE.Mesh(bg, beamM); beam.position.set(0, 0.58 + H, 0); g.add(beam);
      g.userData.anim.push(t => { beam.rotation.y = t * 1.1; });
      g.userData.top = 3.4 / PX;
    },
    atelier(g) {
      box(g, 2.35, 0.2, 2.0, mat('#9a96a0', { tex: 'stone' }), 0.05, 0.12, 0.25);
      box(g, 2.3, 0.85, 1.95, mat('#c0705a', { tex: 'brick' }), 0.05, 0.32, 0.25);
      door(g, 'z', 0, 1.225, -0.2, 0.75, 0.62, '', true);
      const fg = glowSprite(0xff8a30, 2.4, 0.6); fg.position.set(-0.2, 0.6, 1.5); g.add(fg);
      g.userData.anim.push(t => { fg.material.opacity = 0.5 + Math.sin(t * 5) * 0.12; });
      for (const u of [-0.3, 0.35, 0.95]) win(g, 'x', 1.2, 0, u, 0.6, 0.2, 0.3);
      box(g, 0.38, 1.1, 0.38, mat('#6a5a5a', { tex: 'brick' }), 0.85, 0.9, -0.45);
      roof(g, 2.3, 1.95, 0.65, '#55505e', 'x', 1.17, 0.05, 0.25, '#c0705a');
      g.userData.smoke = [0.85, 2.1, -0.45]; g.userData.smokeCol = '#c8c8d0';
      box(g, 0.3, 0.16, 0.14, mat('#3a3a44', { metal: 0.7, rough: 0.4 }), -1.15, 0.12, 1.3);
      for (let i = 0; i < 3; i++) { const sw = mesh(boxGeo(0.03, 0.7, 0.06), mat('#c8d0dc', { metal: 0.9, rough: 0.2 }), 1.3, 0.47, 0.8 + i * 0.15); sw.rotation.x = 0.2; g.add(sw); }
      banner(g, -1.1, -0.75, 1.6, '#c0392b');
      g.userData.top = 2.3 / PX;
    },
    quai(g, b) {
      box(g, 2.8, 0.15, 2.8, mat('#a07c52', { tex: 'planks' }));
      for (const [x, z] of [[-1.2, -1.2], [1.2, -1.2], [1.2, 1.2], [-1.2, 1.2]]) { cyl(g, 0.08, 0.09, 0.6, mat('#6a4a30'), x, 0.15, z, 10); sph(g, 0.05, mat('#e8c070', { metal: 0.6 }), x, 0.77, z, 8); }
      crate(g, -0.9, 0.9, 0.24, 0.15); crate(g, -0.6, 1.0, 0.22, 0.15); crate(g, -0.78, 0.95, 0.2, 0.39);
      barrel(g, 0.9, -0.9); barrel(g, 1.1, -0.7);
      const ship = new THREE.Group(); g.add(ship);
      const bal = mesh(new THREE.SphereGeometry(1, 32, 16), mat('#e8a040', { rough: 0.6 }), 0, 0, 0); bal.scale.set(1.25, 0.55, 0.55); ship.add(bal);
      for (const k of [-0.6, 0, 0.6]) { const rib = mesh(new THREE.TorusGeometry(1, 0.015, 6, 32), mat('#8a4a20'), k * 1.25 * 0.85, 0, 0, false); rib.rotation.y = Math.PI / 2; rib.scale.set(0.55 * Math.sqrt(1 - k * k * 0.75), 0.55 * Math.sqrt(1 - k * k * 0.75), 1); ship.add(rib); }
      const gon = mesh(boxGeo(0.9, 0.22, 0.4), mat('#a8724a', { tex: 'planks' }), 0, -0.85, 0); ship.add(gon);
      const fin = mesh(boxGeo(0.4, 0.4, 0.04), mat('#8a4a2a'), -1.3, 0, 0); ship.add(fin);
      const prop = mesh(boxGeo(0.04, 0.5, 0.06), mat('#3a2a2a'), 1.3, 0, 0); ship.add(prop);
      ship.rotation.y = -Math.PI / 4;
      g.userData.anim.push(t => { ship.position.y = 2.1 + Math.sin(t * 1.5) * 0.1; prop.rotation.x = t * 15; });
      g.userData.top = 3.0 / PX;
    },
    canon(g, b) {
      cyl(g, 0.78, 0.85, 0.5, mat('#9a96a8', { tex: 'stone' }), 0, 0.12, 0, 24);
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; box(g, 0.2, 0.16, 0.16, mat('#a8a4b8', { tex: 'stone' }), Math.cos(a) * 0.68, 0.62, Math.sin(a) * 0.68).rotation.y = -a; }
      const tur = new THREE.Group(); tur.position.y = 0.62; g.add(tur);
      tur.add(mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.2, 16), mat('#5a4030', { tex: 'planks' }), 0, 0.1, 0));
      const brl = mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.9, 16), mat('#3e434e', { metal: 0.8, rough: 0.35 }), 0.3, 0.3, 0); brl.rotation.z = -Math.PI / 2 + 0.15; tur.add(brl);
      tur.add(mesh(new THREE.TorusGeometry(0.13, 0.03, 6, 16), mat('#c98a4a', { metal: 0.7 }), 0.68, 0.36, 0));
      g.userData.anim.push(() => { const a = b.ang ?? 0.6; tur.rotation.y = -(a - Math.PI / 4) ; });
      g.userData.top = 1.4 / PX;
    },
    baliste(g, b) {
      box(g, 1.3, 0.8, 1.3, mat('#9a8a7a', { tex: 'stone' }), 0, 0.12, 0);
      for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) box(g, 0.3, 0.2, 0.3, mat('#a8988a', { tex: 'stone' }), x, 0.92, z);
      const tur = new THREE.Group(); tur.position.y = 0.92; g.add(tur);
      tur.add(mesh(boxGeo(0.9, 0.08, 0.12), mat('#6a4a2a'), 0.1, 0.15, 0));
      for (const s of [-1, 1]) { const arm = mesh(boxGeo(0.06, 0.06, 0.65), mat('#d9c08a'), 0.35, 0.18, s * 0.3); arm.rotation.y = s * 0.35; tur.add(arm); }
      g.userData.anim.push(() => { const a = b.ang ?? 0.6; tur.rotation.y = -(a - Math.PI / 4); });
      g.userData.top = 1.6 / PX;
    },
    hangar(g, b, L, t0) {
      box(g, 1.45, 0.16, 1.3, mat('#9a96a0', { tex: 'stone' }), -0.1, 0.12, -0.1);
      box(g, 1.4, 0.5, 1.25, mat('#e2cc98', { tex: 'planks' }), -0.1, 0.28, -0.1);
      box(g, 0.04, 0.4, 0.6, mat('#5a4a3a', { tex: 'metal' }), 0.61, 0.28, -0.1);
      win(g, 'z', 0, 0.525, -0.1, 0.45, 0.3, 0.2);
      roof(g, 1.4, 1.25, 0.4, '#4a7aa8', 'x', 0.78, -0.1, -0.1, '#e2cc98');
      const bot = new THREE.Group(); bot.position.set(0.75, 0.12, 0.75); g.add(bot);
      bot.add(mesh(boxGeo(0.22, 0.28, 0.18), mat('#b8c4d0', { metal: 0.6, rough: 0.35 }), 0, 0.25, 0));
      bot.add(mesh(new THREE.SphereGeometry(0.11, 12, 10), mat('#c8d4e0', { metal: 0.6, rough: 0.3 }), 0, 0.48, 0));
      bot.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), mat('#4fd8e8', { em: '#4fd8e8', ei: 2 }), 0.05, 0.5, 0.09));
      g.userData.anim.push(t => { bot.position.y = 0.12 + Math.abs(Math.sin(t * 4)) * 0.04; bot.rotation.y = Math.sin(t) * 0.5; });
      crate(g, -0.75, 0.8, 0.22, 0.12); crate(g, -0.5, 0.85, 0.2, 0.12);
      g.userData.top = 1.5 / PX;
    },
    caserne(g, b, L) {
      const idx = typeof casernes === 'function' ? casernes().indexOf(b) : -1, sq = idx >= 0 && S.squads ? S.squads[idx] || [] : [];
      const col = ['#6a3fb0', '#3a6aa8', '#2f8a5a', '#c0392b'][Math.max(0, idx) % 4];
      box(g, 1.6, 0.16, 1.0, mat('#9a96a0', { tex: 'stone' }), -0.1, 0.12, -0.35);
      box(g, 1.55, 0.6, 0.95, mat('#d8c8b0', { tex: 'stone' }), -0.1, 0.28, -0.35);
      for (const x of [-0.85, 0.65]) box(g, 0.14, 0.9, 0.14, mat('#b8a890', { tex: 'stone' }), x, 0.28, 0.12);
      door(g, 'z', 0, 0.125, -0.1, 0.34, 0.45, '', true);
      win(g, 'x', 0.675, 0, -0.35, 0.5, 0.25, 0.22);
      roof(g, 1.55, 0.95, 0.45, col, 'x', 0.88, -0.1, -0.35, '#d8c8b0');
      banner(g, 0.75, -0.75, 1.5, col);
      // socles et héros
      for (let k = 0; k < 3; k++) {
        const px = -0.55 + k * 0.5, pz = 0.55;
        cyl(g, 0.17, 0.2, 0.1, mat('#c8bcb0', { tex: 'stone' }), px, 0.12, pz, 16);
        cyl(g, 0.18, 0.18, 0.02, mat(col, { em: col, ei: 0.4 }), px, 0.22, pz, 16);
        const id = sq[k];
        if (id) { const h = makeHero(id); h.position.set(px, 0.22, pz); h.scale.setScalar(0.62 * h.userData.heroScale); h.rotation.y = 0.4; h.userData.aR.rotation.x = -0.4; g.add(h); }
      }
      g.userData.top = 1.6 / PX;
    },
    forge(g, b, L) {
      box(g, 1.5, 0.16, 1.2, mat('#9a96a0', { tex: 'stone' }), -0.1, 0.12, -0.2);
      box(g, 1.45, 0.62, 1.15, mat('#8a7a72', { tex: 'stone' }), -0.1, 0.28, -0.2);
      door(g, 'z', 0, 0.375, -0.3, 0.42, 0.42, '', true);
      const fg = glowSprite(0xff7a20, 2, 0.6); fg.position.set(-0.3, 0.5, 0.6); g.add(fg);
      g.userData.anim.push(t => { fg.material.opacity = 0.5 + Math.sin(t * 6) * 0.12; });
      win(g, 'x', 0.625, 0, -0.2, 0.5, 0.22, 0.22);
      box(g, 0.34, 1.3, 0.34, mat('#6a5a5a', { tex: 'brick' }), 0.35, 0.28, -0.55);
      roof(g, 1.45, 1.15, 0.45, '#5a3a2a', 'x', 0.9, -0.1, -0.2, '#8a7a72');
      g.userData.smoke = [0.35, 1.7, -0.55]; g.userData.smokeCol = '#a8a0a8';
      box(g, 0.32, 0.18, 0.15, mat('#3a3a44', { metal: 0.7, rough: 0.4 }), 0.55, 0.12, 0.6);
      cyl(g, 0.06, 0.08, 0.12, mat('#3a3a44', { metal: 0.7 }), 0.55, 0.12, 0.6, 8);
      barrel(g, -0.75, 0.7, '#5a7a9a');
      for (let i = 0; i < 3; i++) { const sw = mesh(boxGeo(0.03, 0.6, 0.06), mat('#c8d0dc', { metal: 0.9, rough: 0.2 }), 0.82, 0.42, -0.1 + i * 0.16); sw.rotation.x = 0.15; g.add(sw); }
      g.userData.top = 1.9 / PX;
    },
    chantier(g, b, L) {
      box(g, 2.8, 0.12, 2.8, mat('#8a8494', { tex: 'stone' }), 0, 0.12, 0);
      const wm = mat('#7a5232', { tex: 'planks' });
      for (const x of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) box(g, 0.12, 1.5, 0.12, wm, x, 0.24, z);
      for (const z of [-1.2, 1.2]) box(g, 2.5, 0.1, 0.1, wm, 0, 1.6, z);
      for (const x of [-1.2, 1.2]) box(g, 0.1, 0.1, 2.5, wm, x, 1.6, 0);
      for (let i = 0; i < 5; i++) box(g, 0.08, 0.5, 0.08, wm, -0.9 + i * 0.45, 0.24, 0.2);
      // grue
      cyl(g, 0.06, 0.08, 1.9, mat('#c98a2a', { metal: 0.5 }), -1.2, 0.24, 1.2, 8);
      const arm = mesh(boxGeo(1.3, 0.07, 0.07), mat('#c98a2a', { metal: 0.5 }), -0.6, 2.1, 1.2); arm.rotation.y = 0.5; g.add(arm);
      crate(g, 1.05, 1.05, 0.26, 0.12); crate(g, 0.8, 1.15, 0.22, 0.12); barrel(g, 1.1, 0.7, '#4a8aa8');
      // le cuirassé amarré
      const sh = makeShip(L); sh.scale.setScalar(0.85 + L * 0.04); sh.rotation.y = -Math.PI / 4; g.add(sh);
      g.userData.anim.push(t => { sh.position.y = 1.0 + Math.sin(t * 1.2) * 0.05; for (const e of sh.userData.eng) e.material.opacity = 0.6 + Math.sin(t * 9) * 0.2; });
      g.userData.top = 2.4 / PX;
    },
    mur(g, b, L) {
      const col = ['#a8a0b0', '#b4a08a', '#8a9ab8', '#7a8a7a', '#6a6a8a', '#d0bc78'][L - 1];
      const h = 0.4 + L * 0.05;
      box(g, 0.86, h, 0.86, mat(col, { tex: 'stone' }));
      for (const [x, z] of [[-0.27, -0.27], [0.27, -0.27], [-0.27, 0.27], [0.27, 0.27]]) box(g, 0.24, 0.12, 0.24, mat(shade(col, 1.05), { tex: 'stone' }), x, h, z);
      g.userData.top = (h + 0.2) / PX; g.userData.noPlinth = true;
    },
  };
  function buildConstruction(g, b, s) {
    const k = b.upg ? clamp((now() - b.upg.start) / (b.upg.end - b.upg.start), 0, 1) : 0;
    box(g, s - 0.6, 0.15 + 0.5 * k, s - 0.6, mat('#b8a890', { tex: 'planks' }), 0, 0.12, 0);
    const pm = mat('#c9a25a');
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(g, 0.06, 1.0, 0.06, pm, x * (s / 2 - 0.2), 0.12, z * (s / 2 - 0.2));
    for (const y of [0.5, 0.95]) { box(g, s - 0.4, 0.05, 0.05, pm, 0, y, s / 2 - 0.2); box(g, 0.05, 0.05, s - 0.4, pm, s / 2 - 0.2, y, 0); }
    const cr = new THREE.Group(); cr.position.set(0, 1.1, 0); g.add(cr);
    cr.add(mesh(boxGeo(0.05, 0.05, s * 0.6), mat('#e8c060'), 0, 0, 0));
    g.userData.anim.push(t => { cr.rotation.y = Math.sin(t * 0.8) * 0.8; });
    scaffold(g, s - 0.2, 0.95);
    g.userData.top = 1.3 / PX;
  }
  // échafaudage en bois autour d'un bâtiment en construction ou en amélioration
  function scaffold(g, s, h) {
    const pole = mat('#6a4428', { tex: 'planks' }), plank = mat('#c09060', { tex: 'planks' }), half = s / 2 - 0.02;
    const n = Math.max(2, Math.round(s * 1.2)), lv = Math.max(2, Math.round(h / 0.45)), dy = h / lv;
    for (let i = 0; i <= n; i++) {
      const u = -half + 2 * half * i / n;
      for (const [x, z] of [[u, half], [half, u], [u, -half], [-half, u]]) box(g, 0.05, h + 0.12, 0.05, pole, x, 0.1, z);
    }
    for (let l = 1; l <= lv; l++) {
      const y = 0.1 + dy * l;
      for (const sd of [-1, 1]) { box(g, 2 * half + 0.06, 0.035, 0.035, pole, 0, y - 0.04, sd * half); box(g, 0.035, 0.035, 2 * half + 0.06, pole, sd * half, y - 0.04, 0); }
      // passerelles de planches sur les faces visibles
      box(g, 2 * half + 0.2, 0.025, 0.24, plank, 0.1, y - 0.07, half + 0.13); box(g, 0.24, 0.025, 2 * half, plank, half + 0.13, y - 0.07, 0);
      for (const sd of [-1, 1]) box(g, 0.03, 0.18, 0.03, pole, sd * (half - 0.1), y - 0.07, half + 0.24);
      box(g, 2 * half, 0.025, 0.025, pole, 0, y + 0.1, half + 0.24);
    }
    // contreventements en croix sur les faces visibles
    for (let i = 0; i < n; i++) for (let l = 0; l < Math.min(lv, 2); l++) {
      const u0 = -half + 2 * half * i / n, w = 2 * half / n, len = Math.hypot(w, dy), a = Math.atan2(w, dy), y = 0.1 + dy * l + dy / 2;
      const b1 = mesh(boxGeo(0.025, len, 0.025), pole, u0 + w / 2, y, half + 0.01); b1.rotation.z = (i + l) % 2 ? a : -a; g.add(b1);
      const b2 = mesh(boxGeo(0.025, len, 0.025), pole, half + 0.01, y, u0 + w / 2); b2.rotation.x = (i + l) % 2 ? a : -a; g.add(b2);
    }
    // bâche verte, seau de chantier et planches empilées
    const tarp = mesh(boxGeo(2 * half * 0.55, dy * 1.6, 0.012), mat('#3f7a52', { rough: 0.95 }), -half * 0.35, 0.1 + dy * 1.1, half + 0.03); g.add(tarp);
    for (let i = 0; i < 3; i++) box(g, 0.6, 0.04, 0.1, plank, half + 0.45, 0.02 + i * 0.045, -half + 0.3 + (i % 2) * 0.03);
    cyl(g, 0.07, 0.06, 0.12, mat('#8a8a92', { metal: 0.6, rough: 0.4 }), half + 0.4, 0, half + 0.45, 10);
  }
  function buildRubble(g, b, s) {
    const r = seeded(b.id * 31);
    for (let i = 0; i < 6 * s; i++) sph(g, 0.08 + r() * 0.12, mat(r() < 0.5 ? '#6e6870' : '#8a7a6a', { flat: true }), (r() - 0.5) * s * 0.8, 0.05, (r() - 0.5) * s * 0.8, 5);
    g.userData.top = 0.4 / PX;
  }
  // Fusionne les pièces fixes d'un groupe (mêmes matériaux) : beaucoup moins d'appels de dessin, fluide sur téléphone
  function mergeStatic(root) {
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), buckets = new Map(), rel = new THREE.Matrix4();
    for (const c of [...root.children]) {
      if (!c.isMesh || c.userData.keep || Array.isArray(c.material) || c.material.transparent || !c.geometry.attributes.normal) continue;
      let geo = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
      rel.multiplyMatrices(inv, c.matrixWorld); geo.applyMatrix4(rel);
      if (!buckets.has(c.material)) buckets.set(c.material, { list: [], shadow: false });
      const bk = buckets.get(c.material); bk.list.push(geo); bk.shadow = bk.shadow || c.castShadow;
      root.remove(c);
    }
    for (const [m, bk] of buckets) {
      let n = 0; for (const gg of bk.list) n += gg.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
      for (const gg of bk.list) {
        const c = gg.attributes.position.count;
        pos.set(gg.attributes.position.array, o * 3); nor.set(gg.attributes.normal.array, o * 3);
        if (gg.attributes.uv) uv.set(gg.attributes.uv.array, o * 2);
        o += c; gg.dispose();
      }
      const mg = new THREE.BufferGeometry();
      mg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); mg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); mg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const mm = new THREE.Mesh(mg, m); mm.castShadow = bk.shadow; mm.receiveShadow = true; root.add(mm);
    }
  }
  // évolution propre à chaque bâtiment : paliers au niveau 3, 5 et 6 (coordonnées locales, centre du bâtiment)
  const GOLD = () => mat('#e8c060', { metal: 0.85, rough: 0.3 });
  function windmill(g, x, z, y, r) {
    const hub = new THREE.Group(); hub.position.set(x, y, z); hub.rotation.y = Math.PI / 4; g.add(hub);
    for (let i = 0; i < 4; i++) { const bl = mesh(boxGeo(0.06, r, 0.015), mat('#f0e6d0', { tex: 'planks' }), 0, r / 2, 0.05); const pv = new THREE.Group(); pv.rotation.z = i * Math.PI / 2; pv.add(bl); hub.add(pv); }
    hub.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), mat('#6a4428')));
    g.userData.anim.push(t => { hub.rotation.z = t * 1.2; });
  }
  const EVOLVE = {
    coeur(g, L) {
      if (L >= 3) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; cyl(g, 0.08, 0.1, 0.7, mat('#b8aec0', { tex: 'stone' }), Math.cos(a) * 1.25, 0.24, Math.sin(a) * 1.25, 8); crystal(g, 0.4, 0.08, Math.cos(a) * 1.25, 0.94, Math.sin(a) * 1.25); }
      if (L >= 5) { const rg = new THREE.Group(); rg.position.y = 2.6; g.add(rg); for (let i = 0; i < 2; i++) { const tr = mesh(new THREE.TorusGeometry(1.0 + i * 0.25, 0.025, 6, 64), mat('#b0ffd0', { em: '#50ff90', ei: 2 }), 0, i * 0.2, 0, false); tr.rotation.x = Math.PI / 2 + (i ? 0.3 : -0.3); rg.add(tr); } g.userData.anim.push(t => { rg.rotation.y = t * 0.5; }); }
    },
    cabane(g, L) {
      if (L >= 3) { box(g, 0.32, 0.22, 0.3, mat('#ecd6ae', { tex: 'planks' }), 0.15, 0.95, 0.35); roof(g, 0.32, 0.3, 0.16, ROOFC[L - 1], 'z', 1.17, 0.15, 0.35); win(g, 'z', 0, 0.5, 0.15, 1.0, 0.14, 0.12); }
      if (L >= 5) { box(g, 1.5, 0.22, 1.25, mat('#a8a0a8', { tex: 'stone' }), -0.08, 0.28, -0.05); for (const x of [-0.7, -0.35]) cyl(g, 0.035, 0.035, 0.45, mat('#f4ecdc'), x, 0.28, 0.72, 8); box(g, 0.55, 0.04, 0.25, mat(ROOFC[L - 1], { tex: 'tiles' }), -0.52, 0.73, 0.68); }
      if (L >= 6) { cyl(g, 0.012, 0.012, 0.35, GOLD(), 0.32, 1.3, -0.3, 5); const vane = mesh(boxGeo(0.2, 0.06, 0.01), GOLD(), 0.32, 1.62, -0.3); g.add(vane); g.userData.anim.push(t => { vane.rotation.y = Math.sin(t * 0.7) * 1.5; }); }
    },
    mine(g, L) {
      if (L >= 3) { box(g, 0.36, 0.18, 0.28, mat('#5d6270', { tex: 'metal', metal: 0.5 }), -0.65, 0.16, -0.7); for (const x of [-0.75, -0.55]) sph(g, 0.09, mat('#ffb060', { flat: true, metal: 0.3 }), x, 0.38, -0.7, 5); }
      if (L >= 5) { box(g, 0.5, 0.45, 0.4, mat('#7a5a4a', { tex: 'brick' }), 0.65, 0.12, 0.55); cyl(g, 0.06, 0.07, 0.6, mat('#3a3a44', { metal: 0.6 }), 0.78, 0.57, 0.45, 8); crystal(g, 0.3, 0.07, 0.45, 0.57, 0.72); }
    },
    extracteur(g, L) {
      if (L >= 3) { cyl(g, 0.2, 0.22, 0.5, mat('#7d8aa8', { tex: 'metal', metal: 0.55 }), -0.8, 0.12, -0.6, 14); dome(g, 0.2, mat('#7a9ab8', { metal: 0.5 }), -0.8, 0.62, -0.6); }
      if (L >= 5) { crystal(g, 0.55, 0.1, -0.1, 1.35, 0.05); const sp = glowSprite(0x60ff90, 1.6, 0.6); sp.position.set(-0.1, 1.6, 0.05); g.add(sp); }
    },
    serre(g, L) {
      if (L >= 3) { for (const [x, z] of [[-0.95, -0.95], [-0.75, -0.95], [-0.95, -0.75]]) box(g, 0.04, 0.5, 0.04, mat('#6a4428'), x, 0.12, z); cyl(g, 0.18, 0.18, 0.2, mat('#5a7a9a', { tex: 'planks' }), -0.85, 0.62, -0.85, 12); }
      if (L >= 5) { crystal(g, 0.3, 0.07, 0.85, 0.12, -0.85); const sp = glowSprite(0x60ff90, 1, 0.5); sp.position.set(0.85, 0.3, -0.85); g.add(sp); for (let i = 0; i < 3; i++) sph(g, 0.08, mat('#ff6b5a'), -0.5 + i * 0.4, 0.95, 0, 6); }
    },
    coffre(g, L) {
      if (L >= 3) for (const [x, z] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75]]) { cyl(g, 0.1, 0.12, 0.7, mat('#c4b294', { tex: 'stone' }), x, 0.12, z, 10); cone(g, 0.13, 0.2, mat('#d08440', { metal: 0.7, rough: 0.3 }), x, 0.82, z, 10); }
      if (L >= 5) { for (let i = 0; i < 8; i++) cyl(g, 0.08, 0.08, 0.03, mat('#ffd34d', { metal: 0.9, rough: 0.2 }), 0.5 + (i % 3) * 0.1, 0.12 + Math.floor(i / 3) * 0.03, 0.75, 12); sph(g, 0.12, mat('#7af0a0', { em: '#3af07a', ei: 1.5 }), 0, 1.85, 0, 10); }
    },
    reservoir(g, L) {
      if (L >= 3) { cyl(g, 0.3, 0.3, 0.7, mat('#5d7f9f', { tex: 'metal', metal: 0.5 }), -0.5, 0.12, 0.55, 18); dome(g, 0.3, mat('#7a9ab8', { metal: 0.5 }), -0.5, 0.82, 0.55); }
      if (L >= 5) { crystal(g, 0.45, 0.09, 0.4, 1.0, 0.4); crystal(g, 0.45, 0.09, -0.35, 1.2, -0.3); }
    },
    grenier(g, L) {
      if (L >= 3) { cyl(g, 0.25, 0.25, 0.9, mat('#c8b898', { tex: 'metal', metal: 0.3 }), -0.75, 0.12, 0.6, 16); cone(g, 0.28, 0.25, mat('#a8452f'), -0.75, 1.02, 0.6, 16); }
      if (L >= 5) { cyl(g, 0.05, 0.05, 0.1, mat('#6a4428'), 0.75, 1.2, -0.05, 6); windmill(g, 0.78, 0.66, 1.3, 0.55); }
    },
    infirmerie(g, L) {
      if (L >= 3) cone(g, 0.3, 0.45, mat('#e8f4f0'), -0.8, 0.12, 0.75, 4).rotation.y = Math.PI / 4;
      if (L >= 5) { const gl = new THREE.MeshPhysicalMaterial({ color: '#d8fff0', transparent: true, opacity: 0.35, roughness: 0.05 }); const at = mesh(new THREE.SphereGeometry(0.35, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), gl, 0.55, 0.12, -0.6, false); g.add(at); sph(g, 0.1, mat('#5fb85a', { flat: true }), 0.55, 0.22, -0.6, 6); }
    },
    academie(g, L) {
      if (L >= 3) { cyl(g, 0.22, 0.25, 1.1, mat('#e4dac4', { tex: 'stone' }), 1.15, 0.12, -0.5, 16); dome(g, 0.24, mat('#4c62a8', { metal: 0.4 }), 1.15, 1.22, -0.5); }
      if (L >= 5) { const orr = new THREE.Group(); orr.position.set(-0.6, 2.5, -0.75); g.add(orr); orr.add(mesh(new THREE.SphereGeometry(0.09, 12, 8), mat('#ffe08a', { em: '#ffc040', ei: 2 }))); for (let i = 0; i < 3; i++) { const p = mesh(new THREE.SphereGeometry(0.04, 8, 6), mat(['#7af0a0', '#8ad8ff', '#ff9ac0'][i], { em: ['#3af07a', '#4ab8ff', '#ff6a9a'][i], ei: 1.5 }), 0.18 + i * 0.1, 0, 0, false); const pv = new THREE.Group(); pv.add(p); orr.add(pv); g.userData.anim.push(t => { pv.rotation.y = t * (1.2 - i * 0.3); }); } }
    },
    phare(g, L) {
      if (L >= 3) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; sph(g, 0.04, mat('#ffd27a', { em: '#ffaa40', ei: 2.5 }), Math.cos(a) * 0.5, 2.6, Math.sin(a) * 0.5, 6); }
      if (L >= 5) { const tr = mesh(new THREE.TorusGeometry(0.45, 0.03, 6, 32), GOLD(), 0, 2.95, 0); tr.rotation.x = Math.PI / 2; g.add(tr); crystal(g, 0.3, 0.06, 0, 3.3, 0); }
    },
    atelier(g, L) {
      if (L >= 3) box(g, 0.3, 1.0, 0.3, mat('#6a5a5a', { tex: 'brick' }), -0.85, 0.9, -0.45);
      if (L >= 5) { for (let i = 0; i < 3; i++) { const v = glowSprite(0xff8a30, 0.6, 0.5); v.position.set(1.2, 0.45 + i * 0.25, -0.5 + i * 0.4); g.add(v); } cyl(g, 0.05, 0.05, 1.6, mat('#c98a2a', { metal: 0.5 }), 1.3, 0.12, 1.3, 8); }
    },
    quai(g, L) {
      if (L >= 3) { const s2 = new THREE.Group(); s2.position.set(-0.9, 1.4, -0.9); g.add(s2); const b2 = mesh(new THREE.SphereGeometry(1, 16, 10), mat('#5a8ab8', { rough: 0.6 }), 0, 0, 0); b2.scale.set(0.5, 0.22, 0.22); s2.add(b2); s2.add(mesh(boxGeo(0.3, 0.08, 0.14), mat('#a8724a', { tex: 'planks' }), 0, -0.3, 0)); s2.rotation.y = -Math.PI / 4; g.userData.anim.push(t => { s2.position.y = 1.4 + Math.sin(t * 1.7 + 1) * 0.08; }); }
      if (L >= 5) for (const [x, z] of [[1.2, 1.2], [-1.2, 1.2]]) { const sp = glowSprite(0x7affa8, 0.9, 0.7); sp.position.set(x, 0.85, z); g.add(sp); }
    },
    canon(g, L) {
      if (L >= 3) for (const [x, z] of [[-0.55, 0.55], [0.55, -0.55]]) { cyl(g, 0.06, 0.06, 0.18, mat('#2a2a32', { metal: 0.6 }), x, 0.62, z, 8); sph(g, 0.08, mat('#2a2a32', { metal: 0.6 }), x, 0.84, z, 8); }
      if (L >= 5) { const sp = glowSprite(0x60ff90, 1.2, 0.6); sp.position.set(0, 0.95, 0); g.add(sp); crystal(g, 0.25, 0.06, -0.5, 0.62, -0.5); }
    },
    baliste(g, L) {
      if (L >= 3) for (const [x, z] of [[-0.55, -0.55], [0.55, 0.55]]) cone(g, 0.12, 0.3, mat('#a8452f'), x, 1.12, z, 4);
      if (L >= 5) { const sp = glowSprite(0x60ff90, 1, 0.6); sp.position.set(0, 1.15, 0); g.add(sp); }
    },
    hangar(g, L) {
      if (L >= 3) { const dish = mesh(new THREE.SphereGeometry(0.18, 12, 6, 0, Math.PI * 2, 0, Math.PI / 3), mat('#c8d0dc', { metal: 0.7, rough: 0.3 }), -0.5, 1.25, -0.5); dish.rotation.x = -0.8; g.add(dish); cyl(g, 0.02, 0.02, 0.3, mat('#8a98a8'), -0.5, 0.98, -0.5, 6); }
      if (L >= 5) { const sp = glowSprite(0x4fd8e8, 0.7, 0.7); sp.position.set(-0.5, 1.3, -0.5); g.add(sp); }
    },
    caserne(g, L) {
      if (L >= 3) for (const x of [-0.9, 0.9]) { cyl(g, 0.03, 0.03, 0.4, mat('#8a6040'), x, 0.12, -0.95, 6); sph(g, 0.1, mat('#d8c8a0'), x, 0.56, -0.95, 8); }
      if (L >= 5) { cyl(g, 0.15, 0.18, 0.25, mat('#c8bcb0', { tex: 'stone' }), -0.85, 0.12, 0.95, 12); const st = mesh(new THREE.ConeGeometry(0.08, 0.6, 8), GOLD(), -0.85, 0.67, 0.95); g.add(st); }
    },
    forge(g, L) {
      if (L >= 3) box(g, 0.28, 0.16, 0.13, mat('#3a3a44', { metal: 0.7 }), -0.75, 0.12, 0.1);
      if (L >= 5) { crystal(g, 0.4, 0.08, -0.8, 0.12, -0.8); const sp = glowSprite(0xff8a30, 1.2, 0.5); sp.position.set(0.35, 1.9, -0.55); g.add(sp); }
    },
    chantier(g, L) {
      if (L >= 5) { cyl(g, 0.06, 0.08, 1.9, mat('#c98a2a', { metal: 0.5 }), 1.2, 0.24, -1.2, 8); const arm = mesh(boxGeo(1.3, 0.07, 0.07), mat('#c98a2a', { metal: 0.5 }), 0.6, 2.1, -1.2); arm.rotation.y = 2.6; g.add(arm); }
    },
  };
  // petits objets du quotidien autour des bâtiments : pneus, palettes, caisses, tonneaux, sacs, tuyaux
  const CONTACT = new THREE.MeshBasicMaterial({ map: TEX.glow, color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false });
  function clutter(g, b, s) {
    const r = seeded(b.id * 41 + 7), n = 2 + Math.floor(r() * 3), e = s / 2 - 0.12;
    // ombre de contact sous le bâtiment
    const cs = mesh(new THREE.PlaneGeometry(s * 1.25, s * 1.25), CONTACT, 0, 0.006, 0, false); cs.rotation.x = -Math.PI / 2; cs.receiveShadow = false; g.add(cs);
    for (let i = 0; i < n; i++) {
      const side = Math.floor(r() * 2), u = (r() - 0.5) * 2 * e, x = side ? e + 0.05 : u, z = side ? u : e + 0.05, t = r();
      if (t < 0.2) { const ti = mesh(new THREE.TorusGeometry(0.075, 0.035, 6, 14), mat('#222226', { rough: 0.9 }), x, 0.04, z); ti.rotation.x = Math.PI / 2; g.add(ti); if (r() < 0.5) { const t2 = ti.clone(); t2.position.y = 0.1; g.add(t2); } }
      else if (t < 0.4) { const pal = mat('#a8845a', { tex: 'planks' }); for (let k = 0; k < 3; k++) box(g, 0.28, 0.02, 0.05, pal, x, 0.02 + (k ? 0.03 : 0), z - 0.09 + k * 0.09); if (r() < 0.6) box(g, 0.22, 0.14, 0.2, mat('#7a6a5a', { tex: 'planks' }), x, 0.07, z); }
      else if (t < 0.6) { crate(g, x, z, 0.16 + r() * 0.06, 0.12); if (r() < 0.5) crate(g, x + 0.04, z + 0.03, 0.13, 0.32); }
      else if (t < 0.75) barrel(g, x, z, ['#8a5a34', '#5a6a7a', '#7a3a2a'][Math.floor(r() * 3)]);
      else if (t < 0.88) for (let k = 0; k < 3; k++) sph(g, 0.07, mat('#c8b48a', { rough: 1 }), x + (k - 1) * 0.1, 0.06 + (k === 1 ? 0.06 : 0), z, 7);
      else { const pp = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8), mat('#6a6e78', { metal: 0.7, rough: 0.5 }), x, 0.05, z); pp.rotation.z = Math.PI / 2; pp.rotation.y = r() * 3; g.add(pp); }
    }
  }
  // décor qui grandit avec le niveau : lanternes, bannière, liseré doré, cristaux, aura
  const LVL_COL = ['#8a8494', '#6a3fb0', '#3a6aa8', '#2f8a5a', '#c98a2a', '#c0392b'];
  function levelDecor(g, b, L, s) {
    const e = s / 2 - 0.12;
    if (L >= 2) { lantern(g, e, e, 0.12); lantern(g, -e, e, 0.12); }
    if (L >= 3) banner(g, -e, -e + 0.1, 1.1 + L * 0.08, LVL_COL[L - 1]);
    if (L >= 4) { const gm = mat('#e8c060', { metal: 0.85, rough: 0.3 }); box(g, s - 0.06, 0.04, 0.05, gm, 0, 0.12, s / 2 - 0.05); box(g, 0.05, 0.04, s - 0.06, gm, s / 2 - 0.05, 0.12, 0); }
    if (L >= 5) { crystal(g, 0.35, 0.08, e, 0.12, -e + 0.15, 0.3); crystal(g, 0.25, 0.06, e - 0.1, 0.12, -e + 0.05, -0.3); const sp = glowSprite(0x60ff90, 1.2, 0.45); sp.position.set(e, 0.4, -e + 0.1); g.add(sp); }
    if (L >= 6) { const au = glowSprite(0xffe090, s * 2.4, 0.18); au.position.y = 0.8; g.add(au); }
  }
  function buildBuilding(b, ghost) {
    const d = BUILD[b.type], s = d.size, g = new THREE.Group(), L = tierOf(Math.max(1, b.lvl)); // palier visuel 1 à 6
    g.userData.anim = [];
    if (b.dead) buildRubble(g, b, s);
    else {
      if (b.type !== 'mur') plinth(g, s);
      if (b.lvl === 0) buildConstruction(g, b, s);
      else {
        // le corps du bâtiment grandit un peu à chaque niveau
        const body = new THREE.Group(); body.userData.anim = g.userData.anim; g.add(body);
        BUILDERS[b.type](body, b, L);
        if (EVOLVE[b.type]) EVOLVE[b.type](body, L);
        if (b.type !== 'mur' && b.type !== 'coeur') { const k = 1 + 0.06 * (L - 1); body.scale.set(1 + 0.02 * (L - 1), k, 1 + 0.02 * (L - 1)); body.userData.top = (body.userData.top || 40) * k; }
        if (b.upg && !ghost && b.type !== 'mur') scaffold(g, s + 0.1, Math.min(2.4, (body.userData.top || 40) * PX * 0.8));
        g.userData.top = body.userData.top; g.userData.smoke = body.userData.smoke; g.userData.smokeCol = body.userData.smokeCol;
        if (b.type !== 'mur') { levelDecor(g, b, L, s); clutter(g, b, s); }
        if (!ghost) mergeStatic(body);
      }
    }
    if (!ghost) mergeStatic(g);
    g.position.set(b.x + s / 2, 0, b.y + s / 2);
    if (ghost) g.traverse(o => { if (o.material && !Array.isArray(o.material)) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.6; } o.castShadow = false; });
    return g;
  }

  /* ---------- île ---------- */
  let islandG = null, islandKey = '', firstIsland = true;
  function buildIsland3D(B) {
    if (islandG) { scene.remove(islandG); islandG.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    const g = new THREE.Group(), n = B.hi - B.lo, c = (B.lo + B.hi) / 2;
    g.position.set(c, 0, c);
    // ---- la base est posée sur la terre ferme : prairie entretenue au centre, campagne sauvage tout autour ----
    const half = n / 2, rr = seeded(n * 13), F = 0.03; // F : la base est surélevée de 3 cm (bordure lisible)
    const gm = pbr('grassground', [0.3, 0.3], { k: [1.5, 2.1, 1.1], ns: 1.3 });
    const dirt = pbr('cliffside', [0.35, 0.35], { k: [1.6, 1.4, 1.25] });
    const top = mesh(boxGeo(n, 0.32, n), [dirt, dirt, gm, dirt, dirt, dirt], 0, -0.16, 0, false); top.receiveShadow = true; g.add(top);
    // campagne : grand terrain plus sauvage (herbe plus sombre et plus sèche)
    const SZ = 420, wild = pbr('grassground', [0.3, 0.3], { k: [1.05, 1.35, 0.68], ns: 1.4 });
    const land = mesh(boxGeo(SZ, 0.4, SZ), wild, 0, -0.2 - F, 0, false); land.receiveShadow = true; g.add(land);
    // bordure de pierres taillées autour de la zone constructible
    const curbM = pbr('cliffside', [0.6, 0.6], { k: [1.9, 1.8, 1.75] });
    for (const [x, z, w, d] of [[0, -half - 0.1, n + 0.4, 0.2], [0, half + 0.1, n + 0.4, 0.2], [-half - 0.1, 0, 0.2, n], [half + 0.1, 0, 0.2, n]]) {
      const cb = mesh(boxGeo(w, 0.12, d), curbM, x, 0.02 - F, z, false); cb.receiveShadow = true; g.add(cb);
    }
    // chemin de terre qui part de la base vers l'extérieur (vers la carte du monde)
    const roadM = pbr('dryground', [0.5, 0.5], { k: [1.7, 1.45, 1.2] });
    { const rd = mesh(boxGeo(60, 0.05, 1.6), roadM, half + 30.2, -F, 1.5, false); rd.receiveShadow = true; g.add(rd); }
    { const rd = mesh(boxGeo(1.6, 0.05, 60), roadM, -1.5, -F, half + 30.2, false); rd.receiveShadow = true; g.add(rd); }
    const onRoad = (x, z) => (Math.abs(z - 1.5) < 1.6 && x > half) || (Math.abs(x + 1.5) < 1.6 && z > half);
    // forêt, rochers, ruines et affleurements de Lumérite autour de la base (fusionnés : quelques appels de dessin)
    const wg = new THREE.Group(); g.add(wg);
    const LEAFW = ['#3f7a42', '#4a8a4a', '#35693c', '#557f3e', '#6a8a3a'], PINEW = ['#2f5e3a', '#36693f', '#2a5434'];
    const trunk = mat('#5a3e26'), trunk2 = mat('#4a3220'), rockM = mat('#8a8494', { flat: true }), rockM2 = mat('#6e6878', { flat: true });
    const place = (minD, maxD) => {
      for (let k = 0; k < 20; k++) {
        const a = rr() * Math.PI * 2, d = half + minD + Math.pow(rr(), 0.8) * (maxD - minD);
        // distance « carrée » : on part du bord du carré constructible
        const c0 = Math.cos(a), s0 = Math.sin(a), m = Math.max(Math.abs(c0), Math.abs(s0));
        const x = c0 / m * d + (rr() - 0.5) * 3, z = s0 / m * d + (rr() - 0.5) * 3;
        if (Math.max(Math.abs(x), Math.abs(z)) < half + minD || onRoad(x, z)) continue;
        return [x, z];
      }
      return null;
    };
    const addPine = (x, z, s) => {
      wg.add(mesh(new THREE.CylinderGeometry(0.06 * s, 0.09 * s, 0.4 * s, 6), trunk2, x, 0.2 * s - F, z, false));
      for (let i = 0; i < 4; i++) { const cn = mesh(new THREE.ConeGeometry((0.62 - i * 0.12) * s, (0.75 - i * 0.08) * s, 7), mat(PINEW[Math.floor(rr() * 3)], { flat: true }), x, (0.55 + i * 0.36) * s - F, z, false); cn.rotation.y = rr() * 3; wg.add(cn); }
    };
    const addTree = (x, z, s) => {
      wg.add(mesh(new THREE.CylinderGeometry(0.07 * s, 0.11 * s, 0.7 * s, 6), trunk, x, 0.35 * s - F, z, false));
      for (const [dx, dy, dz, r] of [[0, 1.0, 0, 0.5], [-0.28, 0.82, 0.14, 0.36], [0.25, 0.85, -0.12, 0.38], [0.05, 1.32, 0.04, 0.34]]) {
        const sp = mesh(new THREE.IcosahedronGeometry(r * s, 1), mat(LEAFW[Math.floor(rr() * LEAFW.length)], { flat: true }), x + dx * s, dy * s - F, z + dz * s, false); sp.scale.y = 0.85; wg.add(sp);
      }
    };
    const addRock = (x, z, s) => { const rk = mesh(rockGeo(0.5 * s, Math.floor(rr() * 999)), rr() < 0.5 ? rockM : rockM2, x, 0.05 - F, z, false); rk.rotation.y = rr() * 6; wg.add(rk); };
    // lisière dense puis forêt profonde
    for (let i = 0; i < 160; i++) { const p = place(1.2, 6); if (!p) continue; const s = 0.9 + rr() * 0.7; rr() < 0.55 ? addPine(p[0], p[1], s) : addTree(p[0], p[1], s); }
    for (let i = 0; i < 420; i++) { const p = place(4, 46); if (!p) continue; const s = 1.1 + rr() * 1.1; rr() < 0.65 ? addPine(p[0], p[1], s) : addTree(p[0], p[1], s); }
    for (let i = 0; i < 70; i++) { const p = place(0.8, 30); if (p) addRock(p[0], p[1], 0.5 + rr() * 1.4); }
    // ruines de l'ancien monde : pans de murs effondrés
    const ruinM = pbr('cliffside', [0.5, 0.5], { k: [1.5, 1.4, 1.45] });
    for (let i = 0; i < 9; i++) {
      const p = place(3, 22); if (!p) continue;
      const len = 1.2 + rr() * 2.2, h = 0.5 + rr() * 1.2, w = mesh(boxGeo(len, h, 0.28), ruinM, p[0], h / 2 - F, p[1], false); w.rotation.y = rr() * 3; wg.add(w);
      const b2 = mesh(boxGeo(0.28, h * 0.6, 0.9 + rr()), ruinM, p[0] + Math.cos(w.rotation.y) * len / 2, h * 0.3 - F, p[1] - Math.sin(w.rotation.y) * len / 2, false); b2.rotation.y = w.rotation.y; wg.add(b2);
      for (let k = 0; k < 3; k++) addRock(p[0] + (rr() - 0.5) * 2, p[1] + (rr() - 0.5) * 2, 0.35 + rr() * 0.4);
    }
    mergeStatic(wg);
    // affleurements de Lumérite et flaques irradiées (lumineux, non fusionnés)
    for (let i = 0; i < 14; i++) {
      const p = place(1.5, 26); if (!p) continue;
      const cg = new THREE.Group(); cg.position.set(p[0], -F, p[1]); g.add(cg);
      const s = 0.8 + rr() * 0.9;
      crystal(cg, 0.55 * s, 0.12 * s, 0, 0, 0, (rr() - 0.5) * 0.5); crystal(cg, 0.38 * s, 0.09 * s, 0.18, 0, 0.08, 0.5); crystal(cg, 0.3 * s, 0.08 * s, -0.15, 0, -0.05, -0.5);
      const sp = glowSprite(0x60ff90, 1.8 * s, 0.45); sp.position.y = 0.3; cg.add(sp);
    }
    const puddleM = new THREE.MeshBasicMaterial({ color: 0x5aff7a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, map: TEX.glow });
    for (let i = 0; i < 8; i++) { const p = place(2, 24); if (!p) continue; const pd = mesh(new THREE.PlaneGeometry(1.6 + rr() * 2, 1.2 + rr() * 1.4), puddleM, p[0], 0.01 - F, p[1], false); pd.rotation.x = -Math.PI / 2; pd.rotation.z = rr() * 3; g.add(pd); }
    // collines au loin
    const hillM = pbr('grassground', [0.15, 0.15], { k: [0.9, 1.15, 0.6], ns: 1.6 });
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2 + rr() * 0.4, d = half + 42 + rr() * 30, s = 8 + rr() * 10;
      const hl = mesh(rockGeo(s, 500 + i, 0.35), hillM, Math.cos(a) * d, -1.5 - F, Math.sin(a) * d, false); hl.scale.y = 0.55 + rr() * 0.4; g.add(hl);
    }
    g.userData.anim = [];
    scene.add(g); islandG = g;
    // ombres : la caméra d'ombre couvre l'île
    const sc = sun.shadow.camera; sc.left = -n * 0.85; sc.right = n * 0.85; sc.top = n * 0.85; sc.bottom = -n * 0.85; sc.near = 1; sc.far = 120; sc.updateProjectionMatrix();
    sun.target.position.set(c, 0, c); sun.position.set(c - 14, 26, c + 16);
    fill.target.position.set(c, 0, c); fill.position.set(c + 20, 10, c - 12);
    // chemins + décor à régénérer
    groundKey = ''; propsKey = '';
  }

  /* ---------- brume radioactive verte autour de la base : elle recule quand la base s'agrandit ---------- */
  let mistG = null, mistHalf = -1;
  const MU = { uHalf: { value: 9 }, uT: { value: 0 }, uC: { value: new THREE.Vector2() } };
  const MIST_VS = 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  const MIST_FS = `uniform float uHalf, uT, uOp; uniform vec2 uC; varying vec3 vW;
    float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hh(i), hh(i + vec2(1.0, 0.0)), f.x), mix(hh(i + vec2(0.0, 1.0)), hh(i + vec2(1.0, 1.0)), f.x), f.y); }
    void main(){
      vec2 q = vW.xz - uC; float d = max(abs(q.x), abs(q.y));
      float k = smoothstep(uHalf + 0.4, uHalf + 7.0, d), far = smoothstep(uHalf + 8.0, uHalf + 50.0, d);
      vec2 p = vW.xz * 0.11 + vW.y * 3.1;
      float m = nz(p + vec2(uT * 0.06, uT * 0.035)) * 0.6 + nz(p * 2.3 - vec2(uT * 0.09, -uT * 0.05)) * 0.4;
      float a = k * (0.22 + 0.55 * m) * uOp + far * 0.3;
      vec3 col = mix(vec3(0.08, 0.32, 0.12), vec3(0.36, 1.0, 0.42), m * 0.75 + 0.1);
      gl_FragColor = vec4(col, clamp(a, 0.0, 0.9));
    }`;
  function buildMist() {
    mistG = new THREE.Group();
    [[0.12, 0.75], [0.6, 0.6], [1.3, 0.45], [2.2, 0.35], [3.4, 0.25]].forEach(([y, op], i) => {
      const m = new THREE.ShaderMaterial({ vertexShader: MIST_VS, fragmentShader: MIST_FS, transparent: true, depthWrite: false, fog: false,
        uniforms: { uHalf: MU.uHalf, uT: MU.uT, uC: MU.uC, uOp: { value: op } } });
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), m); pl.rotation.x = -Math.PI / 2; pl.position.y = y; pl.renderOrder = 6 + i;
      mistG.add(pl);
    });
    scene.add(mistG);
  }

  /* ---------- sol : chemins et place du Cœur (texture dessinée dessus) ---------- */
  let groundM = null, groundKey = '', groundData = null;
  const onPath = (x, z) => { if (!groundData) return false; const px = Math.floor((x - groundData.lo) * groundData.res), pz = Math.floor((z - groundData.lo) * groundData.res); const i = (pz * groundData.w + px) * 4 + 3; return groundData.d[i] > 30; };
  function buildGround(list, B) {
    const n = B.hi - B.lo, res = 48, cnv = document.createElement('canvas'); cnv.width = cnv.height = n * res;
    const g = cnv.getContext('2d'), P2 = (gx, gy) => [(gx - B.lo) * res, (gy - B.lo) * res];
    const core = list.find(b => b.type === 'coeur' && !b.dead);
    if (core) {
      const cx = core.x + 1.5, cy = core.y + 1.5, c = P2(cx, cy);
      g.lineCap = 'round'; g.lineJoin = 'round';
      const paths = [];
      for (const b of list) { if (b === core || b.type === 'mur') continue; const s = BUILD[b.type].size, fx = b.x + s / 2, fy = b.y + s + 0.35, ey = cy + 1.9 * (Math.sign(fy - cy) || 1); paths.push([P2(fx, fy), P2(fx, ey), P2(cx, ey)]); }
      for (const [w, col] of [[0.62, 'rgba(90,70,45,.35)'], [0.48, '#c4a678'], [0.3, '#d8c09a']]) { g.strokeStyle = col; g.lineWidth = w * res; g.beginPath(); for (const p of paths) { g.moveTo(...p[0]); g.lineTo(...p[1]); g.lineTo(...p[2]); } g.stroke(); }
      const r = seeded(5); for (let i = 0; i < 0; i++) { const p = paths[Math.floor(r() * paths.length)], k = r(), a = k < 0.5 ? p[0] : p[1], b2 = k < 0.5 ? p[1] : p[2], kk = r(); g.fillStyle = r() < 0.5 ? 'rgba(120,100,80,.5)' : 'rgba(240,225,200,.6)'; g.fillRect(a[0] + (b2[0] - a[0]) * kk + (r() - 0.5) * 14, a[1] + (b2[1] - a[1]) * kk + (r() - 0.5) * 14, 3, 3); }
      // place pavée
      const R = 2.7 * res;
      g.fillStyle = 'rgba(80,60,50,.4)'; g.beginPath(); g.arc(c[0], c[1], R + 8, 0, 7); g.fill();
      g.fillStyle = '#cfc4b6'; g.beginPath(); g.arc(c[0], c[1], R, 0, 7); g.fill();
      g.strokeStyle = 'rgba(100,80,70,.35)'; g.lineWidth = 2;
      for (let k = 1; k <= 5; k++) { g.beginPath(); g.arc(c[0], c[1], R * k / 5, 0, 7); g.stroke(); const m = 6 + k * 5; for (let i = 0; i < m; i++) { const a = (i + (k % 2) * 0.5) / m * Math.PI * 2; g.beginPath(); g.moveTo(c[0] + Math.cos(a) * R * (k - 1) / 5, c[1] + Math.sin(a) * R * (k - 1) / 5); g.lineTo(c[0] + Math.cos(a) * R * k / 5, c[1] + Math.sin(a) * R * k / 5); g.stroke(); } }
    }
    groundData = { d: g.getImageData(0, 0, cnv.width, cnv.height).data, w: cnv.width, res, lo: B.lo };
    const tex = new THREE.CanvasTexture(cnv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    if (!groundM) {
      groundM = mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), 0, 0.004, 0, false);
      groundM.rotation.x = -Math.PI / 2; scene.add(groundM);
    } else { groundM.material.map.dispose(); groundM.material.map = tex; groundM.material.needsUpdate = true; }
    groundM.scale.set(n, n, 1); groundM.position.set((B.lo + B.hi) / 2, 0.004, (B.lo + B.hi) / 2);
  }

  /* ---------- décor : arbres, sapins, rochers, cristaux, buissons ---------- */
  let propsG = null, propsKey = '';
  const LEAF = ['#4f9a55', '#5aae60', '#3f8a4a', '#6abf6a'];
  function tree(g, x, z, s, r) {
    cyl(g, 0.05 * s, 0.08 * s, 0.5 * s, mat('#7a5030'), x, 0, z, 7);
    for (const [dx, dy, dz, rr] of [[0, 0.75, 0, 0.36], [-0.18, 0.6, 0.1, 0.26], [0.16, 0.62, -0.08, 0.26], [0.05, 0.98, 0.04, 0.24]]) sph(g, rr * s, mat(LEAF[Math.floor(r() * 4)], { flat: true }), x + dx * s, dy * s, z + dz * s, 7);
    if (r() < 0.3) for (let i = 0; i < 3; i++) sph(g, 0.04 * s, mat('#ff5a4a'), x + (r() - 0.5) * 0.5 * s, (0.6 + r() * 0.4) * s, z + 0.3 * s, 6);
  }
  function pine(g, x, z, s) {
    cyl(g, 0.05 * s, 0.07 * s, 0.25 * s, mat('#6a4428'), x, 0, z, 6);
    for (let i = 0; i < 3; i++) cone(g, (0.42 - i * 0.1) * s, (0.55 - i * 0.05) * s, mat(i % 2 ? '#3a7a48' : '#2f6a40', { flat: true }), x, (0.2 + i * 0.28) * s, z, 7);
  }
  function buildProps(list, B) {
    if (propsG) { scene.remove(propsG); propsG.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    const g = new THREE.Group(), occ = occupancy(list), r = seeded(42), n = B.hi - B.lo;
    const blocked = (x, z) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = Math.floor(x + i * 0.5), cz = Math.floor(z + j * 0.5); if (cx < 0 || cz < 0 || cx >= GRID || cz >= GRID || occ[cz * GRID + cx]) return true; } return false; };
    const core = list.find(b => b.type === 'coeur');
    const nearCore = (x, z) => core && Math.hypot(x - core.x - 1.5, z - core.y - 1.5) < 3.4;
    const count = Math.round(n * n * 0.09);
    for (let i = 0; i < count; i++) {
      const edge = r() < 0.55;
      let x, z;
      if (edge) { const side = Math.floor(r() * 4), k = B.lo + r() * n, e = 0.35 + r() * 0.9; [x, z] = [[k, B.lo + e], [B.hi - e, k], [k, B.hi - e], [B.lo + e, k]][side]; }
      else { x = B.lo + 0.5 + r() * (n - 1); z = B.lo + 0.5 + r() * (n - 1); }
      const ty = r(), s = 0.8 + r() * 0.6;
      if (blocked(x, z) || nearCore(x, z)) continue;
      if (ty < 0.32) tree(g, x, z, s, r);
      else if (ty < 0.6) pine(g, x, z, s);
      else if (ty < 0.72) { const rk = sph(g, 0.2 * s, mat('#a8a0b4', { flat: true }), x, 0.08, z, 5); rk.scale.set(1.3, 0.7, 1); }
      else if (ty < 0.84) { for (let k = 0; k < 3; k++) sph(g, 0.14 * s, mat(LEAF[k], { flat: true }), x + (k - 1) * 0.13, 0.1, z + (k % 2) * 0.08, 6); }
      else { crystal(g, 0.45 * s, 0.09 * s, x, 0, z, (r() - 0.5) * 0.5); crystal(g, 0.3 * s, 0.07 * s, x + 0.12, 0, z + 0.05, 0.4); const sp = glowSprite(0x60ff90, 1.1, 0.4); sp.position.set(x, 0.3, z); g.add(sp); }
    }
    // touffes d'herbe et fleurs : des milliers d'instances en un seul appel de dessin
    const tuft = new THREE.ConeGeometry(0.03, 0.11, 3); tuft.translate(0, 0.055, 0);
    const blade2 = new THREE.ConeGeometry(0.025, 0.09, 3); blade2.translate(0.035, 0.045, 0.02); blade2.rotateZ(-0.3);
    const tg = new THREE.BufferGeometry(), a1 = tuft.toNonIndexed(), a2 = blade2.toNonIndexed();
    const cat = k => { const x = a1.attributes[k].array, y = a2.attributes[k].array, o = new Float32Array(x.length + y.length); o.set(x); o.set(y, x.length); return new THREE.BufferAttribute(o, a1.attributes[k].itemSize); };
    tg.setAttribute('position', cat('position')); tg.setAttribute('normal', cat('normal'));
    const nT = Math.round(n * n * 3), im = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }), nT);
    const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.028, 0), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, emissive: '#222222' }), Math.round(n * n * 0.8));
    const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), C = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
    const GR = ['#7cc46e', '#8ad078', '#a0dc84', '#6ab862', '#b4e490'], FL = ['#fff6d0', '#ffd35a', '#ff9ac0', '#c8b0ff', '#ff7a6a', '#8ad8ff'];
    let ci = 0, cf = 0;
    for (let i = 0; i < nT * 1.6 && ci < nT; i++) {
      const x = B.lo + 0.2 + r() * (n - 0.4), z = B.lo + 0.2 + r() * (n - 0.4);
      const cx = Math.floor(x), cz = Math.floor(z);
      if (occ[cz * GRID + cx] || onPath(x, z) || nearCore(x, z) && Math.hypot(x - core.x - 1.5, z - core.y - 1.5) < 2.9) continue;
      const s = 0.6 + r() * 0.9; Q.setFromAxisAngle(up, r() * 6.28); V.set(x, 0, z); Sc.set(s, s * (0.7 + r() * 0.6), s);
      M4.compose(V, Q, Sc); im.setMatrixAt(ci, M4); im.setColorAt(ci, C.set(GR[Math.floor(r() * GR.length)])); ci++;
    }
    im.count = ci; fl.count = cf; im.receiveShadow = true; fl.receiveShadow = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true; if (fl.instanceColor) fl.instanceColor.needsUpdate = true;
    g.add(im);
    scene.add(g); propsG = g;
  }

  /* ---------- personnages 3D (colons, ouvriers) ---------- */
  function makePerson(look) {
    const g = new THREE.Group(), sk = mat(look.skin), coat = mat(look.coat, { rough: 0.9 }), pants = mat(look.pants || '#4a4258');
    const leg = (x) => { const pv = new THREE.Group(); pv.position.set(x, 0.24, 0); pv.add(mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.22, 7), pants, 0, -0.11, 0)); pv.add(mesh(boxGeo(0.09, 0.06, 0.13), mat('#3a2620'), 0, -0.22, 0.02)); g.add(pv); return pv; };
    const lL = leg(-0.06), lR = leg(0.06);
    const body = mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.3, 10), coat, 0, 0.38, 0); g.add(body);
    g.add(mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.035, 10), mat('#5a3a22'), 0, 0.31, 0));
    { const sc = mesh(new THREE.TorusGeometry(0.085, 0.035, 6, 12), mat(look.scarf || '#c84a3a'), 0, 0.53, 0); sc.rotation.x = Math.PI / 2; g.add(sc); }
    const arm = (x) => { const pv = new THREE.Group(); pv.position.set(x, 0.5, 0); pv.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.22, 7), coat, 0, -0.11, 0)); pv.add(mesh(new THREE.SphereGeometry(0.035, 7, 5), sk, 0, -0.23, 0)); g.add(pv); return pv; };
    const aL = arm(-0.15), aR = arm(0.15);
    const head = new THREE.Group(); head.position.y = 0.68; g.add(head);
    head.add(mesh(new THREE.SphereGeometry(0.12, 14, 10), sk));
    for (const x of [-0.04, 0.04]) head.add(mesh(new THREE.SphereGeometry(0.018, 6, 5), mat('#1e1416'), x, 0.01, 0.11, false));
    const hair = mesh(new THREE.SphereGeometry(0.128, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(look.hair), 0, 0.01, -0.01); hair.rotation.x = -0.25; head.add(hair);
    if (look.hs === 'long') head.add(mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.2, 10), mat(look.hair), 0, -0.08, -0.05));
    if (look.hs === 'bun' && !look.hat) head.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), mat(look.hair), 0, 0.12, -0.08));
    if (look.hat === 'beanie' || look.hat === 'cap') {
      const ht = mesh(new THREE.SphereGeometry(0.132, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(look.hatCol)); ht.position.y = 0.02; head.add(ht);
      if (look.hat === 'beanie') head.add(mesh(new THREE.SphereGeometry(0.035, 6, 5), mat('#f4ecdc'), 0, 0.15, 0));
      else head.add(mesh(boxGeo(0.16, 0.015, 0.1), mat(shade(look.hatCol, 0.8)), 0, 0.03, 0.12));
    } else if (look.hat === 'goggles') { const st = mesh(new THREE.TorusGeometry(0.125, 0.015, 6, 16), mat('#4a3020'), 0, 0.05, 0); st.rotation.x = Math.PI / 2; head.add(st); for (const x of [-0.045, 0.045]) { const l = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 10), mat('#7ae8d8', { metal: 0.5, rough: 0.2 }), x, 0.06, 0.11); l.rotation.x = Math.PI / 2; head.add(l); } }
    if (look.hat === 'tricorne') {
      const tc = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 3), mat(look.hatCol || '#1e2a4a'), 0, 0.09, -0.01); tc.rotation.y = Math.PI / 6; head.add(tc);
      head.add(mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.1, 12), mat(look.hatCol || '#1e2a4a'), 0, 0.14, 0));
      head.add(mesh(new THREE.SphereGeometry(0.025, 6, 5), mat('#e8c070', { metal: 0.8, rough: 0.3 }), 0, 0.12, 0.12));
    }
    if (look.hat === 'bandana') {
      const bd = mesh(new THREE.SphereGeometry(0.131, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(look.hatCol || '#c0392b')); bd.position.y = 0.015; head.add(bd);
      head.add(mesh(new THREE.SphereGeometry(0.035, 6, 5), mat(look.hatCol || '#c0392b'), 0, 0.02, -0.13));
      const tl = mesh(boxGeo(0.05, 0.12, 0.015), mat(look.hatCol || '#c0392b'), 0.03, -0.06, -0.14); tl.rotation.z = 0.3; head.add(tl);
    }
    if (look.beard) head.add(mesh(new THREE.SphereGeometry(0.09, 10, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), mat(look.beard), 0, -0.02, 0.03));
    if (look.hat === 'crown') {
      const gold = mat('#ffd34d', { metal: 0.85, rough: 0.25 });
      head.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12), gold, 0, 0.11, 0));
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; head.add(mesh(new THREE.ConeGeometry(0.025, 0.07, 5), gold, Math.cos(a) * 0.09, 0.17, Math.sin(a) * 0.09)); }
      head.add(mesh(new THREE.SphereGeometry(0.022, 8, 6), mat('#7af0a0', { em: '#3af07a', ei: 2 }), 0, 0.11, 0.1));
    }
    if (look.cape) { const cp = mesh(boxGeo(0.28, 0.42, 0.02), mat(look.cape), 0, 0.12, -0.15); cp.rotation.x = 0.12; g.add(cp); }
    g.userData = { lL, lR, aL, aR, head };
    return g;
  }
  function addTool(p, kind) {
    const t = new THREE.Group(); t.position.y = -0.23;
    if (kind === 'pickaxe') { t.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.35, 5), mat('#8a6040'), 0, -0.15, 0.05)); const hd = mesh(new THREE.TorusGeometry(0.1, 0.018, 4, 8, Math.PI), mat('#b8c0cc', { metal: 0.8, rough: 0.3 }), 0, -0.32, 0.05); hd.rotation.z = Math.PI; t.add(hd); }
    else if (kind === 'ladle') { t.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.38, 5), mat('#8a6040'), 0, -0.16, 0.05)); t.add(mesh(new THREE.SphereGeometry(0.045, 8, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('#b8c0cc', { metal: 0.8, rough: 0.3 }), 0, -0.34, 0.05)); }
    else if (kind === 'can') t.add(mesh(boxGeo(0.12, 0.1, 0.08), mat('#5a8ab8', { metal: 0.4 }), 0, -0.05, 0.05));
    else t.add(mesh(boxGeo(0.03, 0.18, 0.03), mat('#a8b0bc', { metal: 0.8, rough: 0.3 }), 0, -0.09, 0.03));
    p.userData.aR.add(t);
  }
  const people = new Map(); // clé → mesh
  let peopleSeen = new Set();
  function person(key, look, tool) {
    peopleSeen.add(key);
    let m = people.get(key);
    if (!m) { m = makePerson(look); m.traverse(o => { o.castShadow = true; }); if (tool) addTool(m, tool); scene.add(m); people.set(key, m); }
    return m;
  }
  function animWalk(m, ph, moving) {
    const sw = moving ? Math.sin(ph) * 0.6 : 0, u = m.userData;
    u.lL.rotation.x = sw; u.lR.rotation.x = -sw; u.aL.rotation.x = -sw * 0.8; u.aR.rotation.x = sw * 0.8;
    m.children[0].parent.position.y = moving ? Math.abs(Math.cos(ph)) * 0.02 : 0;
  }

  /* ---------- champ de Lumérite ---------- */
  const fieldM = new THREE.MeshBasicMaterial({ color: 0x5aff96, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const field = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), fieldM); scene.add(field);
  const fieldRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 96), new THREE.MeshBasicMaterial({ color: 0x9affc0, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  fieldRing.rotation.x = Math.PI / 2; scene.add(fieldRing);
  const fieldWire = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9affc0, wireframe: true, transparent: true, opacity: 0.025, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(fieldWire);

  /* ---------- fumées ---------- */
  const smokeT = texCanvas(64, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); }, false);
  function addSmoke(g, pos, col) {
    const ps = [];
    for (let i = 0; i < 5; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeT, color: col || '#e8e4ec', transparent: true, depthWrite: false })); g.add(sp); ps.push(sp); }
    g.userData.anim.push(t => { ps.forEach((sp, i) => { const k = (t * 0.35 + i / 5) % 1; sp.position.set(pos[0] + Math.sin(k * 5 + i) * 0.15 + k * 0.3, pos[1] + k * 1.4, pos[2] - k * 0.2); const s = 0.2 + k * 0.6; sp.scale.set(s, s, 1); sp.material.opacity = 0.6 * (1 - k); }); });
  }

  /* ---------- synchronisation avec l'état du jeu ---------- */
  const built = new Map(); // id → { g, key }
  function keyOf(b) { return [b.type, b.lvl, b.upg ? 'u' : '', b.dead ? 1 : 0, b.lvl === 0 ? Math.round((b.upg ? (now() - b.upg.start) / (b.upg.end - b.upg.start) : 0) * 10) : '', b.type === 'reservoir' ? Math.round(S.res.ether / capOf('ether') * 10) : '', b.type === 'caserne' && S.squads ? S.squads.map(q => q.join(',')).join('/') + ':' + (typeof casernes === 'function' ? casernes().indexOf(b) : '') : '', b.x, b.y].join('|'); }
  function syncBuildings(list, t, ghost, hideId) {
    const seen = new Set();
    for (const b of list) {
      if (b.id === hideId) continue;
      seen.add(b.id);
      const k = keyOf(b), cur = built.get(b.id);
      if (!cur || cur.key !== k) {
        if (cur) scene.remove(cur.g);
        const g = buildBuilding(b);
        if (g.userData.smoke) { const k = 1 + 0.06 * (Math.max(1, b.lvl) - 1), sm = g.userData.smoke; addSmoke(g, [sm[0], sm[1] * (b.type === 'coeur' ? 1 : k), sm[2]], g.userData.smokeCol); }
        scene.add(g); built.set(b.id, { g, key: k, b });
      } else cur.b = b;
    }
    for (const [id, v] of built) if (!seen.has(id)) { scene.remove(v.g); built.delete(id); }
    for (const v of built.values()) for (const f of v.g.userData.anim) f(t);
    // fantôme du placement
    const gk = ghost ? ghost.type + '|' + ghost.x + '|' + ghost.y : '';
    if (GL.ghostKey !== gk) { if (GL.ghost) scene.remove(GL.ghost); GL.ghost = ghost ? buildBuilding(ghost, true) : null; if (GL.ghost) scene.add(GL.ghost); GL.ghostKey = gk; }
    if (GL.ghost) for (const f of GL.ghost.userData.anim) f(t);
  }
  // déchets radioactifs : fûts, débris et carcasse, avec flaque luminescente
  const wasteObjs = new Map();
  function makeWaste(w) {
    const g = new THREE.Group(), K = WASTE.kinds[w.kind], s = K.size, r = seeded(w.id * 13);
    const pud = mesh(new THREE.CircleGeometry(0.42 * s, 20), mat('#8aff5a', { em: '#5ae02a', ei: 1.4 }), 0, 0.01, 0, false); pud.rotation.x = -Math.PI / 2; pud.scale.y = 0.7 + r() * 0.3; g.add(pud);
    const gl2 = glowSprite(0x9aff5a, 1.6 * s, 0.45); gl2.position.y = 0.3; g.add(gl2);
    if (w.kind === 0) for (let i = 0; i < 3; i++) { const b = new THREE.Group(); b.position.set((r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5); b.rotation.z = i === 2 ? Math.PI / 2 : 0; b.position.y = i === 2 ? 0.1 : 0; barrel(b, 0, 0, '#c8a020'); b.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.29, 3), mat('#1a1a1a'), 0, 0.14, 0)); g.add(b); }
    else if (w.kind === 1) for (let i = 0; i < 7; i++) { const rk = mesh(new THREE.DodecahedronGeometry(0.15 + r() * 0.25, 0), mat(r() < 0.5 ? '#5a5a62' : '#7a6a5a', { flat: true }), (r() - 0.5) * 1.2, 0.08, (r() - 0.5) * 1.2); rk.rotation.set(r() * 3, r() * 3, 0); g.add(rk); crystal(g, 0.3, 0.06, (r() - 0.5) * 1.1, 0, (r() - 0.5) * 1.1, (r() - 0.5), '#9aff5a'); }
    else { const h = mesh(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI), mat('#8a5a3a', { rough: 0.9 }), 0, 0.15, 0); h.scale.set(0.8, 0.35, 0.4); h.rotation.set(0.3, 0.6, 0.2); g.add(h); for (let i = 0; i < 4; i++) { const rib = mesh(boxGeo(0.04, 0.6, 0.04), mat('#3a2a2a'), -0.4 + i * 0.27, 0.25, 0.1); rib.rotation.z = 0.5; g.add(rib); } barrel(g, 0.5, 0.4, '#c8a020'); }
    g.position.set(w.x + s / 2, 0, w.y + s / 2); g.userData.pud = pud;
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  }
  function syncWaste(list, t) {
    const seen = new Set();
    for (const w of list) { seen.add(w.id); let m = wasteObjs.get(w.id); if (!m) { m = makeWaste(w); scene.add(m); wasteObjs.set(w.id, m); } m.userData.pud.material.emissiveIntensity = 1.1 + Math.sin(t * 3 + w.id) * 0.4; }
    for (const [id, m] of wasteObjs) if (!seen.has(id)) { scene.remove(m); wasteObjs.delete(id); }
  }
  GL.topOf = b => { const v = built.get(b.id); return v ? v.g.userData.top || 40 : 40; };


  /* ---------- armes ---------- */
  function addWeapon(p, kind) {
    const w = new THREE.Group(); w.position.y = -0.23; p.userData.aR.add(w);
    const wood = mat('#8a6040'), steel = mat('#d0d6e0', { metal: 0.85, rough: 0.25 });
    if (kind === 'club') { w.add(mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.3, 6), wood, 0, -0.12, 0)); w.add(mesh(new THREE.SphereGeometry(0.06, 7, 5), mat('#6a4428', { flat: true }), 0, -0.28, 0)); }
    else if (kind === 'harpoon') { w.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.75, 6), wood, 0, -0.25, 0)); const tip = mesh(new THREE.ConeGeometry(0.035, 0.12, 6), steel, 0, -0.66, 0); tip.rotation.x = Math.PI; w.add(tip); }
    else if (kind === 'hammer') { w.add(mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.36, 6), wood, 0, -0.15, 0)); w.add(mesh(boxGeo(0.16, 0.09, 0.09), mat('#6a6e7a', { metal: 0.8, rough: 0.35 }), 0, -0.33, 0)); }
    else if (kind === 'sword') { w.add(mesh(boxGeo(0.03, 0.4, 0.012), steel, 0, -0.25, 0)); w.add(mesh(boxGeo(0.12, 0.025, 0.03), mat('#e8c070', { metal: 0.8, rough: 0.3 }), 0, -0.05, 0)); }
    return w;
  }
  /* ---------- troupes ---------- */
  function makeGolem() {
    const g = new THREE.Group(), metal = mat('#9aa0b5', { tex: 'metal', metal: 0.6, rough: 0.45 }), dark = mat('#4a4e5a', { metal: 0.6, rough: 0.5 });
    const leg = x => { const pv = new THREE.Group(); pv.position.set(x, 0.32, 0); pv.add(mesh(boxGeo(0.16, 0.3, 0.18), dark, 0, -0.15, 0)); pv.add(mesh(boxGeo(0.2, 0.08, 0.26), metal, 0, -0.3, 0.03)); g.add(pv); return pv; };
    const lL = leg(-0.13), lR = leg(0.13);
    g.add(mesh(boxGeo(0.55, 0.45, 0.4), metal, 0, 0.55, 0));
    const cd = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 16), mat('#ffb040', { em: '#ff7a10', ei: 2.5 }), 0, 0.58, 0.21); cd.rotation.x = Math.PI / 2; g.add(cd);
    const core = glowSprite(0xff9a30, 0.8, 0.7); core.position.set(0, 0.58, 0.26); g.add(core);
    g.add(mesh(boxGeo(0.22, 0.18, 0.2), metal, 0, 0.86, 0.02));
    g.add(mesh(boxGeo(0.16, 0.04, 0.02), mat('#ffd060', { em: '#ffa020', ei: 2.5 }), 0, 0.88, 0.13));
    for (const x of [-0.17, 0.17]) g.add(mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.25, 8), dark, x, 0.9, -0.15));
    const arm = x => { const pv = new THREE.Group(); pv.position.set(x, 0.72, 0); pv.add(mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.36, 10), dark, 0, -0.18, 0)); pv.add(mesh(boxGeo(0.17, 0.15, 0.17), metal, 0, -0.4, 0)); g.add(pv); return pv; };
    const aL = arm(-0.36), aR = arm(0.36);
    g.userData = { lL, lR, aL, aR };
    return g;
  }
  function makeBalloon() {
    const g = new THREE.Group(), b = new THREE.Group(); g.add(b);
    const bal = mesh(new THREE.SphereGeometry(0.32, 20, 14), mat('#e85a3a', { rough: 0.6 }), 0, 0.42, 0); bal.scale.y = 1.15; b.add(bal);
    for (const y of [0.3, 0.55]) { const r = mesh(new THREE.TorusGeometry(0.3 * Math.sqrt(1 - Math.pow((y - 0.42) / 0.37, 2)), 0.012, 6, 24), mat('#ffd34d'), 0, y, 0, false); r.rotation.x = Math.PI / 2; b.add(r); }
    b.add(mesh(boxGeo(0.2, 0.12, 0.2), mat('#7a5030', { tex: 'planks' }), 0, 0, 0));
    for (const [x, z] of [[-0.09, -0.09], [0.09, -0.09], [0.09, 0.09], [-0.09, 0.09]]) { const r = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.18, 3), mat('#3a2a2a'), x * 1.6, 0.14, z * 1.6, false); b.add(r); }
    const fl = glowSprite(0xff8a30, 0.5, 0.9); fl.position.y = 0.12; b.add(fl);
    b.add(mesh(new THREE.ConeGeometry(0.04, 0.1, 6), mat('#ffd060', { em: '#ff8020', ei: 3 }), 0, 0.1, 0, false));
    g.userData = { b };
    return g;
  }
  // apparence 3D de chaque héros de l'Archipel (designs originaux)
  const HERO_LOOK = {
    lys:    { coat: '#ff7a9c', pants: '#4a2a3a', skin: '#ffd9c0', hair: '#f4e4f4', hs: 'long', scarf: '#ffffff', cape: '#8a2a4a', w: 'sword', s: 1.0 },
    orvan:  { coat: '#2f5aa8', pants: '#2a2a3a', skin: '#e8b890', hair: '#b8b0b0', hs: 'short', hat: 'tricorne', hatCol: '#1e2a4a', beard: '#c8c0c0', scarf: '#e8c060', cape: '#1e3a6a', w: 'sword', s: 1.1 },
    selene: { coat: '#c8d4ff', pants: '#3a3a5a', skin: '#f4dcc8', hair: '#eef0fa', hs: 'long', hat: 'goggles', scarf: '#7a8ad8', cape: '#5a6aa8', w: 'harpoon', s: 1.0 },
    bram:   { coat: '#8a4a2a', pants: '#3a2a20', skin: '#c8906a', hair: '#3a2418', hs: 'short', beard: '#4a2a18', scarf: '#c07838', w: 'hammer', s: 1.15 },
    mira:   { coat: '#ffd34d', pants: '#5a4a3a', skin: '#ffd2b0', hair: '#ff7a3a', hs: 'bun', hat: 'goggles', scarf: '#ff6a3a', w: 'harpoon', s: 0.95 },
    tobi:   { coat: '#3ab8a0', pants: '#3a4a48', skin: '#e8b890', hair: '#6a3a1e', hs: 'short', hat: 'cap', hatCol: '#e8c060', scarf: '#ffffff', w: 'sword', s: 0.95 },
    noor:   { coat: '#4a6a7a', pants: '#2a3440', skin: '#8a5a3a', hair: '#1e1a22', hs: 'short', hat: 'beanie', hatCol: '#2a3a48', scarf: '#c8a050', w: 'hammer', s: 1.1 },
    kael:   { coat: '#e0703a', pants: '#3a2a2a', skin: '#d8a078', hair: '#2a1a12', hs: 'long', hat: 'bandana', hatCol: '#c0392b', scarf: '#2a2a2a', w: 'sword', s: 1.0 },
    pip:    { coat: '#ffe08a', pants: '#4a4258', skin: '#ffd9b8', hair: '#b8682e', hs: 'short', hat: 'beanie', hatCol: '#c84a3a', scarf: '#3a6aa8', w: 'club', s: 0.85 },
    vesna:  { coat: '#8ac86a', pants: '#3a4a2a', skin: '#f0c8a0', hair: '#3a2418', hs: 'long', scarf: '#c8a050', w: 'harpoon', s: 0.95 },
  };
  // héros aux proportions adultes (~6 têtes) : armure, cape, coiffure, couvre-chef et arme fidèles à leur portrait
  function makeHero(id) {
    const A = (typeof HERO_ART !== 'undefined' && HERO_ART[id]) || { skin: '#ffd9b8', hair: '#3a2418', hs: 'short', coat: (HEROES[id] || {}).color || '#888', coat2: '#333', armor: '#9aa0ac', weapon: 'saber', jaw: 0.5 };
    const L = HERO_LOOK[id] || { s: 1 }, j = A.jaw || 0, wide = 1 + j * 0.12;
    const g = new THREE.Group(), sk = mat(A.skin), coat = mat(A.coat, { rough: 0.8 }), coat2 = mat(A.coat2 || shade(A.coat, 0.5)), arm = mat(A.armor, { metal: 0.75, rough: 0.35 }), hair = mat(A.hair, { rough: 0.7 });
    const boots = mat('#2e1e16', { rough: 0.6 }), glove = mat('#4a3020', { rough: 0.7 }), leather = mat('#5a3a22', { rough: 0.75 });
    const furM = mat(A.fur || '#ece2d2', { rough: 1 });
    // anneau de fourrure bosselé (col, revers de bottes)
    const furRing = (par, y, r, k, n = 12, z = 0) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = mesh(new THREE.SphereGeometry(k * (0.85 + (i % 3) * 0.12), 8, 6), furM, Math.cos(a) * r, y + (i % 2) * k * 0.25, z + Math.sin(a) * r * 0.85); par.add(b); } };
    // jambes
    const leg = x => { const pv = new THREE.Group(); pv.position.set(x, 0.5, 0); pv.add(mesh(new THREE.CylinderGeometry(0.058, 0.044, 0.44, 8), coat2, 0, -0.22, 0)); pv.add(mesh(new THREE.CylinderGeometry(0.07, 0.074, 0.17, 12), boots, 0, -0.37, 0)); const toe = mesh(new THREE.SphereGeometry(0.075, 12, 8), boots, 0, -0.45, 0.04); toe.scale.set(1, 0.55, 1.4); pv.add(toe); furRing(pv, -0.28, 0.068, 0.03, 10); pv.add(mesh(boxGeo(0.105, 0.05, 0.11), arm, 0, -0.16, 0.02)); g.add(pv); return pv; };
    const lL = leg(-0.075 * wide), lR = leg(0.075 * wide);
    g.add(mesh(boxGeo(0.25 * wide, 0.1, 0.16), coat2, 0, 0.47, 0));
    { const skirt = mesh(new THREE.CylinderGeometry(0.15 * wide, 0.205 * wide, 0.25, 16, 1, true), new THREE.MeshStandardMaterial({ color: A.coat, roughness: 0.8, side: THREE.DoubleSide }), 0, 0.41, 0); skirt.scale.z = 0.78; g.add(skirt);
      const hem = mesh(new THREE.TorusGeometry(0.205 * wide, 0.012, 6, 24), coat2, 0, 0.29, 0); hem.rotation.x = Math.PI / 2; hem.scale.y = 0.78; g.add(hem); }
    // torse, plastron, ceinture
    const torso = mesh(new THREE.CylinderGeometry(0.165 * wide, 0.125 * wide, 0.32, 10), coat, 0, 0.68, 0); torso.scale.z = 0.72; g.add(torso);
    g.add(mesh(boxGeo(0.23 * wide, 0.19, 0.05), arm, 0, 0.62, 0.085));
    g.add(mesh(new THREE.OctahedronGeometry(0.03), mat('#7af0a0', { em: '#3af07a', ei: 2.2 }), 0, 0.73, 0.115, false));
    g.add(mesh(new THREE.CylinderGeometry(0.132 * wide, 0.132 * wide, 0.04, 12), mat('#4a2a18'), 0, 0.53, 0)).children;
    g.add(mesh(boxGeo(0.05, 0.04, 0.02), mat('#e8c060', { metal: 0.85, rough: 0.3 }), 0, 0.53, 0.1));
    for (const sd of [-1, 1]) { g.add(mesh(boxGeo(0.06, 0.075, 0.045), leather, sd * 0.125 * wide, 0.5, 0.075)); g.add(mesh(boxGeo(0.064, 0.02, 0.05), mat('#3a2414'), sd * 0.125 * wide, 0.535, 0.075)); }
    // bandoulière et col de fourrure
    { const st = mesh(boxGeo(0.035, 0.36, 0.012), leather, 0, 0.68, 0.098); st.rotation.z = 0.62; g.add(st); }
    furRing(g, 0.845, 0.115 * wide, 0.05, 14);
    // épaulières
    for (const sd of [-1, 1]) { const pa = mesh(new THREE.SphereGeometry(0.085, 12, 8), arm, sd * 0.19 * wide, 0.83, 0); pa.scale.set(1.15, 0.72, 1); g.add(pa); }
    // cape
    if (A.cape) { const cp = mesh(boxGeo(0.34 * wide, 0.62, 0.018), mat(A.cape, { rough: 0.9 }), 0, 0.5, -0.11); cp.rotation.x = 0.1; g.add(cp); }
    // bras
    const armF = (x, front) => { const pv = new THREE.Group(); pv.position.set(x, 0.81, 0); pv.add(mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.38, 8), coat, 0, -0.19, 0)); pv.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 8), arm, 0, -0.29, 0)); const gv = mesh(new THREE.SphereGeometry(0.056, 10, 8), glove, 0, -0.415, 0); gv.scale.set(1, 1.1, 0.9); pv.add(gv); pv.add(mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.06, 10), glove, 0, -0.355, 0)); g.add(pv); return pv; };
    const aL = armF(-0.215 * wide), aR = armF(0.215 * wide);
    // cou et tête
    g.add(mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.08, 8), sk, 0, 0.88, 0));
    const head = new THREE.Group(); head.position.y = 0.995; head.scale.setScalar(1.22); g.add(head);
    const hd = mesh(new THREE.SphereGeometry(0.083, 16, 12), sk); hd.scale.set(0.92, 1.08, 0.98); head.add(hd);
    if (j > 0.5) head.add(mesh(boxGeo(0.11, 0.05, 0.08), sk, 0, -0.06, 0.03));
    head.add(mesh(boxGeo(0.03, 0.007, 0.008), mat(A.lip || '#8a4a3a'), 0, -0.04, 0.077, false));
    for (const x of [-0.029, 0.029]) { head.add(mesh(new THREE.SphereGeometry(0.0165, 10, 8), mat('#f8f4ee'), x, 0.012, 0.069, false)); head.add(mesh(new THREE.SphereGeometry(0.0105, 10, 8), mat(A.eye || '#4a3020'), x, 0.012, 0.0805, false)); head.add(mesh(new THREE.SphereGeometry(0.0055, 6, 5), mat('#0a0606'), x, 0.012, 0.089, false)); head.add(mesh(boxGeo(0.032, 0.008, 0.01), mat(A.brow || A.hair), x, 0.034, 0.075, false)); }
    head.add(mesh(new THREE.ConeGeometry(0.012, 0.03, 4), sk, 0, -0.005, 0.085, false)).children;
    // coiffure
    const cap = (phi = 0.55) => { const c = mesh(new THREE.SphereGeometry(0.089, 16, 10, 0, Math.PI * 2, 0, Math.PI * phi), hair, 0, 0.012, -0.006); c.rotation.x = -0.28; head.add(c); return c; };
    if (A.hs !== 'bald') cap(A.hs === 'messy' ? 0.5 : 0.55);
    if (A.hs === 'long' || A.hs === 'braid') { head.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.22, 12), hair, 0, -0.08, -0.04)); }
    if (A.hs === 'long') for (const sd of [-1, 1]) head.add(mesh(boxGeo(0.03, 0.16, 0.05), hair, sd * 0.07, -0.06, 0.02));
    if (A.hs === 'braid') for (let i = 0; i < 4; i++) head.add(mesh(new THREE.SphereGeometry(0.03, 8, 6), hair, 0.09, -0.08 - i * 0.055, 0.02));
    if (A.hs === 'bun') head.add(mesh(new THREE.SphereGeometry(0.045, 10, 8), hair, 0, 0.09, -0.05));
    if (A.hs === 'messy') for (let i = 0; i < 5; i++) { const sp = mesh(new THREE.ConeGeometry(0.02, 0.06, 4), hair, -0.05 + i * 0.025, 0.08, 0.03); sp.rotation.x = -0.6; head.add(sp); }
    // barbe
    const bc = mat(A.hair === '#c8c4c4' ? '#d8d4d4' : A.hair);
    if (A.beard === 'full' || A.beard === 'braided') { const bd = mesh(new THREE.SphereGeometry(0.075, 12, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), bc, 0, -0.02, 0.025); head.add(bd); }
    if (A.beard === 'braided') head.add(mesh(new THREE.CylinderGeometry(0.02, 0.012, 0.12, 6), bc, 0, -0.14, 0.05));
    if (A.beard === 'goatee') { const gt = mesh(new THREE.ConeGeometry(0.02, 0.05, 6), bc, 0, -0.09, 0.06); gt.rotation.x = Math.PI; head.add(gt); }
    // couvre-chef
    const gold = mat('#e8c060', { metal: 0.85, rough: 0.3 });
    if (A.gear === 'tricorne') { const tc = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.035, 3), mat('#14182a'), 0, 0.08, 0); tc.rotation.y = Math.PI / 6; head.add(tc); head.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.08, 12), mat('#1e2a4a'), 0, 0.12, 0)); { const tr = mesh(new THREE.TorusGeometry(0.17, 0.006, 4, 3), gold, 0, 0.085, 0); tr.rotation.x = Math.PI / 2; tr.rotation.z = Math.PI / 6; head.add(tr); } }
    if (A.gear === 'goggles') { const st = mesh(new THREE.TorusGeometry(0.088, 0.012, 6, 16), mat('#3a2418'), 0, 0.045, 0); st.rotation.x = Math.PI / 2 - 0.2; head.add(st); for (const x of [-0.035, 0.035]) { const l = mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 12), mat('#6ad8c8', { metal: 0.3, rough: 0.1 }), x, 0.06, 0.075); l.rotation.x = Math.PI / 2 - 0.3; head.add(l); } }
    if (A.gear === 'circlet') { const c = mesh(new THREE.TorusGeometry(0.086, 0.007, 6, 24), gold, 0, 0.035, 0); c.rotation.x = Math.PI / 2 - 0.12; head.add(c); head.add(mesh(new THREE.OctahedronGeometry(0.018), mat(A.glow || '#5af08a', { em: A.glow || '#3af07a', ei: 2 }), 0, 0.05, 0.085, false)); }
    if (A.gear === 'bandana') { const bd = mesh(new THREE.SphereGeometry(0.091, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), mat('#a8241a'), 0, 0.015, 0); bd.rotation.x = -0.2; head.add(bd); head.add(mesh(boxGeo(0.03, 0.1, 0.012), mat('#8a1a12'), 0.03, -0.04, -0.09)); }
    if (A.gear === 'cap') { head.add(mesh(new THREE.SphereGeometry(0.092, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), mat('#e8c060'), 0, 0.02, 0)); head.add(mesh(boxGeo(0.1, 0.01, 0.07), mat('#c89a3a'), 0, 0.035, 0.09)); }
    if (A.gear === 'beanie') { head.add(mesh(new THREE.SphereGeometry(0.094, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mat('#c84a3a'), 0, 0.015, 0)); head.add(mesh(new THREE.SphereGeometry(0.025, 8, 6), mat('#f4ecdc'), 0, 0.11, 0)); }
    if (A.gear === 'band') { const bd = mesh(new THREE.TorusGeometry(0.087, 0.01, 6, 20), mat('#c8a050'), 0, 0.04, 0); bd.rotation.x = Math.PI / 2; head.add(bd); }
    if (A.gear === 'hood') { const hd2 = mesh(new THREE.SphereGeometry(0.11, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), mat(A.cape || '#2e4a22', { rough: 0.9 }), 0, 0.0, -0.025); hd2.rotation.x = -0.45; head.add(hd2); }
    // arme
    const wMap = { rapier: 'sword', saber: 'sword', cutlass: 'sword', daggers: 'sword', flameblade: 'sword', harpoon: 'harpoon', hammer: 'hammer', anchor: 'hammer', launcher: 'harpoon' };
    g.userData = { lL, lR, aL, aR, head, heroScale: (L.s || 1) * 0.92 };
    const w = addWeapon(g, wMap[A.weapon] || 'sword'); w.position.y = -0.41; w.scale.setScalar(1.7);
    if (A.weapon === 'flameblade') { const fg = glowSprite(0xff7a30, 0.5, 0.8); fg.position.y = -0.3; w.add(fg); }
    if (A.glow) { const au = glowSprite(new THREE.Color(A.glow).getHex(), 1.3, 0.25); au.position.y = 0.6; g.add(au); }
    return g;
  }
  // portraits 3D des héros (rendus une fois, puis mis en cache)
  let PR = null, pScene = null, pCam = null; const portraits = {};
  GL.heroPortrait = id => {
    if (portraits[id]) return portraits[id];
    try {
      if (!PR) {
        PR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); PR.setSize(192, 192, false);
        PR.toneMapping = THREE.ACESFilmicToneMapping; PR.setClearColor(0, 0);
        pScene = new THREE.Scene();
        pScene.add(new THREE.HemisphereLight(0xe0d0ff, 0x4a3a2a, 1.6));
        const k = new THREE.DirectionalLight(0xffe0c0, 2.6); k.position.set(-1, 2, 2); pScene.add(k);
        const rim = new THREE.DirectionalLight(0x9affc0, 1.8); rim.position.set(1.5, 1, -1.5); pScene.add(rim);
        pCam = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
      }
      const h = makeHero(id); h.rotation.y = -0.35; pScene.add(h);
      h.userData.aR.rotation.x = -0.5; h.userData.aR.rotation.z = 0.25;
      pCam.position.set(0.32, 0.72, 1.2); pCam.lookAt(0, 0.58, 0);
      PR.render(pScene, pCam);
      portraits[id] = PR.domElement.toDataURL('image/png');
      pScene.remove(h);
      return portraits[id];
    } catch (e) { return null; }
  };
  // héros en pied, détouré (silhouettes de l'écran de victoire), bras levé en signe de victoire
  const fulls = {};
  GL.heroFull = (id, pose = 0) => {
    const key = id + ':' + pose;
    if (fulls[key]) return fulls[key];
    try {
      if (!PR) GL.heroPortrait(id);
      const h = makeHero(id); h.rotation.y = pose % 2 ? 0.5 : -0.5; pScene.add(h);
      const u = h.userData; u.aR.rotation.x = -2.7; u.aR.rotation.z = 0.2; u.aL.rotation.x = pose % 2 ? -0.6 : 0.3; if (u.lL) { u.lL.rotation.x = 0.35; u.lR.rotation.x = -0.25; }
      pCam.position.set(0, 0.75, 3.1); pCam.lookAt(0, 0.62, 0);
      PR.render(pScene, pCam);
      fulls[key] = PR.domElement.toDataURL('image/png');
      pScene.remove(h);
      return fulls[key];
    } catch (e) { return null; }
  };
  // grand rendu du héros pour sa fiche (en pied, pose de garde, haute définition)
  const bigs = {};
  GL.heroBig = id => {
    if (bigs[id]) return bigs[id];
    try {
      if (!PR) GL.heroPortrait(id);
      const h = makeHero(id); h.rotation.y = -0.42; pScene.add(h);
      const u = h.userData; u.aR.rotation.x = -0.55; u.aR.rotation.z = 0.35; u.aL.rotation.z = -0.18; u.aL.rotation.x = 0.15; if (u.lL) { u.lL.rotation.x = 0.12; u.lR.rotation.x = -0.12; }
      PR.setSize(420, 560, false); pCam.aspect = 420 / 560; pCam.updateProjectionMatrix();
      pCam.position.set(0.28, 0.78, 2.35); pCam.lookAt(0, 0.64, 0);
      PR.render(pScene, pCam);
      bigs[id] = PR.domElement.toDataURL('image/png');
      PR.setSize(192, 192, false); pCam.aspect = 1; pCam.updateProjectionMatrix();
      pScene.remove(h);
      return bigs[id];
    } catch (e) { return null; }
  };
  // aperçus 3D des bâtiments pour le menu Construire
  const thumbs = {}; let tCam = null;
  GL.buildThumb = (type, lvl = 1) => {
    const key = type + ':' + lvl;
    if (thumbs[key]) return thumbs[key];
    try {
      if (!PR) GL.heroPortrait(Object.keys(HEROES)[0]); // initialise le petit moteur de rendu des portraits
      if (!tCam) tCam = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
      const s = BUILD[type].size, b = buildBuilding({ id: -9, type, x: 0, y: 0, lvl, upg: null, w: 1, ang: 0.6 });
      b.position.set(0, 0, 0); pScene.add(b);
      const top = (b.userData.top || 40) * PX, d = s * 2.1 + top * 1.1 + 1.2;
      tCam.position.set(d * 0.62, d * 0.55, d * 0.62); tCam.lookAt(0, top * 0.38, 0);
      PR.render(pScene, tCam);
      thumbs[key] = PR.domElement.toDataURL('image/png');
      pScene.remove(b);
      return thumbs[key];
    } catch (e) { return null; }
  };
  const units = new Map();
  function unitMesh(u) {
    let m = units.get(u);
    if (m) return m;
    if (!u.look) u.look = randLook();
    const T = TROOPS[u.k] || {}, base = T.base || u.k, tier = T.tier || 1;
    if (base === 'golem') { m = makeGolem(); m.scale.setScalar(1 + tier * 0.06); m.traverse(o => { if (o.isMesh && tier > 1 && o.material.color && !o.material.emissive.getHex()) { o.material = o.material.clone(); o.material.color.lerp(new THREE.Color(TIER_COL[tier - 1]), 0.35); } }); }
    else if (base === 'brulot') m = makeBalloon();
    else {
      let look, wpn, sc = 1.3;
      if (base === 'mousse') { look = Object.assign({}, u.look, { coat: tier > 1 ? shade(TIER_COL[tier - 1], 0.75) : '#3a5a9a', scarf: '#e8c060', hat: tier >= 4 ? 'goggles' : 'beanie', hatCol: '#c84a3a', cape: tier >= 6 ? shade(TIER_COL[tier - 1], 0.5) : null }); wpn = tier >= 3 ? 'sword' : 'club'; sc = 1.3 + tier * 0.04; }
      else if (base === 'harponneur') { look = Object.assign({}, u.look, { coat: tier > 1 ? shade(TIER_COL[tier - 1], 0.7) : '#3a8a5a', scarf: '#f0f0e8', hs: 'long', hat: 'goggles', cape: tier >= 6 ? shade(TIER_COL[tier - 1], 0.5) : null }); wpn = 'harpoon'; sc = 1.3 + tier * 0.04; }
      if (u.k === 'hero') { m = makeHero(u.hid); m.scale.setScalar(1.35 * m.userData.heroScale); }
      else { m = makePerson(look); addWeapon(m, wpn); m.scale.setScalar(sc); }
      if (u.k === 'hero') { const gl = glowSprite(0xffe090, 1.6, 0.45); gl.position.y = 0.4; m.add(gl); }
      if (tier >= 7) { const au = glowSprite(new THREE.Color(TIER_COL[tier - 1]).getHex(), 1.2, 0.4); au.position.y = 0.4; m.add(au); }
    }
    m.traverse(o => { if (o.isMesh) o.castShadow = true; });
    scene.add(m); units.set(u, m); return m;
  }
  function syncUnits(t, battle) {
    const seen = new Set();
    if (battle && Bt) for (const u of Bt.units) {
      if (u.hp <= 0) continue;
      seen.add(u);
      const m = unitMesh(u), tg = u.wall || u.tg, base = (TROOPS[u.k] || {}).base || u.k;
      const fighting = !!tg && distRect(u.x, u.y, tg) <= u.range + 0.05;
      if (tg) { const c = bCenter(tg); m.rotation.y = Math.atan2(c[0] - u.x, c[1] - u.y); }
      const ph = t * 10 + u.ph, k = fighting ? clamp(u.cool / u.cd, 0, 1) : 0;
      if (base === 'brulot') { m.position.set(u.x, 0.9 + Math.sin(t * 3 + u.ph) * 0.08, u.y); m.userData.b.rotation.z = Math.sin(t * 2 + u.ph) * 0.08; continue; }
      m.position.set(u.x, 0, u.y);
      const d = m.userData;
      if (!fighting) { animWalk(m, ph, true); if (base === 'harponneur') d.aR.rotation.x = -0.9; }
      else {
        d.lL.rotation.x = d.lR.rotation.x = 0;
        if (base === 'golem') { d.aR.rotation.x = -0.3 - k * 1.6; d.aL.rotation.x = -0.3 - (1 - k) * 1.6; }
        else if (base === 'harponneur') { d.aR.rotation.x = -1.5 - k * 0.6; d.aL.rotation.x = -1.2; }
        else { d.aR.rotation.x = -0.4 - k * 2.3; d.aL.rotation.x = -0.3; }
      }
    }
    for (const [u, m] of units) if (!seen.has(u)) { scene.remove(m); units.delete(u); }
  }

  /* ---------- mutants sur la carte du monde ---------- */
  const mapScene = new THREE.Scene();
  mapScene.add(new THREE.HemisphereLight(0xcab8ff, 0x3a2a50, 1.3));
  const mSun = new THREE.DirectionalLight(0xffd2a0, 2.4); mSun.position.set(-6, 12, 8); mapScene.add(mSun);
  const mFill = new THREE.DirectionalLight(0x8a7aff, 0.6); mFill.position.set(8, 4, -4); mapScene.add(mFill);
  const mapCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
  const MUT = [
    { coat: '#5a5048', pants: '#3a3430', skin: '#a8c898', hair: '#3a3a30', hs: 'long', scarf: '#6a5a40', eye: '#8cff78', s: 1.9, bulk: 1, arm: 1.2, hunch: 0.35, crys: 3 },
    { coat: '#4a5a58', pants: '#2e3a38', skin: '#8ab0a0', hair: '#2a2a2a', hs: 'short', scarf: '#3a4a48', eye: '#5af0c8', s: 2.5, bulk: 1.55, arm: 1.9, hunch: 0.25, crys: 4, club: true },
    { coat: '#4a3a5a', pants: '#2e2438', skin: '#c8b0d8', hair: '#e8e0f0', hs: 'long', scarf: '#8a6aa8', eye: '#d296ff', s: 2.0, bulk: 1, arm: 1.3, hunch: 0.1, crys: 2, scream: true },
    { coat: '#3a4a3a', pants: '#2a3228', skin: '#9ad89a', hair: '#1e2a1e', hs: 'short', scarf: '#2a5a3a', eye: '#5af08a', s: 2.2, bulk: 1.25, arm: 1.5, hunch: 0.3, crys: 9 },
    { coat: '#3a2a2a', pants: '#2a1a1a', skin: '#c89070', hair: '#1a1010', hs: 'short', scarf: '#8a2a1a', eye: '#ff6a3a', s: 3.0, bulk: 1.5, arm: 2.0, hunch: 0.35, crys: 14, club: true }, // Titan du Grand Éclair
  ];
  function makeMutant(kind) {
    const M = MUT[kind % MUT.length], g = makePerson(M), d = g.userData;
    // peau irradiée : yeux luminescents
    d.head.traverse(o => { if (o.isMesh && o.geometry.parameters && o.geometry.parameters.radius === 0.018) { o.material = mat(M.eye, { em: M.eye, ei: 3 }); o.scale.setScalar(1.4); } });
    d.aL.scale.set(M.arm, M.arm * 1.15, M.arm); d.aR.scale.set(M.arm, M.arm * 1.15, M.arm);
    if (M.club) addWeapon(g, 'club').scale.setScalar(0.55);
    // éclats de Lumérite qui percent le dos et les épaules
    const r = seeded(kind * 7 + 3);
    for (let i = 0; i < M.crys; i++) {
      const cg = new THREE.Group(), a = -Math.PI / 2 + (r() - 0.5) * 2.4;
      cg.position.set(Math.cos(a) * 0.12, 0.4 + r() * 0.25, Math.sin(a) * 0.12 - 0.03);
      cg.rotation.set(-0.6 + r() * 0.3, 0, (r() - 0.5) * 1.4); g.add(cg);
      crystal(cg, 0.15 + r() * 0.2, 0.035 + r() * 0.025, 0, 0, 0, 0, M.eye);
    }
    const aura = glowSprite(new THREE.Color(M.eye).getHex(), 1.4, 0.35); aura.position.y = 0.45; g.add(aura);
    g.scale.set(M.s * M.bulk * 1.0, M.s * 1.0, M.s * M.bulk * 1.0);
    g.userData.M = M;
    g.traverse(o => { if (o.isMesh) { o.castShadow = false; } });
    return g;
  }
  /* ---------- carte du monde : îlots, îles rivales, mon île, dirigeables ---------- */
  // îlot flottant : plateau d'herbe + roche en cône irrégulier, strates et éclats de Lumérite
  function miniIsland3D(r, seed, grass = '#6cb262') {
    const g = new THREE.Group(), rr = seeded(seed);
    const top = mesh(new THREE.CylinderGeometry(r, r * 0.97, 0.14, 24), mat(grass, { rough: 0.95 }), 0, -0.07, 0, false); g.add(top);
    const lip = mesh(new THREE.TorusGeometry(r, 0.05, 6, 32), mat(shade(grass, 0.85)), 0, -0.02, 0, false); lip.rotation.x = Math.PI / 2; g.add(lip);
    const h = r * 1.7, geo = new THREE.ConeGeometry(r * 0.98, h, 12, 5);
    const p = geo.attributes.position, cols = [];
    const cT = new THREE.Color('#b896c4'), cB = new THREE.Color('#2e2148'), cS = new THREE.Color('#7a5236'), cW = new THREE.Color('#ffb084');
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), t = (h / 2 - y) / h; // 0 en haut
      if (t > 0.05 && t < 0.98) { const k = 1 + (rr() - 0.5) * 0.25; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y + (rr() - 0.5) * 0.08); }
      const c = t < 0.06 ? cS.clone() : cT.clone().lerp(cB, t); c.multiplyScalar(0.9 + Math.sin(t * 30) * 0.1);
      if (p.getZ(i) > 0) c.lerp(cW, 0.15 * (1 - t));
      cols.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); geo.rotateX(Math.PI); geo.computeVertexNormals();
    g.add(mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }), 0, -0.14 - h / 2, 0, false));
    for (let i = 0; i < 3; i++) { const a = rr() * Math.PI * 2, t = 0.2 + rr() * 0.4, rad = r * (1 - t) * 0.95; const cg = new THREE.Group(); cg.position.set(Math.cos(a) * rad, -0.14 - t * h, Math.sin(a) * rad); cg.rotation.set(Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8); g.add(cg); crystal(cg, 0.25 + rr() * 0.2, 0.06, 0, 0, 0); }
    return g;
  }
  function miniHouse3D(g, x, z, s, wall, roofC) {
    box(g, 0.34 * s, 0.26 * s, 0.3 * s, mat(wall, { tex: 'planks' }), x, 0, z);
    box(g, 0.02, 0.1 * s, 0.08 * s, mat('#ffcf80', { em: '#ff9a30', ei: 1.6 }), x + 0.17 * s, 0.08 * s, z);
    roof(g, 0.34 * s, 0.3 * s, 0.2 * s, roofC, 'x', 0.26 * s, x, z);
  }
  function mapNode(n) {
    if (n.type === 'beast') return makeMutant(n.kind);
    const g = new THREE.Group(), sd = n.id * 7 + 1;
    if (n.type === 'res') {
      g.add(miniIsland3D(0.55, sd));
      if (n.kind === 'cuivre') { for (const [x, z, r] of [[-0.18, 0.05, 0.16], [0.12, -0.08, 0.19], [0.05, 0.2, 0.12]]) { const o = sph(g, r, mat('#e8873a', { flat: true, metal: 0.55, rough: 0.35 }), x, r * 0.5, z, 5); o.rotation.set(r * 10, r * 7, 0); } box(g, 0.2, 0.12, 0.14, mat('#5d6270', { tex: 'metal', metal: 0.5 }), 0.28, 0, 0.2); }
      else if (n.kind === 'ether') { crystal(g, 0.75, 0.13, 0, 0, 0); crystal(g, 0.45, 0.09, -0.2, 0, 0.1, 0.4); crystal(g, 0.5, 0.1, 0.18, 0, -0.05, -0.35); const sp = glowSprite(0x60ff90, 1.8, 0.55); sp.position.y = 0.4; g.add(sp); }
      else { for (const [x, z] of [[-0.2, 0], [0.18, -0.1]]) tree(g, x, z, 0.55, seeded(sd)); crate(g, 0.2, 0.25, 0.14); }
    } else if (n.type === 'rival') {
      g.add(miniIsland3D(0.85, sd, '#7fae7a'));
      miniHouse3D(g, -0.3, 0.05, 1.1, '#d8c8a8', '#a8452f'); miniHouse3D(g, 0.28, 0.2, 1, '#c8b898', '#5a4a8a'); miniHouse3D(g, 0.0, -0.32, 1.25, '#c0705a', '#55505e');
      cyl(g, 0.12, 0.14, 0.4, mat('#9a96a8', { tex: 'stone' }), 0.45, 0, -0.25, 10);
      cyl(g, 0.015, 0.015, 0.75, mat('#3a2a2a'), 0.55, 0, 0.45, 5);
      const fl = mesh(new THREE.PlaneGeometry(0.3, 0.18, 5, 1), new THREE.MeshStandardMaterial({ color: '#e04848', side: THREE.DoubleSide }), 0.7, 0.65, 0.45); g.add(fl);
      g.userData.anim = [t => { const pp = fl.geometry.attributes.position; for (let i = 0; i < pp.count; i++) { const xx = pp.getX(i); pp.setZ(i, Math.sin(t * 4 + xx * 12 + n.id) * 0.04 * (xx + 0.15)); } pp.needsUpdate = true; }];
      const gl = glowSprite(0xff7a64, 2.2, 0.25); gl.position.y = 0.2; g.add(gl);
    } else if (n.type === 'home') {
      g.add(miniIsland3D(1.3, 99));
      cyl(g, 0.32, 0.36, 0.35, mat('#8a8498', { tex: 'stone' }), 0, 0, 0, 20);
      cyl(g, 0.4, 0.4, 0.05, mat('#c07838', { metal: 0.7, rough: 0.35 }), 0, 0.35, 0, 20);
      const cg = new THREE.Group(); cg.position.y = 0.4; g.add(cg); crystal(cg, 1.1, 0.2, 0, 0, 0); crystal(cg, 0.55, 0.1, -0.22, 0, 0.05, 0.4); crystal(cg, 0.6, 0.11, 0.2, 0, -0.05, -0.35);
      const gl = glowSprite(0x60ff90, 3.5, 0.55); gl.position.y = 0.9; g.add(gl);
      miniHouse3D(g, -0.75, 0.25, 1.3, '#ecd6ae', '#b0503a'); miniHouse3D(g, 0.7, 0.35, 1.2, '#ecd6ae', '#3a6aa8'); miniHouse3D(g, -0.1, 0.8, 1.1, '#c0705a', '#55505e'); miniHouse3D(g, 0.6, -0.55, 1.1, '#e2cc98', '#2f8a5a');
      for (const [x, z] of [[-0.9, -0.5], [0.95, -0.05], [-0.5, 0.85]]) pine(g, x, z, 0.6);
      g.userData.anim = [t => { cg.rotation.y = t * 0.4; cg.position.y = 0.4 + Math.sin(t * 2) * 0.04; }];
    }
    g.traverse(o => { if (o.isMesh) o.castShadow = false; });
    return g;
  }
  function airship3D(col) {
    const g = new THREE.Group();
    const bal = mesh(new THREE.SphereGeometry(1, 24, 12), mat(col, { rough: 0.6 }), 0, 0, 0, false); bal.scale.set(0.42, 0.2, 0.2); g.add(bal);
    for (const k of [-0.5, 0, 0.5]) { const rib = mesh(new THREE.TorusGeometry(1, 0.03, 4, 24), mat(shade(col, 0.6)), k * 0.36, 0, 0, false); rib.rotation.y = Math.PI / 2; const f = Math.sqrt(1 - k * k * 0.7); rib.scale.set(0.2 * f, 0.2 * f, 1); g.add(rib); }
    g.add(mesh(boxGeo(0.28, 0.08, 0.13), mat('#a8724a', { tex: 'planks' }), 0, -0.3, 0, false));
    const prop = mesh(boxGeo(0.02, 0.18, 0.03), mat('#3a2a2a'), 0.44, 0, 0, false); g.add(prop);
    g.add(mesh(boxGeo(0.14, 0.14, 0.015), mat(shade(col, 0.7)), -0.44, 0, 0, false));
    g.userData.prop = prop; return g;
  }
  const mapObjs = new Map(), ships = new Map();
  const ray = new THREE.Vector3(), mFwd = new THREE.Vector3();
  function groundAt(sx, sy) { ray.set(sx / W * 2 - 1, -(sy / H * 2 - 1), 0).unproject(mapCam); return ray.addScaledVector(mFwd, -ray.y / mFwd.y).clone(); }
  // point du monde (cases de carte) → position 3D au sol qui tombe au même endroit à l'écran
  const wpos = (wx, wy, dyPx = 0) => groundAt(cam.x + wx * TS * cam.z, cam.y + (wy * TS + dyPx) * cam.z);
  GL.renderMap = function (t) {
    const dpr = Math.min(DPR, W < 700 ? 1.5 : 2);
    if (W !== lastW || H !== lastH || dpr !== lastDPR) { R.setPixelRatio(dpr); R.setSize(W, H, false); lastW = W; lastH = H; lastDPR = dpr; }
    mapScene.environment = scene.environment;
    const k = cam.z * TS;
    mapCam.left = -W / 2 / k; mapCam.right = W / 2 / k; mapCam.top = H / 2 / k; mapCam.bottom = -H / 2 / k;
    mapCam.position.set(0, 40, 40); mapCam.lookAt(0, 0, 0); mapCam.updateProjectionMatrix(); mapCam.updateMatrixWorld();
    mapCam.getWorldDirection(mFwd);
    const seen = new Set();
    const nodes = S.world.nodes.concat([{ id: 'home', type: 'home', x: HOME[0], y: HOME[1] }]);
    for (const n of nodes) {
      seen.add(n.id);
      let m = mapObjs.get(n.id);
      if (!m) { m = mapNode(n); mapScene.add(m); mapObjs.set(n.id, m); }
      if (n.type === 'beast') {
        m.position.copy(wpos(n.x, n.y, 18));
        const lv = (n.boss ? 1 : 0.85 + n.lvl * 0.06) * 0.78, M = m.userData.M, br = Math.sin(t * 2 + n.id);
        m.scale.set(M.s * M.bulk * lv, M.s * lv * (1 + br * 0.015), M.s * M.bulk * lv);
        m.rotation.y = (n.id % 2 ? 0.5 : -0.5) + Math.sin(t * 0.3 + n.id) * 0.25;
        const d = m.userData;
        d.head.rotation.x = M.hunch * 0.6; d.head.position.z = M.hunch * 0.15;
        d.lL.rotation.x = d.lR.rotation.x = 0;
        if (M.scream) { d.aL.rotation.x = d.aR.rotation.x = -2.6 + br * 0.2; d.aL.rotation.z = -0.4; d.aR.rotation.z = 0.4; d.head.rotation.x = -0.4; }
        else { d.aL.rotation.x = 0.2 + br * 0.15; d.aR.rotation.x = 0.1 - br * 0.15; d.aL.rotation.z = -0.15; d.aR.rotation.z = 0.15; }
      } else {
        const bob = Math.sin(t * (n.type === 'rival' ? 1.2 : 1.4) + (typeof n.id === 'number' ? n.id : 3)) * 0.06;
        m.position.copy(wpos(n.x, n.y, 0)); m.position.y += bob;
        if (m.userData.anim) for (const f of m.userData.anim) f(t);
      }
    }
    for (const [id, m] of mapObjs) if (!seen.has(id)) { mapScene.remove(m); mapObjs.delete(id); }
    // dirigeables des marches
    const sSeen = new Set();
    for (const mm of S.world.marches) {
      sSeen.add(mm.id);
      const col = mm.state === 'back' ? '#7ef0a0' : mm.kind === 'beast' ? '#ff7a5a' : '#ffcf5a';
      let sh = ships.get(mm.id);
      if (!sh || sh.userData.col !== col) { if (sh) mapScene.remove(sh); sh = airship3D(col); sh.userData.col = col; mapScene.add(sh); ships.set(mm.id, sh); }
      const [x, y] = marchPos(mm), dir = (mm.state === 'back' ? HOME[0] - mm.to[0] : mm.to[0] - HOME[0]) >= 0 ? 1 : -1;
      sh.position.copy(wpos(x, y, 0)); sh.position.y += 0.9 + Math.sin(t * 3 + mm.id) * 0.05;
      const tx = mm.state === 'back' ? HOME[0] : mm.to[0], ty = mm.state === 'back' ? HOME[1] : mm.to[1];
      sh.rotation.y = -Math.atan2(ty - y, tx - x) * 1 + 0;
      sh.userData.prop.rotation.x = t * 15; void dir;
    }
    for (const [id, sh] of ships) if (!sSeen.has(id)) { mapScene.remove(sh); ships.delete(id); }
    present(mapScene, mapCam, 0.8);
    return R.domElement;
  };


  /* ---------- L'Extinction des mutants : planète Nécrosa en 3D ---------- */
  const extScene = new THREE.Scene();
  extScene.add(new THREE.HemisphereLight(0xd8a890, 0x2a1810, 1.1));
  const eSun = new THREE.DirectionalLight(0xffb080, 3.2); eSun.castShadow = true; eSun.shadow.mapSize.set(2048, 2048); eSun.shadow.bias = -0.0006; extScene.add(eSun, eSun.target);
  const eFill = new THREE.DirectionalLight(0x6aff9a, 0.7); extScene.add(eFill, eFill.target);
  const planetTex = texCanvas(1024, (g2, s2) => {
    const r = seeded(321);
    g2.fillStyle = '#6a2e22'; g2.fillRect(0, 0, s2, s2);
    for (let i = 0; i < 160; i++) { const x = r() * s2, y = r() * s2, rr = 30 + r() * 120, gr = g2.createRadialGradient(x, y, 0, x, y, rr); const c = r() < 0.5 ? '40,14,12' : '150,70,48'; gr.addColorStop(0, `rgba(${c},.35)`); gr.addColorStop(1, `rgba(${c},0)`); g2.fillStyle = gr; g2.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    g2.strokeStyle = 'rgba(25,8,8,.55)'; g2.lineWidth = 2;
    for (let i = 0; i < 70; i++) { let x = r() * s2, y = r() * s2; g2.beginPath(); g2.moveTo(x, y); for (let j = 0; j < 6; j++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; g2.lineTo(x, y); } g2.stroke(); }
    for (let i = 0; i < 26; i++) { const x = r() * s2, y = r() * s2, rr = 10 + r() * 28, gr = g2.createRadialGradient(x, y, 0, x, y, rr * 2.2); gr.addColorStop(0, 'rgba(140,255,140,.85)'); gr.addColorStop(0.35, 'rgba(60,200,90,.45)'); gr.addColorStop(1, 'rgba(60,200,90,0)'); g2.fillStyle = gr; g2.fillRect(x - rr * 2.2, y - rr * 2.2, rr * 4.4, rr * 4.4); }
    for (let i = 0; i < 4000; i++) { g2.fillStyle = `rgba(${r() < 0.5 ? '20,6,6' : '200,120,90'},${r() * 0.25})`; g2.fillRect(r() * s2, r() * s2, 2, 2); }
  });
  let extBuilt = '', extStatic = null, extDyn = null, extHero = null, extFoes = [];
  const ROCK_M = () => new THREE.MeshStandardMaterial({ color: '#7a4a3a', roughness: 0.95, flatShading: true });
  // hauteur du terrain de Nécrosa (plat autour du chemin de combat)
  function extH(x, z) {
    let h = Math.sin(x * 0.21 + z * 0.13) * 1.2 + Math.sin(x * 0.53 - z * 0.37) * 0.5 + Math.sin(x * 1.3 + z * 1.1) * 0.15;
    const k = Math.max(0, Math.min(1, (z - 3) / 3.0)), i = Math.max(1, Math.round((z - 6) / 3)), px = 16 + Math.sin(i * 0.7) * 7;
    const d = Math.abs(x - px); h *= Math.min(1, Math.max(0.05, (d - 1.8) / 4));
    // cratères
    for (const [cx2, cz2, r2] of EXT_CRATERS) { const dd = Math.hypot(x - cx2, z - cz2); if (dd < r2 * 1.3) h += dd < r2 ? -1.2 * (1 - dd * dd / (r2 * r2)) : 0.5 * Math.sin((dd - r2) / (r2 * 0.3) * Math.PI); }
    return h * k + (1 - k) * h;
  }
  const EXT_CRATERS = []; { const r0 = seeded(5); for (let i = 0; i < 40; i++) { const z = 8 + r0() * 160, side = r0() < 0.5 ? -1 : 1; EXT_CRATERS.push([16 + side * (8 + r0() * 12), z, 1.5 + r0() * 3]); } }
  function buildExtStatic(N) {
    if (extStatic) extScene.remove(extStatic);
    const g = new THREE.Group(); g.userData.anim = [];
    const p0 = extNodePos(1), pN = extNodePos(N), cx = 16, cz = (p0[1] + pN[1]) / 2, len = pN[1] - p0[1] + 40;
    // terrain déformé, texture de sol brûlé
    const tg = new THREE.PlaneGeometry(60, len, 90, Math.round(len * 1.4)); tg.rotateX(-Math.PI / 2);
    const tp = tg.attributes.position;
    for (let i = 0; i < tp.count; i++) { const x = tp.getX(i) + cx, z = tp.getZ(i) + cz; tp.setY(i, extH(x, z)); }
    tg.computeVertexNormals();
    const ground = mesh(tg, pbr('dryground', [8, len / 7.5], { k: [2.3, 1.45, 1.15], ns: 1.6 }), cx, -0.05, cz, false); ground.receiveShadow = true; g.add(ground);
    const r = seeded(77), rockM = pbr('cliffside', [1, 1], { k: [1.9, 1.35, 1.2], ns: 1.8 });
    for (let i = 0; i < N * 7; i++) {
      const x = cx - 26 + r() * 52, z = p0[1] - 14 + r() * (len - 10);
      let near = false; for (let k = 1; k <= N; k++) { const p = extNodePos(k); if (Math.abs(p[1] - z) < 4 && Math.hypot(p[0] - x, p[1] - z) < 3) near = true; }
      if (near) continue;
      const ty = r(), y = extH(x, z);
      if (ty < 0.55) { const s = 0.4 + r() * 1.6, rk = mesh(rockGeo(s, i * 7 + 3, 0.5 + r() * 0.7), rockM, x, y - s * 0.15, z); rk.rotation.y = r() * 6; g.add(rk); }
      else if (ty < 0.72) { // arbre mort calciné, branches tordues
        const tm = mat('#2a201c', { rough: 1 }), hgt = 1.6 + r() * 1.6;
        const tr = mesh(new THREE.CylinderGeometry(0.05, 0.14, hgt, 7), tm, x, y + hgt / 2, z); tr.rotation.z = (r() - 0.5) * 0.25; g.add(tr);
        for (let k = 0; k < 4; k++) { const bl = 0.5 + r() * 0.8, br = mesh(new THREE.CylinderGeometry(0.015, 0.05, bl, 5), tm, 0, 0, 0); const a = r() * 6.28; br.position.set(x + Math.cos(a) * bl * 0.35, y + hgt * (0.55 + k * 0.12), z + Math.sin(a) * bl * 0.35); br.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); g.add(br); }
      } else if (ty < 0.8) { // carcasse de machine rouillée
        const m2 = mat('#5a4038', { metal: 0.6, rough: 0.8 }), w = mesh(new THREE.CylinderGeometry(0.4, 0.4, 2.2, 10, 1, true), m2, x, y + 0.2, z); w.rotation.set(Math.PI / 2, r() * 3, 0.3); w.material.side = THREE.DoubleSide; g.add(w);
      } else { const sx = r(); crystal(g, 0.4 + sx * 0.6, 0.09, x, y, z, (r() - 0.5) * 0.6, '#5ad078'); const sp = glowSprite(0x50e080, 1.4, 0.28); sp.position.set(x, y + 0.4, z); g.add(sp); }
    }
    // chemin de dalles entre les combats
    const slab = pbr('cliffside', [0.5, 0.5], { k: [1.8, 1.55, 1.4] });
    for (let i = 1; i < N; i++) { const a = extNodePos(i), b2 = extNodePos(i + 1); for (let k = 1; k < 5; k++) { const u = k / 5, x = a[0] + (b2[0] - a[0]) * u, z = a[1] + (b2[1] - a[1]) * u, sl = mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.08, 7), slab, x, extH(x, z) + 0.02, z, false); sl.rotation.y = k; g.add(sl); } }
    // braises qui volent
    const emb = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 1500 }, (_, i) => i % 3 === 0 ? cx - 25 + r() * 50 : i % 3 === 1 ? r() * 8 : p0[1] - 10 + r() * len), 3)),
      new THREE.PointsMaterial({ color: 0xff8a40, size: 0.08, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    g.add(emb); g.userData.anim.push(t => { emb.position.y = (t * 0.4) % 8 - 4; });
    extScene.add(g); extStatic = g;
    extScene.fog = new THREE.Fog(0x2a1418, 135, 185); // la caméra est à ~120 unités : le brouillard ne voile que le lointain
    eSun.target.position.set(cx, 0, cz); eSun.position.set(cx - 14, 30, cz + 18);
    const sc = eSun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = len / 2 + 10; sc.bottom = -len / 2 - 10; sc.near = 1; sc.far = 150; sc.updateProjectionMatrix();
    eFill.target.position.set(cx, 0, cz); eFill.position.set(cx + 20, 10, cz - 10);
  }
  function buildExtDyn(N, stage) {
    if (extDyn) extScene.remove(extDyn);
    const g = new THREE.Group(); g.userData.anim = []; extFoes = [];
    for (let i = 1; i <= N; i++) {
      const [x, z] = extNodePos(i), boss = i % 5 === 0, done = i < stage, cur = i === stage;
      const R0 = boss ? 1.0 : 0.75;
      const yb = extH(x, z); { const ped = mesh(new THREE.CylinderGeometry(R0, R0 + 0.2, 0.5, 9), pbr('cliffside', [2, 0.4], { k: done ? [1.4, 1.8, 1.5] : [1.7, 1.45, 1.35] }), x, yb - 0.1, z); ped.receiveShadow = true; g.add(ped); }
      const ring = mesh(new THREE.TorusGeometry(R0 - 0.05, 0.03, 6, 36), mat(done ? '#5ac080' : cur ? '#e8b040' : '#4a3030', { em: done ? '#208050' : cur ? '#c08020' : '#000000', ei: done || cur ? 1.2 : 0 }), x, yb + 0.16, z, false);
      ring.rotation.x = Math.PI / 2; g.add(ring);
      if (cur) g.userData.anim.push(t => { ring.scale.setScalar(1 + Math.sin(t * 4) * 0.06); });
      if (boss) for (const sd of [-1, 1]) { cyl(g, 0.03, 0.03, 1.6, mat('#3a2a2a'), x + sd * 0.9, 0.25, z - 0.6, 5); const fl = mesh(new THREE.PlaneGeometry(0.4, 0.5), new THREE.MeshStandardMaterial({ color: '#c0392b', side: THREE.DoubleSide }), x + sd * 0.9 + 0.2, 1.55, z - 0.6); g.add(fl); }
      if (done) { const sp = glowSprite(0x60ff90, 1.4, 0.35); sp.position.set(x, 0.5, z); g.add(sp); }
      // mutants des prochains combats
      if (i >= stage && i < stage + 4) {
        const m = makeMutant((i - 1) % 4), M = m.userData.M, sc = (boss ? 0.62 : 0.48) * (1 + (i - stage) * 0) ;
        m.scale.set(M.s * M.bulk * sc, M.s * sc, M.s * M.bulk * sc); m.position.set(x, yb + 0.15, z); m.rotation.y = Math.PI * 0.85;
        m.traverse(o => { if (o.isMesh) o.castShadow = true; });
        g.add(m); extFoes.push({ m, i, base: m.position.clone() });
      }
    }
    extScene.add(g); extDyn = g;
  }
  GL.extFoe = i => extFoes.find(f => f.i === i);
  GL.renderExt = function (t, dt, champ) {
    const dpr = Math.min(DPR, W < 700 ? 1.5 : 2);
    if (W !== lastW || H !== lastH || dpr !== lastDPR) { R.setPixelRatio(dpr); R.setSize(W, H, false); lastW = W; lastH = H; lastDPR = dpr; }
    extScene.environment = null; // pas de reflets du ciel de l'île sur Nécrosa
    const st = S.ext.stage, N = Math.max(40, st + 10), key = N + ':' + st;
    if (extBuilt.split(':')[0] !== String(N)) buildExtStatic(N);
    if (extBuilt !== key) { buildExtDyn(N, st); extBuilt = key; }
    for (const f of extDyn.userData.anim) f(t);
    // champion
    if (!extHero || extHero.userData.id !== champ) { if (extHero) extScene.remove(extHero); extHero = makeHero(champ); extHero.userData.id = champ; extHero.traverse(o => { if (o.isMesh) o.castShadow = true; }); extScene.add(extHero); }
    const [cx, cz] = extNodePos(st), [px, pz] = st > 1 ? extNodePos(st - 1) : [cx - 2, cz - 2];
    const dx = cx - px, dz = cz - pz, dl = Math.hypot(dx, dz) || 1;
    const hx = cx - dx / dl * 1.35, hz = cz - dz / dl * 1.35;
    const F = typeof extFight !== 'undefined' ? extFight : null, foe = GL.extFoe(st);
    extHero.scale.setScalar(1.1 * extHero.userData.heroScale);
    extHero.position.set(hx, extH(hx, hz) + 0.05, hz); extHero.rotation.y = Math.atan2(dx, dz);
    const u = extHero.userData; u.lL.rotation.x = u.lR.rotation.x = 0; u.aL.rotation.x = -0.3; u.aR.rotation.x = -0.4 + Math.sin(t * 2) * 0.1;
    if (foe) { foe.m.position.copy(foe.base); foe.m.rotation.y = Math.atan2(-dx, -dz); const fd = foe.m.userData; fd.aL.rotation.x = 0.2 + Math.sin(t * 2) * 0.15; fd.aR.rotation.x = 0.1 - Math.sin(t * 2) * 0.15; }
    // animation du duel : élan de l'attaquant, recul du touché
    if (F && F.lastHit) {
      const k = (performance.now() - F.lastHit.t0) / 350;
      if (k < 1) {
        const lunge = Math.sin(k * Math.PI) * 0.7, ux = dx / dl, uz = dz / dl;
        if (F.lastHit.who === 'h') { extHero.position.x += ux * lunge; extHero.position.z += uz * lunge; u.aR.rotation.x = -0.4 - Math.sin(k * Math.PI) * 2.2; if (foe) { foe.m.position.x += ux * lunge * 0.25; foe.m.position.z += uz * lunge * 0.25; } }
        else if (foe) { foe.m.position.x -= ux * lunge; foe.m.position.z -= uz * lunge; foe.m.userData.aR.rotation.x = -Math.sin(k * Math.PI) * 2.4; extHero.position.x -= ux * lunge * 0.25; extHero.position.z -= uz * lunge * 0.25; }
      }
      if (F.done && !F.win) extHero.rotation.z = Math.min(1.4, (performance.now() - F.lastHit.t0) / 400);
      else extHero.rotation.z = 0;
      if (foe && F.done && F.win) { const kk = Math.min(1, (performance.now() - F.lastHit.t0) / 500); foe.m.rotation.z = kk * 1.4; foe.m.position.y = 0.25 - kk * 0.2; }
    } else extHero.rotation.z = 0;
    for (const f of extFoes) if (f.i !== st) { const fd = f.m.userData; fd.aL.rotation.x = 0.2 + Math.sin(t * 2 + f.i) * 0.15; }
    syncCam();
    present(extScene, camera, 1);
    return R.domElement;
  };


  function syncCam() {
    const wx = (W / 2 - cam.x) / cam.z, wy = (H / 2 - cam.y) / cam.z;
    const gx = (wx / (TW / 2) + wy / (TH / 2)) / 2, gy = (wy / (TH / 2) - wx / (TW / 2)) / 2;
    const T = new THREE.Vector3(gx, 0, gy);
    camera.position.copy(T).addScaledVector(FWD, -120); camera.up.set(0, 1, 0); camera.lookAt(T);
    const k = cam.z * K;
    camera.left = -W / 2 / k; camera.right = W / 2 / k; camera.top = H / 2 / k; camera.bottom = -H / 2 / k; camera.near = 1; camera.far = 400;
    camera.updateProjectionMatrix();
  }

  let lastW = 0, lastH = 0, lastDPR = 0;
  GL.render = function (list, t, dt, battle) {
    const dpr = Math.min(DPR, W < 700 ? 1.5 : 2);
    if (W !== lastW || H !== lastH || dpr !== lastDPR) { R.setPixelRatio(dpr); R.setSize(W, H, false); lastW = W; lastH = H; lastDPR = dpr; }
    const B = islandBounds(battle ? list : null), ik = B.lo + ':' + B.hi + ':' + (battle ? 'b' : 'h');
    if (ik !== islandKey) {
      const grew = !firstIsland && !battle && islandKey.endsWith(':h') && (B.hi - B.lo) > (+islandKey.split(':')[1] - +islandKey.split(':')[0]);
      buildIsland3D(B); islandKey = ik; firstIsland = false;
      if (grew) { toast("Ta base s'agrandit ! La brume radioactive recule, de nouvelles terres sont constructibles.", 3000); addFx({ type: 'spark', x: B.hi - 2, y: B.hi - 2 }); }
    }
    const lk = list.map(b => b.type + b.x + ',' + b.y + (b.dead ? 'd' : '')).join(';') + ik;
    if (lk !== groundKey) { buildGround(list, B); groundKey = lk; }
    if (lk !== propsKey) { buildProps(list, B); propsKey = lk; }
    const ghost = !battle && placing ? { id: -1, type: placing.type, x: placing.x, y: placing.y, lvl: 1, upg: null, ang: 0.6, w: 1 } : null;
    if (islandG && islandG.userData.anim) for (const f of islandG.userData.anim) f(t);
    // la brume suit le périmètre de la base et recule doucement quand il s'agrandit
    if (!mistG) buildMist();
    { const tgt = (B.hi - B.lo) / 2, c = (B.lo + B.hi) / 2; mistHalf = mistHalf < 0 || battle ? tgt : mistHalf + (tgt - mistHalf) * Math.min(1, dt * 0.6);
      MU.uHalf.value = mistHalf; MU.uT.value = t; MU.uC.value.set(c, c); mistG.position.set(c, 0, c); }
    syncBuildings(list, t, ghost, placing ? placing.moveId : null);
    syncWaste(battle ? [] : (S.waste || []), t);
    // champ et lumière du Cœur
    const core = list.find(b => b.type === 'coeur' && !b.dead);
    const fs = battle ? 0 : fieldStrength();
    field.visible = fieldRing.visible = fieldWire.visible = !!core && fs > 0;
    if (core) {
      const cx = core.x + 1.5, cz = core.y + 1.5, r = (6 + coreLvl()) * 0.72;
      const ok = battle || fieldOK(), over = !battle && S.field.over;
      const col = !ok ? 0xff6a50 : over ? 0xc8ff5a : 0x5aff96, pulse = 0.75 + Math.sin(t * (over ? 5 : 2)) * 0.25;
      for (const m of [field, fieldWire, fieldRing]) { m.position.set(cx, 0.02, cz); m.scale.set(r, r * 0.75, r); m.material.color.setHex(col); }
      fieldRing.scale.set(r, r, 1); fieldM.opacity = 0.06 * pulse; fieldRing.material.opacity = 0.5 * pulse; fieldWire.rotation.y = t * 0.1;
      coreLight.position.set(cx, 2.6, cz); coreLight.intensity = 5 + Math.sin(t * 2) * 1;
    }
    // colons et ouvriers
    peopleSeen = new Set();
    if (!battle) {
      updateWalkers(dt);
      WALKERS.forEach((w, i) => {
        if (w.inside > 0) return; // en train de manger ou de dormir à l'intérieur
        if (!w.look) w.look = randLook();
        if (!w.key) w.key = 'w' + Math.random();
        const m = person(w.key, w.look), moving = w.wait <= 0;
        m.position.set(w.x, 0.12 * 0 + 0.0, w.y);
        if (moving) m.rotation.y = Math.atan2(w.tx - w.x, w.ty - w.y);
        animWalk(m, t * 9 * w.sp + w.sp * 10, moving);
      });
      for (const b of list) {
        const job = JOBS[b.type]; if (!job || !b.w || b.lvl < 1 || b.upg) continue;
        for (let i = 0; i < Math.min(b.w, job.spots.length); i++) {
          const [ox, oy] = job.spots[i], m = person('j' + b.id + ':' + i, randLook(seeded(b.id * 17 + i)), job.tool);
          m.position.set(b.x + ox, 0.12, b.y + oy); m.rotation.y = i % 2 ? -Math.PI / 2 : Math.PI;
          const ph = t * (job.tool === 'pickaxe' ? 4 : 2) + i * 1.7, u = m.userData;
          u.lL.rotation.x = u.lR.rotation.x = 0;
          if (job.tool === 'pickaxe') { const k = (Math.sin(ph) + 1) / 2; u.aR.rotation.x = -2.6 * k - 0.2; u.aL.rotation.x = -2.2 * k; }
          else if (job.tool === 'can') { u.aR.rotation.x = -1.2 + Math.sin(ph) * 0.15; u.aL.rotation.x = -0.3; }
          else { u.aR.rotation.x = -1.3 + Math.sin(ph * 2) * 0.3; u.aR.rotation.z = Math.sin(ph * 2) * 0.3; u.aL.rotation.x = -0.8; }
        }
      }
    }
    for (const [k, m] of people) if (!peopleSeen.has(k)) { scene.remove(m); people.delete(k); }
    syncUnits(t, battle);
    // cuirassé céleste au-dessus de l'île ennemie, rayon de la Salve de Lumérite
    const sl = battle && typeof shipLvl === 'function' ? shipLvl() : 0;
    if (sl && !GL.bship) { GL.bship = makeShip(sl); GL.bship.scale.setScalar(1.2); scene.add(GL.bship);
      GL.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.35, 1, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x9affc0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      GL.wave = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 6, 48), new THREE.MeshBasicMaterial({ color: 0x9affc0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      GL.wave.rotation.x = Math.PI / 2; scene.add(GL.beam, GL.wave); }
    if (!sl && GL.bship) { scene.remove(GL.bship, GL.beam, GL.wave); GL.bship = null; }
    if (GL.bship) {
      const B2 = islandBounds(list), cx = (B2.lo + B2.hi) / 2, sv = Bt && Bt.salvo;
      const tx = sv ? sv.x - 1.5 : cx - 2 + Math.sin(t * 0.3) * 3, tz = sv ? sv.y + 1.5 : B2.hi - 4 + Math.cos(t * 0.3) * 1.5;
      GL.bship.position.x += (tx - GL.bship.position.x) * Math.min(1, dt * 1.5); GL.bship.position.z += (tz - GL.bship.position.z) * Math.min(1, dt * 1.5);
      GL.bship.position.y = 3.2 + Math.sin(t * 1.3) * 0.15; GL.bship.rotation.y = Math.PI / 2 + Math.sin(t * 0.3) * 0.2;
      for (const e of GL.bship.userData.eng) e.material.opacity = 0.6 + Math.sin(t * 9) * 0.2;
      if (sv) {
        const k = sv.t, a = Math.max(0, 1 - k / 1.2), p0 = GL.bship.position, len = Math.hypot(sv.x - p0.x, p0.y, sv.y - p0.z);
        GL.beam.position.set((p0.x + sv.x) / 2, p0.y / 2, (p0.z + sv.y) / 2); GL.beam.scale.set(1 + k, len, 1 + k);
        GL.beam.lookAt(sv.x, 0, sv.y); GL.beam.rotateX(Math.PI / 2); GL.beam.material.opacity = 0.8 * a;
        GL.wave.position.set(sv.x, 0.2, sv.y); const r = 0.5 + k * 3.2; GL.wave.scale.set(r, r, r); GL.wave.material.opacity = 0.9 * a;
      } else { GL.beam.material.opacity = 0; GL.wave.material.opacity = 0; }
    }
    // tempête de radiations : la lumière vire au vert, le soleil se voile, une brume monte
    const stormT = !battle && (S.storm.on ? 1 : !fieldOK() ? 0.5 : 0);
    GL.storm = (GL.storm || 0) + (stormT - (GL.storm || 0)) * Math.min(1, dt * 1.5);
    const sk = GL.storm;
    hemi.color.setRGB(0.79 - 0.25 * sk, 0.72 + 0.12 * sk, 1 - 0.45 * sk); hemi.intensity = 1.15 - 0.25 * sk;
    sun.color.setRGB(1, 0.82 + 0.1 * sk, 0.63 - 0.2 * sk); sun.intensity = 2.6 - 1.4 * sk;
    if (sk > 0.02) { if (!scene.fog) scene.fog = new THREE.Fog(0x9ac850, 60, 200); scene.fog.color.setRGB(0.55, 0.7, 0.3); scene.fog.near = 120 - 30 * sk; scene.fog.far = 200 - 40 * sk; }
    else scene.fog = null;
    syncCam();
    present(scene, camera, 1);
    return R.domElement;
  };
})();
