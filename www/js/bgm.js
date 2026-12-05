/* BGM：その場で合成する和風の曲（音声ファイルなし・著作権の心配なし）
   cool  ＝ かっこいい（三味線と太鼓）
   calm  ＝ のんびり（雅楽の笙と琴、龍笛）
   hype  ＝ ドーパミン（祭り太鼓と鉦、速い琴）
   audio/bgm_<名前>.mp3 を置けば、そちらを優先して流す（あとで本物の曲に差し替えられる） */
(function () {
  'use strict';
  let ctx = null, out = null, master = null, timer = null, style = 'off', step = 0, nextT = 0, vol = 0.55, src = null, srcG = null, lvl = 1, playId = 0;
  const STY = {
    cool: { bpm: 126, root: 164.81, scale: [0, 1, 5, 7, 8], name: 'かっこいい' },
    calm: { bpm: 58, root: 146.83, scale: [0, 1, 5, 7, 8], name: 'のんびり' },
    hype: { bpm: 150, root: 146.83, scale: [0, 2, 5, 7, 9], name: 'ドーパミン' },
    /* ゆっくりの2曲（ふだんは audio/bgm_engawa.mp3・bgm_tsukimi.mp3 を流す。ファイルがないときだけ合成） */
    engawa: { bpm: 44, root: 146.83, scale: [0, 2, 5, 7, 9], name: 'ゆったり' },
    tsukimi: { bpm: 40, root: 146.83, scale: [0, 1, 5, 7, 8], name: 'しずか' }
  };
  let seed = 1; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const fq = (st, deg, oct) => { const sc = st.scale, n = Math.floor(deg / 5), i = ((deg % 5) + 5) % 5; return st.root * Math.pow(2, (sc[i] + 12 * n) / 12 + (oct || 0)); };

  function ensure() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = lvl; out = ctx.createGain(); out.gain.value = 0; out.connect(master); master.connect(comp); comp.connect(ctx.destination);
    return true;
  }
  /* ---- 楽器 ---- */
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  let noiseBuf = null;
  function noise() { if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = ctx.createBufferSource(); s.buffer = noiseBuf; return s; }
  function koto(t, f, v, len) {
    const g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(4200, t); lp.frequency.exponentialRampToValueAtTime(900, t + 0.6);
    for (const [type, mul, amp] of [['triangle', 1, 1], ['sine', 2, 0.35], ['sine', 3.01, 0.12]]) {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f * mul * 1.03, t); o.frequency.exponentialRampToValueAtTime(f * mul, t + 0.03);
      og.gain.value = amp; o.connect(og); og.connect(g); o.start(t); o.stop(t + (len || 1.6));
    }
    env(g, t, 0.004, 0.22 * v, len || 1.5); g.connect(lp); lp.connect(out);
  }
  function shami(t, f, v) {
    const o = ctx.createOscillator(), bp = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = f;
    bp.type = 'bandpass'; bp.frequency.value = f * 3; bp.Q.value = 1.4; o.connect(bp); bp.connect(g); env(g, t, 0.003, 0.32 * v, 0.32); g.connect(out); o.start(t); o.stop(t + 0.4);
    const n = noise(), ng = ctx.createGain(), nb = ctx.createBiquadFilter(); nb.type = 'bandpass'; nb.frequency.value = 2500; n.connect(nb); nb.connect(ng); env(ng, t, 0.001, 0.08 * v, 0.03); ng.connect(out); n.start(t); n.stop(t + 0.05);
  }
  function taiko(t, v, big) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(big ? 120 : 160, t); o.frequency.exponentialRampToValueAtTime(big ? 42 : 70, t + 0.25);
    o.connect(g); env(g, t, 0.003, (big ? 0.9 : 0.5) * v, big ? 0.55 : 0.25); g.connect(out); o.start(t); o.stop(t + 0.7);
    const n = noise(), nl = ctx.createBiquadFilter(), ng = ctx.createGain(); nl.type = 'lowpass'; nl.frequency.value = 600; n.connect(nl); nl.connect(ng); env(ng, t, 0.002, 0.25 * v, 0.08); ng.connect(out); n.start(t); n.stop(t + 0.12);
  }
  function shime(t, v) {
    const n = noise(), b = ctx.createBiquadFilter(), g = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = 1900; b.Q.value = 3; n.connect(b); b.connect(g); env(g, t, 0.001, 0.35 * v, 0.05); g.connect(out); n.start(t); n.stop(t + 0.08);
    const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = 420; o.connect(og); env(og, t, 0.001, 0.12 * v, 0.06); og.connect(out); o.start(t); o.stop(t + 0.1);
  }
  function kane(t, v) {
    for (const [f, a] of [[1180, 1], [1730, 0.6], [2610, 0.4], [3390, 0.25]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; o.connect(g); env(g, t, 0.001, 0.06 * v * a, 0.22); g.connect(out); o.start(t); o.stop(t + 0.3); }
  }
  function fue(t, f, dur, v, glideFrom) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'sine'; o2.type = 'triangle'; o2.frequency.value = f * 2;
    if (glideFrom) { o.frequency.setValueAtTime(glideFrom, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.12); } else o.frequency.value = f;
    lfo.frequency.value = 5.2; lg.gain.value = f * 0.009; lfo.connect(lg); lg.connect(o.frequency);
    const g2 = ctx.createGain(); g2.gain.value = 0.12; o2.connect(g2); g2.connect(g); o.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.13 * v, t + 0.09); g.gain.setValueAtTime(0.13 * v, t + Math.max(0.1, dur - 0.15)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.1);
    const n = noise(), nb = ctx.createBiquadFilter(), ng = ctx.createGain(); nb.type = 'bandpass'; nb.frequency.value = f * 2; nb.Q.value = 6; n.connect(nb); nb.connect(ng); ng.gain.value = 0.02 * v; ng.connect(g);
    g.connect(out); for (const x of [o, o2, lfo, n]) { x.start(t); x.stop(t + dur + 0.2); }
  }
  function sho(t, fs, dur, v) {
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05 * v, t + 1.2); g.gain.setValueAtTime(0.05 * v, t + dur - 1); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; g.connect(lp); lp.connect(out);
    for (const f of fs) for (const d of [-4, 4]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; const og = ctx.createGain(); og.gain.value = 0.18; o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 0.8); }
  }
  function bass(t, f, len, v) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; o.connect(g); env(g, t, 0.005, 0.28 * v, len); g.connect(out); o.start(t); o.stop(t + len + 0.1); }

  /* ---- 曲（16分音符ごとに呼ばれる。s=小節内の位置0-15、bar=小節番号） ---- */
  const mel = { deg: 7, hold: 0 };
  function walk(lo, hi) { mel.deg = Math.max(lo, Math.min(hi, mel.deg + [-2, -1, -1, 1, 1, 2, 0][Math.floor(rnd() * 7)])); return mel.deg; }
  const SONG = {
    cool(t, s, bar, st, sp) {
      const B = bar % 8;
      if (s === 0) taiko(t, 1, true); if (s === 6 || s === 10) taiko(t, 0.7); if (s === 8 && B % 2) taiko(t, 0.8, true);
      if (s === 4 || s === 12) shime(t, 0.8); if (B === 7 && s >= 12) shime(t, 0.6);
      const riff = [0, -1, 0, 3, -1, 2, -1, 1, 0, -1, 0, 3, 4, -1, 3, 2], up = B >= 4 ? 2 : 0;
      if (riff[s] >= 0) shami(t, fq(st, riff[s] + up, -1), s % 4 === 0 ? 1 : 0.7);
      if (B >= 4 && s % 8 === 0) { const prev = fq(st, mel.deg, 1); const d = walk(3, 10); fue(t, fq(st, d, 1), sp * 7.5, 1, rnd() < 0.3 ? prev : 0); }
      if (s === 0 && B === 0) kane(t, 1);
    },
    calm(t, s, bar, st, sp) {
      const B = bar % 8;
      if (s === 0 && B % 2 === 0) { const ch = [[0, 2, 3, 5, 7], [1, 3, 4, 6], [0, 3, 5, 7], [2, 4, 5, 7]][(B / 2) | 0]; sho(t, ch.map(d => fq(st, d, 0)), sp * 32, 1.4); }
      if (s % 4 === 0 && rnd() < (s === 0 ? 1 : 0.55)) { const base = [0, 2, 3, 5][Math.floor(rnd() * 4)]; koto(t, fq(st, base + (s / 4), 0), 1.3, 2.4); if (rnd() < 0.3) koto(t + sp * 0.5, fq(st, base + 2 + s / 4, 0), 0.5, 2); }
      if (s === 8 && B >= 2) { const prev = fq(st, mel.deg, 1); fue(t, fq(st, walk(2, 9), 1), sp * 7, 1.2, rnd() < 0.5 ? prev : 0); }
      if (s === 0) shime(t, 0.25);
    },
    hype(t, s, bar, st, sp) {
      const B = bar % 8;
      if (s % 4 === 0) taiko(t, s === 0 ? 1 : 0.85, s === 0 || s === 8);
      shime(t, s % 2 ? 0.35 : 0.55);
      if ([2, 6, 7, 10, 14, 15].includes(s)) kane(t, s % 2 ? 0.6 : 1);
      const prog = [0, 0, 3, 4, 0, 0, 2, 4][B];
      if (s % 4 === 0 || s === 6 || s === 14) bass(t, fq(st, prog, -1), sp * 1.6, 1);
      const arp = [0, 2, 4, 5, 7, 5, 4, 2];
      if (B >= 2) koto(t, fq(st, prog + arp[s % 8] + (s >= 8 && B % 2 ? 2 : 0), 0), s % 4 === 0 ? 0.9 : 0.55, 0.5);
      if (B >= 4 && s % 4 === 0) { fue(t, fq(st, walk(5, 12), 1), sp * 3.5, 0.75); }
      if (B === 7 && s === 8) { const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(5000, t + sp * 8); n.connect(f); f.connect(g); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + sp * 8); g.connect(out); n.start(t); n.stop(t + sp * 8.2); }
    }
  };
  SONG.engawa = SONG.tsukimi = (t, s, bar, st, sp) => SONG.calm(t, s, bar, st, sp);
  function tick() {
    const st = STY[style]; if (!st) return;
    const sp = 60 / st.bpm / 4;
    while (nextT < ctx.currentTime + 0.25) { SONG[style](nextT, step % 16, (step / 16) | 0, st, sp); nextT += sp; step++; }
  }
  /* ---- 操作 ---- */
  /* 差し替え用の曲ファイル一覧（ビルドで audio/manifest.json を作る） */
  const filesP = fetch('audio/manifest.json').then(r => r.ok ? r.json() : []).catch(() => []);
  async function fileFor(s) { const l = await filesP; const f = l.find(x => x.replace(/\.\w+$/, '') === 'bgm_' + s); return f ? 'audio/' + f : null; }
  /* 曲ファイルも <audio> ではなく Web Audio で流す。効果音と同じ AudioContext を使うので、
     iPhone で効果音（まちがいの音など）が鳴ったときに BGM の <audio> が止められてしまう問題が起きない */
  const bufs = {};
  function loadBuf(f) { return bufs[f] || (bufs[f] = fetch(f).then(r => r.arrayBuffer()).then(ab => new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej)))); }
  function resume() { if (ctx && ctx.state !== 'running') { try { ctx.resume().catch(() => { }); } catch (e) { } } }
  async function play(s) {
    if (!s || s === 'off') return stop();
    if (s === style && (timer || src)) { resume(); return; }
    stop(true); style = s; const my = ++playId;
    if (!ensure()) return; resume();
    const f = await fileFor(s);
    if (my !== playId) return;
    if (f) {
      try {
        const b = await loadBuf(f); if (my !== playId) return;
        const g = ctx.createGain(), n = ctx.createBufferSource(); n.buffer = b; n.loop = true; n.connect(g); g.connect(master);
        const t = ctx.currentTime; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 1.2); n.start(t);
        src = n; srcG = g; return;
      } catch (e) { bufs[f] = null; if (my !== playId) return; }
    }
    seed = { cool: 11, calm: 23, hype: 37, engawa: 41, tsukimi: 53 }[s] || 7; mel.deg = 7; step = 0; nextT = ctx.currentTime + 0.1;
    out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setValueAtTime(0.0001, ctx.currentTime); out.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + 1.2);
    timer = setInterval(tick, 60); tick();
  }
  function stop(quick) {
    style = 'off'; playId++;
    if (src) { const n = src, g = srcG, t = ctx.currentTime, d = quick ? 0.15 : 0.8; src = srcG = null; try { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); n.stop(t + d + 0.05); } catch (e) { } }
    if (timer) { clearInterval(timer); timer = null; }
    if (ctx && out) { const t = ctx.currentTime; out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(Math.max(out.gain.value, 0.0001), t); out.gain.exponentialRampToValueAtTime(0.0001, t + (quick ? 0.15 : 0.8)); }
  }
  /* 音量の段階（1＝ふつう、0.4＝メニュー画面の小さめ） */
  function level(x) {
    lvl = x; if (!master) return; const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(x, t + 0.6);
  }
  /* 見張り：流すはずなのに止まっていたら（iPhone の割り込みなど）、次のタップで再開する */
  function kick() { if (style !== 'off') resume(); }
  addEventListener('pointerdown', kick, true); addEventListener('touchend', kick, true);
  /* ためし聴き（設定画面） */
  let prevTimer = null;
  function preview(s) { clearTimeout(prevTimer); play(s); level(1); prevTimer = setTimeout(() => level(0.4), 9000); }
  document.addEventListener('visibilitychange', () => { if (document.hidden && ctx) ctx.suspend(); else if (ctx && style !== 'off') ctx.resume(); });
  /* 確認用：オフラインで数秒ぶん書き出して音量を測る */
  async function render(s, sec) {
    const save = [ctx, out]; const oc = new OfflineAudioContext(2, 44100 * sec, 44100);
    ctx = oc; const comp = oc.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; out = oc.createGain(); out.gain.value = vol; out.connect(comp); comp.connect(oc.destination);
    noiseBuf = null; seed = 7; const st = STY[s], sp = 60 / st.bpm / 4; let t = 0.05, k = 0;
    while (t < sec - 0.5) { SONG[s](t, k % 16, (k / 16) | 0, st, sp); t += sp; k++; }
    const buf = await oc.startRendering(); ctx = save[0]; out = save[1]; noiseBuf = null;
    const d = buf.getChannelData(0); let pk = 0, sum = 0; for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > pk) pk = a; sum += d[i] * d[i]; }
    return { peak: pk, rms: Math.sqrt(sum / d.length), buf };
  }
  window.Bgm = { play, stop, preview, render, level, kick, context: () => (ensure() ? ctx : null), styles: STY, get current() { return style; } };
})();
