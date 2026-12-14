/* 演出（墨・集中線・爆発）と効果音（合成）。画像・音声ファイルを使わない */
(function () {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let INK = '#15130f', SHU = '#cf2a1f', PAPER = '#fffcf5', KOMA = '#f3e2bc';
  function setTheme(t) { if (t === 'fire') { INK = '#ff5a17'; SHU = '#ffc03a'; PAPER = '#fff1c9'; } else { INK = '#15130f'; SHU = '#cf2a1f'; PAPER = '#fffcf5'; } }
  const cv = document.createElement('canvas'); cv.id = 'fx'; document.body.appendChild(cv);
  const cx = cv.getContext('2d'); let W = 0, H = 0, parts = [], running = false, lastT = 0;
  function resize() { const d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0); }
  addEventListener('resize', resize); resize();
  function add(o) { o.age = -(o.delay || 0); parts.push(o); if (!running) { running = true; lastT = 0; requestAnimationFrame(loop); } }
  function loop(t) {
    const dt = lastT ? Math.min(50, t - lastT) : 16; lastT = t; cx.clearRect(0, 0, W, H);
    parts = parts.filter(p => { p.age += dt; if (p.age < 0) return true; const a = p.age / p.life; if (a >= 1) return false; draw(p, a, dt); return true; });
    if (parts.length) requestAnimationFrame(loop); else { running = false; cx.clearRect(0, 0, W, H); }
  }
  function draw(p, a, dt) {
    cx.save();
    if (p.k === 'focus') {
      cx.globalAlpha = 1 - a; cx.fillStyle = p.c;
      for (const l of p.lines) { const r1 = p.rIn + l.j + (1 - a) * 20, r2 = p.rOut, an = l.an, w = l.w; cx.beginPath(); cx.moveTo(p.x + Math.cos(an - w / r2) * r2, p.y + Math.sin(an - w / r2) * r2); cx.lineTo(p.x + Math.cos(an) * r1, p.y + Math.sin(an) * r1); cx.lineTo(p.x + Math.cos(an + w / r2) * r2, p.y + Math.sin(an + w / r2) * r2); cx.fill(); }
    } else if (p.k === 'star') {
      const s = Math.min(1, a * 4) * (1 + a * .3); cx.globalAlpha = a < .6 ? 1 : 1 - (a - .6) / .4; cx.translate(p.x, p.y); cx.scale(s, s); cx.beginPath();
      p.pts.forEach((q, i) => { const x = Math.cos(q.an) * q.r, y = Math.sin(q.an) * q.r; i ? cx.lineTo(x, y) : cx.moveTo(x, y); }); cx.closePath(); cx.fillStyle = p.fill; cx.fill(); cx.lineWidth = p.lw; cx.strokeStyle = INK; cx.stroke();
    } else if (p.k === 'ring') {
      cx.globalAlpha = 1 - a; cx.lineWidth = p.w * (1 - a) + 1; cx.strokeStyle = p.c; cx.beginPath(); cx.arc(p.x, p.y, p.r0 + (p.r1 - p.r0) * (1 - Math.pow(1 - a, 3)), 0, Math.PI * 2); cx.stroke();
    } else if (p.k === 'drop') {
      p.vy += .35 * dt / 16; p.x += p.vx * dt / 16; p.y += p.vy * dt / 16; cx.globalAlpha = 1 - a; cx.fillStyle = p.c; cx.beginPath(); cx.arc(p.x, p.y, p.s * (1 - a * .5), 0, Math.PI * 2); cx.fill();
    } else if (p.k === 'shard') {
      p.x += p.vx * dt / 16; p.y += p.vy * dt / 16; p.vy += .25 * dt / 16; p.rot += p.vr * dt / 16; cx.globalAlpha = 1 - a; cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillStyle = p.c; cx.fillRect(-p.s / 2, -p.s / 5, p.s, p.s / 2.5);
    } else if (p.k === 'confetti') {
      p.x += p.vx * dt / 16; p.y += p.vy * dt / 16; p.vy += .12 * dt / 16; p.rot += p.vr * dt / 16; cx.globalAlpha = a < .8 ? 1 : (1 - a) * 5; cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillStyle = p.c; cx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
    }
    cx.restore();
  }
  function focus(x, y, rIn, rOut, n, c, life, delay) { const lines = []; for (let i = 0; i < n; i++) lines.push({ an: Math.random() * Math.PI * 2, w: 2 + Math.random() * Math.random() * rOut * .014, j: Math.random() * rIn * .6 }); add({ k: 'focus', x, y, rIn, rOut, lines, c, life: life || 420, delay }); }
  function star(x, y, r, fill, life, delay) { const pts = [], n = 12 + (Math.random() * 6 | 0); for (let i = 0; i < n * 2; i++) pts.push({ an: i / (n * 2) * Math.PI * 2, r: i % 2 ? r * (.35 + Math.random() * .15) : r * (.75 + Math.random() * .4) }); add({ k: 'star', x, y, pts, fill, lw: Math.max(2, r * .05), life: life || 380, delay }); }
  function ring(x, y, r1, w, c, life, delay) { add({ k: 'ring', x, y, r0: 4, r1, w, c, life: life || 420, delay }); }
  function splat(x, y, n, sz, c) { for (let i = 0; i < n; i++) { const an = Math.random() * Math.PI * 2, v = (2 + Math.random() * 8) * sz; add({ k: 'drop', x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v - 2, s: (1.5 + Math.random() * 4) * sz, c: c || INK, life: 420 + Math.random() * 380 }); } }
  function shards(x, y, n, sz) { for (let i = 0; i < n; i++) { const an = Math.random() * Math.PI * 2, v = (4 + Math.random() * 9) * sz; add({ k: 'shard', x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v - 3, s: (8 + Math.random() * 12) * sz, rot: an, vr: (Math.random() - .5) * .5, c: Math.random() < .5 ? KOMA : INK, life: 600 + Math.random() * 400 }); } }
  const calm = () => document.body.classList.contains('calm');
  function shake(mag, dur) {
    if (calm()) return;
    if (reduce) mag *= .15; const el = document.getElementById('app'), t0 = performance.now();
    (function f(t) { const a = (t - t0) / dur; if (a >= 1) { el.style.transform = ''; return; } const m = mag * (1 - a); el.style.transform = 'translate(' + ((Math.random() * 2 - 1) * m).toFixed(1) + 'px,' + ((Math.random() * 2 - 1) * m).toFixed(1) + 'px)'; requestAnimationFrame(f); })(t0);
  }
  function stamp(txt, size, rot, dur, color) {
    const d = document.createElement('div'); d.className = 'stamp'; d.textContent = txt; d.style.fontSize = size + 'px'; if (color) d.style.color = color; document.body.appendChild(d);
    const k = [{ transform: 'translate(-50%,-50%) scale(3) rotate(' + rot + 'deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(.92) rotate(' + rot + 'deg)', opacity: 1, offset: .22 }, { transform: 'translate(-50%,-50%) scale(1) rotate(' + rot + 'deg)', opacity: 1, offset: .75 }, { transform: 'translate(-50%,-62%) scale(1.04) rotate(' + rot + 'deg)', opacity: 0 }];
    d.animate(reduce ? [{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 1, offset: .8 }, { opacity: 0 }] : k, { duration: dur, easing: 'cubic-bezier(.2,.9,.3,1)' }).onfinish = () => d.remove();
  }
  function flash(o) { if (reduce || calm()) return; const f = document.getElementById('flash'); if (f) f.animate([{ opacity: o }, { opacity: 0 }], { duration: 140 }); }
  function confetti(n) { if (reduce || calm()) return; for (let i = 0; i < n; i++) add({ k: 'confetti', x: Math.random() * W, y: -20 - Math.random() * H * .3, vx: (Math.random() - .5) * 3, vy: 2 + Math.random() * 4, s: 8 + Math.random() * 8, rot: Math.random() * 6, vr: (Math.random() - .5) * .3, c: [SHU, INK, KOMA, '#d9a520'][i % 4], life: 1800 + Math.random() * 1200 }); }

  /* 爆発：lv 1〜6 で派手さが変わる */
  function boom(x, y, lv, word, cell) {
    lv = Math.max(1, Math.min(6, lv)); const big = Math.min(W, H);
    if (reduce || calm()) { if (word) stamp(word, 54, -6, 700); return; }
    flash(.12 + lv * .04); shake(4 + lv * 3, 200 + lv * 40); if (lv >= 3) buzz(lv >= 6 ? [40, 30, 70] : 12 + lv * 6);
    focus(x, y, big * .08, big * .9, 30 + lv * 14, INK, 300 + lv * 40);
    star(x, y, (cell || 40) * (1 + lv * .25), PAPER, 380);
    ring(x, y, big * (.25 + lv * .08), 8 + lv * 2, INK, 460);
    if (lv >= 3) ring(x, y, big * (.45 + lv * .06), 6, SHU, 560, 90);
    splat(x, y, 8 + lv * 5, 1 + lv * .12);
    if (lv >= 2) shards(x, y, 4 + lv * 4, 1 + lv * .1);
    if (lv >= 4) focus(W / 2, H * .42, big * .25, big * 1.2, 60, SHU, 380, 80);
    if (word) stamp(word, Math.round(50 + lv * 9), -8 + Math.random() * 10, 620 + lv * 50);
  }
  /* 端末の振動（対応端末のみ。演出オフでは振動しない） */
  function buzz(p) { if (calm() || reduce) return; try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { } }
  function soft(x, y) { if (reduce || calm()) return; ring(x, y, 46, 4, INK, 360); splat(x, y, 6, .7); }

  /* ---------- 音 ---------- */
  let AC = null, MAST = null, NB = null, on = true;
  function initAudio() {
    try {
      if (!AC) {
        AC = (window.Bgm && Bgm.context && Bgm.context()) || new (window.AudioContext || window.webkitAudioContext)(); MAST = AC.createGain(); /* BGM と同じ AudioContext を使う */ MAST.gain.value = .55;
        const cp = AC.createDynamicsCompressor(); MAST.connect(cp); cp.connect(AC.destination);
        NB = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = NB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (AC.state === 'suspended') AC.resume();
    } catch (e) { }
  }
  function O(type, f0, f1, t, dur, vol) { const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(MAST); o.start(t); o.stop(t + dur + .02); }
  function Nz(t, dur, vol, type, f0, f1) { const s = AC.createBufferSource(); s.buffer = NB; const f = AC.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur); const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f); f.connect(g); g.connect(MAST); s.start(t); s.stop(t + dur); }
  function sfx(n, lv) {
    if (!AC || !on) return; const t = AC.currentTime + .005; lv = lv || 1;
    try {
      switch (n) {
        case 'tap': O('triangle', 900, 700, t, .05, .14); break;
        case 'don': { const k = lv >= 2 ? 1 : .7; O('sine', 150, 46, t, .34, .6 * k); Nz(t, .18, .32 * k, 'lowpass', 2200, 140); O('triangle', 320, 160, t, .07, .12 * k); break; } /* ボタンの「どーん」 */
        case 'talk': O('triangle', 620 + Math.random() * 160, 560, t, .035, .05); break; /* カヤじいが話す音 */
        case 'move': Nz(t, .06, .5, 'bandpass', 2400, 1200); O('sine', 220, 120, t, .08, .4); break;
        case 'boom': O('sine', 160, 36, t, .5 + lv * .06, 1); Nz(t, .35 + lv * .05, .9, 'lowpass', 6000, 150); Nz(t, .08, .6, 'highpass', 3000);
          O('square', 520 + lv * 60, 1040 + lv * 120, t + .03, .12, .12); if (lv >= 3) O('sawtooth', 90, 40, t + .06, .6, .35);
          if (lv >= 5) [0, .08, .16].forEach((d, i) => O('triangle', 660 * Math.pow(1.26, i), 660 * Math.pow(1.26, i), t + .1 + d, .18, .18)); break;
        case 'good': O('triangle', 660, 660, t, .12, .2); O('triangle', 990, 990, t + .08, .18, .2); break;
        case 'ok': O('triangle', 520, 520, t, .1, .14); break;
        case 'miss': O('square', 180, 90, t, .28, .2); O('square', 120, 60, t + .12, .3, .18); break;
        case 'check': O('sawtooth', 440, 220, t, .25, .25); Nz(t, .2, .4, 'bandpass', 1500, 600); break;
        case 'start': O('sine', 120, 50, t, .4, .9); Nz(t, .25, .6, 'lowpass', 3000, 200); O('triangle', 880, 880, t + .15, .12, .2); break;
        case 'end': [523, 659, 784].forEach((f, i) => O('triangle', f, f, t + i * .1, .25, .22)); break;
        case 'win': [523, 659, 784, 1046].forEach((f, i) => O('triangle', f, f, t + i * .09, .3, .25)); Nz(t + .36, .4, .4, 'highpass', 5000); break;
        case 'lose': [392, 330, 262].forEach((f, i) => O('triangle', f, f * .98, t + i * .18, .35, .2)); break;
        case 'rankup': [523, 659, 784, 1046, 1318].forEach((f, i) => O('triangle', f, f, t + i * .1, .4, .25)); O('sine', 130, 60, t, .6, .8); Nz(t + .5, .6, .4, 'highpass', 5000); break;
      }
    } catch (e) { }
  }
  /* ボタンを押したら「どーん」。盤のマス・持ち駒・入力欄は除く（指す音とかぶるため） */
  addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button'); if (!b || b.disabled) return;
    if (b.closest('.cell,.hp,.hand,.board,[data-nodon]')) return;
    initAudio(); sfx('don', b.classList.contains('cta') ? 2 : 1);
  }, true);
  window.FX = { setTheme, boom, soft, stamp, buzz, shake, flash, confetti, sfx, initAudio, setSound: v => { on = v; }, reduce };
})();
