/* 5手詰の自動生成。ネイティブ版 Fairy-Stockfish で「5手で詰む」局面を素早く見つけ、
   自前の検証で「初手と3手目がただ一つ」「1手・3手では詰まない」を確かめてから採用する。
   使い方: FSF_BIN=... node tools/gen_tsume5.js <数> <分> <seed>  → data/tsume.json に追記（既存の問題は変えない） */
'use strict';
const S = require('../src/shogi.js'), { Engine } = require('./fsf.js');
const fs = require('fs'), path = require('path');
const NUM = +process.argv[2] || 300, MIN = +process.argv[3] || 20, SEED = +process.argv[4] || 5;
let st = SEED >>> 0;
const rnd = () => { st |= 0; st = st + 0x6D2B79F5 | 0; let t = Math.imul(st ^ st >>> 15, 1 | st); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[Math.floor(rnd() * a.length)];
const P = 1, L = 2, N = 3, SV = 4, G = 5, B = 6, R = 7, K = 8, TO = 9, UMA = 13, RYU = 14;
const RC = i => [(i / 9) | 0, i % 9], inb = (r, c) => r >= 0 && r < 9 && c >= 0 && c < 9;
function countUsed(p) { const u = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 }; for (let i = 0; i < 81; i++) { const t = Math.abs(p.b[i]); if (t && t !== K) u[S.unpromote(t)]++; } for (const s of [0, 1]) for (let t = 1; t <= 7; t++) u[t] += p.h[s][t]; return u; }
function deadFor(t, r, side) { const rr = side === 0 ? r : 8 - r; return ((t === P || t === L) && rr === 0) || (t === N && rr <= 1); }
function fileHasPawn(p, c, side) { const v = side === 0 ? P : -P; for (let r = 0; r < 9; r++) if (p.b[r * 9 + c] === v) return true; return false; }
function place(p, t, side, sq) { if (sq < 0 || p.b[sq]) return false; const [r, c] = RC(sq), base = S.unpromote(t); if (t === base && deadFor(t, r, side)) return false; if (t === P && fileHasPawn(p, c, side)) return false; if (countUsed(p)[base] + 1 > S.FULL[base]) return false; p.b[sq] = side === 0 ? t : -t; return true; }
function fillDefenderHand(p) { const u = countUsed(p); for (let t = 1; t <= 7; t++) p.h[1][t] = S.FULL[t] - u[t]; }
const sqAt = (k, dr, dc) => { const [r, c] = RC(k); return inb(r + dr, c + dc) ? (r + dr) * 9 + c + dc : -1; };
const HELP = [G, G, SV, SV, N, L, P, TO, R, B, UMA, RYU], DEF = [G, G, SV, SV, P, P, L, N, TO];
function randomPos() {
  const p = S.emptyPos(); p.side = 0;
  const k = pick([0, 0, 0, 1, 1, 2]) * 9 + ri(0, 8); p.b[k] = -K;
  for (let i = 0, tr = 0, n = ri(1, 4); i < n && tr < 30; tr++) { const s = sqAt(k, ri(-1, 2), ri(-2, 2)); if (s !== k && place(p, pick(DEF), 1, s)) i++; }
  for (let i = 0, tr = 0, n = ri(1, 4); i < n && tr < 30; tr++) { const s = sqAt(k, ri(0, 5), ri(-4, 4)); if (place(p, pick(HELP), 0, s)) i++; }
  const u = countUsed(p);
  for (let i = 0, n = ri(1, 3); i < n; i++) { const t = pick([G, G, SV, SV, N, N, L, P, R, B]); if (u[t] + p.h[0][t] < S.FULL[t]) p.h[0][t]++; }
  fillDefenderHand(p);
  return S.inCheck(p, 1) ? null : p;
}
const checksOf = p => { const o = []; for (const m of S.legal(p)) { const q = S.play(p, m); if (S.inCheck(q, 1)) o.push([m, q]); } return o; };
function mate1(p) { for (const [, q] of checksOf(p)) if (!S.hasLegal(q)) return true; return false; }
/* 3手詰の初手の一覧（どの応手にも1手詰がある王手） */
function mate3moves(p, stopAt) { const o = []; for (const [m, q] of checksOf(p)) { const rs = S.legal(q); if (rs.length && rs.every(r => mate1(S.play(q, r)))) { o.push([m, q]); if (stopAt && o.length >= stopAt) break; } } return o; }
const order = (q, rs) => rs.slice().sort((a, b) => { const sc = r => r.drop ? 0 : q.b[r.to] ? 2 : 1; return sc(b) - sc(a); });
function verify(p) {
  if (mate1(p) || mate3moves(p, 1).length) return null;
  let sol = null;
  for (const [m, q] of checksOf(p)) {
    const rs = S.legal(q); if (!rs.length) return null;
    let all = true; for (const r of rs) { if (!mate3moves(S.play(q, r), 1).length) { all = false; break; } }
    if (all) { if (sol) return null; sol = [m, q, rs]; }
  }
  if (!sol) return null;
  const [m1, q1, rs1] = sol;
  /* 主な応手：合駒でなく、1手詰を許さない手（いちばん粘る手）を選ぶ */
  const cand = order(q1, rs1).filter(r => !mate1(S.play(q1, r)));
  if (!cand.length) return null;
  const r1 = cand.find(r => !r.drop) || cand[0];
  const p2 = S.play(q1, r1), m3s = mate3moves(p2);
  if (m3s.length !== 1) return null;
  const [m3, q3] = m3s[0];
  const r2 = order(q3, S.legal(q3))[0], p4 = S.play(q3, r2);
  const m5 = checksOf(p4).find(([, q]) => !S.hasLegal(q)); if (!m5) return null;
  return [m1, r1, m3, r2, m5[0]].map(S.moveUsi);
}
(async () => {
  const file = path.join(__dirname, '../data/tsume.json'), data = JSON.parse(fs.readFileSync(file, 'utf8'));
  data.list = data.list.filter(z => z.n !== 5);
  const seen = new Set(data.list.map(z => z.s));
  const e = new Engine(); await e.init({ Threads: 1, Hash: 16 });
  const t0 = Date.now(); let tries = 0, hit = 0, got = 0;
  while (got < NUM && Date.now() - t0 < MIN * 60000) {
    tries++; const p = randomPos(); if (!p) continue;
    const sf = S.toSfen(p);
    const a = await e.analyze(sf, { depth: 7 });
    const L1 = a.lines[0]; if (!L1 || L1.mate !== 5) continue;
    hit++;
    const pv = verify(p); if (!pv || seen.has(sf)) continue;
    seen.add(sf);
    const nc = checksOf(p).length;
    data.list.push({ n: 5, s: sf, a: pv[0], pv, f: '5手詰', d: Math.min(5, 2 + Math.floor(nc / 4)) }); got++;
    if (got % 20 === 0) console.error(((Date.now() - t0) / 60000).toFixed(1) + '分', '試行', tries, '5手', hit, '採用', got);
  }
  data.tips['5手詰'] = '王手を3回。玉の逃げ道を先回りして消していく';
  fs.writeFileSync(file, JSON.stringify(data));
  console.error('done 試行', tries, '5手', hit, '採用', got); e.quit(); process.exit(0);
})();
