/* 全体テスト：ルール・問題データ・自作AI・保存まわり */
const assert = require('assert'), path = require('path'), fs = require('fs');
const S = require('../src/shogi.js'), E = require('../src/engine.js');
let n = 0; const ok = (name, f) => { f(); n++; console.log('ok', name); };
ok('初期局面の手の数（perft 1〜3）', () => { const p = S.fromSfen(S.START); assert.deepStrictEqual([1, 2, 3].map(d => S.perft(p, d)), [30, 900, 25470]); });
ok('まつり局面（perft 1〜2）', () => { const p = S.fromSfen('l6nl/5+P1gk/2np1S3/p1p4Pp/3P2Sp1/1PPb2P1P/P5GS1/R8/LN4bKL w RGgsn5p'); assert.strictEqual(S.perft(p, 1), 207); assert.strictEqual(S.perft(p, 2), 28684); });
ok('打ち歩詰めは反則', () => { const q = S.fromSfen('7lk/9/7G1/9/9/9/9/9/9 b P'); assert(!S.legal(q).some(m => m.drop && m.t === 1 && S.sqUsi(m.to) === '1b')); });
ok('二歩は反則', () => { const q = S.fromSfen('7lk/9/7G1/9/9/9/9/9/8P b P'); assert(!S.legal(q).some(m => m.drop && m.t === 1 && m.to % 9 === 8)); });
ok('SFEN の往復', () => { const s = 'l6nl/5+P1gk/2np1S3/p1p4Pp/3P2Sp1/1PPb2P1P/P5GS1/R8/LN4bKL w RGgsn5p'; assert.strictEqual(S.toSfen(S.fromSfen(s)), s); });
ok('詰将棋データ：全問の正解が唯一', () => {
  const { list } = require('../data/tsume.json'); assert(list.length > 3000);
  const m1 = p => S.legal(p).filter(m => { const q = S.play(p, m); return S.inCheck(q, 1) && !S.hasLegal(q); });
  for (const z of list) {
    const p = S.fromSfen(z.s); assert(!S.inCheck(p, 1), z.s);
    if (z.n === 1) { const ms = m1(p); assert(ms.length === 1 && S.moveUsi(ms[0]) === z.a, z.s); }
    else if (z.n === 5) {
      assert(!m1(p).length, z.s); assert(z.pv && z.pv.length === 5 && z.pv[0] === z.a, z.s);
      let q = p; z.pv.forEach((u, k) => { const m = S.legal(q).find(x => S.moveUsi(x) === u); assert(m, z.s + ' ' + u); q = S.play(q, m); if (k % 2 === 0) assert(S.inCheck(q, 1), z.s + ' 王手でない ' + u); });
      assert(!S.hasLegal(q), z.s + ' 最後が詰みでない');
    }
    else { assert(!m1(p).length, z.s); const sols = S.legal(p).filter(m => { const q = S.play(p, m); if (!S.inCheck(q, 1)) return false; const rs = S.legal(q); return rs.length && rs.every(r => m1(S.play(q, r)).length > 0); }); assert(sols.length === 1 && S.moveUsi(sols[0]) === z.a, z.s); }
  }
});
ok('次の一手データ：答えと手順が指せる', () => {
  const f = path.join(__dirname, '../data/nx.json'); if (!fs.existsSync(f)) return;
  const { list } = require(f); assert(list.length > 0);
  for (const z of list) {
    const p = S.fromSfen(z.s); assert.strictEqual(p.side, 0, z.s); assert(!S.inCheck(p, 0) && !S.inCheck(p, 1), z.s);
    let q = p; for (const u of z.pv || [z.a]) { const m = S.legal(q).find(x => S.moveUsi(x) === u); assert(m, z.s + ' ' + u); q = S.play(q, m); }
    assert(z.e && z.f, z.s);
  }
});
ok('手順レッスン：全手が合法', () => {
  const L = require('../data/lines.json'); assert(Object.keys(L).length >= 4);
  for (const [id, l] of Object.entries(L)) { let p = S.fromSfen(l.s); for (const st of l.steps) for (const u of [st.a, st.r].filter(Boolean)) { const m = S.legal(p).find(x => S.moveUsi(x) === u); assert(m, id + ' ' + u); p = S.play(p, m); } }
});
ok('www の中身が src と同じ', () => {
  const same = (a, b) => fs.readFileSync(path.join(__dirname, '..', a), 'utf8') === fs.readFileSync(path.join(__dirname, '..', b), 'utf8');
  assert(same('src/shogi.js', 'www/js/shogi.js'), 'npm run build を実行してください'); assert(same('src/engine.js', 'www/js/engine-lite.js')); assert(same('data/tsume.json', 'www/data/tsume.json'));
});
ok('自作AI（保険）が1手詰を見つける', () => { const a = E.analyze('4k4/9/4P4/9/9/9/9/9/9 b G2r2b3g4s4n4l17p', { depth: 2, time: 800 }); assert.strictEqual(S.moveUsi(a.moves[0].m), 'G*5b'); });
ok('エンジン同梱物とライセンス', () => { for (const f of ['stockfish.js', 'stockfish.wasm', 'stockfish.worker.js', 'Copying.txt', 'AUTHORS', 'LICENSE-ENGINE.txt']) assert(fs.existsSync(path.join(__dirname, '../www/engine', f)), f); });
console.log('\n全 ' + n + ' 件 OK');
