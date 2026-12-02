/* 詰将棋の自動生成（筋ごと）。
   1手詰：筋ごとに「詰んだ形」を先に作り、最後の一手を巻き戻して問題にする。
          正解が1つだけのものだけを採用し、筋の分類が一致するか再確認する。
   3手詰：ランダム局面から、初手が1つだけの3手詰を探す。
   使い方: node tools/gen_tsume.js [1筋あたりの問題数] [3手詰の数] [seed] */
'use strict';
const S = require('../src/shogi.js');
const fs = require('fs'), path = require('path');
const PER = +process.argv[2] || 120, N3 = +process.argv[3] || 300, SEED = +process.argv[4] || 20261202;

let st = SEED >>> 0;
const rnd = () => { st |= 0; st = st + 0x6D2B79F5 | 0; let t = Math.imul(st ^ st >>> 15, 1 | st); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = a => a[Math.floor(rnd() * a.length)];
const P = 1, L = 2, N = 3, SV = 4, G = 5, B = 6, R = 7, K = 8, TO = 9, NS = 12, UMA = 13, RYU = 14;
const RC = i => [(i / 9) | 0, i % 9];
const inb = (r, c) => r >= 0 && r < 9 && c >= 0 && c < 9;

function countUsed(p) {
  const used = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 };
  for (let i = 0; i < 81; i++) { const t = Math.abs(p.b[i]); if (t && t !== K) used[S.unpromote(t)]++; }
  for (const s of [0, 1]) for (let t = 1; t <= 7; t++) used[t] += p.h[s][t];
  return used;
}
function deadFor(t, r, side) { const rr = side === 0 ? r : 8 - r; return ((t === P || t === L) && rr === 0) || (t === N && rr <= 1); }
function fileHasPawn(p, c, side) { const v = side === 0 ? P : -P; for (let r = 0; r < 9; r++) if (p.b[r * 9 + c] === v) return true; return false; }
function place(p, t, side, sq) {
  if (sq < 0 || p.b[sq]) return false;
  const [r, c] = RC(sq), base = S.unpromote(t);
  if (t === base && deadFor(t, r, side)) return false;
  if (t === P && fileHasPawn(p, c, side)) return false;
  if (countUsed(p)[base] + 1 > S.FULL[base]) return false;
  p.b[sq] = side === 0 ? t : -t; return true;
}
function fillDefenderHand(p) { const u = countUsed(p); for (let t = 1; t <= 7; t++) p.h[1][t] = S.FULL[t] - u[t]; }
const sqAt = (k, dr, dc) => { const [r, c] = RC(k); return inb(r + dr, c + dc) ? (r + dr) * 9 + c + dc : -1; };

/* 筋の定義：最後に置く駒、玉からの位置、打つか動かすか */
const FAM = [
  { f: '頭金', t: G, at: [[1, 0]], drop: true, tip: '玉の頭に金。いちばん基本の詰み形' },
  { f: '腹金', t: G, at: [[0, -1], [0, 1]], drop: true, tip: '玉の真横に金。横から押さえる' },
  { f: '尻金', t: G, at: [[-1, 0]], drop: true, tip: '玉の真後ろに金。下がれなくする' },
  { f: '肩金', t: G, at: [[1, -1], [1, 1]], drop: true, tip: '玉の斜め前に金' },
  { f: '頭銀', t: SV, at: [[1, 0]], drop: true, tip: '玉の頭に銀。斜めの逃げ道に注意' },
  { f: '肩銀', t: SV, at: [[1, -1], [1, 1]], drop: true, tip: '玉の斜め前に銀' },
  { f: '尻銀', t: SV, at: [[-1, -1], [-1, 1]], drop: true, tip: '玉の斜め後ろに銀。銀は後ろにも利く' },
  { f: '桂打ち', t: N, at: [[2, -1], [2, 1]], drop: true, tip: '桂は駒を飛び越える。合駒がきかない' },
  { f: '香打ち', t: L, at: [[1, 0]], drop: true, tip: '香は真っすぐ。下から支える' },
  { f: '飛車打ち', t: R, at: [[1, 0], [0, -1], [0, 1], [-1, 0]], drop: true, tip: '飛車は縦横。離して打つと合駒される' },
  { f: '角打ち', t: B, at: [[1, -1], [1, 1], [-1, -1], [-1, 1]], drop: true, tip: '角は斜め。逃げ道の斜めを消す' },
  { f: '竜で詰み', t: RYU, at: [[1, 0], [0, -1], [0, 1], [1, -1], [1, 1], [-1, 0]], drop: false, tip: '竜は縦横と斜め1マス。最強の寄せ駒' },
  { f: '馬で詰み', t: UMA, at: [[1, 0], [0, -1], [0, 1], [1, -1], [1, 1]], drop: false, tip: '馬は斜めと縦横1マス' },
  { f: 'と金で詰み', t: TO, at: [[1, 0], [0, -1], [0, 1], [1, -1], [1, 1]], drop: false, tip: 'と金は金と同じ動き。歩が成った姿' },
  { f: '成って詰み', t: 'pr', at: [[1, 0], [1, -1], [1, 1], [0, -1], [0, 1]], drop: false, tip: '敵陣に入ったら成る。成ると利きが変わる' },
  { f: '突き歩', t: P, at: [[1, 0]], drop: false, tip: '歩を突いて詰ます。打ち歩詰めは反則だが突くのはOK' }
];

