'use strict';
/* =========================================================
   L'ARCHIPEL DE LUMÉRITE — direction artistique
   Îles flottantes au coucher du soleil : lumière chaude venant de la
   gauche, matières détaillées, fenêtres qui rayonnent, contours doux.
   ========================================================= */
const OUT = 'rgba(34,30,42,.55)';
const P = (gx, gy, z = 0) => { const p = iso(gx, gy); return [p[0], p[1] - z]; };
const lerp2 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
function seeded(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function grad(x0, y0, x1, y1, cols) { const g = ctx.createLinearGradient(x0, y0, x1, y1); cols.forEach((c, i) => g.addColorStop(i / (cols.length - 1), c)); return g; }
function poly(pts, fill, stroke = OUT, lw = 1.3) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
}
function line(a, b, col, lw = 1) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
function circ(x, y, r, fill, stroke = OUT, lw = 1.2) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); } }
function glow(x, y, r, rgb, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
// point sur une face verticale (A = bas gauche, B = bas droite), u le long, v vers le haut (px)
const fp = (A, B, u, v) => [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u - v];
function fquad(A, B, u0, u1, v0, v1, fill, stroke = OUT) { poly([fp(A, B, u0, v0), fp(A, B, u1, v0), fp(A, B, u1, v1), fp(A, B, u0, v1)], fill, stroke, 1); }
function win(A, B, u, v, w, h, lit) {
  const c = fp(A, B, u + w / 2, v + h / 2);
  if (lit) glow(c[0], c[1], 16 + h, '255,170,70', 0.32);
  fquad(A, B, u - 0.03, u + w + 0.03, v - 1.5, v + h + 1.5, '#5a3d2a', null);
  fquad(A, B, u, u + w, v, v + h, lit ? grad(0, fp(A, B, u, v + h)[1], 0, fp(A, B, u, v)[1], ['#fff4c8', '#ffb050', '#e07a2a']) : '#25303f', null);
  line(fp(A, B, u + w / 2, v), fp(A, B, u + w / 2, v + h), 'rgba(60,35,20,.8)', 1);
  line(fp(A, B, u, v + h / 2), fp(A, B, u + w, v + h / 2), 'rgba(60,35,20,.8)', 1);
  fquad(A, B, u - 0.05, u + w + 0.05, v - 2, v, '#c8b8a0', null); // appui de fenêtre
}
// rangées de tuiles sur un pan de toit : de l'arête (p1,p2) jusqu'à l'avant-toit (q1,q2)
function tiles(p1, p2, q1, q2, col, rows = 5) {
  for (let r = 1; r <= rows; r++) {
    const k = r / rows, a = lerp2(p1, q1, k), b = lerp2(p2, q2, k), n = Math.max(4, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 7));
    ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i < n; i++) { const m0 = lerp2(a, b, i / n), m1 = lerp2(a, b, (i + 1) / n); ctx.moveTo(m0[0], m0[1]); ctx.quadraticCurveTo((m0[0] + m1[0]) / 2, (m0[1] + m1[1]) / 2 + 2.4, m1[0], m1[1]); }
    ctx.stroke();
    const a2 = lerp2(p1, q1, k - 0.5 / rows), b2 = lerp2(p2, q2, k - 0.5 / rows);
    line(a2, b2, 'rgba(255,255,255,.07)', 2);
  }
}
// touffes de mousse sur un toit
function moss(p1, p2, q1, q2, seed) {
  const rnd = seeded(seed * 31 + 7);
  for (let i = 0; i < 3; i++) { const p = lerp2(lerp2(p1, q1, 0.5 + rnd() * 0.4), lerp2(p2, q2, 0.5 + rnd() * 0.4), rnd()); ctx.fillStyle = 'rgba(110,160,80,.55)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 3 + rnd() * 3, 1.5 + rnd(), 0, 0, Math.PI * 2); ctx.fill(); }
}
// motif de pierres sur une face verticale (A, B, hauteur h)
function stones(A, B, h, rows = 2, col = 'rgba(40,40,55,.28)') {
  for (let r = 1; r <= rows; r++) line(fp(A, B, 0, h * r / (rows + 1)), fp(A, B, 1, h * r / (rows + 1)), col);
  for (let r = 0; r <= rows; r++) for (let i = 0; i < 6; i++) {
    const u = (i + (r % 2 ? 0.5 : 0)) / 6; if (u <= 0 || u >= 1) continue;
    line(fp(A, B, u, h * r / (rows + 1)), fp(A, B, u, h * (r + 1) / (rows + 1)), col);
  }
}
// bas de mur en pierre sur les deux faces visibles d'un prisme
function stoneBase(pr, hh = 6) {
  fquad(pr.W, pr.S, 0, 1, 0, hh, grad(0, pr.W[1] - hh, 0, pr.W[1], ['#9aa0ac', '#6c7280']), null);
  fquad(pr.S, pr.E, 0, 1, 0, hh, grad(0, pr.E[1] - hh, 0, pr.E[1], ['#727886', '#4e5462']), null);
  stones(pr.W, pr.S, hh, 1); stones(pr.S, pr.E, hh, 1);
  line(fp(pr.W, pr.S, 0, hh), fp(pr.W, pr.S, 1, hh), 'rgba(255,255,255,.35)');
}
// socle de pierre enneigé commun à tous les bâtiments
function plinth(x, y, s) {
  const pr = prism(x + 0.05, y + 0.05, s - 0.1, s - 0.1, 4, 0, '#8a8494', { top: grad(0, P(x, y)[1] - 4, 0, P(x + s, y + s)[1] - 4, ['#d8cfc4', '#b4a99c']) });
  stones(pr.W, pr.S, 4, 1); stones(pr.S, pr.E, 4, 1);
  // dalles
  ctx.strokeStyle = 'rgba(90,75,70,.25)'; ctx.lineWidth = 1; ctx.beginPath();
  for (let i = 1; i < s * 2; i++) { const k = 0.05 + (s - 0.1) * i / (s * 2); const a = P(x + k, y + 0.05, 4), b = P(x + k, y + s - 0.05, 4), c = P(x + 0.05, y + k, 4), d = P(x + s - 0.05, y + k, 4); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.moveTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); }
  ctx.stroke();
  return pr;
}
const lit = () => !(S.storm.on || !fieldOK());

/* ---------------- Primitives en volume ---------------- */
function prism(x, y, w, d, h, z, col, o = {}) {
  const N = P(x, y, z), E = P(x + w, y, z), S2 = P(x + w, y + d, z), Wp = P(x, y + d, z);
  const u = p => [p[0], p[1] - h];
  poly([Wp, S2, u(S2), u(Wp)], o.left || grad(0, Wp[1] - h, 0, Wp[1], [shade(col, 1.06), shade(col, 0.88)]));
  poly([S2, E, u(E), u(S2)], o.right || grad(0, E[1] - h, 0, S2[1], [shade(col, 0.74), shade(col, 0.6)]));
  if (!o.noTop) poly([u(N), u(E), u(S2), u(Wp)], o.top || shade(col, 1.2));
  return { N, E, S: S2, W: Wp, h, u };
}
function roof(x, y, w, d, z, rh, col, axis = 'x', gable = null, ov = 0.1) {
  x -= ov; y -= ov; w += 2 * ov; d += 2 * ov;
  const a = P(x, y, z), b = P(x + w, y, z), c = P(x + w, y + d, z), e = P(x, y + d, z);
  const sd = Math.round(x * 7 + y * 13), dn = p => [p[0], p[1] + 4];
  const ridge = (r1, r2) => { line([r1[0], r1[1] + 1], [r2[0], r2[1] + 1], shade(col, 0.45), 4.5); line(r1, r2, shade(col, 1.35), 1.6); };
  if (axis === 'x') {
    const r1 = P(x, y + d / 2, z + rh), r2 = P(x + w, y + d / 2, z + rh);
    line(dn(e), dn(c), 'rgba(20,10,20,.28)', 6); // ombre portée sous l'avant-toit
    poly([a, b, r2, r1], grad(0, r1[1], 0, a[1], [shade(col, 0.85), shade(col, 0.68)]));
    tiles(r1, r2, a, b, col, 4);
    poly([e, c, r2, r1], grad(r1[0], r1[1], c[0], e[1], [shade(col, 1.28), shade(col, 1.02), shade(col, 0.82)]));
    tiles(r1, r2, e, c, col, 5); moss(r1, r2, e, c, sd);
    poly([c, b, r2], gable || shade(col, 0.6));
    if (gable) { const m = [(b[0] + c[0] + r2[0]) / 3, (b[1] + c[1] + r2[1]) / 3]; circ(m[0], m[1], 2.6, lit() ? '#ffc870' : '#3a3040', 'rgba(60,35,20,.8)', 1); }
    line(e, c, shade(col, 0.5), 2.4); line(c, b, shade(col, 0.5), 2);
    ridge(r1, r2);
  } else {
    const r1 = P(x + w / 2, y, z + rh), r2 = P(x + w / 2, y + d, z + rh);
    line(dn(b), dn(c), 'rgba(20,10,20,.28)', 6);
    poly([a, e, r2, r1], grad(r1[0], r1[1], e[0], e[1], [shade(col, 1.28), shade(col, 1.02), shade(col, 0.85)]));
    tiles(r1, r2, a, e, col, 5); moss(r1, r2, a, e, sd);
    poly([b, c, r2, r1], grad(0, r1[1], 0, c[1], [shade(col, 0.82), shade(col, 0.6)]));
    tiles(r1, r2, b, c, col, 5);
    poly([e, c, r2], gable || shade(col, 1.1));
    if (gable) { const m = [(e[0] + c[0] + r2[0]) / 3, (e[1] + c[1] + r2[1]) / 3]; circ(m[0], m[1], 2.6, lit() ? '#ffc870' : '#3a3040', 'rgba(60,35,20,.8)', 1); }
    line(b, c, shade(col, 0.5), 2.4); line(e, c, shade(col, 0.5), 2);
    ridge(r1, r2);
  }
}
function cyl(gx, gy, r, h, z, col, o = {}) {
  const c = P(gx, gy, z), ry = r / 2;
  ctx.beginPath(); ctx.moveTo(c[0] - r, c[1] - h); ctx.lineTo(c[0] - r, c[1]); ctx.ellipse(c[0], c[1], r, ry, 0, Math.PI, 0, true); ctx.lineTo(c[0] + r, c[1] - h); ctx.closePath();
  ctx.fillStyle = o.side || grad(c[0] - r, 0, c[0] + r, 0, [shade(col, 1.18), shade(col, 1.02), shade(col, 0.6)]); ctx.fill();
  ctx.strokeStyle = OUT; ctx.lineWidth = 1.3; ctx.stroke();
  if (!o.noTop) { ctx.beginPath(); ctx.ellipse(c[0], c[1] - h, r, ry, 0, 0, Math.PI * 2); ctx.fillStyle = o.top || shade(col, 1.22); ctx.fill(); ctx.stroke(); }
  return [c[0], c[1] - h];
}
function cone(cx, cy, r, hh, col) {
  ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.ellipse(cx, cy, r, r / 2, 0, Math.PI, 0, true); ctx.lineTo(cx, cy - hh); ctx.closePath();
  ctx.fillStyle = grad(cx - r, 0, cx + r, 0, [shade(col, 1.2), shade(col, 0.95), shade(col, 0.6)]); ctx.fill();
  ctx.strokeStyle = OUT; ctx.lineWidth = 1.3; ctx.stroke();
}
function dome(cx, cy, r, col, a = 1) {
  ctx.globalAlpha *= a;
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.6, r * 0.1, cx, cy - r * 0.3, r * 1.1);
  g.addColorStop(0, shade(col, 1.5)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, 0.55));
  ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.5, 0, 0, Math.PI); ctx.ellipse(cx, cy, r, r * 0.85, 0, Math.PI, 0); ctx.closePath();
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.3; ctx.stroke();
  ctx.globalAlpha /= a;
}
function gem(cx, cy, H, w, c1, c2, c3) {
  const T = [cx, cy - H], L = [cx - w, cy - H * 0.45], F = [cx + w * 0.18, cy - H * 0.36], R = [cx + w, cy - H * 0.5], B = [cx, cy];
  poly([T, L, B, F], grad(L[0], T[1], F[0], B[1], [c1, c2]));
  poly([T, F, B, R], grad(F[0], T[1], R[0], B[1], [c2, c3]));
  line(T, F, 'rgba(255,255,255,.7)', 1.2);
}
function shadowFoot(x, y, s, len) {
  // ombre douce portée vers la droite (soleil couchant à gauche) + occlusion au pied
  const c = P(x + s / 2 + len / 90, y + s / 2 - len / 160), r = s * TW * 0.5 + len * 0.25;
  ctx.save(); ctx.translate(c[0], c[1]); ctx.scale(1, 0.5);
  const g = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r);
  g.addColorStop(0, 'rgba(25,15,45,.32)'); g.addColorStop(1, 'rgba(25,15,45,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
function smoke(x, y, t, seed, col = '230,230,240') {
  for (let i = 0; i < 4; i++) {
    const k = ((t * 0.45 + i / 4 + seed) % 1);
    ctx.fillStyle = `rgba(${col},${0.55 * (1 - k)})`;
    ctx.beginPath(); ctx.arc(x + Math.sin(k * 5 + seed) * 6 + k * 10, y - k * 40, 3 + k * 8, 0, Math.PI * 2); ctx.fill();
  }
}
function pill(txt, x, y, bg = 'rgba(20,12,40,.82)', fg = '#fff', size = 11) {
  ctx.font = `bold ${size}px Fredoka, Trebuchet MS, sans-serif`;
  const w = ctx.measureText(txt).width + 12, h = size + 8;
  ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x, y + 0.5); ctx.textBaseline = 'alphabetic';
}

