'use strict';
/* =========================================================
   L'ARCHIPEL DE LUMÉRITE — sons et musique générés (Web Audio)
   Aucun fichier audio : tout est synthétisé en direct.
   Le son démarre au premier toucher (règle des navigateurs).
   ========================================================= */
const AU = { ctx: null, master: null, music: null, sfxG: null, playing: false, step: 0, nextT: 0 };
const audioOpt = () => (window.S && S.opts) || { music: true, sfx: true };
function audioInit() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const c = AU.ctx = new AC();
  AU.master = c.createGain(); AU.master.gain.value = 0.8; AU.master.connect(c.destination);
  // petite réverbération (bruit qui décroît) pour donner de l'espace
  const rev = c.createConvolver(), len = c.sampleRate * 2.2, ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
  rev.buffer = ir; const revG = c.createGain(); revG.gain.value = 0.35; rev.connect(revG); revG.connect(AU.master);
  AU.rev = rev;
  AU.music = c.createGain(); AU.music.gain.value = audioOpt().music ? 0.22 : 0; AU.music.connect(AU.master); AU.music.connect(rev);
  AU.sfxG = c.createGain(); AU.sfxG.gain.value = audioOpt().sfx ? 0.5 : 0; AU.sfxG.connect(AU.master); AU.sfxG.connect(rev);
  AU.nextT = c.currentTime + 0.3; AU.playing = true;
  setInterval(musicTick, 120);
}
function audioApply() {
  if (!AU.ctx) return;
  const o = audioOpt(), t = AU.ctx.currentTime;
  AU.music.gain.setTargetAtTime(o.music ? 0.22 : 0, t, 0.3);
  AU.sfxG.gain.setTargetAtTime(o.sfx ? 0.5 : 0, t, 0.05);
}
const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);
function tone(freq, t, dur, { type = 'sine', vol = 0.3, attack = 0.01, release = 0.2, dest, detune = 0, glide = 0, filter = 0 } = {}) {
  const c = AU.ctx, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * glide), t + dur); o.detune.value = detune;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.setTargetAtTime(0, t + Math.max(attack, dur - release), release / 3);
  let node = o;
  if (filter) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; o.connect(f); node = f; }
  node.connect(g); g.connect(dest || AU.sfxG);
  o.start(t); o.stop(t + dur + release * 2);
}
function noise(t, dur, { vol = 0.3, freq = 1200, q = 1, type = 'bandpass', dest } = {}) {
  const c = AU.ctx, len = Math.ceil(c.sampleRate * dur), b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = b; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(dest || AU.sfxG); s.start(t);
}
/* ---------- bruitages ---------- */
let lastSfx = {};
function sfx(k) {
  if (!AU.ctx || !audioOpt().sfx) return;
  const t = AU.ctx.currentTime;
  if (lastSfx[k] && t - lastSfx[k] < 0.05) return; lastSfx[k] = t;
  switch (k) {
    case 'click': tone(880, t, 0.05, { type: 'triangle', vol: 0.12, release: 0.05 }); break;
    case 'collect': [76, 81, 88].forEach((n, i) => tone(NOTE(n), t + i * 0.06, 0.18, { type: 'triangle', vol: 0.18 })); break;
    case 'coin': tone(NOTE(88), t, 0.08, { type: 'square', vol: 0.08, filter: 3000 }); tone(NOTE(93), t + 0.07, 0.2, { type: 'square', vol: 0.08, filter: 3000 }); break;
    case 'build': noise(t, 0.12, { vol: 0.25, freq: 600, q: 2 }); noise(t + 0.15, 0.1, { vol: 0.2, freq: 900, q: 2 }); break;
    case 'done': [72, 76, 79, 84].forEach((n, i) => tone(NOTE(n), t + i * 0.08, 0.35, { type: 'triangle', vol: 0.18 })); tone(NOTE(96), t + 0.32, 0.6, { vol: 0.1 }); break;
    case 'hit': noise(t, 0.08, { vol: 0.25, freq: 1800, q: 3 }); tone(160, t, 0.08, { type: 'square', vol: 0.06, glide: 0.5 }); break;
    case 'boom': noise(t, 0.6, { vol: 0.5, freq: 300, type: 'lowpass' }); tone(90, t, 0.5, { vol: 0.35, glide: 0.4 }); break;
    case 'shoot': noise(t, 0.15, { vol: 0.3, freq: 500, type: 'lowpass' }); tone(220, t, 0.12, { type: 'sawtooth', vol: 0.05, glide: 0.3, filter: 900 }); break;
    case 'alarm': for (let i = 0; i < 3; i++) { tone(NOTE(81), t + i * 0.5, 0.22, { type: 'sawtooth', vol: 0.09, filter: 1600 }); tone(NOTE(76), t + i * 0.5 + 0.24, 0.22, { type: 'sawtooth', vol: 0.09, filter: 1600 }); } break;
    case 'recruit': [67, 71, 74, 79, 83, 86].forEach((n, i) => tone(NOTE(n), t + i * 0.07, 0.4, { type: 'triangle', vol: 0.14 })); noise(t, 0.6, { vol: 0.08, freq: 6000, q: 0.5, type: 'highpass' }); break;
    case 'win': [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => tone(NOTE(n), t + i * 0.1, 0.8, { type: 'triangle', vol: 0.16 })); break;
    case 'lose': [67, 63, 60, 55].forEach((n, i) => tone(NOTE(n), t + i * 0.18, 0.5, { type: 'triangle', vol: 0.15 })); break;
    case 'open': tone(NOTE(79), t, 0.1, { type: 'sine', vol: 0.1, glide: 1.5 }); break;
  }
}
/* ---------- musique d'ambiance (composition originale, générée) ---------- */
// progression lente en ré dorien : nappes + arpège léger, plus sombre pendant une vague de radiations
const PROG = [[50, 57, 62, 65, 69], [48, 55, 60, 64, 67], [46, 53, 58, 62, 65], [45, 52, 57, 60, 64]];
const PROG_STORM = [[50, 57, 62, 65, 68], [49, 56, 61, 64, 68], [46, 53, 58, 61, 65], [45, 52, 57, 60, 63]];
function musicTick() {
  if (!AU.ctx || !AU.playing || AU.ctx.state !== 'running') return;
  const c = AU.ctx, beat = 0.5;
  while (AU.nextT < c.currentTime + 0.4) {
    const t = AU.nextT, step = AU.step, bar = Math.floor(step / 16) % 4, storm = window.S && S.storm && S.storm.on;
    const ch = (storm ? PROG_STORM : PROG)[bar];
    if (step % 16 === 0) for (let i = 0; i < 3; i++) { // nappe
      tone(NOTE(ch[i] + 12 * (i === 0 ? 0 : 0)), t, beat * 16, { type: 'sawtooth', vol: 0.05, attack: 1.5, release: 2, dest: AU.music, detune: (i - 1) * 7, filter: storm ? 500 : 900 });
      tone(NOTE(ch[i] + 12), t, beat * 16, { type: 'sine', vol: 0.04, attack: 2, release: 2, dest: AU.music });
    }
    if (step % 16 === 0) tone(NOTE(ch[0] - 12), t, beat * 15, { type: 'sine', vol: 0.12, attack: 0.5, release: 1.5, dest: AU.music });
    const pat = [0, -1, 2, -1, 3, 4, -1, 2, 1, -1, 3, -1, 4, 3, 2, -1];
    const nn = pat[step % 16];
    if (nn >= 0 && (step % 32 < 16 || Math.random() < 0.6)) tone(NOTE(ch[nn] + 12), t, 0.6, { type: 'triangle', vol: storm ? 0.035 : 0.05, attack: 0.01, release: 0.5, dest: AU.music });
    AU.step++; AU.nextT += beat;
  }
}
// premier toucher : démarre l'audio ; chaque bouton fait un petit clic
addEventListener('pointerdown', () => audioInit(), { capture: true });
document.addEventListener('click', e => { if (e.target.closest('button')) sfx('click'); }, true);