/* 先手側の守り駒（逃げ道を消す役）の候補 */
const HELP = [G, G, SV, SV, N, L, P, TO, R, B, UMA, RYU];
const DEF = [G, G, SV, SV, P, P, L, N, TO];

function attempt(F) {
  const p = S.emptyPos();
  const kr = F.at.some(a => a[0] < 0) ? ri(1, 2) : pick([0, 0, 0, 1, 1, 2]);
  const k = kr * 9 + ri(0, 8); p.b[k] = -K;
  const [dr, dc] = pick(F.at), tgt = sqAt(k, dr, dc); if (tgt < 0) return null;
  let t = F.t, preT = null;
  if (t === 'pr') { preT = pick([SV, SV, N, L, P, B, R]); t = S.promote(preT); }
  if (!F.drop && t === P && tgt >= 0) { /* 突き歩：打ち歩でなく、歩を前に進める */ }
  if (!place(p, t, 0, tgt)) return null;
  /* 玉方の駒 */
  const nd = ri(0, 3);
  for (let i = 0, tr = 0; i < nd && tr < 20; tr++) { const s = sqAt(k, ri(-1, 1), ri(-2, 2)); if (s !== tgt && place(p, pick(DEF), 1, s)) i++; }
  /* 詰むまで守り駒を足す（最大4枚） */
  p.side = 1;
  if (!S.inCheck(p, 1)) return null;
  const mateNow = () => { fillDefenderHand(p); const r = S.isMate(p); for (let t2 = 1; t2 <= 7; t2++) p.h[1][t2] = 0; return r; };
  let helpers = 0, mated = mateNow();
  for (let tr = 0; !mated && tr < 60 && helpers < 4; tr++) {
    const s = sqAt(k, ri(-1, 4), ri(-3, 3)); if (s < 0 || s === k) continue;
    if (!place(p, pick(HELP), 0, s)) continue;
    helpers++;
    if (S.checkers(p, 1).length > 1) return null; /* 両王手は避ける */
    mated = mateNow();
  }
  if (!mated || S.checkers(p, 1).length !== 1) return null;
  /* 巻き戻し */
  const q = S.clone(p); q.side = 0;
  if (F.drop) { q.b[tgt] = 0; q.h[0][t]++; }
  else {
    const base = preT || t; q.b[tgt] = 0;
    const froms = [];
    for (let s = 0; s < 81; s++) {
      if (q.b[s] || s === k) continue;
      const [r] = RC(s);
      if (!preT && t === base && deadFor(base, r, 0)) continue;
      const tmp = S.clone(q); tmp.b[s] = base; tmp.h = [new Int8Array(8), new Int8Array(8)];
      const ok = S.pseudo(tmp).some(m => m.from === s && m.to === tgt && (preT ? m.pr : !m.pr || base === t));
      if (ok) froms.push(s);
    }
    if (!froms.length) return null;
    const s = pick(froms); q.b[s] = base;
    if (base === P && fileHasPawn({ b: q.b.map((v, i) => i === s ? 0 : v) }, s % 9, 0)) return null;
  }
  for (let t2 = 1; t2 <= 7; t2++) q.h[1][t2] = 0;
  /* ときどき「おとりの持ち駒」を1枚足す */
  if (rnd() < 0.45) { const d = pick([G, SV, N, L, P, B, R]); if (countUsed(q)[d] < S.FULL[d]) q.h[0][d]++; }
  fillDefenderHand(q);
  if (S.inCheck(q, 1)) return null;
  /* 検証：正解は1つだけ、分類も一致 */
  let mates = 0, checks = 0, ans = null;
  for (const m of S.legal(q)) {
    const r = S.play(q, m); if (!S.inCheck(r, 1)) continue; checks++;
    if (!S.hasLegal(r)) { mates++; ans = m; if (mates > 1) return null; }
  }
  if (mates !== 1) return null;
  if (ans.to !== tgt || (F.drop !== !!ans.drop)) return null;
  return { n: 1, s: S.toSfen(q), a: S.moveUsi(ans), f: F.f, d: Math.min(5, Math.max(1, Math.ceil(checks / 2))) };
}

