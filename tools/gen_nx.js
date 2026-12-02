/* 「次の一手」「寄せ」の問題をつくる（ネイティブ版 Fairy-Stockfish で自己対局 → 候補局面を深く読んで検証）
   使い方: FSF_BIN=/path/to/fairy-stockfish node tools/gen_nx.js <出力.json> <分> <seed>
   採用条件：王手されていない／最善手だけが明確に良い（次善と300点以上の差）／最善で有利になる／取り返しではない */
const fs = require('fs'), path = require('path');
const S = require('../src/shogi.js'), { Engine } = require('./fsf.js');
const OUT = process.argv[2] || '/tmp/nx.json', MIN = +(process.argv[3] || 10), SEED = +(process.argv[4] || 1);
let st = SEED >>> 0; const rnd = () => { st ^= st << 13; st >>>= 0; st ^= st >> 17; st ^= st << 5; st >>>= 0; return st / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)];
const { P, L, N, S: SV, G, B, R, K } = S;
const VAL = { 1: 1, 2: 3, 3: 4, 4: 5, 5: 6, 6: 8, 7: 10, 8: 99, 9: 6, 10: 6, 11: 6, 12: 6, 13: 11, 14: 13 };
const NM = t => ({ 1: '歩', 2: '香', 3: '桂', 4: '銀', 5: '金', 6: '角', 7: '飛車', 8: '玉', 9: 'と金', 10: '成香', 11: '成桂', 12: '成銀', 13: '馬', 14: '龍' })[t];

function flip(p) { const q = S.emptyPos(); for (let i = 0; i < 81; i++) q.b[80 - i] = -p.b[i]; q.h = [Int8Array.from(p.h[1]), Int8Array.from(p.h[0])]; q.side = 1 - p.side; return q; }
const flipSq = s => 80 - s;
const flipUsi = u => { const sq = x => String.fromCharCode(106 - x.charCodeAt(0) + 48) ;
  /* USI の筋は1-9、段はa-i。180度回すと 筋→10-筋、段→'a'+'i'-段 */
  const f = c => String(10 - +c), r = c => String.fromCharCode(105 - c.charCodeAt(0) + 97);
  if (u[1] === '*') return u.slice(0, 2) + f(u[2]) + r(u[3]);
  return f(u[0]) + r(u[1]) + f(u[2]) + r(u[3]) + (u[4] || ''); };
/* 安く見分ける：この手が手筋の形か（エンジンで深く読む前のふるい） */
function quickFam(p, m) {
  const q = S.play(p, m), mv = m.drop ? m.t : m.pr ? S.promote(m.t) : m.t;
  const tg = [...new Set(attacksFrom(q, m.to))].filter(s => q.b[s] < 0).map(s => -q.b[s]);
  const big = tg.filter(t => t !== K && VAL[t] >= 5);
  if (big.length >= 2 || (S.inCheck(q, 1) && big.length)) return true;
  if (m.drop && m.t === P) return true;
  return false;
}
function attacksFrom(q, sq) { const t = S.clone(q); t.side = q.b[sq] > 0 ? 0 : 1; return S.pseudo(t).filter(m => !m.drop && m.from === sq).map(m => m.to); }

function classify(p, m, top) {
  const q = S.play(p, m), check = S.inCheck(q, 1), mv = m.drop ? m.t : m.pr ? S.promote(m.t) : m.t;
  const tg = [...new Set(attacksFrom(q, m.to))].filter(s => q.b[s] < 0).map(s => -q.b[s]);
  const big = tg.filter(t => t !== K && VAL[t] >= 5).sort((a, b) => VAL[b] - VAL[a]);
  const cap = p.b[m.to] < 0 ? -p.b[m.to] : 0;
  const mate = top.score > 29000;
  const ja = S.moveJa(p, m);
  if (mate && !check) return { f: '寄せの決め手', e: ja + '。王手ではないが、次にどう受けても詰む「必至」の一手。', d: 4 };
  if (mate && check) return top.mate >= 5 ? { f: '王手で寄せる', e: ja + 'からの王手で、玉を逃がさず詰ませられる。', d: 4 } : null;
  if (cap && !S.attacked(p, m.to, 1)) return null; /* タダの駒を取るだけの手は問題にしない */
  if (check && tg.some(t => t === R || t === 14 || t === B || t === 13)) { const t = tg.filter(t => [R, 14, B, 13].includes(t)).sort((a, b) => VAL[b] - VAL[a])[0]; return { f: '王手○取り', e: ja + 'は王手' + NM(t) + '取り。玉を逃げた次に' + NM(t) + 'が取れる。', d: 2 }; }
  if (mv === N && big.length >= 2) return { f: 'ふんどしの桂', e: ja + 'で' + NM(big[0]) + 'と' + NM(big[1]) + 'の両取り。桂は跳ねる駒なので、間の駒では防げない。', d: 3 };
  if (m.drop && m.t === SV && big.length >= 2) return { f: '割り打ちの銀', e: ja + 'で' + NM(big[0]) + 'と' + NM(big[1]) + 'の間に割って打つ。銀は斜め後ろにも利くので両方をねらえる。', d: 3 };
  if (big.length >= 2 || (check && big.length >= 1)) return { f: '両取り', e: ja + 'で' + (check ? '王手と' + NM(big[0]) : NM(big[0]) + 'と' + NM(big[1])) + 'の両取り。一度に二つは守れない。', d: 3 };
  if (m.drop && m.t === P) {
    const ahead = m.to - 9;
    if (ahead >= 0 && p.b[ahead] < 0) return { f: 'たたきの歩', e: ja + 'と相手の' + NM(-p.b[ahead]) + 'の頭をたたく。取れば形がくずれ、取らなければ歩がのびる。', d: 3 };
    const r = (m.to / 9) | 0;
    if ((r === 2 || r === 3) && !tg.length) return { f: '垂れ歩', e: ja + 'と垂らす。今は何も取らないが、次に成ってと金を作るのが防げない。', d: 4 };
  }
  if (cap) return { f: '次の一手', e: ja + 'と取るのが正解。取り返されても、そのあとの駒の損得や形で得をする。', d: 3 };
  return { f: '次の一手', e: ja + 'が形勢をぐっとよくする一手。', d: 3 };
}

