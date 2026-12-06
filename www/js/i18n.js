/* 多言語表示。画面に出た日本語を、辞書（js/i18n-*.js）で各言語に置きかえる。
   app.js などのロジックには手を入れず、文字の表示だけを変える方式。
   ・言語は localStorage の bakusho-lang（なければ端末の言語。日本語以外ならその言語か英語）
   ・文字は MutationObserver で見張り、出てきたらすぐ置きかえる（描画前なのでちらつかない）
   ・辞書にない日本語は、文の断片（「あと」「マスあるぞ」など）をつないで訳す
   ・駒の字（.koma）は漢字のまま。段の漢数字は a〜i、棋譜は ☗P-7f の形にする
   ・訳がない文字は I18N.missing に記録（テスターモードで確認用）
   対応言語: ja, en, zh, ko, vi, fr, es, de */
(function () {
  'use strict';
  const KEY = 'bakusho-lang';
  const LANGS = ['ja', 'en', 'zh', 'ko', 'vi', 'fr', 'es', 'de'];
  const LANG_NAMES = { ja: '日本語', en: 'English', zh: '中文', ko: '한국어', vi: 'Tiếng Việt', fr: 'Français', es: 'Español', de: 'Deutsch' };
  /* 端末言語からアプリ言語を判定 */
  function detectLang() {
    const nav = (navigator.language || 'ja').toLowerCase();
    if (/^ja\b/.test(nav)) return 'ja';
    if (/^zh\b/.test(nav)) return 'zh';
    if (/^ko\b/.test(nav)) return 'ko';
    if (/^vi\b/.test(nav)) return 'vi';
    if (/^fr\b/.test(nav)) return 'fr';
    if (/^es\b/.test(nav)) return 'es';
    if (/^de\b/.test(nav)) return 'de';
    return 'en'; /* その他は英語フォールバック */
  }
  let lang = 'ja';
  try { lang = localStorage.getItem(KEY) || detectLang(); } catch (e) { }
  if (!LANGS.includes(lang)) lang = 'en';
  const JP = /[぀-ヿ㐀-鿿！-～「」『』（）。、・…]/;
  const HAS_KANA_KANJI = /[぀-ヿ㐀-鿿]/;
  const I18N_DICT = window.I18N_DICT || {};
  const DICT = (lang !== 'ja' && I18N_DICT[lang]) ? I18N_DICT[lang] : (I18N_DICT['en'] || window.I18N_EN || {});
  const missing = new Set();

  /* ---------- 棋譜：▲７六歩 → ☗P-7f ---------- */
  const PL = { '歩': 'P', '香': 'L', '桂': 'N', '銀': 'S', '金': 'G', '角': 'B', '飛': 'R', '玉': 'K', '王': 'K', 'と': '+P', '成香': '+L', '成桂': '+N', '成銀': '+S', '馬': '+B', '龍': '+R', '竜': '+R' };
  const RK = { '一': 'a', '二': 'b', '三': 'c', '四': 'd', '五': 'e', '六': 'f', '七': 'g', '八': 'h', '九': 'i' };
  const ZD = s => s.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
  const MV_SRC = '([▲△☗☖])?([１-９1-9])([一二三四五六七八九])(成香|成桂|成銀|歩|香|桂|銀|金|角|飛|玉|王|と|馬|龍|竜)(打|不成|成)?';
  const MV = new RegExp(MV_SRC, 'g');
  function mv(m0, mark, f, r, p, sfx) {
    const side = mark === '▲' || mark === '☗' ? '☗' : mark ? '☖' : '';
    return side + PL[p] + (sfx === '打' ? '*' : '-') + ZD(f) + RK[r] + (sfx === '成' ? '+' : sfx === '不成' ? '=' : '');
  }
  const notation = s => s.replace(MV, mv);
  /* 座標だけ（「２八」「３四に」）→ 2h */
  const SQ = /([１-９])([一二三四五六七八九])/g;

  /* ---------- 「次の一手」解説のひな形 ---------- */
  const PN = '成香|成桂|成銀|と金|飛車|歩|香|桂|銀|金|角|飛|玉|馬|龍|竜';
  const PE = { '成香': 'Promoted Lance', '成桂': 'Promoted Knight', '成銀': 'Promoted Silver', 'と金': 'Tokin', '飛車': 'Rook', '飛': 'Rook', '歩': 'Pawn', '香': 'Lance', '桂': 'Knight', '銀': 'Silver', '金': 'Gold', '角': 'Bishop', '玉': 'King', '馬': 'Horse', '龍': 'Dragon', '竜': 'Dragon' };
  const pe = p => 'the ' + PE[p];
  const pl = (a, b) => b ? pe(a) + ' and ' + pe(b) : pe(a);
  const M = '((?:[▲△☗☖][１-９1-9][一二三四五六七八九](?:成香|成桂|成銀|[歩香桂銀金角飛玉王と馬龍竜])(?:打|不成|成)?)(?: [▲△☗☖][１-９1-9][一二三四五六七八九](?:成香|成桂|成銀|[歩香桂銀金角飛玉王と馬龍竜])(?:打|不成|成)?)*)';
  const P1 = '(' + PN + ')', P2 = '(' + PN + ')(?:と(' + PN + '))?';
  const PAT = [
    [M + '。王手ではないが、玉の逃げ道をふさいで、どう受けても詰む「必至」の形。王手ばかりが寄せではない。', m => notation(m[1]) + '. Not a check, but it seals the King\'s escape: mate follows whatever the defense (hisshi). A closing attack is not only checks.'],
    [M + '。王手ではないが、次にどう受けても詰む「必至」の一手。', m => notation(m[1]) + '. Not a check, but mate follows next whatever the defense (hisshi).'],
    [M + 'から王手を続けると、玉は逃げ切れない。(\\d)手目までに詰む。', m => 'Keep checking from ' + notation(m[1]) + ' and the King cannot escape. Mate by move ' + m[2] + '.'],
    [M + 'は王手' + P1 + '取り。玉が逃げたら' + P1 + 'が取れる。', m => notation(m[1]) + ' is check and attacks ' + pe(m[2]) + '. When the King moves, you take ' + pe(m[3]) + '.'],
    [M + 'は王手' + P1 + '取り。玉を逃げた次に' + P1 + 'が取れる。', m => notation(m[1]) + ' is check and attacks ' + pe(m[2]) + '. After the King moves, you take ' + pe(m[3]) + '.'],
    [M + 'で' + P1 + 'と' + P1 + 'の両取り。桂は跳ねる駒なので、間に駒を置いても防げない。', m => notation(m[1]) + ' forks ' + pe(m[2]) + ' and ' + pe(m[3]) + '. The Knight jumps, so a piece in between cannot stop it.'],
    [M + 'と' + P1 + 'と' + P1 + 'の間に割って打つ。銀は斜め後ろにも利くので、両方をねらえる。', m => notation(m[1]) + ' drops between ' + pe(m[2]) + ' and ' + pe(m[3]) + '. The Silver also covers diagonally backward, so it attacks both.'],
    [M + 'と相手の銀の頭をたたく。取れば形がくずれ、取らなければ歩がのびる。', m => notation(m[1]) + ' taps the enemy Silver on the head. Capture and the shape breaks; ignore it and the Pawn advances.'],
    [M + 'と香の頭をたたく。取れば香が呼び出されて形がくずれ、取らなければ歩が成りこむ。', m => notation(m[1]) + ' taps the Lance on the head. Capture and the Lance is lured out of shape; ignore it and the Pawn promotes.'],
    ['手順は ' + M + '。駒の働きと玉の堅さで、はっきり差がつく。', m => 'Sequence: ' + notation(m[1]) + '. Better-working pieces and a safer King give you a clear lead.'],
    ['手順は ' + M + '。' + P2 + 'を取り、' + P2 + 'を渡す。差し引きで駒得になる。', m => 'Sequence: ' + notation(m[1]) + '. You win ' + pl(m[2], m[3]) + ' and give up ' + pl(m[4], m[5]) + ': a net material gain.'],
    ['手順は ' + M + '。' + P2 + 'を取り、' + P2 + 'を渡す。駒の損得より、攻めの勢いで有利になる。', m => 'Sequence: ' + notation(m[1]) + '. You win ' + pl(m[2], m[3]) + ' and give up ' + pl(m[4], m[5]) + '. Attacking momentum matters more than material here.'],
    ['手順は ' + M + '。' + P2 + 'を取って駒得になる。', m => 'Sequence: ' + notation(m[1]) + '. Winning ' + pl(m[2], m[3]) + ' gains material.'],
    ['手順は ' + M + '。' + P1 + 'を渡しても、攻めの勢いで有利になる。', m => 'Sequence: ' + notation(m[1]) + '. Even giving up ' + pe(m[2]) + ', your attacking momentum puts you ahead.']
  ].map(([s, f]) => [new RegExp(s, 'g'), f]);
  function patterns(s) {
    for (const [re, f] of PAT) { re.lastIndex = 0; if (re.test(s)) { re.lastIndex = 0; s = s.replace(re, (...a) => f(a)); } }
    return s;
  }

  /* ---------- 辞書（断片をつなぐ） ---------- */
  /* 1文字のキーは、単位・駒・記号だけ断片として使う（「道」「と」などは完全一致のときだけ） */
  const SINGLE = new Set('問局日点円筋歩香桂銀金角飛王玉馬龍竜「」）・？は済。、！'.split(''));
  const EXTRA = { '。': '. ', '、': ', ', '！': '! ', '？': '? ', '（': ' (', '）': ')', '「': '"', '」': '"', '『': '"', '』': '"', '…': '…', '／': ' / ', '：': ': ', '→': '→', '×': '×', '　': ' ' };
  const IDX = new Map();
  for (const k of Object.keys(DICT)) {
    if (k.length === 1 && !SINGLE.has(k)) continue;
    const c = k[0]; if (!IDX.has(c)) IDX.set(c, []); IDX.get(c).push(k);
  }
  for (const a of IDX.values()) a.sort((x, y) => y.length - x.length);
  function greedy(s) {
    let o = '', i = 0;
    while (i < s.length) {
      const c = s[i];
      MV.lastIndex = i; const mm = /[▲△☗☖１-９1-9]/.test(c) ? MV.exec(s) : null;
      if (mm && mm.index === i) { o += mv(...mm); i += mm[0].length; continue; }
      const cand = IDX.get(c); let hit = null;
      if (cand) for (const k of cand) if (s.startsWith(k, i)) { hit = k; break; }
      if (hit) { o += DICT[hit]; i += hit.length; continue; }
      if (!JP.test(c) && !/[０-９]/.test(c)) { o += c; i++; continue; }
      SQ.lastIndex = i; const sq = SQ.exec(s);
      if (sq && sq.index === i) { o += ZD(sq[1]) + RK[sq[2]]; i += 2; continue; }
      if (/[０-９]/.test(c)) { o += ZD(c); i++; continue; }
      if (EXTRA[c] !== undefined) { o += EXTRA[c]; i++; continue; }
      o += c; i++;
    }
    return o;
  }
  function tidy(s) {
    return s.replace(/ {2,}/g, ' ').replace(/ +([.,!?:;)\]])/g, '$1').replace(/([("“]) +/g, '$1').replace(/\.\. /g, '. ').replace(/\.\.$/, '.')
      .replace(/([A-Za-z])(\d)/g, (m, a, b) => /[A-Z]$/.test(a) && /^[PLNSGBRK]$/.test(a) ? m : a + ' ' + b)
      .replace(/(\d)([a-z]{2,})/g, '$1 $2');
  }
  function t(raw) {
    /* 日本語以外はすべて訳す（以前は lang !== 'en' で英語以外が素通りしていた） */
    if (lang === 'ja' || !raw || !HAS_KANA_KANJI.test(raw) && !/[▲△０-９「」。]/.test(raw)) return raw;
    const s = raw.replace(/​/g, '');
    const lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0], core = s.trim();
    if (!core) return raw;
    if (Object.prototype.hasOwnProperty.call(DICT, core)) return lead + DICT[core] + trail;
    let r = patterns(core);
    if (Object.prototype.hasOwnProperty.call(DICT, r)) r = DICT[r];
    else if (JP.test(r)) r = tidy(greedy(r));
    if (HAS_KANA_KANJI.test(r)) missing.add(core);
    return lead + r.trim() + trail;
  }

  /* ---------- 画面の見張り ---------- */
  const SKIP = 'script,style,textarea,.koma,.nt-mini,[data-noi18n]';
  const WK = { '月': 'M', '火': 'T', '水': 'W', '木': 'T', '金': 'F', '土': 'S', '日': 'S' };
  /* 場所によって訳を変えるもの（同じ日本語でも意味が違う） */
  const CTX = [['#tabs', '対局', 'Play'], ['.logo', '対局', 'Match'], ['.setbtn', '実力判定テスト', 'Placement test'], ['.logo', '図鑑', 'Book'], ['#bResign', '投了', 'Resign'], ['.steps .no', '済', '✓']];
  /* 漢字1字のアイコン（そのまま漢字で見せる） */
  const ICON = '.fire,.wk-d span,#tabs i,.goal i,.mk,.hdr-ic';
  /* 日本語はタグの間に空白がいらないが、英語では要る。隣の文字とくっつく所に空白を足す */
  const INLINE = new Set(['B', 'SPAN', 'SMALL', 'EM', 'STRONG', 'I', 'A', 'U', 'S', 'CODE', 'LABEL', 'BUTTON']);
  const WORD_END = /[A-Za-z0-9.,!?:;)"'%…]$/, WORD_START = /^[A-Za-z0-9("'☗☖¥぀-ヿ㐀-鿿]/;
  function neighbor(n, dir) {
    let x = n;
    for (let k = 0; k < 3 && x; k++) {
      const s = dir < 0 ? x.previousSibling : x.nextSibling;
      if (s) return s;
      x = x.parentElement; if (!x || !INLINE.has(x.tagName)) return null;
    }
    return null;
  }
  function spaced(n, r) {
    const prev = neighbor(n, -1), next = neighbor(n, 1);
    const pt = prev && (prev.nodeType === 3 || INLINE.has(prev.tagName)) ? prev.textContent : '';
    const nt = next && (next.nodeType === 3 || INLINE.has(next.tagName)) ? next.textContent : '';
    if (pt && WORD_END.test(pt) && !/^\s/.test(r) && WORD_START.test(r)) r = ' ' + r;
    if (nt && WORD_START.test(nt) && !/\s$/.test(r) && WORD_END.test(r)) r = r + ' ';
    return r;
  }
  function textNode(n) {
    const v = n.nodeValue; if (!v || !(HAS_KANA_KANJI.test(v) || /[▲△０-９「」。]/.test(v))) return;
    const p = n.parentElement; if (!p || p.closest(SKIP)) return;
    let r;
    const core = v.replace(/​/g, '').trim();
    if (p.closest('.ranks') && RK[core]) r = RK[core];
    else if (p.closest('.files')) r = ZD(core);
    else if (p.matches('.wk-d b') && WK[core]) r = WK[core];
    else if (core.length === 1 && (p.closest(ICON) || p.tagName === 'I')) return; /* アイコンの漢字1字はそのまま */
    else {
      const c = CTX.find(([sel, ja]) => ja === core && p.closest(sel));
      r = c ? v.replace(core, c[2]) : t(v);
      if (r !== v) r = spaced(n, r);
    }
    if (r !== v) n.nodeValue = r;
  }
  const ATTRS = ['title', 'aria-label', 'placeholder', 'alt'];
  const SQLABEL = /^(\d)筋(\d)段 (自分の|相手の)?(.+)$/;
  function attrs(el) {
    if (el.closest && el.closest('[data-noi18n]')) return;
    for (const a of ATTRS) {
      const v = el.getAttribute && el.getAttribute(a); if (!v || !HAS_KANA_KANJI.test(v)) continue;
      const m = a === 'aria-label' && v.match(SQLABEL);
      const r = m ? m[1] + 'abcdefghi'[m[2] - 1] + ', ' + (m[3] ? (m[3] === '自分の' ? 'your ' : "opponent's ") + (DICT[m[4]] || m[4]) : 'empty') : t(v);
      if (r !== v) el.setAttribute(a, r);
    }
  }
  function walk(root) {
    if (root.nodeType === 3) return textNode(root);
    if (root.nodeType !== 1) return;
    if (root.closest && root.closest('script,style')) return;
    attrs(root);
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n; while ((n = tw.nextNode())) { if (n.nodeType === 3) textNode(n); else attrs(n); }
  }
  function start() {
    document.documentElement.lang = lang; document.documentElement.classList.add('lang-en');
    const css = document.createElement('style'); css.textContent = 'html.lang-en #obFuri{display:none}html.lang-en .lvl.rec::after{content:"Recommended"}html.lang-en .qtg b{font-size:10px;letter-spacing:0;white-space:nowrap}html.lang-en body{word-break:normal;overflow-wrap:break-word}';
    document.head.appendChild(css);
    walk(document.documentElement);
    document.title = t(document.title);
    new MutationObserver(recs => {
      for (const r of recs) {
        if (r.type === 'characterData') textNode(r.target);
        else if (r.type === 'attributes') attrs(r.target);
        else for (const n of r.addedNodes) walk(n);
      }
    }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    for (const f of ['alert', 'confirm', 'prompt']) { const o = window[f]; if (o) window[f] = (m, ...a) => o.call(window, t(String(m)), ...a); }
  }

  /* ---------- 設定画面に「言語」を足す ---------- */
  function setupSetting() {
    const v = document.getElementById('vSettings'); if (!v || document.getElementById('setLang')) return;
    const h = document.createElement('div'); h.className = 'sec-h'; h.dataset.noi18n = ''; h.textContent = 'Language / 言語';
    const box = document.createElement('div'); box.className = 'sets'; box.dataset.noi18n = '';
    const opts = LANGS.map(c => '<option value="' + c + '">' + LANG_NAMES[c] + '</option>').join('');
    box.innerHTML = '<label class="set"><span>Language / 言語</span><select id="setLang">' + opts + '</select></label>';
    v.insertBefore(box, v.firstChild); v.insertBefore(h, box);
    const sel = box.querySelector('select'); sel.value = lang;
    sel.onchange = () => { try { localStorage.setItem(KEY, sel.value); } catch (e) { } location.reload(); };
    if (lang !== 'ja') {
      /* ふりがなは日本語だけの機能 */
      const fr = document.getElementById('setFuri'); const row = fr && fr.closest('.set'); if (row) row.hidden = true;
      if (window.Furi && Furi.set) { try { Furi.set(false); } catch (e) { } Furi.set = () => { }; }
      const jl = document.getElementById('journeyLanguage'); if (jl) jl.hidden = true;
    }
  }

  window.I18N = { lang, t, missing, LANGS, LANG_NAMES, set(l) { try { localStorage.setItem(KEY, l); } catch (e) { } location.reload(); } };
  if (lang !== 'ja') start();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupSetting); else setupSetting();
  window.addEventListener('load', setupSetting);
})();
