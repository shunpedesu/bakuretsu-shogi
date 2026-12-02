/* 手筋の「部分図」問題をつくる（教本と同じく、要所の駒だけを置いた局面）。
   ねらいの手筋の形を先に組み、エンジンがその一手を「ただ一つの好手」と認めたものだけ採用する。
   使い方: FSF_BIN=... node tools/gen_tesuji.js <出力.json> <分> <seed> */
const fs = require('fs');
const S = require('../src/shogi.js'), { Engine } = require('./fsf.js');
const OUT = process.argv[2], MIN = +process.argv[3] || 10, SEED = +process.argv[4] || 1;
let st = SEED >>> 0; const rnd = () => { st ^= st << 13; st >>>= 0; st ^= st >> 17; st ^= st << 5; st >>>= 0; return st / 4294967296; };
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[Math.floor(rnd() * a.length)];
const P = 1, L = 2, N = 3, SV = 4, G = 5, B = 6, R = 7, K = 8, TO = 9, UMA = 13, RYU = 14;
const VAL = { 1: 1, 2: 3, 3: 4, 4: 5, 5: 6, 6: 8, 7: 10, 8: 99, 9: 6, 10: 6, 11: 6, 12: 6, 13: 11, 14: 13 };
const NM = t => ({ 1: '歩', 2: '香', 3: '桂', 4: '銀', 5: '金', 6: '角', 7: '飛車', 8: '玉', 9: 'と金', 10: '成香', 11: '成桂', 12: '成銀', 13: '馬', 14: '龍' })[t];
function countUsed(p) { const u = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 }; for (let i = 0; i < 81; i++) { const t = Math.abs(p.b[i]); if (t && t !== K) u[S.unpromote(t)]++; } for (const s of [0, 1]) for (let t = 1; t <= 7; t++) u[t] += p.h[s][t]; return u; }
function fileHasPawn(p, c, side) { const v = side === 0 ? P : -P; for (let r = 0; r < 9; r++) if (p.b[r * 9 + c] === v) return true; return false; }
function dead(t, r, side) { const rr = side === 0 ? r : 8 - r; return ((t === P || t === L) && rr === 0) || (t === N && rr <= 1); }
function place(p, t, side, sq) { if (sq < 0 || sq > 80 || p.b[sq]) return false; const r = (sq / 9) | 0, c = sq % 9, base = S.unpromote(t); if (t === base && dead(t, r, side)) return false; if (t === P && fileHasPawn(p, c, side)) return false; if (countUsed(p)[base] + 1 > S.FULL[base]) return false; p.b[sq] = side === 0 ? t : -t; return true; }
function attacksFrom(q, sq) { const t = S.clone(q); t.side = q.b[sq] > 0 ? 0 : 1; return S.pseudo(t).filter(m => !m.drop && m.from === sq).map(m => m.to); }
const at = (r, c) => (r >= 0 && r < 9 && c >= 0 && c < 9) ? r * 9 + c : -1;
/* 玉と守り駒をそれらしく置く */
function base() {
  const p = S.emptyPos(); p.side = 0;
  const gk = at(ri(0, 1), ri(1, 7)); p.b[gk] = -K;
  for (let i = 0, n = ri(2, 4), tr = 0; i < n && tr < 30; tr++) { const s = at(((gk / 9) | 0) + ri(0, 2), gk % 9 + ri(-2, 2)); if (s !== gk && place(p, pick([G, G, SV, SV, P, P, P, N, L]), 1, s)) i++; }
  const sk = at(ri(7, 8), ri(1, 7)); if (p.b[sk]) return null; p.b[sk] = K;
  for (let i = 0, n = ri(2, 4), tr = 0; i < n && tr < 30; tr++) { const s = at(((sk / 9) | 0) - ri(0, 2), sk % 9 + ri(-2, 2)); if (s !== sk && place(p, pick([G, G, SV, SV, P, P, P, N, L]), 0, s)) i++; }
  return { p, gk, sk };
}
/* 後手に置いた駒と同じだけ、先手にも自陣に駒を置いて、駒の損得をそろえる */
function comp(p, ts) {
  const sk = S.kingSq(p, 0), r0 = (sk / 9) | 0, c0 = sk % 9;
  for (const t of ts) { const k = VAL[t] >= 8 ? 2 : 1; for (let i = 0; i < k; i++) for (let tr = 0; tr < 25; tr++) if (place(p, pick([G, SV, G, SV, P]), 0, at(r0 - ri(0, 2), c0 + ri(-3, 3)))) break; }
}
function finish(p) { /* 持ち駒：歩を少し。残りは後手の駒台へ置かない（部分図なので盤外） */
  const u = countUsed(p); if (u[P] + 2 <= 18) { p.h[0][P] += ri(0, 1); p.h[1][P] += ri(0, 2); }
  return p;
}
const FAMS = {
  'ふんどしの桂': () => fork(N, [R, B, G, G, SV, RYU, UMA]),
  '割り打ちの銀': () => fork(SV, [R, R, G, G, RYU, B]),
  '王手○取り': () => oteTori(),
  'たたきの歩': () => tataki(),
  '垂れ歩': () => tare()
};
function fork(t, bigs) {
  const b = base(); if (!b) return null; const { p } = b;
  const X = at(ri(1, 5), ri(0, 8)); if (X < 0 || p.b[X]) return null;
  const tmp = S.clone(p); tmp.b[X] = t; const A = attacksFrom(tmp, X).filter(s => !p.b[s] && s !== X);
  if (A.length < 2) return null;
  const s1 = pick(A), s2 = pick(A.filter(s => s !== s1)); if (s2 === undefined) return null;
  const t1 = pick(bigs), t2 = pick(bigs);
  if (!place(p, t1, 1, s1) || !place(p, t2, 1, s2)) return null;
  comp(p, [t1, t2]);
  
  p.h[0][t]++; if (countUsed(p)[t] > S.FULL[t]) return null;
  return { p: finish(p), X, t };
}
function oteTori() {
  const b = base(); if (!b) return null; const { p, gk } = b;
  const t = pick([B, B, N, G, SV, L]);
  /* 玉と大駒を同時にねらえる打ち場所を探す */
  const cands = [];
  for (let X = 0; X < 81; X++) { if (p.b[X]) continue; const tmp = S.clone(p); tmp.b[X] = t; const A = attacksFrom(tmp, X); if (A.includes(gk)) cands.push([X, A.filter(s => !p.b[s])]); }
  const ok = cands.filter(([, A]) => A.length); if (!ok.length) return null;
  const [X, A] = pick(ok);
  const tb = pick([R, R, RYU, B, UMA]); if (!place(p, tb, 1, pick(A))) return null; comp(p, [tb]);
  
  p.h[0][t]++; if (countUsed(p)[t] > S.FULL[t]) return null;
  return { p: finish(p), X, t };
}
function tataki() {
  const b = base(); if (!b) return null; const { p } = b;
  /* 後手の駒の頭（先手から見て一つ下）に歩を打つ形 */
  const Y = at(ri(1, 5), ri(0, 8)); if (Y < 0 || p.b[Y]) return null;
  const ty = pick([G, G, SV, R, B, L, N]); if (!place(p, ty, 1, Y)) return null; comp(p, [ty]);
  const X = Y + 9; if (X > 80 || p.b[X] || fileHasPawn(p, X % 9, 0)) return null;
  for (let i = 0; i < ri(0, 2); i++) place(p, pick([G, SV, N, L]), 0, at(ri(5, 8), ri(0, 8)));
  p.h[0][P] += 1; p.h[0][pick([P, SV, G, N])] += rnd() < 0.5 ? 1 : 0;
  return { p: finish(p), X, t: P };
}
function tare() {
  const b = base(); if (!b) return null; const { p } = b;
  const X = at(ri(2, 3), ri(0, 8)); if (X < 0 || p.b[X] || fileHasPawn(p, X % 9, 0) || p.b[X - 9]) return null;
  for (let i = 0; i < ri(1, 3); i++) place(p, pick([R, B, G, SV, N, L]), 0, at(ri(3, 8), ri(0, 8)));
  for (let i = 0; i < ri(0, 2); i++) place(p, pick([G, SV, N]), 1, at(ri(0, 2), ri(0, 8)));
  p.h[0][P] += 1;
  return { p: finish(p), X, t: P };
}
function explain(f, p, m) {
  const ja = S.moveJa(p, m), q = S.play(p, m);
  const tg = [...new Set(attacksFrom(q, m.to))].filter(s => q.b[s] < 0).map(s => -q.b[s]).sort((a, b) => VAL[b] - VAL[a]);
  const big = tg.filter(t => t !== K);
  if (f === 'ふんどしの桂') return ja + 'で' + NM(big[0]) + 'と' + NM(big[1]) + 'の両取り。桂は跳ねる駒なので、間に駒を置いても防げない。';
  if (f === '割り打ちの銀') return ja + 'と' + NM(big[0]) + 'と' + NM(big[1]) + 'の間に割って打つ。銀は斜め後ろにも利くので、両方をねらえる。';
  if (f === '王手○取り') return ja + 'は王手' + NM(big[0]) + '取り。玉が逃げたら' + NM(big[0]) + 'が取れる。';
  if (f === 'たたきの歩') { const y = -p.b[m.to - 9]; return ja + 'と' + NM(y) + 'の頭をたたく。取れば' + NM(y) + 'が呼び出されて形がくずれ、取らなければ歩が成りこむ。'; }
  return ja + 'と垂らす。今すぐ何かを取るわけではないが、次に成ってと金を作るのが受けにくい。';
}
(async () => {
  const e = new Engine(); await e.init({ Threads: 1, Hash: 16 });
  const out = [], seen = new Set(), cnt = {}, tries = {}, t0 = Date.now();
  const CAP = 70, fams = Object.keys(FAMS);
  while (Date.now() - t0 < MIN * 60000) {
    const only = process.env.ONLY ? process.env.ONLY.split(',') : fams; const f = pick(only.filter(x => (cnt[x] || 0) < CAP)); if (!f) break;
    tries[f] = (tries[f] || 0) + 1;
    const g = FAMS[f](); if (!g) continue;
    const p = g.p; if (S.inCheck(p, 0) || S.inCheck(p, 1)) continue;
    const want = S.legal(p).find(m => m.drop && m.t === g.t && m.to === g.X); if (!want) continue;
    const sf = S.toSfen(p); if (seen.has(sf)) continue; seen.add(sf);
    const a = await e.analyze(sf, { movetime: 140, multipv: 2 });
    const [b1, b2] = a.lines; if (process.env.DBG) console.error('dbg', b1 && b1.pv[0], S.moveUsi(want), b1 && b1.score, b2 && b2.score);
    if (!b1 || !b2 || b1.pv[0] !== S.moveUsi(want)) continue;
    const pawn = f === 'たたきの歩' || f === '垂れ歩', G1 = pawn ? 150 : 280, S1 = pawn ? 150 : 250;
    if (!(b1.score >= S1 && b1.score < 29000 && b1.score - b2.score >= G1 && b2.score <= 800 && b2.score >= -800)) continue;
    const c = await e.analyze(sf, { movetime: 500, multipv: 2 });
    const [c1, c2] = c.lines; if (!c1 || !c2 || c1.pv[0] !== b1.pv[0] || c1.score - c2.score < G1 - 30 || c1.score < S1 || c1.score > 29000) continue;
    let pp = p; const pv = [];
    for (const u of c1.pv.slice(0, 3)) { const mm = S.legal(pp).find(x => S.moveUsi(x) === u); if (!mm) break; pv.push(u); pp = S.play(pp, mm); }
    out.push({ k: 'nx', s: sf, a: c1.pv[0], pv, f, e: explain(f, p, want), d: f === '垂れ歩' ? 4 : 3, sc: c1.score, gap: c1.score - c2.score, part: 1 });
    cnt[f] = (cnt[f] || 0) + 1;
    if (out.length % 10 === 0) { fs.writeFileSync(OUT, JSON.stringify(out)); console.error(((Date.now() - t0) / 60000).toFixed(1) + '分', JSON.stringify(cnt), JSON.stringify(tries)); }
  }
  fs.writeFileSync(OUT, JSON.stringify(out)); console.error('done', JSON.stringify(cnt), JSON.stringify(tries)); e.quit(); process.exit(0);
})();