const out = [], seen = new Set(), t0 = Date.now(), stat = {};
for (const F of FAM) {
  let got = 0, tries = 0;
  while (got < PER && tries < PER * 3000) {
    tries++; const pz = attempt(F); if (!pz || seen.has(pz.s)) continue;
    seen.add(pz.s); out.push(pz); got++;
  }
  stat[F.f] = got + '/' + tries;
}
console.error('1手詰', out.length, (Date.now() - t0) / 1000 + 's', stat);

/* ---------- 3手詰 ---------- */
function randomPos3() {
  const p = S.emptyPos(); p.side = 0;
  const k = pick([0, 0, 0, 1, 1, 2]) * 9 + ri(0, 8); p.b[k] = -K;
  for (let i = 0, tr = 0; i < ri(0, 3) && tr < 20; tr++) { const s = sqAt(k, ri(-1, 2), ri(-2, 2)); if (s !== k && place(p, pick(DEF), 1, s)) i++; }
  for (let i = 0, tr = 0; i < ri(1, 3) && tr < 20; tr++) { const s = sqAt(k, ri(0, 4), ri(-3, 3)); if (place(p, pick(HELP), 0, s)) i++; }
  const u = countUsed(p);
  for (let i = 0; i < ri(1, 3); i++) { const t = pick([G, G, SV, SV, N, L, P, R, B]); if (u[t] + p.h[0][t] < S.FULL[t]) p.h[0][t]++; }
  fillDefenderHand(p);
  return S.inCheck(p, 1) ? null : p;
}
function checksOf(p) { const out = []; for (const m of S.legal(p)) { const q = S.play(p, m); if (S.inCheck(q, 1)) out.push([m, q]); } return out; }
function mate1(p) { for (const m of S.legal(p)) { const q = S.play(p, m); if (S.inCheck(q, 1) && !S.hasLegal(q)) return true; } return false; }
const order = (q, rs) => rs.slice().sort((a, b) => { const sc = r => r.drop ? 0 : q.b[r.to] ? 2 : 1; return sc(b) - sc(a); });
let n3 = 0, tr3 = 0; const t1 = Date.now(), fam3 = {};
while (n3 < N3 && Date.now() - t1 < 20 * 60 * 1000) {
  tr3++; const p = randomPos3(); if (!p) continue;
  const cs = checksOf(p); if (cs.length < 2) continue;
  let sol = null, bad = false;
  for (const [m, q] of cs) {
    const rs = S.legal(q); if (!rs.length) { bad = true; break; }
    if (rs.every(r => mate1(S.play(q, r)))) { if (sol) { bad = true; break; } sol = [m, q, rs]; }
  }
  if (bad || !sol) continue;
  const s = S.toSfen(p); if (seen.has(s)) continue; seen.add(s);
  const [m, q, rs] = sol, main = order(q, rs)[0];
  const f = !main.drop && main.to === m.to ? '捨て駒の3手詰' : m.pr ? '成って追う3手詰' : m.drop ? '打って追う3手詰' : '動かして追う3手詰';
  fam3[f] = (fam3[f] || 0) + 1;
  out.push({ n: 3, s, a: S.moveUsi(m), f, d: Math.min(5, 2 + Math.floor(cs.length / 3)) }); n3++;
}
console.error('3手詰', n3, '試行', tr3, (Date.now() - t1) / 1000 + 's', fam3);

const tips = {}; for (const F of FAM) tips[F.f] = F.tip;
Object.assign(tips, { '捨て駒の3手詰': '取らせて、その駒がいた場所で詰ます', '成って追う3手詰': '成って利きを増やしてから詰ます', '打って追う3手詰': '持ち駒で王手して、玉を詰み形へ追い込む', '動かして追う3手詰': '盤上の駒で王手して追い込む' });
fs.mkdirSync(path.join(__dirname, '../data'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '../data/tsume.json'), JSON.stringify({ tips, list: out }));
console.error('wrote', out.length);
