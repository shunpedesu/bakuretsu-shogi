/* 生成した「次の一手」問題をまとめて data/nx.json にする。使い方: node tools/merge_nx.js a.json b.json ... */
const fs = require('fs'), path = require('path'), S = require('../src/shogi.js');
const seen = new Set(), list = [];
const NM = t => ({ 1: '歩', 2: '香', 3: '桂', 4: '銀', 5: '金', 6: '角', 7: '飛車', 8: '玉', 9: 'と金', 10: '成香', 11: '成桂', 12: '成銀', 13: '馬', 14: '龍' })[t];
const V = { 1: 1, 2: 3, 3: 4, 4: 5, 5: 6, 6: 8, 7: 10, 9: 6, 10: 6, 11: 6, 12: 6, 13: 11, 14: 13 };
/* 手順を日本語にし、どちらが何を取ったかを数える（capS[i]=先手のi番目の手で取った駒の価値） */
function pvInfo(p, pv) {
  let q = p; const ja = [], capS = [], capG = [], names = { s: [], g: [] };
  pv.forEach((u, i) => {
    const m = S.legal(q).find(x => S.moveUsi(x) === u); if (!m) return;
    const t = Math.abs(q.b[m.to]); ja.push(S.moveJa(q, m).replace(/^([▲△])/, i % 2 ? '△' : '▲'));
    if (i % 2 === 0) { capS.push(t ? V[t] || 0 : 0); if (t) names.s.push(NM(t)); } else { capG.push(t ? V[t] || 0 : 0); if (t) names.g.push(NM(t)); }
    q = S.play(q, m);
  });
  return { ja: '手順は ' + ja.join(' '), capS, capG, names };
}
function gainText(i) {
  const s = i.names.s, g = i.names.g;
  if (s.length && !g.length) return s.join('と') + 'を取って駒得になる。';
  const net = i.capS.reduce((a, b) => a + b, 0) - i.capG.reduce((a, b) => a + b, 0);
  if (s.length && g.length) return s.join('と') + 'を取り、' + g.join('と') + 'を渡す。' + (net > 0 ? '差し引きで駒得になる。' : '駒の損得より、攻めの勢いで有利になる。');
  if (!s.length && g.length) return g.join('と') + 'を渡しても、攻めの勢いで有利になる。';
  return '駒の働きと玉の堅さで、はっきり差がつく。';
}
for (const f of process.argv.slice(2)) {
  if (!fs.existsSync(f)) continue;
  for (const z of JSON.parse(fs.readFileSync(f, 'utf8'))) {
    const key = z.s.split(' ').slice(0, 3).join(' '); if (seen.has(key)) continue;
    const p = S.fromSfen(z.s); if (!S.legal(p).some(m => S.moveUsi(m) === z.a)) continue; /* 念のため合法手か確認 */
    seen.add(key);
    /* 解説と実際の手順が合っているか確かめる。両取り系は「3手目で大駒・金銀を取る」こと */
    const pvi = pvInfo(p, z.pv || [z.a]);
    let f = z.f, e = z.e;
    const FORK = ['王手○取り', '王手飛車', '王手角', '両取り', 'ふんどしの桂', '割り打ちの銀'];
    if (FORK.includes(f) && !(pvi.capS[1] && pvi.capS[1] >= 4 && !pvi.capG[0])) { f = '次の一手'; e = pvi.ja + '。' + gainText(pvi); }
    if (f === '王手○取り') f = /王手(飛車|龍)取り/.test(e) ? '王手飛車' : '王手角';
    if (f === '次の一手' && (!e || e.includes('形勢をぐっと') || e.includes('取るのが正解'))) e = pvi.ja + '。' + gainText(pvi);
    list.push({ k: 'nx', s: z.s, a: z.a, pv: z.pv, f, e, d: z.d });
  }
}
const tips = {
  'ふんどしの桂': '桂で二つの駒を同時にねらう。桂の利きは飛び越えるので防げない',
  '割り打ちの銀': '二つの駒の間に銀を打つ。銀は斜め後ろにも利く',
  '王手飛車': '王手と同時に飛車（龍）をねらう。玉が逃げたら飛車をいただく',
  '王手角': '王手と同時に角（馬）をねらう。玉が逃げたら角をいただく',
  '両取り': '一手で二つをねらえば、相手は一つしか守れない',
  'たたきの歩': '相手の駒の頭に歩を打つ。取らせて形をくずす',
  '垂れ歩': '敵陣の手前に歩を垂らし、次の「と金」作りをねらう',
  '寄せの決め手': '王手より、逃げ道をふさぐ手。どう受けても詰む形にする',
  '王手で寄せる': '王手の連続で、玉を逃がさず詰ませる',
  '次の一手': '駒の損得・玉の堅さ・攻めの速さを見くらべよう'
};
fs.writeFileSync(path.join(__dirname, '../data/nx.json'), JSON.stringify({ tips, list }));
const c = {}; for (const z of list) c[z.f] = (c[z.f] || 0) + 1;
console.log('次の一手', list.length, '問', JSON.stringify(c));