/* ---------------- Île : sol pré-rendu ---------------- */
let ISLAND_IMG = null;
const ISL = { pad: 40, top: 30, under: 430 };
function buildIsland() {
  const w = GRID * TW + ISL.pad * 2, h = GRID * TH + ISL.top + ISL.under;
  const cnv = document.createElement('canvas'); cnv.width = w; cnv.height = h;
  const c2 = cnv.getContext('2d');
  // on dessine avec les mêmes fonctions en remplaçant temporairement ctx
  ctxSwap(c2, () => {
    ctx.translate(GRID * TW / 2 + ISL.pad, ISL.top);
    const rnd = seeded(7);
    const T = iso(0, 0), R = iso(GRID, 0), Bo = iso(GRID, GRID), L = iso(0, GRID);
    const edgeY = x => Bo[1] - Math.abs(x - Bo[0]) * TH / TW;
    // dessous rocheux en strates
    const jag = [];
    for (let i = 0; i <= 30; i++) {
      const k = i / 30, x = R[0] + (L[0] - R[0]) * k;
      jag.push([x + (rnd() - 0.5) * 22, edgeY(x) + 34 + 340 * Math.pow(Math.sin(Math.PI * k), 1.5) * (0.72 + rnd() * 0.4)]);
    }
    const under = [L, Bo, R, ...jag];
    poly(under, grad(0, R[1], 0, Bo[1] + 380, ['#76628a', '#4a3a60', '#271c3c', '#150f26']), 'rgba(20,10,30,.85)', 2);
    ctx.save(); ctx.beginPath(); ctx.moveTo(under[0][0], under[0][1]); under.forEach(p => ctx.lineTo(p[0], p[1])); ctx.closePath(); ctx.clip();
    // lumière du couchant sur la face gauche, ombre sur la droite
    ctx.fillStyle = grad(L[0], 0, Bo[0], 0, ['rgba(255,150,100,.28)', 'rgba(255,150,100,0)']); ctx.fillRect(L[0], L[1], Bo[0] - L[0], 500);
    ctx.fillStyle = grad(Bo[0], 0, R[0], 0, ['rgba(10,5,25,0)', 'rgba(10,5,25,.35)']); ctx.fillRect(Bo[0], R[1], R[0] - Bo[0], 600);
    // facettes de roche
    for (let i = 0; i < 46; i++) {
      const k = rnd(), x = R[0] + (L[0] - R[0]) * k, y = edgeY(x) + 30 + rnd() * 270 * Math.sin(Math.PI * k);
      const s = 14 + rnd() * 34, left = x < Bo[0];
      poly([[x, y], [x + s * 0.6, y + s * 0.3], [x + s * 0.4, y + s], [x - s * 0.3, y + s * 0.8]], left ? 'rgba(255,190,160,.12)' : 'rgba(10,5,25,.22)', null);
      line([x, y], [x + s * 0.6, y + s * 0.3], left ? 'rgba(255,210,180,.22)' : 'rgba(170,150,200,.12)', 1.2);
    }
    for (let s = 0; s < 8; s++) {
      ctx.strokeStyle = `rgba(${s % 2 ? '20,10,30' : '170,140,190'},.16)`; ctx.lineWidth = 2 + rnd() * 4;
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) { const x = R[0] + (L[0] - R[0]) * i / 20; const yy = edgeY(x) + 46 + s * 38 + Math.sin(i * 1.3 + s) * 8; i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); }
      ctx.stroke();
    }
    // veines et éclats de Lumérite
    for (let i = 0; i < 7; i++) {
      let x = R[0] + (L[0] - R[0]) * (0.1 + rnd() * 0.8), y = edgeY(x) + 40;
      ctx.strokeStyle = 'rgba(110,255,160,.18)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, y);
      const pts = [[x, y]]; for (let j = 0; j < 6; j++) { x += (rnd() - 0.5) * 40; y += 20 + rnd() * 25; pts.push([x, y]); ctx.lineTo(x, y); } ctx.stroke();
      ctx.strokeStyle = 'rgba(170,255,200,.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); pts.forEach((p, j) => j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
    }
    for (let i = 0; i < 30; i++) {
      const k = rnd(), x = R[0] + (L[0] - R[0]) * k, y = edgeY(x) + 40 + rnd() * 220 * Math.sin(Math.PI * k);
      glow(x, y - 6, 22, '110,255,150', 0.4); gem(x, y, 8 + rnd() * 12, 3 + rnd() * 3, '#eaffef', '#5af08a', '#1f8a4c');
    }
    ctx.restore();
    // racines et lianes pendantes
    for (let i = 0; i < 34; i++) {
      const k = rnd(), x = R[0] + (L[0] - R[0]) * k, y = edgeY(x) + 22, l = 30 + rnd() * 80, vine = rnd() < 0.45;
      ctx.strokeStyle = vine ? 'rgba(70,130,70,.85)' : 'rgba(95,65,45,.85)'; ctx.lineWidth = vine ? 1.5 : 1.5 + rnd() * 2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + 8, y + l * 0.3, x - 8, y + l * 0.6, x + (rnd() - 0.5) * 14, y + l); ctx.stroke();
      if (vine) for (let j = 1; j < 5; j++) { const yy = y + l * j / 5; ctx.fillStyle = j % 2 ? '#5fae5a' : '#7cc46a'; ctx.beginPath(); ctx.ellipse(x + Math.sin(j * 2) * 5, yy, 3, 1.6, j, 0, Math.PI * 2); ctx.fill(); }
    }
    // couche de terre
    const E = 26;
    poly([L, Bo, [Bo[0], Bo[1] + E], [L[0], L[1] + E]], grad(0, L[1], 0, L[1] + E, ['#a87c56', '#6e4f36']));
    poly([Bo, R, [R[0], R[1] + E], [Bo[0], Bo[1] + E]], grad(0, R[1], 0, R[1] + E, ['#7a5a40', '#4a3326']));
    for (const [A, B] of [[L, Bo], [Bo, R]]) for (let i = 0; i < 40; i++) { const p = lerp2(A, B, rnd()); circ(p[0], p[1] + 10 + rnd() * 12, 1.5 + rnd() * 2.5, rnd() < 0.5 ? 'rgba(150,130,120,.8)' : 'rgba(60,40,30,.5)', null); }
    // rebord herbeux qui déborde
    for (const [A, B, c1, c2] of [[L, Bo, '#6fbf6a', '#4f9a55'], [Bo, R, '#4f9a5e', '#3a7a48']]) for (let i = 0; i < 36; i++) {
      const p = lerp2(A, B, (i + 0.5) / 36), hh = 6 + rnd() * 5;
      ctx.fillStyle = grad(0, p[1], 0, p[1] + hh + 4, [c1, c2]); ctx.beginPath(); ctx.ellipse(p[0], p[1] + 3, 13, hh, 0, 0, Math.PI); ctx.fill();
    }
    // herbe
    poly([T, R, Bo, L], grad(T[0] - 320, T[1], Bo[0] + 320, Bo[1], ['#a6e08e', '#7cc47a', '#58a062']), 'rgba(30,60,30,.6)', 2);
    ctx.save(); ctx.beginPath(); ctx.moveTo(T[0], T[1]); ctx.lineTo(R[0], R[1]); ctx.lineTo(Bo[0], Bo[1]); ctx.lineTo(L[0], L[1]); ctx.closePath(); ctx.clip();
    // grandes nappes de tons (ombres de nuages, herbe haute)
    for (let i = 0; i < 160; i++) {
      const p = P(rnd() * GRID, rnd() * GRID), r = 30 + rnd() * 70;
      ctx.fillStyle = rnd() < 0.5 ? `rgba(40,100,60,${0.06 + rnd() * 0.08})` : `rgba(210,240,150,${0.06 + rnd() * 0.08})`;
      ctx.beginPath(); ctx.ellipse(p[0], p[1], r, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    }
    // brins d'herbe éclairés
    for (let i = 0; i < 6500; i++) {
      const p = P(rnd() * GRID, rnd() * GRID), hl = rnd();
      ctx.strokeStyle = hl < 0.4 ? 'rgba(50,115,60,.5)' : hl < 0.8 ? 'rgba(150,215,120,.5)' : 'rgba(230,250,170,.55)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + (rnd() - 0.5) * 3, p[1] - 3 - rnd() * 4); ctx.stroke();
    }
    // massifs de fleurs
    for (let i = 0; i < 26; i++) {
      const c = P(rnd() * GRID, rnd() * GRID), col = ['#fff6d0', '#ffd35a', '#ff9ac0', '#c8b0ff', '#ff7a6a'][Math.floor(rnd() * 5)];
      for (let j = 0; j < 14; j++) { const x = c[0] + (rnd() - 0.5) * 30, y = c[1] + (rnd() - 0.5) * 12; circ(x, y + 1, 1.8, 'rgba(30,70,40,.4)', null); circ(x, y, 1.7, col, null); }
    }
    // cailloux et touffes de trèfle
    for (let i = 0; i < 90; i++) { const p = P(rnd() * GRID, rnd() * GRID), r = 1.5 + rnd() * 2.5; ctx.fillStyle = 'rgba(40,30,40,.25)'; ctx.beginPath(); ctx.ellipse(p[0] + 1, p[1] + 1, r, r * 0.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = rnd() < 0.5 ? '#c8c0c8' : '#a8a0b0'; ctx.beginPath(); ctx.ellipse(p[0], p[1], r, r * 0.6, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  });
  ISLAND_IMG = cnv;
}
function ctxSwap(c2, fn) { const old = ctx; ctx = c2; try { fn(); } finally { ctx = old; } }

/* ---------------- Sol : place du Cœur et chemins ---------------- */
function drawGround(list, t) {
  const core = list.find(b => b.type === 'coeur' && !b.dead);
  if (!core) return;
  const cx = core.x + 1.5, cy = core.y + 1.5, c = P(cx, cy);
  // chemins de terre battue vers chaque bâtiment
  const paths = [];
  for (const b of list) {
    if (b === core || b.type === 'mur') continue;
    const s = BUILD[b.type].size, fx = b.x + s / 2, fy = b.y + s + 0.3;
    paths.push([P(fx, fy), P(fx, cy + 1.2 * Math.sign(fy - cy) || cy), P(cx, cy + 1.2 * Math.sign(fy - cy) || cy)]);
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [w, col] of [[22, 'rgba(110,90,60,.28)'], [16, 'rgba(196,166,120,.75)'], [9, 'rgba(222,198,150,.6)']]) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
    for (const p of paths) { ctx.moveTo(p[0][0], p[0][1]); ctx.lineTo(p[1][0], p[1][1]); ctx.lineTo(p[2][0], p[2][1]); }
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  // place pavée
  const r = (2.6 + coreLvl() * 0.1) * TW / 2 * 1.42;
  ctx.save(); ctx.translate(c[0], c[1]); ctx.scale(1, 0.5);
  ctx.beginPath(); ctx.arc(0, 0, r + 8, 0, Math.PI * 2); ctx.fillStyle = 'rgba(90,70,60,.35)'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = (() => { const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 10, 0, 0, r); g.addColorStop(0, '#e2d8cc'); g.addColorStop(1, '#b4a698'); return g; })(); ctx.fill();
  ctx.strokeStyle = 'rgba(100,80,70,.3)'; ctx.lineWidth = 1.5;
  for (let k = 1; k <= 4; k++) { ctx.beginPath(); ctx.arc(0, 0, r * k / 4.4, 0, Math.PI * 2); ctx.stroke(); }
  for (let k = 1; k <= 4; k++) { const n = 6 + k * 6; for (let i = 0; i < n; i++) { const a = (i + (k % 2) * 0.5) / n * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * (k - 1) / 4.4, Math.sin(a) * r * (k - 1) / 4.4); ctx.lineTo(Math.cos(a) * r * k / 4.4, Math.sin(a) * r * k / 4.4); ctx.stroke(); } }
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(80,60,50,.55)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
  // halos chauds au pied des bâtiments (lumière des fenêtres)
  if (lit()) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const b of list) { if (b.type === 'mur' || b.dead || b.lvl === 0) continue; const s = BUILD[b.type].size, p = P(b.x + s * 0.4, b.y + s + 0.1); ctx.save(); ctx.translate(p[0], p[1]); ctx.scale(1, 0.5); glow(0, 0, 40 * s, '255,150,60', 0.1); ctx.restore(); }
    ctx.restore();
  }
}