(async () => {
  const play = new Engine(), deep = new Engine();
  await play.init({ Threads: 1, Hash: 32 }); await deep.init({ Threads: 1, Hash: 64 });
  const out = [], seen = new Set(), cnt = {}, t0 = Date.now(); let games = 0, cand = 0;
  while (Date.now() - t0 < MIN * 60000) {
    games++; let p = S.fromSfen(S.START), last = -1; const moves = [];
    let blunder = false;
    for (let ply = 0; ply < 170; ply++) {
      if (!S.hasLegal(p)) break;
      const sf = S.toSfen(p);
      const a = await play.analyze(sf, { movetime: 50, multipv: 6 });
      if (!a.lines.length) break;
      const L1 = a.lines[0];
      /* 候補：相手が悪手を指した直後の局面（とがめる一手がある）／詰みがある終盤 */
      if (ply >= 14 && !S.inCheck(p, p.side) && (blunder || (L1.score > 29000 && L1.mate >= 3 && rnd() < 0.5))) {
        const fp = p.side === 0 ? p : flip(p), fs2 = S.toSfen(fp);
        const key = fs2.split(' ').slice(0, 3).join(' ');
        if (!seen.has(key)) {
          seen.add(key); cand++;
          const d = await deep.analyze(fs2, { movetime: 450, multipv: 2 });
          const [b1, b2] = d.lines;
          if (process.env.DBG) console.error('cand', b1 && b1.score, b2 && b2.score, b1 && b1.pv[0]);
          const mate = b1 && b1.score > 29000;
          const okGap = b1 && b2 && (mate ? b2.score < 1500 : (b1.score >= 220 && b1.score - b2.score >= 260 && b2.score <= 900));
          if (process.env.DBG && okGap) { const mx = S.legal(fp).find(x => S.moveUsi(x) === b1.pv[0]); console.error(" ok", !!mx, mx && mx.to, last, p.side, mx && classify(fp, mx, b1)); }
          if (okGap) {
            const m = S.legal(fp).find(x => S.moveUsi(x) === b1.pv[0]);
            const lastF = last < 0 ? -1 : (p.side === 0 ? last : flipSq(last));
            if (m && m.to !== lastF) {
              const c = classify(fp, m, b1);
              if (c && (cnt[c.f] || 0) < 150) {
                let pp = fp; const pv = [];
                for (const u of b1.pv.slice(0, 3)) { const mm = S.legal(pp).find(x => S.moveUsi(x) === u); if (!mm) break; pv.push(u); pp = S.play(pp, mm); }
                out.push({ k: 'nx', s: fs2, a: b1.pv[0], pv, f: c.f, e: c.e, d: c.d, sc: b1.score > 29000 ? 'M' + b1.mate : b1.score, gap: b2.score > 29000 ? 0 : b1.score - b2.score });
                cnt[c.f] = (cnt[c.f] || 0) + 1;
              }
            }
          }
        }
      }
      /* 指す手：ふだんは最善。ときどき「とがめられる悪手」をわざと指して、手筋の出る局面を作る */
      blunder = false;
      let u = L1.pv[0];
      if (ply < 8) u = pick(a.lines.slice(0, 3)).pv[0];
      else if (ply >= 12 && Math.abs(L1.score) < 600 && rnd() < 0.25) {
        const bad = a.lines.filter(l => L1.score - l.score >= 250 && L1.score - l.score <= 900);
        if (bad.length) { u = pick(bad).pv[0]; blunder = true; }
      }
      const mm = S.legal(p).find(x => S.moveUsi(x) === u); if (!mm) break;
      p = S.play(p, mm); last = mm.to; moves.push(u);
      if (L1.score > 29000 && L1.mate <= 3) break;
      if (Math.abs(L1.score) > 4000 && L1.score < 29000) break;
    }
    if (games % 5 === 0) { fs.writeFileSync(OUT, JSON.stringify(out)); console.error(((Date.now() - t0) / 60000).toFixed(1) + '分', '対局', games, '候補', cand, '採用', out.length, JSON.stringify(cnt)); }
  }
  fs.writeFileSync(OUT, JSON.stringify(out)); console.error('done', out.length, JSON.stringify(cnt));
  play.quit(); deep.quit(); process.exit(0);
})();
