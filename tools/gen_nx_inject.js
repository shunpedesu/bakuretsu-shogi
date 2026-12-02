/* 手筋の問題を狙ってつくる。ふつうの自己対局の局面に「その手筋が指せる形」があるかを調べ、
   必要なら持ち駒を1枚足して（桂・銀・歩）、エンジンがその手を最善と認めたものだけ採用する。
   使い方: FSF_BIN=... node tools/gen_nx_inject.js <出力.json> <分> <seed> */
const fs = require('fs');
const S = require('../src/shogi.js'), { Engine } = require('./fsf.js');
const OUT = process.argv[2], MIN = +process.argv[3] || 10, SEED = +process.argv[4] || 1;
let st = SEED >>> 0; const rnd = () => { st ^= st << 13; st >>>= 0; st ^= st >> 17; st ^= st << 5; st >>>= 0; return st / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)];
const { P, N, S: SV, B, R, K } = S;
const VAL = { 1: 1, 2: 3, 3: 4, 4: 5, 5: 6, 6: 8, 7: 10, 8: 99, 9: 6, 10: 6, 11: 6, 12: 6, 13: 11, 14: 13 };
const NM = t => ({ 1: '歩', 2: '香', 3: '桂', 4: '銀', 5: '金', 6: '角', 7: '飛車', 8: '玉', 9: 'と金', 10: '成香', 11: '成桂', 12: '成銀', 13: '馬', 14: '龍' })[t];
function flip(p) { const q = S.emptyPos(); for (let i = 0; i < 81; i++) q.b[80 - i] = -p.b[i]; q.h = [Int8Array.from(p.h[1]), Int8Array.from(p.h[0])]; q.side = 1 - p.side; return q; }
function attacksFrom(q, sq) { const t = S.clone(q); t.side = q.b[sq] > 0 ? 0 : 1; return S.pseudo(t).filter(m => !m.drop && m.from === sq).map(m => m.to); }
function bigTargets(p, m) { const q = S.play(p, m); return [...new Set(attacksFrom(q, m.to))].filter(s => q.b[s] < 0).map(s => -q.b[s]).filter(t => t !== K && VAL[t] >= 5).sort((a, b) => VAL[b] - VAL[a]); }
function famOf(p, m) {
  if (!m.drop) return null;
  const ja = S.moveJa(p, m);
  if (m.t === N) { const b = bigTargets(p, m); if (b.length >= 2) return { f: 'ふんどしの桂', e: ja + 'で' + NM(b[0]) + 'と' + NM(b[1]) + 'の両取り。桂は跳ねる駒なので、間に駒を置いても防げない。', d: 3 }; }
  if (m.t === SV) { const b = bigTargets(p, m); if (b.length >= 2) return { f: '割り打ちの銀', e: ja + 'と' + NM(b[0]) + 'と' + NM(b[1]) + 'の間に割って打つ。銀は斜め後ろにも利くので、両方をねらえる。', d: 3 }; }
  if (m.t === P) {
    const ahead = m.to - 9, r = (m.to / 9) | 0;
    if (ahead >= 0 && p.b[ahead] < 0 && p.b[ahead] !== -K) return { f: 'たたきの歩', e: ja + 'と相手の' + NM(-p.b[ahead]) + 'の頭をたたく。取れば形がくずれ、取らなければ歩が成りこむ。', d: 3 };
    if ((r === 2 || r === 3) && !(ahead >= 0 && p.b[ahead])) return { f: '垂れ歩', e: ja + 'と垂らす。今すぐ何かを取るわけではないが、次に成ってと金を作るのが受けにくい。', d: 4 };
  }
  return null;
}
(async () => {
  const play = new Engine(), deep = new Engine();
  await play.init({ Threads: 1, Hash: 16 }); await deep.init({ Threads: 1, Hash: 32 });
  const out = [], seen = new Set(), cnt = {}, t0 = Date.now(); let games = 0, cand = 0;
  const CAP = { 'ふんどしの桂': 60, '割り打ちの銀': 60, 'たたきの歩': 60, '垂れ歩': 60 };
  while (Date.now() - t0 < MIN * 60000) {
    games++; let p = S.fromSfen(S.START);
    for (let ply = 0; ply < 140; ply++) {
      if (!S.hasLegal(p)) break;
      const a = await play.analyze(S.toSfen(p), { movetime: 25, multipv: ply < 10 ? 3 : 1 });
      if (!a.lines.length) break;
      const sc = a.lines[0].score;
      if (ply >= 20 && Math.abs(sc) < 500 && !S.inCheck(p, p.side)) {
        const base = p.side === 0 ? p : flip(p);
        for (const add of [0, N, SV, P]) {
          const fp = S.clone(base); if (add) { if (fp.h[1][add] > 0) { fp.h[1][add]--; fp.h[0][add]++; } else continue; }
          const pats = S.legal(fp).map(m => [m, famOf(fp, m)]).filter(([, c]) => c && (cnt[c.f] || 0) < CAP[c.f]);
          if (!pats.length) continue;
          const sf = S.toSfen(fp), key = sf.split(' ').slice(0, 3).join(' '); if (seen.has(key)) continue; seen.add(key); cand++;
          const d = await deep.analyze(sf, { movetime: 350, multipv: 2 });
          const [b1, b2] = d.lines; if (!b1 || !b2) continue;
          const hit = pats.find(([m]) => S.moveUsi(m) === b1.pv[0]); if (!hit) continue;
          if (!(b1.score >= 150 && b1.score < 29000 && b1.score - b2.score >= 180 && b2.score <= 900)) continue;
          const [m, c] = hit;
          let pp = fp; const pv = [];
          for (const u of b1.pv.slice(0, 3)) { const mm = S.legal(pp).find(x => S.moveUsi(x) === u); if (!mm) break; pv.push(u); pp = S.play(pp, mm); }
          out.push({ k: 'nx', s: sf, a: b1.pv[0], pv, f: c.f, e: c.e, d: c.d, sc: b1.score, gap: b1.score - b2.score });
          cnt[c.f] = (cnt[c.f] || 0) + 1; break;
        }
      }
      let u = a.lines[0].pv[0]; if (ply < 10) u = pick(a.lines).pv[0];
      const mm = S.legal(p).find(x => S.moveUsi(x) === u); if (!mm) break;
      p = S.play(p, mm);
      if (Math.abs(sc) > 2500) break;
    }
    if (games % 3 === 0) { fs.writeFileSync(OUT, JSON.stringify(out)); console.error(((Date.now() - t0) / 60000).toFixed(1) + '分 対局', games, '候補', cand, '採用', out.length, JSON.stringify(cnt)); }
    if (Object.keys(CAP).every(f => (cnt[f] || 0) >= CAP[f])) break;
  }
  fs.writeFileSync(OUT, JSON.stringify(out)); console.error('done', out.length, JSON.stringify(cnt)); play.quit(); deep.quit(); process.exit(0);
})();
