/* ふりがな（設定でオンにしたときだけ）。将棋の言葉と、小学校中学年までに習わない漢字の言葉にだけ読みをつける。
   画面に出た文字を見張って、辞書にある言葉を <ruby> にする。盤の駒・入力欄・ロゴにはつけない */
(function () {
  'use strict';
  const W = {
    詰将棋: 'つめしょうぎ', 将棋盤: 'しょうぎばん', 将棋: 'しょうぎ', 王手飛車: 'おうてびしゃ', 王手角: 'おうてかく', 王手: 'おうて', 詰み: 'つみ', 詰ま: 'つま', 詰め: 'つめ', 詰む: 'つむ', 手詰: 'てづめ',
    持ち駒: 'もちごま', 駒台: 'こまだい', 駒: 'こま', 成り: 'なり', 成ら: 'なら', 成る: 'なる', 成香: 'なりきょう', 成桂: 'なりけい', 成銀: 'なりぎん', 竜馬: 'りゅうま', 龍王: 'りゅうおう',
    飛車: 'ひしゃ', 角道: 'かくみち', 玉方: 'ぎょくかた', 金将: 'きんしょう', 手筋: 'てすじ', 囲い: 'かこい', 戦法: 'せんぽう', 寄せ: 'よせ', 両取り: 'りょうどり', 割り打ち: 'わりうち',
    垂れ歩: 'たれふ', 必至: 'ひっし', 美濃: 'みの', 矢倉: 'やぐら', 棒銀: 'ぼうぎん', 四間飛車: 'しけんびしゃ', 居飛車: 'いびしゃ', 振り飛車: 'ふりびしゃ', 端歩: 'はしふ',
    初段: 'しょだん', 昇級戦: 'しょうきゅうせん', 昇級: 'しょうきゅう', 級: 'きゅう', 関所: 'せきしょ', 稽古: 'けいこ', 道場: 'どうじょう', 対局: 'たいきょく', 先手: 'せんて', 後手: 'ごて', 手番: 'てばん', 振り駒: 'ふりごま',
    爆裂: 'ばくれつ', 図鑑: 'ずかん', 覚醒: 'かくせい', 必殺技: 'ひっさつわざ', 師匠: 'ししょう', 弟子: 'でし', 精: 'せい', 榧: 'かや', 筋: 'すじ', 形勢: 'けいせい',
    好手: 'こうしゅ', 悪手: 'あくしゅ', 最善手: 'さいぜんしゅ', 疑問手: 'ぎもんしゅ', 評価: 'ひょうか', 判定: 'はんてい', 実力: 'じつりょく', 連続: 'れんぞく', 投了: 'とうりょう',
    正解: 'せいかい', 復習: 'ふくしゅう', 練習: 'れんしゅう', 目標: 'もくひょう', 設定: 'せってい', 通知: 'つうち', 相手: 'あいて', 盤: 'ばん', 解説: 'かいせつ', 挑戦: 'ちょうせん',
    総仕上げ: 'そうしあげ', 総合: 'そうごう', 王冠: 'おうかん', 性格: 'せいかく', 演出: 'えんしゅつ', 効果音: 'こうかおん', 振り返り: 'ふりかえり', 記録: 'きろく', 達成: 'たっせい',
    完了: 'かんりょう', 完成: 'かんせい', 獲得: 'かくとく', 段: 'だん', 頑張: 'がんば', 一緒: 'いっしょ', 大丈夫: 'だいじょうぶ', 遊: 'あそ', 覚え: 'おぼえ', 叩き: 'たたき', 炸裂: 'さくれつ',
    頭金: 'あたまきん', 腹金: 'はらきん', 尻金: 'しりきん', 肩金: 'かたきん', 頭銀: 'あたまぎん', 肩銀: 'かたぎん', 尻銀: 'しりぎん', 突き歩: 'つきふ', 捨て駒: 'すてごま', 合駒: 'あいごま'
  };
  /* 1文字の駒の名前は、前後が漢字でないときだけ（「一歩」などに読みをつけない） */
  const ONE = { 歩: 'ふ', 香: 'きょう', 桂: 'けい', 銀: 'ぎん', 金: 'きん', 角: 'かく', 飛: 'ひ', 玉: 'ぎょく', 王: 'おう', 龍: 'りゅう', 馬: 'うま', 詰: 'つみ' };
  const keys = Object.keys(W).sort((a, b) => b.length - a.length);
  const re = new RegExp(keys.join('|') + '|[' + Object.keys(ONE).join('') + ']', 'g');
  const isKanji = c => !!c && /[一-鿿々]/.test(c);
  const SKIP = 'script,style,textarea,input,select,option,ruby,.board,.hand,.koma,.files,.ranks,.tt-logo,.logo,.nofuri,svg,#top,#tabs,.rec,.no,.zk small,.wk-d,.goalcard i';
  let on = false, mo = null, queue = new Set(), raf = 0;
  function conv(node) {
    const t = node.nodeValue; if (!t || !re.test(t)) return; re.lastIndex = 0;
    const p = node.parentElement; if (!p || p.closest(SKIP)) return;
    const frag = document.createDocumentFragment(); let last = 0, m, changed = false;
    while ((m = re.exec(t))) {
      const w = m[0], r = W[w] || (w.length === 1 && !isKanji(t[m.index - 1]) && !isKanji(t[m.index + 1]) ? ONE[w] : null);
      if (!r) continue;
      if (m.index > last) frag.appendChild(document.createTextNode(t.slice(last, m.index)));
      const rb = document.createElement('ruby'); rb.className = 'fr'; rb.appendChild(document.createTextNode(w));
      const rt = document.createElement('rt'); rt.textContent = r; rb.appendChild(rt); frag.appendChild(rb);
      last = m.index + w.length; changed = true;
    }
    if (!changed) return;
    if (last < t.length) frag.appendChild(document.createTextNode(t.slice(last)));
    /* ひとかたまりの span に包む（親が flex のとき、ばらばらの要素として並ばないように） */
    const wrap = document.createElement('furi-w'); wrap.appendChild(frag);
    node.parentNode.replaceChild(wrap, node);
  }
  function walk(root) {
    if (root.nodeType === 3) return conv(root);
    if (root.nodeType !== 1 || root.closest && root.closest(SKIP)) return;
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const list = [];
    while (tw.nextNode()) list.push(tw.currentNode);
    list.forEach(conv);
  }
  function flush() { raf = 0; mo.takeRecords(); const q = [...queue]; queue.clear(); q.forEach(n => n.isConnected && walk(n)); mo.takeRecords(); }
  function set(v) {
    on = !!v; document.body.classList.toggle('furi', on);
    if (on) {
      if (!mo) mo = new MutationObserver(rs => { for (const r of rs) { if (r.type === 'characterData') queue.add(r.target); else r.addedNodes.forEach(n => queue.add(n)); } if (!raf) raf = requestAnimationFrame(flush); });
      mo.observe(document.body, { childList: true, subtree: true, characterData: true });
      walk(document.body);
    } else {
      if (mo) mo.disconnect();
      document.querySelectorAll('ruby.fr').forEach(rb => rb.replaceWith(document.createTextNode(rb.firstChild.nodeValue)));
      document.querySelectorAll('furi-w').forEach(w => { w.replaceWith(document.createTextNode(w.textContent)); });
    }
  }
  window.Furi = { set, get on() { return on; } };
})();
