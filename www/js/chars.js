/* 駒の精の名簿（正本は CHARACTER_MASTER.md。名前・技名を変えるときは正本を先に直す）
   画像は chars/<file>（横長3コマ：左＝通常、中＝決め技、右＝やられ）。無ければ仮の絵で動く */
(function () {
  'use strict';
  const C = {
    1: { name: 'ふー', file: 'fu.webp', waza: '双葉ステップ' },
    9: { name: 'ふー覚醒', file: 'tokin.webp', waza: '大葉ブレイク' },
    2: { name: 'きょう', file: 'kyo.webp', waza: '槍一直線' },
    10: { name: 'きょう覚醒', file: 'narikyo.webp', waza: '鉢巻ランス' },
    3: { name: 'けい', file: 'kei.webp', waza: 'ばね馬ジャンプ' },
    11: { name: 'けい覚醒', file: 'narikei.webp', waza: '輝蹄ダッシュ' },
    4: { name: 'ぎん', file: 'gin.webp', waza: '斜め影しばり' },
    12: { name: 'ぎん覚醒', file: 'narigin.webp', waza: '全方位影舞' },
    5: { name: 'きん', file: 'kin.webp', waza: '金剛腹巻' },
    6: { name: 'かく', file: 'kaku.webp', waza: '斜めウイング' },
    13: { name: 'かく覚醒', file: 'ryuma.webp', waza: 'ペガサス・クロス' },
    7: { name: 'ひしゃ', file: 'hisha.webp', waza: 'たてよこブレス' },
    14: { name: 'ひしゃ覚醒', file: 'ryuo.webp', waza: '雲海龍撃' },
    8: { name: 'ぎょく', file: 'gyoku.webp', waza: '王手コール' },
    kaya: { name: 'カヤじい', file: 'kaya.webp', waza: '榧盤喝' }
  };
  /* 図鑑の説明（CHARACTER_MASTER.md の「性格と必殺技」「駒の動き」から） */
  const Z = {
    1: ['歩', '失敗しても一歩ずつ進む、素直で元気な新米', '前に1マス', '小さな一歩を連続して踏み出す'],
    9: ['と', '成長の実感で自信が芽生えた、まぶしい努力家', '金と同じ（前3方向・横・後ろ）', '輝く葉で道を切り開く'],
    2: ['香', '無口で冷静、狙いを定める職人肌', '前へ何マスでも', '盤の奥まで一直線に突く'],
    10: ['杏', '冷静さに熱さが加わった突破役', '金と同じ', '装飾槍の一閃で守りを貫く'],
    3: ['桂', '跳ぶことが大好きな、落ち着きのない冒険家', '前に2マス＋横に1マス（駒を跳び越える）', '予想外の場所へ跳び込む'],
    11: ['圭', '誇り高いが仲間思いの騎手', '金と同じ', 'たてがみをなびかせ急襲する'],
    4: ['銀', '口数は少ないが仲間をよく見ている忍者', '前3方向と後ろ斜め', '斜めの死角から相手を封じる'],
    12: ['全', '技を極め、静かに全体を支える達人', '金と同じ', '金将の動きへ切り替えて包囲する'],
    5: ['金', '面倒見がよく、頼られると張り切る親分肌', '前3方向・横・後ろ（成らない）', '仲間の前に立ち、攻守を受け止める'],
    6: ['角', '空を見るのが好きな自由人。少し夢見がち', '斜めに何マスでも', '斜めの長距離を一気に滑空する'],
    13: ['馬', '誇り高く優雅だが、仲間を置いていかない', '斜めに何マスでも＋縦横1マス', '斜めの疾走から縦横の一撃へつなぐ'],
    7: ['飛', '元気でいたずら好き、まだ自分の力を知らない', '縦横に何マスでも', '縦横の道を走る竜の息吹'],
    14: ['龍', '大きな力を得ても仲間を守る、やさしい龍', '縦横に何マスでも＋斜め1マス', '雲をまとい、縦横と斜めを連続攻撃する'],
    8: ['玉', '責任感は強いが、危機には素直に焦る', 'まわり8方向に1マス（取られたら負け）', '仲間の力を集めて局面を見渡す'],
    kaya: ['', '穏やかで温かい。必要な時は厳しく喝を入れる。榧の木と将棋盤の記憶を持つ師匠', '駒ではない', '扇子の一打で弟子の心を整える']
  };
  for (const k in Z) { const [moji, seikaku, ugoki, waza] = Z[k]; Object.assign(C[k], { moji, seikaku, ugoki, wazaD: waza }); }
  const img = {};
  function load(key, file) {
    const im = new Image();
    im.onload = () => { img[key] = { url: im.src, frames: im.width / im.height > 1.8 ? 3 : 1 }; if (key === 'kaya') dispatchEvent(new Event('chars-ready')); dispatchEvent(new CustomEvent('char-loaded', { detail: key })); };
    im.src = 'chars/' + file;
  }
  /* 置いてある画像だけを読む（manifest はビルドで作る）。同名の png/jpg/webp どれでもよい */
  fetch('chars/manifest.json').then(r => r.json()).then(list => {
    for (const key of Object.keys(C)) { const base = C[key].file.replace(/\.\w+$/, ''); const f = list.find(x => x.replace(/\.\w+$/, '') === base); if (f) load(key, f); }
  }).catch(() => { });
  /* frame: 0=通常 1=決め技 2=やられ。画像があれば div を返す、無ければ null */
  function art(key, frame) {
    const a = img[key]; if (!a) return null;
    const d = document.createElement('div'); d.className = 'chr';
    d.style.backgroundImage = 'url("' + a.url + '")';
    if (a.frames === 3) { d.style.backgroundSize = '300% 100%'; d.style.backgroundPosition = (frame || 0) * 50 + '% 50%'; }
    else {
      /* 1体1コマの画像：決め技・やられは表情の代わりに動きで見せる */
      d.style.backgroundSize = 'contain'; d.style.backgroundPosition = 'center bottom';
      if (frame === 1) d.classList.add('pow'); else if (frame === 2) d.classList.add('hurt');
    }
    return d;
  }
  /* カットイン：駒の精が技名とともに飛び込む */
  let busy = false;
  function cutin(key, word, opt) {
    opt = opt || {}; const c = C[key]; if (!c || busy) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('calm')) return;
    busy = true;
    const w = document.createElement('div'); w.className = 'cutin' + (opt.enemy ? ' enemy' : '');
    const a = art(key, opt.frame == null ? 1 : opt.frame);
    const face = a || (() => { const s = document.createElement('div'); s.className = 'chr ph'; s.innerHTML = window.Art ? Art.spirit(0).replace(/>歩</, '>' + (window.Shogi ? Shogi.KANJI[key] || '' : '') + '<') : ''; return s; })();
    w.appendChild(face);
    const t = document.createElement('div'); t.className = 'cutin-t'; t.innerHTML = (word || c.waza + '！') + '<small class="who">' + c.name + '</small>'; /* 名前はセリフの下に名札で（上に置くと「王手」のふりがなに見えてしまう） */ w.appendChild(t);
    document.body.appendChild(w);
    /* 一瞬で消えないよう、入ってから約1秒は止まって見せる（全体1.3〜1.7秒）。
       緩急は区間ごとにかける（全体にかけると止まる区間が縮んで一瞬で消えてしまう） */
    const dur = Math.min(1700, Math.max(1300, (opt.dur || 1000) * 1.4)), X = v => ({ transform: 'translateX(' + v + ') skewX(-8deg)' });
    const from = (opt.enemy ? '' : '-') + '110%', to = (opt.enemy ? '-' : '') + '110%';
    w.animate([Object.assign(X(from), { easing: 'cubic-bezier(.2,.9,.3,1)' }), Object.assign(X('0'), { offset: .16 }), Object.assign(X('0'), { offset: .84, easing: 'cubic-bezier(.6,0,.9,.4)' }), X(to)], { duration: dur }).onfinish = () => { w.remove(); busy = false; };
  }
  window.Chars = { C, art, cutin, has: k => !!img[k] };
})();
