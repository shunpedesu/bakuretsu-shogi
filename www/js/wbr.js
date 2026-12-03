/* 日本語の改行を自然な所で。ブラウザは日本語をどの文字の間でも改行してしまい、
   「されたぁ」の途中や「！」だけが次の行に落ちる。そこで文節（「王手で｜詰ませる｜一手は？」）の切れ目に
   改行してよい印（ゼロ幅スペース）を入れ、CSS の word-break:keep-all で、その印の所だけで改行させる。
   iPhone の Safari は文節で改行する機能（word-break:auto-phrase）を持たないので、ここで自前で行う。
   ・ひらがなの後に漢字・カタカナが来る所で切る（「王手で｜詰ます」）
   ・ただし漢字1字＋送りがな1字＋漢字は切らない（「持ち駒」「振り飛車」「捨て駒」）。助詞なら切る（「級は｜変わる」）
   ・「、」「。」「！」の後、「「」の前で切る
   盤の駒・入力欄などには触らない */
(function () {
  'use strict';
  const ZW = '​', PART = 'はがをにでのともへやか';
  const isK = c => !!c && /[一-鿿々〆]/.test(c), isH = c => !!c && /[ぁ-ゟ]/.test(c), isKa = c => !!c && /[ァ-ヿ]/.test(c);
  const CLOSE = '、。，．！？!?」』）)…', OPEN = '「『（(';
  const JP = /[぀-ヿ一-鿿]/;
  function phrase(t) {
    if (!t || t.length < 5 || !JP.test(t)) return t;
    let o = '';
    for (let i = 0; i < t.length; i++) {
      const c = t[i], p = t[i - 1];
      if (i > 0 && p !== ZW && c !== ZW) {
        let b = false;
        if (CLOSE.includes(p) && !CLOSE.includes(c) && c !== ' ' && !('」』）)'.includes(p) && isH(c))) b = true; /* 「…」の直後の助詞では切らない */
        else if (OPEN.includes(c) && p !== ' ') b = true;
        else if ((isK(c) || isKa(c)) && isH(p)) {
          let j = i - 1; while (j >= 0 && isH(t[j])) j--;
          const run = t.slice(j + 1, i), before = t[j];
          b = run.length >= 2 || !(isK(before) || isKa(before)) || PART.includes(run);
        }
        if (b) o += ZW;
      }
      o += c;
    }
    return o;
  }
  const SKIP = 'script,style,textarea,input,select,option,svg,rt,.board,.hand,.koma,.files,.ranks,.nt-mini,.nowbr';
  function fix(node) {
    const t = node.nodeValue; if (!t || t.length < 5) return;
    const p = node.parentElement; if (!p || p.closest(SKIP)) return;
    const u = phrase(t); if (u !== t) node.nodeValue = u;
  }
  function walk(root) {
    if (root.nodeType === 3) return fix(root);
    if (root.nodeType !== 1 || (root.closest && root.closest(SKIP))) return;
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const list = [];
    while (tw.nextNode()) list.push(tw.currentNode);
    list.forEach(fix);
  }
  let queue = new Set(), raf = 0;
  const mo = new MutationObserver(rs => {
    for (const r of rs) { if (r.type === 'characterData') queue.add(r.target); else r.addedNodes.forEach(n => queue.add(n)); }
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; const q = [...queue]; queue.clear(); q.forEach(n => n.isConnected && walk(n)); mo.takeRecords(); });
  });
  function start() { walk(document.body); mo.observe(document.body, { childList: true, subtree: true, characterData: true }); }
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
  window.Wbr = { phrase };
})();
