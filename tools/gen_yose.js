/* 寄せの問題をつくる（終盤の部分図）。
   寄せの決め手：王手ではない一手で、どう受けても詰む（エンジンが詰みを読み切る）。次善手では詰まない。
   王手で寄せる：王手から7手以上で詰む。初手がただ一つ。
   使い方: FSF_BIN=... node tools/gen_yose.js <出力.json> <分> <seed> */
const fs = require('fs');
const S = require('../src/shogi.js'), { Engine } = require('./fsf.js');
const OUT = process.argv[2], MIN = +process.argv[3] || 10, SEED = +process.argv[4] || 1;
let st = SEED >>> 0; const rnd = () => { st ^= st << 13; st >>>= 0; st ^= st >> 17; st ^= st << 5; st >>>= 0; return st / 4294967296; };
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[Math.floor(rnd() * a.length)];
const P = 1, L = 2, N = 3, SV = 4, G = 5, B = 6, R = 7, K = 8, TO = 9, UMA = 13, RYU = 14;
function countUsed(p) { const u = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 }; for (let i = 0; i < 81; i++) { const t = Math.abs(p.b[i]); if (t && t !== K) u[S.unpromote(t)]++; } for (const s of [0, 1]) for (let t = 1; t <= 7; t++) u[t] += p.h[s][t]; return u; }
function fileHasPawn(p, c, side) { const v = side === 0 ? P : -P; for (let r = 0; r < 9; r++) if (p.b[r * 9 + c] === v) return true; return false; }
function dead(t, r, side) { const rr = side === 0 ? r : 8 - r; return ((t === P || t === L) && rr === 0) || (t === N && rr <= 1); }
function place(p, t, side, sq) { if (sq < 0 || sq > 80 || p.b[sq]) return false; const r = (sq / 9) | 0, c = sq % 9, base = S.unpromote(t); if (t === base && dead(t, r, side)) return false; if (t === P && fileHasPawn(p, c, side)) return false; if (countUsed(p)[base] + 1 > S.FULL[base]) return false; p.b[sq] = side === 0 ? t : -t; return true; }
const at = (r, c) => (r >= 0 && r < 9 && c >= 0 && c < 9) ? r * 9 + c : -1;
function gen() {
  const p = S.emptyPos(); p.side = 0;
  const gk = at(ri(0, 1), pick([0, 1, 1, 2, 6, 7, 7, 8])); p.b[gk] = -K;
  const r0 = (gk / 9) | 0, c0 = gk % 9;
  /* 後手の囲い（美濃・矢倉くずれ風に、玉のまわりへ金銀歩） */
  for (let i = 0, n = ri(3, 6), tr = 0; i < n && tr < 40; tr++) if (place(p, pick([G, G, SV, SV, P, P, P, N, L]), 1, at(r0 + ri(0, 2), c0 + ri(-2, 2)))) i++;
  /* 先手の攻め駒（と金・龍・馬・金銀・桂香） */
  for (let i = 0, n = ri(1, 3), tr = 0; i < n && tr < 40; tr++) if (place(p, pick([TO, TO, RYU, UMA, G, SV, N, L, P, R, B]), 0, at(r0 + ri(1, 4), c0 + ri(-3, 3)))) i++;
  const sk = at(ri(7, 8), pick([0, 1, 2, 6, 7, 8])); if (p.b[sk]) return null; p.b[sk] = K;
  const s0 = (sk / 9) | 0, sc = sk % 9;
  for (let i = 0, n = ri(2, 4), tr = 0; i < n && tr < 40; tr++) if (place(p, pick([G, G, SV, SV, P, P]), 0, at(s0 - ri(0, 2), sc + ri(-2, 2)))) i++;
  for (let i = 0, n = ri(0, 2), tr = 0; i < n && tr < 40; tr++) if (place(p, pick([TO, RYU, UMA, G, SV, N]), 1, at(s0 - ri(1, 3), sc + ri(-3, 3)))) i++;
  const u = countUsed(p);
  for (let i = 0, n = ri(1, 3); i < n; i++) { const t = pick([G, SV, SV, N, L, P, P, B, R]); if (countUsed(p)[t] < S.FULL[t]) p.h[0][t]++; }
  for (let i = 0, n = ri(0, 3); i < n; i++) { const t = pick([P, P, SV, G, N, L]); if (countUsed(p)[t] < S.FULL[t]) p.h[1][t]++; }
  if (S.inCheck(p, 0) || S.inCheck(p, 1)) return null;
  return p;
}
(async () => {
  const e = new Engine(); await e.init({ Threads: 1, Hash: 32 });
  const out = [], seen = new Set(), cnt = {}, t0 = Date.now(); let tries = 0;
  while (Date.now() - t0 < MIN * 60000) {
    tries++; const p = gen(); if (!p) continue;
    const sf = S.toSfen(p); if (seen.has(sf)) continue; seen.add(sf);
    const a = await e.analyze(sf, { depth: 9, multipv: 2 });
    const [b1, b2] = a.lines; if (!b1 || !b2 || !(b1.score > 29000)) continue;
    const m = S.legal(p).find(x => S.moveUsi(x) === b1.pv[0]); if (!m) continue;
    const q = S.play(p, m), check = S.inCheck(q, 1);
    let f = null;
    if (!check && b1.mate >= 3 && b2.score < 29000) f = '寄せの決め手';
    else if (check && b1.mate >= 7 && b2.score < 29000) f = '王手で寄せる';
    if (!f || (cnt[f] || 0) >= 90) continue;
    /* 深く読み直して確かめる */
    const c = await e.analyze(sf, { movetime: 900, multipv: 2 });
    const [c1, c2] = c.lines; if (!c1 || !c2 || c1.pv[0] !== b1.pv[0] || !(c1.score > 29000) || c2.score > 29000) continue;
    let pp = p; const pv = [];
    for (const u of c1.pv.slice(0, f === '寄せの決め手' ? 3 : 5)) { const mm = S.legal(pp).find(x => S.moveUsi(x) === u); if (!mm) break; pv.push(u); pp = S.play(pp, mm); }
    const ja = S.moveJa(p, m);
    const e1 = f === '寄せの決め手' ? ja + '。王手ではないが、玉の逃げ道をふさいで、どう受けても詰む「必至」の形。王手ばかりが寄せではない。' : ja + 'から王手を続けると、玉は逃げ切れない。' + Math.ceil(c1.mate / 2) + '手目までに詰む。';
    out.push({ k: 'nx', s: sf, a: c1.pv[0], pv, f, e: e1, d: f === '寄せの決め手' ? 4 : 4, part: 1 });
    cnt[f] = (cnt[f] || 0) + 1;
    if (out.length % 5 === 0) { fs.writeFileSync(OUT, JSON.stringify(out)); console.error(((Date.now() - t0) / 60000).toFixed(1) + '分 試行', tries, JSON.stringify(cnt)); }
    if ((cnt['寄せの決め手'] || 0) >= 90 && (cnt['王手で寄せる'] || 0) >= 90) break;
  }
  fs.writeFileSync(OUT, JSON.stringify(out)); console.error('done 試行', tries, JSON.stringify(cnt)); e.quit(); process.exit(0);
})();