/* ---------------- Décor : arbres, rochers, cristaux ---------------- */
const PROPS = (() => {
  const rnd = seeded(42), out = [];
  for (let i = 0; i < 70; i++) {
    const edge = rnd() < 0.6;
    let x, y;
    if (edge) { const side = Math.floor(rnd() * 4), k = rnd() * GRID; [x, y] = [[k, 0.4], [GRID - 0.6, k], [k, GRID - 0.6], [0.4, k]][side]; }
    else { x = rnd() * GRID; y = rnd() * GRID; }
    out.push({ x, y, type: ['tree', 'tree', 'pine', 'pine', 'bush', 'rock', 'crystal', 'stump'][Math.floor(rnd() * 8)], s: 0.85 + rnd() * 0.5, ph: rnd() * 6 });
  }
  return out;
})();
// boule de feuillage éclairée en haut à gauche
function blob(x, y, r, col) {
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r * 1.05);
  g.addColorStop(0, shade(col, 1.45)); g.addColorStop(0.55, col); g.addColorStop(1, shade(col, 0.62));
  circ(x, y, r, g, 'rgba(20,50,30,.45)', 1);
}
function drawProp(p, t) {
  const [x, y] = P(p.x, p.y), s = p.s;
  ctx.save(); ctx.translate(x + 6 * s, y); ctx.scale(1, 0.45);
  const sg = ctx.createRadialGradient(0, 0, 2, 0, 0, 16 * s); sg.addColorStop(0, 'rgba(20,10,40,.35)'); sg.addColorStop(1, 'rgba(20,10,40,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, 16 * s, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  if (p.type === 'tree') {
    poly([[x - 3 * s, y], [x + 3 * s, y], [x + 2 * s, y - 18 * s], [x - 2 * s, y - 18 * s]], grad(x - 3, 0, x + 3, 0, ['#8a6040', '#5a3a24']));
    line([x, y - 14 * s], [x - 6 * s, y - 20 * s], '#6e4a30', 1.5 * s);
    const sw = Math.sin(t * 1.2 + p.ph) * 1.2;
    for (const [dx, dy, r, c] of [[-8, -22, 10, '#3f8a4a'], [8, -23, 10, '#3a7a44'], [0, -18, 9, '#3a7a44'], [-3, -31, 12, '#4fa25a'], [6, -34, 8, '#5aae60']]) blob(x + dx * s + sw * (dy < -25 ? 1 : 0.5), y + dy * s, r * s, c);
    if (p.ph > 4) for (const [dx, dy] of [[-6, -26], [4, -30], [8, -20]]) circ(x + dx * s, y + dy * s, 1.6, '#ff6b5a', null);
  } else if (p.type === 'pine') {
    poly([[x - 2 * s, y], [x + 2 * s, y], [x + 2 * s, y - 8 * s], [x - 2 * s, y - 8 * s]], '#6e4a30');
    for (let i = 0; i < 4; i++) {
      const w = (15 - i * 3) * s, yb = y - (6 + i * 8) * s, yt = y - (22 + i * 8) * s;
      poly([[x - w, yb], [x, yb + 3 * s], [x + w, yb], [x, yt]], grad(x - w, 0, x + w, 0, ['#5aa060', '#3a7a48', '#244a30']), 'rgba(20,50,30,.5)', 1);
      line([x - w * 0.8, yb - 1], [x, yt + 4], 'rgba(200,255,180,.25)', 1.2);
    }
  } else if (p.type === 'bush') {
    blob(x - 6 * s, y - 5 * s, 7 * s, '#4f9a55'); blob(x + 6 * s, y - 5 * s, 7 * s, '#3f8a48'); blob(x, y - 10 * s, 8 * s, '#5fb066');
    circ(x - 2 * s, y - 12 * s, 1.8, '#ff7a9a', null); circ(x + 4 * s, y - 8 * s, 1.8, '#ffd35a', null); circ(x - 6 * s, y - 7 * s, 1.6, '#fff', null);
  } else if (p.type === 'rock') {
    poly([[x - 11 * s, y], [x - 8 * s, y - 9 * s], [x + 1, y - 12 * s], [x + 10 * s, y - 6 * s], [x + 11 * s, y]], grad(x - 10, y - 12, x + 10, y, ['#d4ccd8', '#9a92a8', '#5e5870']), 'rgba(30,25,40,.55)', 1);
    poly([[x - 8 * s, y - 9 * s], [x + 1, y - 12 * s], [x - 1, y - 5 * s]], 'rgba(255,255,255,.25)', null);
    ctx.fillStyle = 'rgba(110,170,90,.7)'; ctx.beginPath(); ctx.ellipse(x - 3 * s, y - 10 * s, 5 * s, 2 * s, -0.2, 0, Math.PI * 2); ctx.fill();
  } else if (p.type === 'stump') {
    poly([[x - 6 * s, y], [x - 5 * s, y - 7 * s], [x + 5 * s, y - 7 * s], [x + 6 * s, y]], grad(x - 6, 0, x + 6, 0, ['#9a7050', '#5a3a24']));
    ctx.beginPath(); ctx.ellipse(x, y - 7 * s, 5 * s, 2.2 * s, 0, 0, Math.PI * 2); ctx.fillStyle = '#d8b080'; ctx.fill(); ctx.strokeStyle = 'rgba(90,60,30,.7)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y - 7 * s, 2.5 * s, 1 * s, 0, 0, Math.PI * 2); ctx.stroke();
    circ(x + 7 * s, y - 2 * s, 2.2 * s, '#e05a4a', null); circ(x + 6.4 * s, y - 2.6 * s, 0.6 * s, '#fff', null);
  } else {
    glow(x, y - 8, 22, '110,255,150', 0.32 + Math.sin(t * 2 + p.ph) * 0.1);
    gem(x - 5, y, 13 * s, 3.8 * s, '#eaffef', '#5af08a', '#1f8a4c'); gem(x + 4, y + 1, 18 * s, 4.4 * s, '#eaffef', '#5af08a', '#1f8a4c'); gem(x, y + 3, 9 * s, 3 * s, '#eaffef', '#5af08a', '#1f8a4c');
  }
}
const ROOF_LVL = ['#b0503a', '#8a4a9a', '#3a6aa8', '#2f8a5a', '#c98a2a', '#9a2a4a'];
/* ---------- petits éléments d'architecture ---------- */
function planks(A, B, h, n = 6, col = 'rgba(60,35,20,.25)') { for (let i = 1; i < n; i++) line(fp(A, B, 0, h * i / n), fp(A, B, 1, h * i / n), col); }
function vplanks(A, B, h0, h, n = 8, col = 'rgba(60,35,20,.25)') { for (let i = 1; i < n; i++) line(fp(A, B, i / n, h0), fp(A, B, i / n, h), col); }
// colombages : poteaux d'angle, sablière et croix de Saint-André
function timber(A, B, h0, h, col = '#5e3c24', cross = true) {
  for (const u of [0.015, 0.985]) fquad(A, B, u - 0.022, u + 0.022, h0, h, col, null);
  fquad(A, B, 0, 1, h - 2.6, h, col, null); fquad(A, B, 0, 1, h0, h0 + 2.2, col, null);
  if (cross) { line(fp(A, B, 0.04, h0 + 2), fp(A, B, 0.3, h - 2), col, 2); line(fp(A, B, 0.3, h0 + 2), fp(A, B, 0.04, h - 2), col, 2); }
}
function door(A, B, u, w, h, col = '#7a4a2a', lit = false) {
  fquad(A, B, u - 0.03, u + w + 0.03, 0, h + 2.5, '#3e2818', null);
  fquad(A, B, u, u + w, 0, h, lit ? grad(0, fp(A, B, u, h)[1], 0, fp(A, B, u, 0)[1], ['#ffe2a0', '#ff9a3a']) : grad(0, fp(A, B, u, h)[1], 0, fp(A, B, u, 0)[1], [shade(col, 1.15), shade(col, 0.8)]), null);
  if (!lit) { vplanks(A, B, 0, h, 3, 'rgba(30,15,5,.35)'); const k = fp(A, B, u + w * 0.78, h * 0.45); circ(k[0], k[1], 1.2, '#e8c070', null); }
  else { const c = fp(A, B, u + w / 2, h / 2); glow(c[0], c[1], 30, '255,160,60', 0.35); }
}
function lantern(px, py, h = 22, t = 0) {
  line([px, py], [px, py - h], '#3e2a1e', 2.2); line([px, py - h], [px + 6, py - h], '#3e2a1e', 1.8);
  const l = [px + 6, py - h + 5];
  glow(l[0], l[1], 22, '255,180,80', 0.45 + Math.sin(t * 3 + px) * 0.05);
  poly([[l[0] - 2.5, l[1] - 3.5], [l[0] + 2.5, l[1] - 3.5], [l[0] + 2, l[1] + 3], [l[0] - 2, l[1] + 3]], '#ffd27a', '#3e2a1e', 1);
}
function barrel(px, py, s = 1, col = '#8a5a34') {
  ctx.fillStyle = 'rgba(20,10,30,.25)'; ctx.beginPath(); ctx.ellipse(px + 2, py, 7 * s, 3 * s, 0, 0, Math.PI * 2); ctx.fill();
  poly([[px - 5 * s, py], [px - 6 * s, py - 6 * s], [px - 5 * s, py - 12 * s], [px + 5 * s, py - 12 * s], [px + 6 * s, py - 6 * s], [px + 5 * s, py]], grad(px - 6 * s, 0, px + 6 * s, 0, [shade(col, 1.25), col, shade(col, 0.6)]));
  for (const k of [3, 9]) line([px - 5.6 * s, py - k * s], [px + 5.6 * s, py - k * s], '#4a4a52', 1.4);
  ctx.beginPath(); ctx.ellipse(px, py - 12 * s, 5 * s, 2 * s, 0, 0, Math.PI * 2); ctx.fillStyle = shade(col, 1.1); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1; ctx.stroke();
}
function crate(gx, gy, z, s = 0.28, col = '#b08050') {
  const pr = prism(gx, gy, s, s, s * 34, z, col);
  for (const [A, B] of [[pr.W, pr.S], [pr.S, pr.E]]) { line(fp(A, B, 0.1, 1), fp(A, B, 0.9, pr.h - 1), 'rgba(60,35,20,.45)', 1.3); }
}
function flag(px, py, h, col, t, ph = 0) {
  line([px, py], [px, py - h], '#4a3a30', 2);
  circ(px, py - h, 2, '#e8c070', null);
  const w = Math.sin(t * 3 + ph);
  ctx.beginPath(); ctx.moveTo(px, py - h + 3);
  ctx.quadraticCurveTo(px + 10, py - h + 1 + w * 2, px + 20, py - h + 4 + w * 3);
  ctx.lineTo(px + 18, py - h + 12 + w * 3); ctx.lineTo(px + 20, py - h + 19 + w * 3);
  ctx.quadraticCurveTo(px + 10, py - h + 16 + w * 2, px, py - h + 18); ctx.closePath();
  ctx.fillStyle = grad(px, 0, px + 20, 0, [shade(col, 1.2), col, shade(col, 0.75)]); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1; ctx.stroke();
  gem(px + 9, py - h + 14 + w * 2, 8, 2.6, '#f0fff4', '#5af08a', '#1f8a4c');
}
// arcades lumineuses sur le devant d'un cylindre
function cylWins(gx, gy, r, z, v, h, n, rgb, a0 = 0.35, a1 = Math.PI - 0.35) {
  const c = P(gx, gy, z);
  for (let i = 0; i < n; i++) {
    const a = a0 + (a1 - a0) * (n === 1 ? 0.5 : i / (n - 1)), px = c[0] + Math.cos(a) * r * 0.97, py = c[1] + Math.sin(a) * r * 0.485 - v, w = 5 * Math.sin(a) + 1;
    glow(px, py - h / 2, h * 1.4, rgb, 0.35);
    ctx.beginPath(); ctx.moveTo(px - w, py); ctx.lineTo(px - w, py - h + w); ctx.quadraticCurveTo(px, py - h - w * 0.6, px + w, py - h + w); ctx.lineTo(px + w, py); ctx.closePath();
    ctx.fillStyle = `rgb(${rgb})`; ctx.fill(); ctx.strokeStyle = 'rgba(40,30,40,.7)'; ctx.lineWidth = 1.2; ctx.stroke();
  }
}
function cylBand(gx, gy, r, z, h, col) { cyl(gx, gy, r, h, z, col, { noTop: true }); const c = P(gx, gy, z + h); ctx.strokeStyle = 'rgba(255,230,180,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(c[0], c[1], r, r / 2, 0, 0.15, Math.PI - 0.15); ctx.stroke(); }
function cylStones(gx, gy, r, z, h, rows = 3) {
  const c = P(gx, gy, z);
  ctx.strokeStyle = 'rgba(40,30,50,.25)'; ctx.lineWidth = 1;
  for (let i = 1; i <= rows; i++) { ctx.beginPath(); ctx.ellipse(c[0], c[1] - h * i / (rows + 1), r, r / 2, 0, 0.05, Math.PI - 0.05); ctx.stroke(); }
  for (let i = 0; i <= rows; i++) for (let j = 0; j < 7; j++) {
    const a = 0.25 + (Math.PI - 0.5) * (j + (i % 2) * 0.5) / 7; if (a > Math.PI - 0.2) continue;
    const px = c[0] + Math.cos(a) * r, py = c[1] + Math.sin(a) * r / 2;
    ctx.beginPath(); ctx.moveTo(px, py - h * i / (rows + 1)); ctx.lineTo(px, py - h * (i + 1) / (rows + 1)); ctx.stroke();
  }
}
// une maison : murs + soubassement de pierre ; renvoie le prisme
function walls(x, y, w, d, h, z, col, base = 6) { const pr = prism(x, y, w, d, h, z, col); stoneBase(pr, base); return pr; }

/* ---------------- Bâtiments ---------------- */
function drawBuildingArt(b, t, alpha = 1) {
  const d = BUILD[b.type], s = d.size, x = b.x, y = b.y, L = tierOf(Math.max(1, b.lvl)), on = lit();
  ctx.globalAlpha = alpha;
  if (b.type === 'mur') {
    const col = ['#a8a0b0', '#b4a08a', '#8a9ab8', '#7a8a7a', '#6a6a8a', '#d0bc78'][L - 1];
    const h = 14 + L * 2;
    shadowFoot(x, y, 1, h);
    const pr = prism(x + 0.08, y + 0.08, 0.84, 0.84, h, 0, col);
    stones(pr.W, pr.S, h, 2); stones(pr.S, pr.E, h, 2);
    for (const [a, c] of [[0.08, 0.08], [0.6, 0.08], [0.08, 0.6], [0.6, 0.6]]) prism(x + a, y + c, 0.32, 0.32, 5, h, shade(col, 1.05));
    if (L >= 4) { const tp = P(x + 0.5, y + 0.5, h + 5); circ(tp[0], tp[1], 2, '#5af08a', null); }
    ctx.globalAlpha = 1; return h + 8;
  }
  shadowFoot(x, y, s, 50);
  plinth(x, y, s);
  const z = 4;
  let top = 40;
  switch (b.type) {
    case 'coeur': {
      const cx = x + 1.5, cy = y + 1.5;
      // grand socle en gradins
      cyl(cx, cy, 86, 8, z, '#8a8296', { top: grad(0, P(cx, cy)[1] - 60, 0, P(cx, cy)[1] + 40, ['#d8cfc4', '#a89c90']) });
      cylStones(cx, cy, 86, z, 8, 1);
      cyl(cx, cy, 68, 8, z + 8, '#77708a', { top: '#b8aea2' });
      // marches vers l'avant
      for (let i = 0; i < 3; i++) { const p = P(cx + 1.0 + i * 0.12, cy + 1.0 + i * 0.12, z + 12 - i * 4); poly([[p[0] - 20, p[1]], [p[0], p[1] + 8], [p[0] + 20, p[1]], [p[0], p[1] - 8]], '#c8bcb0', OUT, 1); }
      // tour du foyer
      const H1 = 46 + L * 3;
      cyl(cx, cy, 52, H1, z + 16, '#6e687e', { noTop: true });
      cylStones(cx, cy, 52, z + 16, H1, 3);
      cylBand(cx, cy, 53.5, z + 16, 5, '#b8743a');
      cylBand(cx, cy, 53.5, z + 16 + H1 - 9, 5, '#b8743a');
      const pulse = 0.75 + Math.sin(t * 2) * 0.15;
      cylWins(cx, cy, 52, z + 16, 9, 18, 5, on ? '170,255,190' : '90,120,100');
      // tuyaux de cuivre qui descendent au socle
      for (const sd of [-1, 1]) {
        const a = P(cx, cy, z + 16 + H1 - 6), px = a[0] + sd * 50, py = a[1] + 14;
        ctx.lineCap = 'round'; ctx.strokeStyle = '#5a3418'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + sd * 26, py + 10, px + sd * 26, py + H1 + 10); ctx.stroke();
        ctx.strokeStyle = '#d08a48'; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = 'rgba(255,230,180,.6)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.lineCap = 'butt';
      }
      // vasque de cuivre
      const bw = P(cx, cy, z + 16 + H1);
      ctx.beginPath(); ctx.ellipse(bw[0], bw[1], 54, 20, 0, 0, Math.PI); ctx.lineTo(bw[0] - 52, bw[1] - 10); ctx.ellipse(bw[0], bw[1] - 10, 52, 19, 0, Math.PI, 0, true); ctx.closePath();
      ctx.fillStyle = grad(bw[0] - 54, 0, bw[0] + 54, 0, ['#f0b070', '#c07838', '#7a4420']); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(bw[0], bw[1] - 10, 54, 20, 0, 0, Math.PI * 2); ctx.fillStyle = grad(0, bw[1] - 32, 0, bw[1] + 12, ['#ffe8a0', '#c88a48']); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(bw[0], bw[1] - 10, 45, 15, 0, 0, Math.PI * 2);
      const ig = ctx.createRadialGradient(bw[0], bw[1] - 10, 4, bw[0], bw[1] - 10, 45); ig.addColorStop(0, on ? '#f0fff4' : '#a0c0a8'); ig.addColorStop(0.4, on ? '#7af0a0' : '#4a7a5a'); ig.addColorStop(1, '#1f5a3a');
      ctx.fillStyle = ig; ctx.fill();
      // griffes qui tiennent le cristal
      for (const a of [Math.PI * 0.15, Math.PI * 0.85, Math.PI * 1.3, Math.PI * 1.7]) {
        const px = bw[0] + Math.cos(a) * 42, py = bw[1] - 10 + Math.sin(a) * 14;
        ctx.strokeStyle = '#7a4420'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px * 0.6 + bw[0] * 0.4, py - 40, bw[0] + Math.cos(a) * 14, bw[1] - 62); ctx.stroke();
        ctx.strokeStyle = '#d89050'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.lineCap = 'butt';
      }
      // le cristal de Lumérite
      const bob = Math.sin(t * 2) * 3, gc = [bw[0], bw[1] - 18 + bob], GH = 74 + L * 8;
      glow(gc[0], gc[1] - GH * 0.45, 110 + L * 8, '120,255,160', 0.42 * pulse);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = grad(0, gc[1] - GH * 2.2, 0, gc[1], ['rgba(120,255,160,0)', `rgba(120,255,160,${0.16 * pulse})`]);
      ctx.beginPath(); ctx.moveTo(gc[0] - 14, gc[1]); ctx.lineTo(gc[0] - 40, gc[1] - GH * 2.2); ctx.lineTo(gc[0] + 40, gc[1] - GH * 2.2); ctx.lineTo(gc[0] + 14, gc[1]); ctx.fill();
      ctx.restore();
      gem(gc[0] - 26, gc[1] + 2, 30, 9, '#d8ffe4', '#4fe080', '#1a7a42');
      gem(gc[0] + 25, gc[1] + 4, 36, 10, '#d8ffe4', '#4fe080', '#1a7a42');
      gem(gc[0], gc[1], GH, 20, '#f6fff8', '#5af08a', '#1f8a4c');
      ctx.strokeStyle = 'rgba(200,255,220,.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(gc[0], gc[1] - GH * 0.42, 46, 13, 0, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 4; i++) { const a = t * 1.5 + i * Math.PI / 2; circ(gc[0] + Math.cos(a) * 46, gc[1] - GH * 0.42 + Math.sin(a) * 13, 3, '#eaffef', null); }
      for (let i = 0; i < 8; i++) { const k = (t * 0.35 + i / 8) % 1; circ(gc[0] + Math.sin(i * 7 + t) * 30, gc[1] - k * GH * 1.6, 2, `rgba(200,255,210,${1 - k})`, null); }
      // bannières
      for (const [px, py] of [[x + 0.35, y + 2.65], [x + 2.65, y + 0.35]]) { const p = P(px, py, z); flag(p[0], p[1], 58, '#6a3fb0', t, px); }
      for (const [px, py] of [[x + 0.3, y + 1.5], [x + 1.5, y + 2.75], [x + 2.75, y + 1.5]]) { const p = P(px, py, z); lantern(p[0], p[1], 20, t); }
      top = 16 + H1 + GH + 14; break;
    }
    case 'mine': {
      // treuil en bois
      const base = P(x + 1.45, y + 0.6, z), H = 74;
      ctx.lineCap = 'round';
      for (const [dx, col] of [[-16, '#6e4a30'], [16, '#5a3a26']]) { line([base[0] + dx, base[1]], [base[0] + dx * 0.2, base[1] - H], col, 4); }
      ctx.lineWidth = 2; ctx.strokeStyle = '#5a3a26';
      for (let i = 1; i < 6; i++) { const k = i / 6, k2 = (i + 1) / 6; ctx.beginPath(); ctx.moveTo(base[0] - 16 + 12.8 * k, base[1] - H * k); ctx.lineTo(base[0] + 16 - 12.8 * k2, base[1] - H * k2); ctx.stroke(); line([base[0] - 16 + 12.8 * k, base[1] - H * k], [base[0] + 16 - 12.8 * k, base[1] - H * k], '#6e4a30', 2); }
      ctx.lineCap = 'butt';
      const tt = [base[0], base[1] - H];
      ctx.save(); ctx.translate(tt[0], tt[1]); ctx.rotate(b.w ? t * 2 : 0);
      circ(0, 0, 13, null, '#3a2a20', 3.5); for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); line([0, 0], [0, 13], '#3a2a20', 2); }
      ctx.restore(); circ(tt[0], tt[1], 3.5, '#d9a060');
      // cabane du treuil
      const sh = walls(x + 0.15, y + 0.95, 1.2, 0.9, 24, z, '#b07a4c');
      planks(sh.W, sh.S, 24, 6); planks(sh.S, sh.E, 24, 6);
      timber(sh.W, sh.S, 6, 24, '#5e3c24', false); timber(sh.S, sh.E, 6, 24, '#5e3c24', false);
      door(sh.W, sh.S, 0.15, 0.28, 15); win(sh.W, sh.S, 0.62, 11, 0.24, 8, on); win(sh.S, sh.E, 0.35, 11, 0.3, 8, on);
      roof(x + 0.15, y + 0.95, 1.2, 0.9, z + 24, 16, '#6e4a3a', 'x', '#8a6040');
      line(tt, P(x + 0.75, y + 1.4, z + 40), '#2a2020', 1.2);
      // rails, wagonnet et tas de minerai
      line(P(x + 1.3, y + 1.92, z), P(x + 1.95, y + 1.92, z), '#5a5a64', 1.6); line(P(x + 1.3, y + 1.78, z), P(x + 1.95, y + 1.78, z), '#5a5a64', 1.6);
      const cart = prism(x + 1.42, y + 1.62, 0.42, 0.34, 9, z + 1, '#5d6270');
      const cp = cart.u(cart.W);
      for (const [dx, dy, r] of [[8, -3, 5], [15, -5, 6], [21, -2, 4]]) circ(cp[0] + dx, cp[1] + dy, r, grad(0, cp[1] - 10, 0, cp[1], ['#ffd09a', '#e8873a', '#9a4a1a']));
      const pile = P(x + 1.75, y + 0.35, z);
      for (const [dx, dy, r] of [[-6, -3, 6], [3, -5, 7], [9, -1, 5], [0, 1, 5]]) circ(pile[0] + dx, pile[1] + dy, r, grad(0, pile[1] - 12, 0, pile[1], ['#ffc27a', '#d0702a', '#8a4018']));
      const lp = P(x + 0.15, y + 1.95, z); lantern(lp[0], lp[1], 20, t);
      top = H + 12; break;
    }
    case 'extracteur': {
      const cx = x + 0.95, cy = y + 1.05;
      cyl(cx, cy, 36, 20, z, '#6e7c98');
      cylBand(cx, cy, 37, z + 3, 3, '#b8743a'); cylBand(cx, cy, 37, z + 15, 3, '#b8743a');
      for (let i = 0; i < 9; i++) { const a = 0.3 + i * 0.3, c = P(cx, cy, z); circ(c[0] + Math.cos(a) * 35, c[1] + Math.sin(a) * 17 - 10, 1.2, '#c8d0e0', null); }
      const c = P(cx, cy, z + 20), sw = Math.sin(t * 3);
      glow(c[0], c[1] - 20, 56, '120,255,160', 0.38 + sw * 0.1);
      // tourbillon de Lumérite sous le dôme
      ctx.save(); ctx.beginPath(); ctx.ellipse(c[0], c[1], 30, 26, 0, Math.PI, 0); ctx.ellipse(c[0], c[1], 30, 15, 0, 0, Math.PI); ctx.clip();
      for (let i = 0; i < 3; i++) { ctx.strokeStyle = `rgba(160,255,200,${0.6 - i * 0.15})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(c[0], c[1] - 8 - i * 5, 22 - i * 5, 6 - i, t * 2 + i, 0, Math.PI * 1.4); ctx.stroke(); }
      ctx.restore();
      dome(c[0], c[1], 30, '#8affc0', 0.5);
      ctx.strokeStyle = 'rgba(80,90,110,.8)'; ctx.lineWidth = 1.5; for (const k of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.ellipse(c[0], c[1], 30 * Math.abs(Math.cos(k)) * (1 - Math.abs(k) * 0.6), 26, 0, Math.PI, 0); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(c[0] - 10, c[1] - 12, 12, Math.PI * 1.1, Math.PI * 1.55); ctx.stroke();
      circ(c[0], c[1] - 27, 3, '#d89050');
      // condenseur et cheminée
      const ch = cyl(x + 1.72, y + 0.42, 9, 44, z, '#56627c');
      cylBand(x + 1.72, y + 0.42, 9.5, z + 30, 3, '#b8743a');
      smoke(ch[0], ch[1], t, 0.6, '210,255,225');
      const tk = cyl(x + 1.65, y + 1.62, 12, 18, z, '#6e7c98'); line([tk[0] - 12, tk[1] + 4], P(cx, cy, z + 12), '#4a5468', 4);
      for (let i = 0; i < 3; i++) { const a = t + i * 2.1; gem(c[0] + Math.cos(a) * 22, c[1] - 44 + Math.sin(a * 2) * 4, 13, 4, '#f0fff4', '#5af08a', '#1f8a4c'); }
      top = 70; break;
    }
    case 'serre': {
      const bx = x + 0.15, by = y + 0.2, bw = 1.7, bd = 1.6, H = 20;
      prism(bx, by, bw, bd, 4, z, '#7a5a3a', { top: '#5a3e26' });
      // rangs de cultures
      for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) {
        const p = P(bx + 0.25 + i * 0.4, by + 0.3 + r * 0.5, z + 4);
        circ(p[0], p[1] - 5, 6.5, i % 2 ? '#4fa04a' : '#5fb85a'); circ(p[0] - 2, p[1] - 8, 2.5, '#8fd87a', null);
        circ(p[0] + 2, p[1] - 6, 1.8, ['#ff6b5a', '#ffd34d', '#ff9a4a'][(i + r) % 3], null);
      }
      const g = prism(bx, by, bw, bd, H, z + 4, '#d8fff0', { left: 'rgba(210,255,240,.2)', right: 'rgba(170,225,210,.3)', noTop: true });
      for (let i = 0; i <= 4; i++) { line(fp(g.W, g.S, i / 4, 0), fp(g.W, g.S, i / 4, H), '#e8f4ee', 1.6); line(fp(g.S, g.E, i / 4, 0), fp(g.S, g.E, i / 4, H), '#c8dcd4', 1.6); }
      line(fp(g.W, g.S, 0, H / 2), fp(g.W, g.S, 1, H / 2), 'rgba(240,255,250,.6)', 1); line(fp(g.S, g.E, 0, H / 2), fp(g.S, g.E, 1, H / 2), 'rgba(240,255,250,.5)', 1);
      ctx.globalAlpha = alpha * 0.6; roof(bx, by, bw, bd, z + 4 + H, 18, '#c8f0e0', 'x', 'rgba(200,250,230,.4)', 0.02); ctx.globalAlpha = alpha;
      const r1 = P(bx, by + bd / 2, z + 4 + H + 18), r2 = P(bx + bw, by + bd / 2, z + 4 + H + 18), e = P(bx, by + bd, z + 4 + H), c = P(bx + bw, by + bd, z + 4 + H);
      for (let i = 0; i <= 5; i++) line(lerp2(r1, r2, i / 5), lerp2(e, c, i / 5), '#e8f4ee', 1.4);
      line(r1, r2, '#e8f4ee', 2.5);
      ctx.save(); ctx.globalAlpha = alpha * 0.5; line(fp(g.W, g.S, 0.1, H - 4), fp(g.W, g.S, 0.35, 4), '#fff', 3); ctx.restore();
      const br = P(x + 1.85, y + 1.88, z); barrel(br[0], br[1], 0.9, '#5a7a9a');
      top = 50; break;
    }
    case 'coffre': {
      const p = walls(x + 0.25, y + 0.25, 1.5, 1.5, 24, z, '#c4b294', 7);
      stones(p.W, p.S, 24, 4, 'rgba(80,60,40,.2)'); stones(p.S, p.E, 24, 4, 'rgba(80,60,40,.2)');
      // porte de coffre ronde
      const dc = fp(p.W, p.S, 0.5, 11);
      circ(dc[0], dc[1], 10, grad(dc[0] - 10, dc[1] - 10, dc[0] + 10, dc[1] + 10, ['#d8dce4', '#8a90a0', '#4a5060']));
      circ(dc[0], dc[1], 6.5, null, '#3a3e4a', 1.5);
      for (let i = 0; i < 6; i++) { const a = t * 0.2 + i * Math.PI / 3; line([dc[0], dc[1]], [dc[0] + Math.cos(a) * 6, dc[1] + Math.sin(a) * 6], '#3a3e4a', 1.5); }
      circ(dc[0], dc[1], 2, '#e8c070', null);
      win(p.S, p.E, 0.3, 12, 0.14, 7, on); win(p.S, p.E, 0.62, 12, 0.14, 7, on);
      prism(x + 0.2, y + 0.2, 1.6, 1.6, 4, z + 24, '#a89878');
      const c = P(x + 1, y + 1, z + 28); dome(c[0], c[1], 26, '#d08440');
      ctx.strokeStyle = 'rgba(90,40,10,.4)'; ctx.lineWidth = 1.2; for (const k of [-0.55, 0, 0.55]) { ctx.beginPath(); ctx.ellipse(c[0] + k * 10, c[1] - 6, 26 * (1 - Math.abs(k)), 22, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); }
      cone(c[0], c[1] - 21, 4, 12, '#ffd060'); circ(c[0], c[1] - 34, 3, '#ffe08a');
      for (const [dx, dy] of [[-34, 18], [-28, 21], [-31, 15], [-25, 16], [-30, 12]]) { ctx.fillStyle = '#ffd34d'; ctx.strokeStyle = 'rgba(120,70,10,.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(c[0] + dx, c[1] + dy + 22, 5, 2.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      const lp = P(x + 1.9, y + 0.25, z); lantern(lp[0], lp[1], 22, t);
      top = 70; break;
    }
    case 'reservoir': {
      const lv = Math.min(1, S.res.ether / capOf('ether'));
      for (const [gx, gy, h, r] of [[0.65, 0.7, 40, 17], [1.4, 1.35, 32, 16]]) {
        const c = P(x + gx, y + gy, z); cyl(x + gx, y + gy, r, h, z, '#5d7f9f');
        cylBand(x + gx, y + gy, r + 1, z + 4, 3, '#b8743a'); cylBand(x + gx, y + gy, r + 1, z + h - 7, 3, '#b8743a');
        ctx.fillStyle = '#1e2a3a'; ctx.fillRect(c[0] - 3.5, c[1] - h + 6, 7, h - 10);
        ctx.fillStyle = '#3ee89a'; ctx.shadowColor = '#3ee89a'; ctx.shadowBlur = 8; ctx.fillRect(c[0] - 3.5, c[1] - 4 - (h - 10) * lv, 7, (h - 10) * lv); ctx.shadowBlur = 0;
        // échelle
        line([c[0] + r * 0.6, c[1] + 2], [c[0] + r * 0.6, c[1] - h + 2], '#3a4a5a', 1.2); line([c[0] + r * 0.6 + 4, c[1] + 2], [c[0] + r * 0.6 + 4, c[1] - h + 2], '#3a4a5a', 1.2);
        for (let i = 4; i < h; i += 5) line([c[0] + r * 0.6, c[1] - i], [c[0] + r * 0.6 + 4, c[1] - i], '#3a4a5a', 1);
        const tp = P(x + gx, y + gy, z + h); dome(tp[0], tp[1] + 2, r * 0.7, '#7a9ab8');
      }
      const a = P(x + 0.65, y + 0.7, z + 18), b2 = P(x + 1.4, y + 1.35, z + 14); line(a, b2, '#3a4a5a', 5); line(a, b2, '#6a8aa8', 2);
      const g = P(x + 1.75, y + 0.4, z); barrel(g[0], g[1], 0.8, '#4a8aa8');
      top = 54; break;
    }
    case 'grenier': {
      const p = walls(x + 0.25, y + 0.3, 1.5, 1.35, 28, z, '#c89a62', 6);
      vplanks(p.W, p.S, 6, 28, 10); vplanks(p.S, p.E, 6, 28, 9);
      timber(p.W, p.S, 6, 28, '#7a4a2a', false);
      fquad(p.W, p.S, 0.3, 0.7, 0, 17, '#8a4a2a'); line(fp(p.W, p.S, 0.3, 0), fp(p.W, p.S, 0.7, 17), '#e8c080', 1.8); line(fp(p.W, p.S, 0.7, 0), fp(p.W, p.S, 0.3, 17), '#e8c080', 1.8);
      fquad(p.W, p.S, 0.3, 0.7, 0, 17, null, '#5e3c24');
      roof(x + 0.25, y + 0.3, 1.5, 1.35, z + 28, 20, '#a8452f', 'y', '#d0a26a');
      // trappe du fenil avec poulie
      const hl = P(x + 0.25, y + 0.98, z + 38); poly([[hl[0] - 6, hl[1] + 3], [hl[0] + 6, hl[1] - 3], [hl[0] + 6, hl[1] - 13], [hl[0] - 6, hl[1] - 7]], '#5e3c24');
      for (const [gx, gy] of [[1.75, 1.7], [1.5, 1.82]]) { const hb = P(x + gx, y + gy, z); cyl(x + gx, y + gy, 7, 9, z, '#e8c860'); line([hb[0] - 7, hb[1] - 4], [hb[0] + 7, hb[1] - 4], 'rgba(120,80,20,.4)'); }
      const sk = P(x + 0.25, y + 1.85, z); for (const dx of [0, 8]) { ctx.fillStyle = '#d8c8a0'; ctx.strokeStyle = OUT; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(sk[0] + dx, sk[1] - 5, 5, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      top = 62; break;
    }
    case 'cantine':
    case 'cabane': {
      const p = walls(x + 0.2, y + 0.3, 1.55, 1.3, 24, z, '#ecd6ae', 6);
      timber(p.W, p.S, 6, 24); timber(p.S, p.E, 6, 24, '#5e3c24', false);
      door(p.W, p.S, 0.12, 0.2, 14); win(p.W, p.S, 0.55, 10, 0.22, 8, on); win(p.S, p.E, 0.3, 10, 0.22, 8, on); win(p.S, p.E, 0.65, 10, 0.2, 8, on);
      // auvent au-dessus de la porte
      poly([fp(p.W, p.S, 0.08, 17), fp(p.W, p.S, 0.36, 17), [fp(p.W, p.S, 0.36, 17)[0] - 4, fp(p.W, p.S, 0.36, 17)[1] + 6], [fp(p.W, p.S, 0.08, 17)[0] - 4, fp(p.W, p.S, 0.08, 17)[1] + 6]], ROOF_LVL[L - 1]);
      // jardinière
      const fb = fp(p.S, p.E, 0.3, 8); for (let i = 0; i < 4; i++) circ(fb[0] + i * 4, fb[1] - i * 2, 2, ['#ff7a9a', '#ffd35a', '#fff', '#ff9a4a'][i], null);
      prism(x + 1.25, y + 0.5, 0.24, 0.24, 18, z + 22, '#8a7a7a');
      roof(x + 0.2, y + 0.3, 1.55, 1.3, z + 24, 18, ROOF_LVL[L - 1], 'x', '#e0c8a0');
      const ch = P(x + 1.37, y + 0.62, z + 42); smoke(ch[0], ch[1], t, b.id * 0.37);
      // clôture et bois de chauffage
      for (let i = 0; i < 5; i++) { const p0 = P(x + 1.82, y + 0.25 + i * 0.36, z); line(p0, [p0[0], p0[1] - 9], '#8a6040', 2); }
      line(P(x + 1.82, y + 0.25, z + 6), P(x + 1.82, y + 1.7, z + 6), '#8a6040', 1.5);
      const wd = P(x + 0.35, y + 1.82, z); for (let i = 0; i < 3; i++) circ(wd[0] + i * 5, wd[1] - 3 - (i % 2) * 3, 2.8, '#c89a62', '#6a4a2a', 1);
      top = 56; break;
    }
    case 'infirmerie': {
      const p = walls(x + 0.2, y + 0.25, 1.6, 1.45, 24, z, '#f2f6f4', 6);
      timber(p.W, p.S, 6, 24, '#5a8a7a', false); timber(p.S, p.E, 6, 24, '#5a8a7a', false);
      door(p.W, p.S, 0.38, 0.24, 14, '#3a7a6a', on);
      win(p.W, p.S, 0.1, 10, 0.18, 8, on); win(p.W, p.S, 0.72, 10, 0.18, 8, on); win(p.S, p.E, 0.35, 10, 0.25, 8, on);
      roof(x + 0.2, y + 0.25, 1.6, 1.45, z + 24, 16, '#3aa88a', 'x', '#e8eeec');
      // enseigne : feuille de soin
      const sc = fp(p.W, p.S, 0.5, 20); circ(sc[0], sc[1] - 4, 7, '#3fb37a', '#fff', 1.5);
      ctx.fillStyle = '#fff'; ctx.fillRect(sc[0] - 1.2, sc[1] - 8.5, 2.4, 9); ctx.fillRect(sc[0] - 4.5, sc[1] - 5.2, 9, 2.4);
      // tente de soins
      const tn = P(x + 1.6, y + 1.75, z); poly([[tn[0] - 14, tn[1]], [tn[0], tn[1] - 16], [tn[0] + 14, tn[1]]], grad(tn[0] - 14, 0, tn[0] + 14, 0, ['#fff', '#d8e4e0', '#a8b8b4']));
      poly([[tn[0] - 3, tn[1]], [tn[0], tn[1] - 9], [tn[0] + 3, tn[1]]], '#5a7a74', null);
      top = 54; break;
    }
    case 'academie': {
      const p = walls(x + 0.25, y + 0.95, 2.4, 1.85, 28, z, '#ddd0b6', 7);
      for (const u of [0.08, 0.32, 0.56, 0.8]) { fquad(p.W, p.S, u - 0.035, u + 0.035, 7, 26, grad(0, 0, 0, 1, ['#fff8ea', '#f4ecdc']), null); fquad(p.W, p.S, u - 0.05, u + 0.05, 25, 28, '#c8b89a', null); }
      for (const u of [0.2, 0.44, 0.68]) win(p.W, p.S, u - 0.05, 11, 0.1, 11, on);
      win(p.S, p.E, 0.2, 11, 0.14, 11, on); win(p.S, p.E, 0.5, 11, 0.14, 11, on); win(p.S, p.E, 0.78, 11, 0.12, 11, on);
      door(p.W, p.S, 0.88, 0.1, 16, '#5a3a8a');
      roof(x + 0.25, y + 0.95, 2.4, 1.85, z + 28, 20, '#3c4e8a', 'x', '#ddd0b6');
      // tour de l'observatoire
      cyl(x + 0.85, y + 0.65, 22, 64, z, '#e4dac4');
      cylStones(x + 0.85, y + 0.65, 22, z, 64, 5);
      cylBand(x + 0.85, y + 0.65, 23, z + 56, 4, '#c9a25a');
      cylWins(x + 0.85, y + 0.65, 22, z, 26, 12, 2, on ? '255,200,110' : '60,60,80', 0.9, 2.2);
      const tp = P(x + 0.85, y + 0.65, z + 64); dome(tp[0], tp[1], 23, '#4c62a8');
      ctx.save(); ctx.translate(tp[0], tp[1] - 14); ctx.rotate(-0.6 + Math.sin(t * 0.4) * 0.4);
      ctx.fillStyle = grad(0, -4, 0, 4, ['#f0d080', '#a8782a']); ctx.strokeStyle = OUT; ctx.beginPath(); ctx.roundRect(0, -4, 28, 8, 3); ctx.fill(); ctx.stroke(); circ(28, 0, 4, '#8ad8ff'); ctx.restore();
      const fl = P(x + 2.75, y + 2.75, z); flag(fl[0], fl[1], 44, '#3c4e8a', t, 2);
      top = 104; break;
    }
    case 'phare': {
      const pr = prism(x + 0.35, y + 0.35, 1.3, 1.3, 8, z, '#8a8496'); stones(pr.W, pr.S, 8, 1); stones(pr.S, pr.E, 8, 1);
      cyl(x + 1, y + 1, 17, 38, z + 8, '#f0e9da'); cylBand(x + 1, y + 1, 17.2, z + 22, 8, '#c94a3a');
      cylWins(x + 1, y + 1, 17, z + 8, 4, 10, 1, '90,70,60', 1.2, 1.2);
      cyl(x + 1, y + 1, 14, 26, z + 46, '#f0e9da'); cylBand(x + 1, y + 1, 14.2, z + 58, 7, '#c94a3a');
      cylWins(x + 1, y + 1, 14, z + 46, 8, 8, 1, on ? '255,210,120' : '60,60,80', 1.7, 1.7);
      // balcon
      const bc = P(x + 1, y + 1, z + 72);
      ctx.beginPath(); ctx.ellipse(bc[0], bc[1], 22, 11, 0, 0, Math.PI * 2); ctx.fillStyle = '#5a4a4a'; ctx.fill(); ctx.strokeStyle = OUT; ctx.stroke();
      for (let i = 0; i < 9; i++) { const a = 0.15 + i * (Math.PI - 0.3) / 8; line([bc[0] + Math.cos(a) * 21, bc[1] + Math.sin(a) * 10.5], [bc[0] + Math.cos(a) * 21, bc[1] + Math.sin(a) * 10.5 - 6], '#3a3030', 1.2); }
      const lp = P(x + 1, y + 1, z + 74);
      glow(lp[0], lp[1] - 8, 56, '255,230,140', 0.6);
      cyl(x + 1, y + 1, 10, 13, z + 74, '#ffe9a0', { top: '#fff5cc' });
      cone(lp[0], lp[1] - 13, 13, 16, '#c94a3a'); circ(lp[0], lp[1] - 30, 2.5, '#e8c070');
      const a = t * 1.1;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,240,170,.16)';
      ctx.beginPath(); ctx.moveTo(lp[0], lp[1] - 7); ctx.lineTo(lp[0] + Math.cos(a) * 160, lp[1] - 7 + Math.sin(a) * 55 - 16); ctx.lineTo(lp[0] + Math.cos(a) * 160, lp[1] - 7 + Math.sin(a) * 55 + 16); ctx.fill(); ctx.restore();
      top = 112; break;
    }
    case 'atelier': {
      const p = walls(x + 0.25, y + 0.55, 2.4, 2.0, 28, z, '#b0624c', 8);
      for (let r = 1; r < 6; r++) line(fp(p.W, p.S, 0, 8 + r * 3.6), fp(p.W, p.S, 1, 8 + r * 3.6), 'rgba(60,20,10,.22)');
      for (let r = 1; r < 6; r++) line(fp(p.S, p.E, 0, 8 + r * 3.6), fp(p.S, p.E, 1, 8 + r * 3.6), 'rgba(60,20,10,.22)');
      // grande porte de forge
      fquad(p.W, p.S, 0.3, 0.66, 0, 20, '#3e2818', null);
      fquad(p.W, p.S, 0.33, 0.63, 0, 18, grad(0, p.W[1] - 18, 0, p.W[1], ['#ffcf7a', '#ff7a2a', '#c8401a']), null);
      const fc = fp(p.W, p.S, 0.48, 8); glow(fc[0], fc[1], 50, '255,140,50', 0.4 + Math.sin(t * 5) * 0.08);
      win(p.S, p.E, 0.2, 12, 0.14, 9, true); win(p.S, p.E, 0.5, 12, 0.14, 9, true); win(p.S, p.E, 0.78, 12, 0.12, 9, true);
      prism(x + 2.1, y + 0.75, 0.38, 0.38, 32, z + 24, '#6a5a5a'); prism(x + 2.06, y + 0.71, 0.46, 0.46, 4, z + 56, '#5a4a4a');
      roof(x + 0.25, y + 0.55, 2.4, 2.0, z + 28, 20, '#55505e', 'x', '#b0624c');
      const ch = P(x + 2.29, y + 0.94, z + 60); smoke(ch[0], ch[1], t, 0.3, '200,200,210');
      // enclume et râtelier d'armes
      const an = P(x + 0.45, y + 2.8, z); poly([[an[0] - 9, an[1] - 7], [an[0] + 9, an[1] - 7], [an[0] + 6, an[1] - 2], [an[0] + 3, an[1] + 1], [an[0] - 3, an[1] + 1], [an[0] - 6, an[1] - 2]], '#3a3a44');
      if (Math.sin(t * 6) > 0.7) for (let i = 0; i < 5; i++) circ(an[0] + (Math.random() - 0.5) * 16, an[1] - 9 - Math.random() * 9, 1.3, '#ffd34d', null);
      const rk = P(x + 2.75, y + 2.0, z); for (let i = 0; i < 3; i++) { line([rk[0] - 8 + i * 7, rk[1] - i * 3.5], [rk[0] - 6 + i * 7, rk[1] - 22 - i * 3.5], '#a8b0c0', 2); }
      line([rk[0] - 10, rk[1] - 6], [rk[0] + 10, rk[1] - 14], '#6a4a2a', 2.5);
      const fl = P(x + 0.25, y + 0.55, z + 28); flag(fl[0], fl[1], 26, '#c0392b', t, 1);
      top = 76; break;
    }
    case 'quai': {
      const dk = prism(x + 0.1, y + 0.1, 2.8, 2.8, 6, 0, '#a07c52');
      for (let i = 1; i < 10; i++) line(P(x + 0.1 + i * 0.28, y + 0.1, 6), P(x + 0.1 + i * 0.28, y + 2.9, 6), 'rgba(60,35,20,.35)');
      vplanks(dk.W, dk.S, 0, 6, 10); vplanks(dk.S, dk.E, 0, 6, 10);
      const posts = [[0.3, 0.3], [2.7, 0.3], [2.7, 2.7], [0.3, 2.7]];
      for (const [px, py] of posts) { cyl(x + px, y + py, 3.5, 22, 6, '#6a4a30'); const tp = P(x + px, y + py, 28); circ(tp[0], tp[1], 2, '#e8c070', null); }
      for (const [gx, gy] of [[0.6, 2.4], [0.85, 2.5], [0.7, 2.2]]) crate(x + gx, y + gy, 6, 0.24);
      const bp = P(x + 2.4, y + 0.6, 6); barrel(bp[0], bp[1], 0.9); barrel(bp[0] + 10, bp[1] + 4, 0.9);
      const bob = Math.sin(t * 1.5) * 4, c = P(x + 1.5, y + 1.5, 64 + bob);
      for (const [px, py] of posts) line(P(x + px, y + py, 28), [c[0] + (px - 1.5) * 12, c[1] + 22], 'rgba(60,40,30,.7)');
      // nacelle
      const gd = [c[0], c[1] + 24];
      poly([[gd[0] - 20, gd[1]], [gd[0] + 20, gd[1]], [gd[0] + 15, gd[1] + 11], [gd[0] - 15, gd[1] + 11]], grad(0, gd[1], 0, gd[1] + 11, ['#a8724a', '#6a4428']));
      line([gd[0] - 20, gd[1]], [gd[0] + 20, gd[1]], '#d8a060', 2);
      line([gd[0] - 14, gd[1]], [c[0] - 24, c[1] + 8], OUT); line([gd[0] + 14, gd[1]], [c[0] + 24, c[1] + 8], OUT);
      // ballon
      ctx.beginPath(); ctx.ellipse(c[0], c[1], 42, 19, 0, 0, Math.PI * 2);
      ctx.fillStyle = grad(c[0], c[1] - 19, c[0], c[1] + 19, ['#ffe8a0', '#e8a040', '#a85a2a']); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.5; ctx.stroke();
      for (const k of [-0.6, -0.2, 0.2, 0.6]) { ctx.beginPath(); ctx.ellipse(c[0] + k * 40, c[1], 4, 18 * Math.sqrt(1 - k * k), 0, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(120,50,20,.4)'; ctx.lineWidth = 1; ctx.stroke(); }
      ctx.beginPath(); ctx.ellipse(c[0] - 12, c[1] - 8, 16, 5, -0.1, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fill();
      poly([[c[0] - 42, c[1]], [c[0] - 54, c[1] - 12], [c[0] - 52, c[1] + 12]], '#8a4a2a');
      const pr = [c[0] + 42, c[1]]; line([pr[0], pr[1] - 9 * Math.sin(t * 12)], [pr[0], pr[1] + 9 * Math.sin(t * 12)], '#3a2a2a', 3);
      top = 100; break;
    }
    case 'canon': {
      const c = cyl(x + 1, y + 1, 30, 18, z, '#8f8ca0');
      cylStones(x + 1, y + 1, 30, z, 18, 2);
      for (let i = 0; i < 7; i++) { const a = Math.PI * (0.08 + i * 0.14); const px = c[0] + Math.cos(a) * 27, py = c[1] + Math.sin(a) * 13.5; poly([[px - 3.5, py], [px + 3.5, py], [px + 3.5, py - 6], [px - 3.5, py - 6]], '#a8a4b8'); }
      const a = b.ang ?? 0.6, cx = c[0], cy = c[1] - 5;
      ctx.fillStyle = '#5a4030'; ctx.beginPath(); ctx.ellipse(cx, cy + 3, 15, 7.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = OUT; ctx.stroke();
      ctx.lineCap = 'round'; ctx.strokeStyle = OUT; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 28, cy + Math.sin(a) * 15); ctx.stroke();
      ctx.strokeStyle = '#3e434e'; ctx.lineWidth = 11; ctx.stroke(); ctx.strokeStyle = '#7a8090'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(cx - 1, cy - 3); ctx.lineTo(cx + Math.cos(a) * 26 - 1, cy + Math.sin(a) * 14 - 3); ctx.stroke(); ctx.lineCap = 'butt';
      circ(cx + Math.cos(a) * 15, cy + Math.sin(a) * 8, 7, null, '#c98a4a', 2.5);
      circ(cx, cy, 6, '#c98a4a');
      const bl = P(x + 1.75, y + 1.7, z + 18); for (const [dx, dy] of [[0, 0], [6, 2], [3, -3]]) circ(bl[0] + dx, bl[1] + dy - 3, 3, '#2a2a32', null);
      top = 40; break;
    }
    case 'baliste': {
      const pr = walls(x + 0.3, y + 0.3, 1.4, 1.4, 22, z, '#9a8a7a', 22);
      stones(pr.W, pr.S, 22, 3); stones(pr.S, pr.E, 22, 3);
      for (const [a, c] of [[0.3, 0.3], [1.38, 0.3], [0.3, 1.38], [1.38, 1.38]]) prism(x + a, y + c, 0.32, 0.32, 6, z + 22, '#a8988a');
      prism(x + 0.45, y + 0.45, 1.1, 1.1, 4, z + 22, '#8a6a4a');
      const c = P(x + 1, y + 1, z + 30), a = b.ang ?? 0.6, dx = Math.cos(a), dy = Math.sin(a) * 0.55;
      line([c[0] - dx * 12, c[1] - dy * 12 - 4], [c[0] + dx * 26, c[1] + dy * 26 - 4], '#6a4a2a', 6);
      ctx.strokeStyle = '#d9c08a'; ctx.lineWidth = 3.5; ctx.beginPath();
      ctx.moveTo(c[0] + dx * 12 - dy * 34, c[1] + dy * 12 + dx * 18 - 4); ctx.quadraticCurveTo(c[0] + dx * 28, c[1] + dy * 28 - 4, c[0] + dx * 12 + dy * 34, c[1] + dy * 12 - dx * 18 - 4); ctx.stroke();
      line([c[0] + dx * 12 - dy * 34, c[1] + dy * 12 + dx * 18 - 4], [c[0] - dx * 7, c[1] - dy * 7 - 4], 'rgba(255,255,255,.7)', 1);
      line([c[0] + dx * 12 + dy * 34, c[1] + dy * 12 - dx * 18 - 4], [c[0] - dx * 7, c[1] - dy * 7 - 4], 'rgba(255,255,255,.7)', 1);
      top = 62; break;
    }
    case 'hangar': {
      const p = walls(x + 0.25, y + 0.3, 1.45, 1.3, 20, z, '#e2cc98', 6);
      vplanks(p.S, p.E, 6, 20, 8);
      fquad(p.W, p.S, 0.15, 0.6, 0, 15, '#3e3028', null); fquad(p.W, p.S, 0.18, 0.57, 0, 13, '#5a4a3a', null);
      for (let i = 1; i < 4; i++) line(fp(p.W, p.S, 0.18, i * 3.3), fp(p.W, p.S, 0.57, i * 3.3), 'rgba(0,0,0,.3)');
      win(p.S, p.E, 0.4, 9, 0.25, 7, on);
      roof(x + 0.25, y + 0.3, 1.45, 1.3, z + 20, 14, '#4a7aa8', 'x', '#e2cc98');
      // bâtisseur mécanique
      const r = P(x + 1.75, y + 1.75, z), bob = Math.abs(Math.sin(t * 4)) * 2;
      poly([[r[0] - 6, r[1] - 4 - bob], [r[0] + 6, r[1] - 4 - bob], [r[0] + 6, r[1] - 16 - bob], [r[0] - 6, r[1] - 16 - bob]], grad(r[0] - 6, 0, r[0] + 6, 0, ['#c8d4e0', '#8a98a8']));
      circ(r[0], r[1] - 21 - bob, 5.5, '#b8c4d0'); circ(r[0] + 2, r[1] - 21 - bob, 2, '#4fd8e8', null);
      line([r[0], r[1] - 26 - bob], [r[0], r[1] - 32 - bob], OUT); circ(r[0], r[1] - 33 - bob, 1.8, Math.sin(t * 5) > 0 ? '#ff5a5a' : '#6a2a2a', null);
      line([r[0] + 6, r[1] - 12 - bob], [r[0] + 12, r[1] - 18 - bob + Math.sin(t * 8) * 3], '#8a98a8', 2.5);
      for (const [gx, gy] of [[0.35, 1.8], [0.6, 1.85]]) crate(x + gx, y + gy, z, 0.22, '#c8a060');
      top = 50; break;
    }
  }
  ctx.globalAlpha = 1;
  return top;
}
function drawConstruction(b, t, alpha = 1) {
  const s = BUILD[b.type].size, x = b.x, y = b.y;
  ctx.globalAlpha = alpha;
  shadowFoot(x, y, s, 20);
  plinth(x, y, s);
  const k = b.upg ? clamp((now() - b.upg.start) / (b.upg.end - b.upg.start), 0, 1) : 0;
  prism(x + 0.3, y + 0.3, s - 0.6, s - 0.6, 6 + 16 * k, 4, '#b8a890');
  const hh = 34;
  for (const [px, py] of [[0.2, 0.2], [s - 0.2, 0.2], [s - 0.2, s - 0.2], [0.2, s - 0.2]]) line(P(x + px, y + py, 4), P(x + px, y + py, 4 + hh), '#c9a25a', 2.5);
  for (const zz of [16, 32]) { line(P(x + 0.2, y + s - 0.2, zz), P(x + s - 0.2, y + s - 0.2, zz), '#a8823a', 2); line(P(x + s - 0.2, y + 0.2, zz), P(x + s - 0.2, y + s - 0.2, zz), '#a8823a', 2); }
  const c = P(x + s / 2, y + s / 2, 4 + 22 * k);
  ctx.save(); ctx.translate(c[0], c[1] - 6); ctx.rotate(Math.sin(t * 8) * 0.6);
  ctx.fillStyle = '#7a7a8a'; ctx.fillRect(-1.5, -10, 3, 10); ctx.fillRect(-5, -13, 10, 4); ctx.restore();
  ctx.globalAlpha = 1;
  return hh + 8;
}
function drawRubble(b) {
  const s = BUILD[b.type].size, c = P(b.x + s / 2, b.y + s / 2);
  poly([P(b.x + 0.1, b.y + 0.1), P(b.x + s - 0.1, b.y + 0.1), P(b.x + s - 0.1, b.y + s - 0.1), P(b.x + 0.1, b.y + s - 0.1)], 'rgba(40,30,35,.55)', null);
  const rnd = seeded(b.id * 31);
  for (let i = 0; i < 5 * s; i++) { const px = c[0] + (rnd() - 0.5) * 30 * s, py = c[1] + (rnd() - 0.5) * 14 * s; poly([[px - 4, py], [px + 4, py], [px + 2, py - 4 - rnd() * 4], [px - 3, py - 3]], rnd() < 0.5 ? '#6e6870' : '#8a7a6a'); }
  ctx.fillStyle = 'rgba(80,80,80,.3)'; ctx.beginPath(); ctx.arc(c[0], c[1] - 14, 8 + s * 3, 0, Math.PI * 2); ctx.fill();
}

/* ---------------- Carte du monde ---------------- */
let WORLD_IMG = null;
function buildWorldBg() {
  const size = WN * TS, cnv = document.createElement('canvas'); cnv.width = size; cnv.height = size;
  ctxSwap(cnv.getContext('2d'), () => {
    const rnd = seeded(99);
    const g = ctx.createRadialGradient(size / 2, size / 2, 100, size / 2, size / 2, size * 0.75);
    g.addColorStop(0, '#5a3f8a'); g.addColorStop(0.55, '#3a2a68'); g.addColorStop(1, '#1c1438');
    ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 14; i++) glow(rnd() * size, rnd() * size, 120 + rnd() * 200, '120,255,140', 0.07);
    for (let i = 0; i < 900; i++) {
      const x = rnd() * size, y = rnd() * size, r = 18 + rnd() * 70;
      ctx.fillStyle = `rgba(${rnd() < 0.7 ? '255,220,245' : '180,160,255'},${0.025 + rnd() * 0.05})`;
      ctx.beginPath(); ctx.ellipse(x, y, r * 1.8, r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 300; i++) { ctx.fillStyle = `rgba(255,255,255,${rnd() * 0.5})`; ctx.fillRect(rnd() * size, rnd() * size, 1.5, 1.5); }
    ctx.strokeStyle = 'rgba(255,255,255,.04)'; ctx.lineWidth = 1;
    for (let r = 4; r < WN; r += 6) { ctx.beginPath(); ctx.arc(size / 2, size / 2, r * TS, 0, Math.PI * 2); ctx.stroke(); }
  });
  WORLD_IMG = cnv;
}
function miniIsland(x, y, r, grass = '#6fbf8e') {
  ctx.fillStyle = 'rgba(10,5,25,.25)'; ctx.beginPath(); ctx.ellipse(x + 8, y + r * 1.6, r * 0.8, r * 0.25, 0, 0, Math.PI * 2); ctx.fill();
  poly([[x - r, y], [x + r, y], [x + r * 0.55, y + r * 0.6], [x + r * 0.15, y + r * 1.25], [x - r * 0.2, y + r * 0.9], [x - r * 0.6, y + r * 0.55]], grad(0, y, 0, y + r * 1.2, ['#6a5878', '#2e2342']));
  ctx.beginPath(); ctx.ellipse(x, y + 3, r, r * 0.45, 0, 0, Math.PI); ctx.fillStyle = '#7a5a40'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.45, 0, 0, Math.PI * 2);
  ctx.fillStyle = grad(x - r, y - r * 0.4, x + r, y + r * 0.4, [shade(grass, 1.2), grass, shade(grass, 0.8)]); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.5; ctx.stroke();
}
function miniHouse(x, y, s, wall, roofc) {
  poly([[x - 6 * s, y], [x, y + 3 * s], [x, y - 6 * s], [x - 6 * s, y - 9 * s]], shade(wall, 1.05), OUT, 1);
  poly([[x, y + 3 * s], [x + 6 * s, y], [x + 6 * s, y - 9 * s], [x, y - 6 * s]], shade(wall, 0.7), OUT, 1);
  poly([[x - 7 * s, y - 8 * s], [x, y - 5 * s], [x + 1 * s, y - 15 * s], [x - 6 * s, y - 18 * s]], shade(roofc, 1.15), OUT, 1);
  poly([[x, y - 5 * s], [x + 7 * s, y - 8 * s], [x + 1 * s, y - 15 * s]], shade(roofc, 0.7), OUT, 1);
}
function shieldBadge(x, y, n, col) {
  ctx.beginPath(); ctx.moveTo(x - 9, y - 10); ctx.lineTo(x + 9, y - 10); ctx.lineTo(x + 9, y + 2); ctx.quadraticCurveTo(x + 9, y + 9, x, y + 12); ctx.quadraticCurveTo(x - 9, y + 9, x - 9, y + 2); ctx.closePath();
  ctx.fillStyle = grad(0, y - 10, 0, y + 12, [shade(col, 1.3), col, shade(col, 0.6)]); ctx.fill(); ctx.strokeStyle = '#fff8'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px Fredoka, Trebuchet MS'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n, x, y + 0.5); ctx.textBaseline = 'alphabetic';
}
function drawResNode(n, t) {
  const x = n.x * TS, y = n.y * TS + Math.sin(t * 1.4 + n.id) * 3;
  miniIsland(x, y, 22);
  const col = RES[n.kind].color;
  if (n.kind === 'cuivre') for (const [dx, dy, r] of [[-8, -2, 7], [5, -4, 8], [0, 3, 5]]) poly([[x + dx - r, y + dy], [x + dx - r * 0.5, y + dy - r], [x + dx + r * 0.6, y + dy - r * 0.8], [x + dx + r, y + dy]], grad(0, y + dy - r, 0, y + dy, ['#ffd09a', '#e8873a', '#9a4a1a']));
  else if (n.kind === 'ether') { glow(x, y - 12, 30, '120,255,160', 0.4); gem(x - 7, y + 2, 18, 5, '#f0fff4', '#5af08a', '#1f8a4c'); gem(x + 6, y + 3, 24, 6, '#f0fff4', '#5af08a', '#1f8a4c'); }
  else for (const dx of [-8, 7]) { line([x + dx, y], [x + dx, y - 10], '#6e4a30', 3); circ(x + dx, y - 15, 8, '#4fa25a'); circ(x + dx - 3, y - 16, 2, '#ff6b5a', null); circ(x + dx + 3, y - 13, 2, '#ffd34d', null); }
  if (n.amount < n.max) bar(x, y + 18, 34, n.amount / n.max, col);
  shieldBadge(x + 24, y - 16, n.lvl, '#4a6aa8');
  if (n.busy) pill('⚑ récolte', x, y + 30, 'rgba(40,120,70,.9)');
}
function drawRivalNode(n, t) {
  const x = n.x * TS, y = n.y * TS + Math.sin(t * 1.2 + n.id) * 3;
  miniIsland(x, y, 32, '#7fae7a');
  glow(x, y - 10, 30, '255,120,100', 0.2);
  miniHouse(x - 12, y + 2, 1, '#d8c8a8', '#a8452f'); miniHouse(x + 10, y + 5, 0.9, '#c8b898', '#5a4a8a'); miniHouse(x, y - 6, 1.2, '#b0624c', '#55505e');
  line([x + 22, y], [x + 22, y - 32], '#3a2a2a', 2);
  const w = Math.sin(t * 4 + n.id) * 3;
  poly([[x + 22, y - 32], [x + 38, y - 28 + w], [x + 22, y - 22]], '#e04848');
  shieldBadge(x - 30, y - 20, n.lvl, '#a83a3a');
  pill(n.name, x, y + 40, 'rgba(90,20,30,.85)', '#ffd9c8');
}
// Mutants : survivants transformés par les radiations (designs originaux)
const MUTANTS = [
  { coat: '#5a5048', pants: '#3a3430', skin: '#a8c898', hair: '#3a3a30', hs: 'long', scarf: '#6a5a40', mut: '140,255,120', s: 1.9, bulk: 1 },        // Rôdeur irradié : maigre, haillons
  { coat: '#4a5a58', pants: '#2e3a38', skin: '#8ab0a0', hair: '#2a2a2a', hs: 'short', scarf: '#3a4a48', mut: '90,240,200', s: 2.5, bulk: 1.45 },     // Colosse muté : énorme, trapu
  { coat: '#4a3a5a', pants: '#2e2438', skin: '#c8b0d8', hair: '#e8e0f0', hs: 'long', scarf: '#8a6aa8', mut: '210,150,255', s: 2.0, bulk: 1 },        // Hurleuse des cendres
  { coat: '#3a4a3a', pants: '#2a3228', skin: '#9ad89a', hair: '#1e2a1e', hs: 'short', scarf: '#2a5a3a', mut: '90,240,138', s: 2.2, bulk: 1.2 },      // Brute cristalline
  { coat: '#3a2a2a', pants: '#2a1a1a', skin: '#c89070', hair: '#1a1010', hs: 'short', scarf: '#8a2a1a', mut: '255,110,60', s: 3.4, bulk: 1.5 },        // Titan du Grand Éclair
];
function drawBeastNode(n, t) {
  const M = MUTANTS[n.kind % MUTANTS.length], x = n.x * TS, y = n.y * TS + 16, sc = M.s * (0.85 + n.lvl * 0.06);
  const pa = 0.5 + Math.sin(t * 3 + n.id) * 0.2;
  // zone irradiée au sol
  ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.42);
  const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 34 * sc / 2);
  g.addColorStop(0, `rgba(${M.mut},${0.35 * pa})`); g.addColorStop(1, `rgba(${M.mut},0)`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 34 * sc / 2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = `rgba(255,90,90,${pa * 0.7})`; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 15 * sc, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  if (GL.ok) return; // le modèle 3D, le badge et le nom sont dessinés après (drawBeastLabel)
  // respiration lente + balancement
  const breathe = Math.sin(t * 2 + n.id), dir = (n.id % 2) ? 1 : -1;
  ctx.save(); ctx.translate(x, y); ctx.rotate(breathe * 0.03); ctx.translate(-x, -y);
  drawPerson(x, y, Object.assign({}, M, { dir, s: sc, armB: 0.25 + breathe * 0.1, toolA: n.kind === 2 ? 2.6 + breathe * 0.2 : 0.35 - breathe * 0.1, tool: n.kind === 1 ? 'club' : null }));
  ctx.restore();
  // particules radioactives
  for (let i = 0; i < 5; i++) { const k = (t * 0.4 + i / 5 + n.id * 0.13) % 1; circ(x + Math.sin(i * 5 + t) * 10 * sc / 2, y - k * 34 * sc, 1.6, `rgba(${M.mut},${1 - k})`, null); }
  shieldBadge(x + 14 * sc, y - 30 * sc, n.lvl, '#c0392b');
  pill(n.name, x, y + 14, 'rgba(60,20,30,.85)', '#ffd9c8', 10);
}
function drawResLabel(n, t) {
  const x = n.x * TS, y = n.y * TS + Math.sin(t * 1.4 + n.id) * 3;
  if (n.amount < n.max) bar(x, y + 30, 34, n.amount / n.max, RES[n.kind].color);
  shieldBadge(x + 26, y - 18, n.lvl, '#4a6aa8');
  if (n.busy) pill('⚑ récolte', x, y + 44, 'rgba(40,120,70,.9)');
}
function drawRivalLabel(n, t) {
  const x = n.x * TS, y = n.y * TS + Math.sin(t * 1.2 + n.id) * 3;
  shieldBadge(x - 34, y - 22, n.lvl, '#a83a3a');
  pill(n.name, x, y + 46, 'rgba(90,20,30,.85)', '#ffd9c8');
}
function drawBeastLabel(n) {
  const M = MUTANTS[n.kind % MUTANTS.length], x = n.x * TS, y = n.y * TS + 16, sc = M.s * (0.85 + n.lvl * 0.06);
  shieldBadge(x + 12 * sc, y - 30 * sc, n.lvl, '#c0392b');
  pill(n.boss ? '☢ ' + n.name : n.name, x, y + 14, n.boss ? 'rgba(150,30,20,.95)' : 'rgba(60,20,30,.85)', '#ffd9c8', n.boss ? 12 : 10);
}
function drawHomeIsland(t) {
  const x = HOME[0] * TS, y = HOME[1] * TS;
  glow(x, y, 120, '120,255,160', 0.18 + Math.sin(t * 2) * 0.04);
  miniIsland(x, y, 54);
  miniHouse(x - 26, y + 6, 1.1, '#ecd6ae', '#b0503a'); miniHouse(x + 24, y + 8, 1, '#ecd6ae', '#3a6aa8'); miniHouse(x - 8, y + 16, 0.9, '#b0624c', '#55505e');
  glow(x, y - 30, 50, '120,255,160', 0.5);
  gem(x + 2, y - 4, 52, 12, '#f0fff4', '#5af08a', '#1f8a4c');
  pill('Mon île', x, y + 72, 'rgba(30,90,60,.9)', '#eaffef', 12);
}
function drawAirship(px, py, dir, t, col) {
  ctx.save(); ctx.translate(px, py + Math.sin(t * 3) * 2); if (dir < 0) ctx.scale(-1, 1);
  poly([[-10, 6], [10, 6], [7, 12], [-7, 12]], '#8a5a3a', OUT, 1);
  line([-8, 6], [-12, -2], OUT); line([8, 6], [12, -2], OUT);
  ctx.beginPath(); ctx.ellipse(0, -6, 17, 9, 0, 0, Math.PI * 2); ctx.fillStyle = grad(0, -15, 0, 3, [shade(col, 1.3), col, shade(col, 0.6)]); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.3; ctx.stroke();
  line([17, -6 - 5 * Math.sin(t * 15)], [17, -6 + 5 * Math.sin(t * 15)], '#3a2a2a', 2);
  ctx.restore();
}

/* ---------------- Icônes de l'interface (SVG) ---------------- */
const ICONS = {
  shop: '<path d="M4 20l9-9M14 4l6 6-3 3-6-6zM11 7l-2 2 6 6 2-2" />',
  army: '<path d="M5 19L19 5M15 5h4v4M19 19L5 5M5 5v4M5 5h4M7 17l-2 2M17 17l2 2" />',
  heroes: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.3 6-5.4-3.1-5.4 3.1 1.3-6L3.4 9.3l6-.7z" />',
  quests: '<path d="M7 3h10a2 2 0 012 2v14l-3-2-3 2-3-2-3 2V5a2 2 0 012-2zM9 8h6M9 12h6" />',
  world: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z" />',
  home: '<path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6" />',
  marches: '<path d="M4 18c4-1 6-5 8-9s5-5 8-5M16 4h4v4M5 14l3 3" />',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" />',
};
const icon = k => `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[k]}</svg>`;

/* ---------------- Personnages ----------------
   Proportions trapues (environ 3 têtes), vêtements épais, lumière du couchant à gauche
   avec liseré chaud, contour sombre doux.
   o = { coat, pants, skin, hair, hs (coiffure : short/long/bun), hat (beanie/cap/crown), hatCol,
         dir (1 droite / -1 gauche), back (vu de dos), ph (phase de marche), moving,
         tool, toolA (angle du bras avant), armB (angle du bras arrière), carry, s (échelle), cape, scarf } */
const POUT = 'rgba(28,18,32,.78)';
function drawPerson(x, y, o) {
  const s = o.s || 1, dir = o.dir || 1, mv = o.moving ? 1 : 0, ph = o.ph || 0;
  const sw = Math.sin(ph) * mv, bob = Math.abs(Math.cos(ph)) * 1.2 * mv;
  ctx.save(); ctx.translate(x, y); ctx.scale(s * dir * (o.bulk || 1), s);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // ombre au sol
  const sg = ctx.createRadialGradient(1, 0, 1, 1, 0, 8); sg.addColorStop(0, 'rgba(20,10,35,.45)'); sg.addColorStop(1, 'rgba(20,10,35,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(1, 0, 8, 3.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(0, -bob);
  const coat = o.coat, dk = shade(coat, 0.62), lt = shade(coat, 1.3);
  // cape (héros)
  if (o.cape) {
    ctx.beginPath(); ctx.moveTo(-4, -19); ctx.quadraticCurveTo(-8 - sw * 1.5, -9, -7 - sw * 2, -3); ctx.lineTo(3, -4); ctx.lineTo(3.5, -19); ctx.closePath();
    ctx.fillStyle = grad(-8, 0, 3, 0, [shade(o.cape, 0.7), o.cape]); ctx.fill(); ctx.strokeStyle = POUT; ctx.lineWidth = 0.9; ctx.stroke();
  }
  const arm = (sx, a, col, front) => {
    const hx = sx + Math.sin(a) * 7.5, hy = -17 + Math.cos(a) * 7.5;
    ctx.strokeStyle = POUT; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.moveTo(sx, -17); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();
    if (front) { ctx.strokeStyle = 'rgba(255,225,190,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx - 0.8, -17); ctx.lineTo(hx - 0.8, hy); ctx.stroke(); }
    circ(hx, hy, 1.7, o.skin, POUT, 0.8);
    return [hx, hy];
  };
  // bras arrière
  arm(-2.5, o.armB != null ? o.armB : -sw * 0.7, dk, false);
  // jambes et bottes
  const pants = o.pants || '#4a4258';
  for (const [lx, k, c] of [[-1.9, -sw, shade(pants, 0.75)], [1.9, sw, pants]]) {
    const fx = lx + k * 2.6, fy = -0.6;
    ctx.strokeStyle = POUT; ctx.lineWidth = 3.9; ctx.beginPath(); ctx.moveTo(lx, -9); ctx.lineTo(fx, fy - 1.5); ctx.stroke();
    ctx.strokeStyle = c; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = '#3a2620'; ctx.beginPath(); ctx.ellipse(fx + 1, fy - 0.8, 2.4, 1.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = POUT; ctx.lineWidth = 0.8; ctx.stroke();
  }
  // manteau : volume éclairé à gauche
  ctx.beginPath(); ctx.moveTo(-4.2, -19.5); ctx.quadraticCurveTo(-5.2, -14, -5.6, -8); ctx.quadraticCurveTo(0, -6, 5.6, -8); ctx.quadraticCurveTo(5.2, -14, 4.2, -19.5); ctx.quadraticCurveTo(0, -21.5, -4.2, -19.5); ctx.closePath();
  ctx.fillStyle = grad(-5.6, 0, 5.6, 0, [lt, coat, dk]); ctx.fill(); ctx.strokeStyle = POUT; ctx.lineWidth = 0.9; ctx.stroke();
  // liseré de lumière chaude, boutonnage, ceinture
  ctx.strokeStyle = 'rgba(255,215,170,.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-3.9, -18.5); ctx.quadraticCurveTo(-4.8, -14, -5.1, -9); ctx.stroke();
  if (!o.back) { ctx.strokeStyle = shade(coat, 0.5); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(1.2, -19.5); ctx.lineTo(1.6, -7.5); ctx.stroke(); for (const by of [-16.5, -13.5]) circ(2.4, by, 0.55, '#e8c070', null); }
  ctx.fillStyle = '#5a3a22'; ctx.fillRect(-5.3, -12, 10.6, 1.8); ctx.fillStyle = '#e8c070'; ctx.fillRect(0.6, -12.1, 1.8, 2);
  // écharpe
  ctx.fillStyle = o.scarf || '#c84a3a'; ctx.beginPath(); ctx.ellipse(0, -19.6, 4.3, 1.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = POUT; ctx.lineWidth = 0.7; ctx.stroke();
  if (!o.back) { ctx.beginPath(); ctx.moveTo(-1.5, -19); ctx.lineTo(-2.3 - sw, -14.5); ctx.lineTo(-0.5 - sw, -14.8); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  // tête
  const hy = -25.2;
  if (o.hs === 'long') { ctx.fillStyle = shade(o.hair, 0.8); ctx.beginPath(); ctx.ellipse(-0.8, hy + 3.2, 5, 5.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = POUT; ctx.lineWidth = 0.8; ctx.stroke(); }
  const hg = ctx.createRadialGradient(-1.6, hy - 1.8, 0.5, 0, hy, 5.6); hg.addColorStop(0, shade(o.skin, 1.12)); hg.addColorStop(1, shade(o.skin, 0.82));
  circ(0, hy, 4.9, hg, POUT, 0.9);
  if (!o.back) {
    circ(-3.9, hy + 0.6, 1.2, shade(o.skin, 0.9), POUT, 0.6); // oreille
    ctx.fillStyle = '#2a1a1a'; ctx.beginPath(); ctx.ellipse(1.1, hy + 0.6, 0.8, 1.15, 0, 0, Math.PI * 2); ctx.ellipse(3.4, hy + 0.6, 0.72, 1.1, 0, 0, Math.PI * 2); ctx.fill();
    circ(1.3, hy + 0.2, 0.32, '#fff', null); circ(3.55, hy + 0.2, 0.28, '#fff', null);
    circ(2.6, hy + 2.3, 0.9, 'rgba(255,120,110,.35)', null);
    ctx.strokeStyle = 'rgba(90,40,30,.8)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(2.1, hy + 3); ctx.quadraticCurveTo(2.8, hy + 3.5, 3.5, hy + 2.9); ctx.stroke();
  }
  // cheveux
  const hair = o.hair;
  ctx.fillStyle = grad(-5, hy - 5, 5, hy, [shade(hair, 1.3), hair, shade(hair, 0.7)]); ctx.strokeStyle = POUT; ctx.lineWidth = 0.8;
  if (o.back) { ctx.beginPath(); ctx.arc(0, hy, 5.05, Math.PI * 0.8, Math.PI * 2.2); ctx.quadraticCurveTo(0, hy + 6, -3.9, hy + 2.8); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  else { ctx.beginPath(); ctx.arc(0, hy, 5.1, Math.PI * 0.95, Math.PI * 2.02); ctx.quadraticCurveTo(3.5, hy - 2.8, 1.2, hy - 2.2); ctx.quadraticCurveTo(-1.5, hy - 1, -3, hy + 1); ctx.quadraticCurveTo(-4.8, hy + 2, -5, hy + 0.5); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  if (o.hs === 'bun' && !o.hat) circ(-1.5, hy - 5.6, 2.2, hair, POUT, 0.8);
  // couvre-chef
  if (o.hat) {
    const hc = o.hatCol || '#c84a3a', hf = grad(-5, 0, 5, 0, [shade(hc, 1.3), hc, shade(hc, 0.7)]);
    ctx.strokeStyle = POUT; ctx.lineWidth = 0.8;
    if (o.hat === 'beanie') {
      ctx.beginPath(); ctx.arc(0, hy - 0.6, 5.3, Math.PI, 0); ctx.closePath(); ctx.fillStyle = hf; ctx.fill(); ctx.stroke();
      ctx.fillStyle = shade(hc, 0.8); ctx.fillRect(-5.4, hy - 1.6, 10.8, 1.8); circ(0, hy - 6.4, 1.6, '#f4ecdc', POUT, 0.7);
    } else if (o.hat === 'cap') {
      ctx.beginPath(); ctx.arc(0, hy - 1.8, 5.1, Math.PI, 0); ctx.closePath(); ctx.fillStyle = hf; ctx.fill(); ctx.stroke();
      ctx.fillStyle = shade(hc, 0.75); ctx.beginPath(); ctx.ellipse(o.back ? -4.2 : 4.6, hy - 2.1, 3.2, 0.9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      circ(-1, hy - 3.5, 0.9, '#5af08a', null);
    } else if (o.hat === 'goggles') {
      ctx.fillStyle = '#4a3020'; ctx.fillRect(-5.2, hy - 3.6, 10.4, 1.6);
      if (!o.back) { circ(1.4, hy - 2.8, 1.7, '#c9a25a', POUT, 0.7); circ(1.4, hy - 2.8, 1, '#7ae8d8', null); circ(4, hy - 2.8, 1.5, '#c9a25a', POUT, 0.7); circ(4, hy - 2.8, 0.9, '#7ae8d8', null); }
    } else if (o.hat === 'crown') {
      ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.moveTo(-4, hy - 3.5); ctx.lineTo(-4, hy - 7); ctx.lineTo(-2, hy - 5); ctx.lineTo(0, hy - 8); ctx.lineTo(2, hy - 5); ctx.lineTo(4, hy - 7); ctx.lineTo(4, hy - 3.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  // mutation : yeux luminescents et éclats de Lumérite qui percent la peau
  if (o.mut) {
    const mc = o.mut;
    if (!o.back) { glow(2.3, hy + 0.5, 6, mc, 0.8); circ(1.2, hy + 0.6, 0.9, `rgb(${mc})`, null); circ(3.4, hy + 0.6, 0.8, `rgb(${mc})`, null); }
    glow(0, -16, 18, mc, 0.25);
    for (const [cx2, cy2, hh, ww, rot] of [[-4.5, -19, 7, 1.8, -0.5], [-2, -21, 9, 2.2, -0.15], [3.5, -19.5, 6, 1.6, 0.4], [-5.2, -12, 5, 1.4, -0.9]]) {
      ctx.save(); ctx.translate(cx2, cy2); ctx.rotate(rot);
      ctx.beginPath(); ctx.moveTo(-ww, 0); ctx.lineTo(0, -hh); ctx.lineTo(ww, 0); ctx.closePath();
      ctx.fillStyle = grad(-ww, 0, ww, 0, ['#eaffef', `rgb(${mc})`, '#1f6a3c']); ctx.fill(); ctx.strokeStyle = POUT; ctx.lineWidth = 0.6; ctx.stroke(); ctx.restore();
    }
  }
  // caisse portée au-dessus de la tête
  if (o.carry) {
    const cy = -37;
    ctx.fillStyle = grad(-4.5, 0, 4.5, 0, [shade(o.carry, 1.25), o.carry, shade(o.carry, 0.7)]); ctx.beginPath(); ctx.roundRect(-4.5, cy, 9, 6, 1.2); ctx.fill(); ctx.strokeStyle = POUT; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.moveTo(-4.5, cy + 3); ctx.lineTo(4.5, cy + 3); ctx.stroke();
  }
  // bras avant (+ outil)
  const frontA = o.carry ? Math.PI * 0.95 : o.toolA != null ? o.toolA : sw * 0.7;
  const h = arm(2.6, frontA, coat, true);
  if (o.carry) arm(-2.2, Math.PI * 0.95, coat, true);
  if (o.tool) drawTool(o.tool, h[0], h[1], frontA);
  ctx.restore();
}
// outil tenu dans la main (hx, hy), dans le prolongement du bras d'angle a
function drawTool(k, hx, hy, a) {
  ctx.save(); ctx.translate(hx, hy);
  const dx = Math.sin(a), dy = Math.cos(a), px = -dy, py = dx;
  const shaft = (len, w, col) => { ctx.strokeStyle = POUT; ctx.lineWidth = w + 1.4; ctx.beginPath(); ctx.moveTo(-dx * 2, -dy * 2); ctx.lineTo(dx * len, dy * len); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); };
  if (k === 'pickaxe') {
    shaft(9, 1.6, '#8a6040');
    const tx = dx * 9, ty = dy * 9;
    ctx.strokeStyle = POUT; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(tx - px * 4.5, ty - py * 4.5); ctx.quadraticCurveTo(tx + dx * 1.5, ty + dy * 1.5, tx + px * 4.5, ty + py * 4.5); ctx.stroke();
    ctx.strokeStyle = '#b8c0cc'; ctx.lineWidth = 1.8; ctx.stroke();
  } else if (k === 'wrench') {
    shaft(6, 1.8, '#a8b0bc'); circ(dx * 7.5, dy * 7.5, 2, null, '#a8b0bc', 1.6);
  } else if (k === 'can') {
    ctx.fillStyle = '#5a8ab8'; ctx.strokeStyle = POUT; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.roundRect(-1, -1, 6, 4.5, 1); ctx.fill(); ctx.stroke();
    line([5, 0.5], [8.5, -1.5], '#5a8ab8', 1.4);
    for (let i = 0; i < 3; i++) { const k2 = (performance.now() / 300 + i / 3) % 1; circ(8.8 + k2 * 2, -1 + k2 * 7, 0.6, 'rgba(140,210,255,.9)', null); }
  } else if (k === 'harpoon') {
    shaft(14, 1.4, '#9a7048'); const tx = dx * 14, ty = dy * 14;
    ctx.fillStyle = '#d8dce4'; ctx.beginPath(); ctx.moveTo(tx + dx * 4, ty + dy * 4); ctx.lineTo(tx + px * 2, ty + py * 2); ctx.lineTo(tx - px * 2, ty - py * 2); ctx.closePath(); ctx.fill(); ctx.strokeStyle = POUT; ctx.lineWidth = 0.7; ctx.stroke();
  } else if (k === 'sword') {
    shaft(11, 1.8, '#e0e6f0'); line([px * 2.5, py * 2.5], [-px * 2.5, -py * 2.5], '#c9a25a', 1.6);
  } else if (k === 'club') {
    shaft(7, 2.2, '#8a6040'); circ(dx * 8, dy * 8, 2.4, '#7a5030', POUT, 0.7);
  }
  ctx.restore();
}
