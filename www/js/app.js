/* 爆裂将棋 — 画面と進行 */
(function () {
  'use strict';
  const S = Shogi, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  /* 新しく足した表示は、辞書の断片つなぎに頼らず英語を直接持つ（日本語以外は英語） */
  /* 日本語／ほかの言語の出し分け。m に言語ごとの訳があれば使い、なければ英語。
     h=true なら訳文を data-noi18n で包み、ページ翻訳に二重に訳されないようにする */
  const lg = () => (window.I18N ? I18N.lang : 'ja');
  const q = s => (lg() === 'ja' ? '「' + s + '」' : '“' + s + '”');
  const tl = (ja, en, m, h) => { const l = lg(); if (l === 'ja') return ja; const s = (m && m[l]) || en; return h ? '<span data-noi18n>' + s + '</span>' : s; };
  /* 結果シェアの文（英語・日本語以外）。win は true／false／null */
  function shareL10n(win, lvl, n, rate, hc) {
    const r = RANKS[lvl], k = r.replace('級', ''), dan = r === '初段';
    const rk = {
      zh: hc ? '让子' : dan ? '初段' : k + '级', ko: hc ? '접바둑' : dan ? '초단' : k + '급',
      vi: hc ? 'chấp quân' : dan ? '1 dan' : k + ' kyu', fr: hc ? 'à handicap' : dan ? '1 dan' : k + ' kyu',
      es: hc ? 'con hándicap' : dan ? '1 dan' : k + ' kyu', de: hc ? 'mit Vorgabe' : dan ? '1. Dan' : k + '. Kyu'
    };
    const pick = (a, b, c) => (win ? a : win === false ? b : c);
    return {
      zh: pick('我在爆裂将棋中赢了' + rk.zh + '的棋子精灵！', '我在爆裂将棋中输给了' + rk.zh + '的棋子精灵…下次一定！', '我在爆裂将棋中和' + rk.zh + '的棋子精灵下成了和棋') + ' ' + n + '手，好棋率' + rate + '%',
      ko: '폭렬 쇼기에서 ' + rk.ko + ' 말 정령' + pick('을 이겼다!', '에게 졌다… 다음엔 꼭!', '과 비겼다') + ' ' + n + '수, 좋은 수 비율 ' + rate + '%',
      vi: pick('Mình đã thắng ', 'Mình đã thua ', 'Mình đã hòa với ') + 'Tinh linh quân ' + rk.vi + ' trong Bakuretsu Shogi! ' + n + ' nước, ' + rate + '% nước hay',
      fr: pick("J'ai battu", "J'ai perdu contre", "J'ai fait nulle contre") + ' un Esprit des pièces ' + rk.fr + ' dans Bakuretsu Shogi ! ' + n + ' coups, ' + rate + ' % de bons coups',
      es: pick('¡Le gané a', '¡Perdí contra', '¡Empaté con') + ' un Espíritu de las piezas ' + rk.es + ' en Bakuretsu Shogi! ' + n + ' jugadas, ' + rate + ' % de buenas jugadas',
      de: pick('Ich habe einen Figurengeist (' + rk.de + ') in Bakuretsu Shogi besiegt!', 'Ich habe gegen einen Figurengeist (' + rk.de + ') in Bakuretsu Shogi verloren!', 'Remis gegen einen Figurengeist (' + rk.de + ') in Bakuretsu Shogi!') + ' ' + n + ' Züge, ' + rate + ' % gute Züge'
    };
  }
  const RANKS = ['15級', '14級', '13級', '12級', '11級', '10級', '9級', '8級', '7級', '6級', '5級', '4級', '3級', '2級', '1級', '初段'];
  const PNAME = { 1: '歩', 2: '香', 3: '桂', 4: '銀', 5: '金', 6: '角', 7: '飛車', 8: '王', 9: 'と金', 13: '馬', 14: '龍' };
  const PTIP = {
    1: '歩は前に1マスだけ。いちばん小さいが、敵陣で「と金」に化ける', 2: '香は前にまっすぐ、どこまでも。ただし後ろには戻れない',
    3: '桂は前に2マス・横に1マスへ跳ぶ。間に駒があっても飛び越える', 4: '銀は前3方向と、斜め後ろ2方向。真横と真後ろには行けない',
    5: '金は前3方向・横・真後ろ。斜め後ろには行けない', 6: '角は斜めにどこまでも。駒があるとそこで止まる（敵の駒なら取れる）',
    7: '飛車は縦と横にどこまでも。最強の攻め駒', 8: '王は周りの8マスに1つずつ動ける',
    9: 'と金は金と同じ動き。歩が成った姿', 13: '馬は角の動き＋縦横1マス', 14: '龍は飛車の動き＋斜め1マス'
  };

  /* ---------- 保存（正本：localStorage の shogi-path-v1） ---------- */
  const KEY = 'shogi-path-v1';
  const DEF = () => ({ v: 1, rank: 0, road: {}, streak: { n: 0, last: '', guard: 0 }, days: [], onb: '', today: { date: '', plan: [], done: [] }, xp: 0, games: [], tsume: { ta: 0, fam: {}, san: 0, miss: [], mlog: {} }, plan: '', stats: { v: 0, days: 0, solved: 0, grad: 0, games: 0, wins: 0, since: '', last: '' }, settings: { sound: true, judge: false, calm: false, theme: 'sumi', boardStyle: 'clean', komaFont: 'std', notify: false, ntime: '20:00', bgm: 'engawa', furi: false }, loss: {}, daily: { date: '', road: 0, drill: 0, match: 0 }, premium: false });
  function merge(a, b) { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') merge(a[k], b[k]); else a[k] = b[k]; } return a; }
  let save = DEF();
  try { const raw = localStorage.getItem(KEY); if (raw) save = merge(DEF(), JSON.parse(raw)); } catch (e) { try { localStorage.setItem(KEY + '-broken-' + Date.now(), localStorage.getItem(KEY) || ''); } catch (e2) { } }
  JourneyState.migrate(save);
  /* 「ここまで来た」の累計。前からのデータで分かる分は引き継ぐ */
  if (!save.stats.v) { const st = save.stats, ds = save.days || [], gs = save.games || []; st.v = 1; st.days = Math.max(st.days, ds.length); st.since = st.since || ds[0] || ''; st.last = st.last || ds[ds.length - 1] || ''; st.games = Math.max(st.games, gs.length); st.wins = Math.max(st.wins, gs.filter(g => g.win).length); }
  /* BGM：ふだんの曲を、ゆっくりの「縁側」に（速い曲は選べば流れる）。前の既定値のままの人も一度だけ切りかえる */
  if (!save.settings.bgm2) { if (!save.settings.bgm || save.settings.bgm === 'cool') save.settings.bgm = 'engawa'; save.settings.bgm2 = 1; }
  let saveWarned = false;
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { if (!saveWarned) { saveWarned = true; modal('<h3>保存できませんでした</h3><p>端末の空き容量を確認してください。今の進みぐあいは、このまま続けられます。</p><div class="row2"><button class="cta" data-close>閉じる</button></div>'); } } }
  const dayKey = d => { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return dayKey(d); };
  const yesterday = () => daysAgo(1);

  /* ---------- デイリー上限（Plan A：無料ユーザー） ---------- */
  const DAILY_LIMIT = { road: 5, drill: 20, match: 3 };
  /* 有料権限はStoreKitの検証済み取引から取得する。セーブ内のplan/premium/testerは信用しない。 */
  const PLANS = { muki: { name: 'ムキムキプラン', free: ['road', 'drill'] }, kanpeki: { name: 'カンペキプラン', free: ['road', 'drill', 'match'] } };
  const planFree = type => !!(PLANS[Billing.plan] && PLANS[Billing.plan].free.includes(type));
  const kanpeki = () => Billing.plan === 'kanpeki';
  const planPrice = tier => (Billing.product(tier) || {}).price || '価格を確認中';
  function dailyReset() { const t = dayKey(); if (save.daily.date !== t) { save.daily = { date: t, road: 0, drill: 0, match: 0 }; persist(); } }
  function dailyLeft(type) { if (planFree(type)) return Infinity; dailyReset(); return Math.max(0, DAILY_LIMIT[type] - (save.daily[type] || 0)); }
  function dailyUse(type) { if (planFree(type)) return true; dailyReset(); if ((save.daily[type] || 0) >= DAILY_LIMIT[type]) return false; save.daily[type]++; persist(); return true; }
  async function dailyBlock(type) {
    const names = { road: '初段への道', drill: '道場の問題', match: 'AI対局' };
    const limits = { road: DAILY_LIMIT.road + '関所', drill: DAILY_LIMIT.drill + '問', match: DAILY_LIMIT.match + '局' };
    FX.sfx('end');
    const v = await modal('<div class="kaya">' + Art.kaya('calm') + '</div><h3>今日の分は終わったよ</h3><p>「' + names[type] + '」は1日' + limits[type] + 'まで。<br>明日もやろうね、一歩ずつじゃ。</p><p class="prem-hint">' + (type === 'match' ? 'カンペキプランならAI対局も無制限' : 'ムキムキプランなら初段への道と道場が無制限') + '</p><div class="row2"><button class="cta" data-close>わかった</button><button class="ghostbtn" data-v="prem">プランを見る</button></div>');
    if (v === 'prem') premiumInfo();
  }
  function dailyTag(type) { if (planFree(type)) return ''; const left = dailyLeft(type); const lim = DAILY_LIMIT[type]; return '<span class="dleft">' + left + '/' + lim + '</span>'; }

  /* ---------- 問題データ ---------- */
  let TS = null, TIPS = {};
  let LINES = {};
  const getJ = u => fetch(u).then(r => r.json()).catch(() => null);
  /* 次の一手の問題は詰将棋のあとにつなげる（復習リストの番号がずれないように） */
  const tsReady = Promise.all([getJ('data/tsume.json'), getJ('data/nx.json'), getJ('data/lines.json')]).then(([t, x, l]) => {
    TS = (t ? t.list : []).concat(x ? x.list : []); TIPS = Object.assign({}, t ? t.tips : {}, x ? x.tips : {}); LINES = l || {};
  });

  /* ---------- 初段への道 ---------- */
  const ROAD = [
    { name: 'はじめの一歩', sub: '駒の動きと打ち方', nodes: [
      { id: 'mv1', type: 'move', label: '歩と香', pieces: [1, 2] }, { id: 'mv2', type: 'move', label: '桂と銀', pieces: [3, 4] },
      { id: 'mv3', type: 'move', label: '金と王', pieces: [5, 8] }, { id: 'mv4', type: 'move', label: '角と飛車', pieces: [6, 7] },
      { id: 'mv5', type: 'move', label: '成ると変身', pieces: [9, 13, 14] }, { id: 'dr1', type: 'drop', label: '持ち駒を打つ' }] },
    { name: '王手と詰み', sub: '金で詰ます形', nodes: ['頭金', '腹金', '尻金', '肩金'] },
    { name: '銀と桂の詰み', sub: '斜めと跳躍', nodes: ['頭銀', '肩銀', '尻銀', '桂打ち'] },
    { name: '大駒と香', sub: '遠くから利かせる', nodes: ['香打ち', '飛車打ち', '角打ち'] },
    { name: '成り駒の力', sub: '成って強くなる', nodes: ['と金で詰み', '竜で詰み', '馬で詰み', '成って詰み', '突き歩'] },
    { name: '3手詰の入口', sub: '王手で追い込む', nodes: ['打って追う3手詰', '動かして追う3手詰', { id: 'ta1', type: 'ta', label: '1手詰スピード', target: 500 }] },
    { name: '3手詰の技', sub: '捨てて詰ます', nodes: ['捨て駒の3手詰', '成って追う3手詰', { id: 'mx1', type: 'mix', label: '3手詰ミックス', n: 3 }] }
  ];
  /* 8級〜1級：手筋・囲い・戦法・5手詰・寄せ（問題は data/nx.json、手順は data/lines.json） */
  const NX = (id, label, fam, n) => ({ id, type: 'nx', label, fam, n: n || 10 });
  const LN = (id, line, label) => ({ id, type: 'line', label, line });
  ROAD.push(
    { name: '両取りの手筋', sub: '一度に二つをねらう', nodes: [NX('nx_fork_kei', 'ふんどしの桂', ['ふんどしの桂']), NX('nx_wari', '割り打ちの銀', ['割り打ちの銀', '両取り']), NX('nx_fork', '両取りミックス', ['ふんどしの桂', '割り打ちの銀', '両取り'])] },
    { name: '王手○取りと歩の手筋', sub: '大駒をねらい、歩を使いこなす', nodes: [NX('nx_ote_hi', '王手飛車・王手角', ['王手飛車', '王手角']), { id: 'f_pawn3', type: 'fam', label: '歩の捨て駒', fam: '歩の捨て駒' }, LN('ln_tare', 'tare1', '垂れ歩')] },
    { name: '囲いを組む', sub: '玉を守る家づくり', nodes: [LN('ln_mino', 'mino', '美濃囲い'), LN('ln_yagura', 'yagura', '矢倉囲い'), NX('nx_mix2', '次の一手ミックス', null)] },
    { name: '居飛車の戦法', sub: '棒銀で２筋を破る', nodes: [LN('ln_bogin', 'bogin', '棒銀'), NX('nx_mix3', '次の一手ミックス', null), { id: 'mx_r10', type: 'mix', label: '3手詰ミックス', n: 3 }] },
    { name: '振り飛車の戦法', sub: '四間飛車で守って反撃', nodes: [LN('ln_shiken', 'shiken', '四間飛車'), NX('nx_mix4', '次の一手ミックス', null), { id: 'ta_r11', type: 'ta', label: '1手詰スピード', target: 800 }] },
    { name: '5手詰', sub: '王手を3回で詰ます', nodes: [{ id: 't5_1', type: 't5', label: '5手詰 はじめ', d: [1, 2, 3] }, { id: 't5_2', type: 't5', label: '5手詰 つづき', d: [3, 4, 5] }, { id: 'mx_r12', type: 'mix', label: '3手詰ミックス', n: 3 }] },
    { name: '寄せ', sub: '王手より、逃げ道をふさぐ', nodes: [NX('nx_yose', '寄せの決め手', ['寄せの決め手']), NX('nx_oteyose', '王手で寄せる', ['王手で寄せる']), NX('nx_yosemix', '寄せミックス', ['寄せの決め手', '王手で寄せる'])] },
    { name: '初段の総仕上げ', sub: 'これまでの全部', nodes: [NX('nx_final', '次の一手 総合', null), { id: 't5_3', type: 't5', label: '5手詰 総合', d: [1, 2, 3, 4, 5] }, NX('nx_yosefin', '寄せ 総合', ['寄せの決め手', '王手で寄せる'])] }
  );
  ROAD.forEach((u, r) => {
    u.rank = r;
    u.nodes = u.nodes.map((n, i) => typeof n === 'string' ? { id: 'f' + r + '_' + i, type: 'fam', label: n, fam: n } : n);
    u.nodes.push({ id: 'boss' + r, type: 'boss', label: '昇級戦：' + RANKS[r] + 'の駒の精', level: r });
  });
  const ALLN = ROAD.flatMap(u => u.nodes.map(n => Object.assign(n, { unit: u })));
  const nextNode = () => ALLN.find(n => !save.road[n.id]);
  const nodeOpen = n => { const i = ALLN.indexOf(n); return i === 0 || !!save.road[ALLN[i - 1].id] || !!save.road[n.id]; };

  /* ---------- 画面 ---------- */
  const TITLES = { home: '爆裂将棋', road: '', match: '', tsume: '', fams: '', zukan: '', note: '', settings: '設定' };
  const FOCUS = { journey: 1, lesson: 1, play: 1, review: 1, tsplay: 1, notecard: 1 };
  const VIEWS = { home: 'vHome', road: 'vRoad', lesson: 'vLesson', match: 'vMatchSetup', play: 'vMatch', review: 'vReview', tsume: 'vTsume', tsplay: 'vTsumePlay', settings: 'vSettings', fams: 'vFams', zukan: 'vZukan', note: 'vNote', notecard: 'vNoteCard' };
  let cur = '';
  VIEWS.journey = 'vJourney';
  function show(v) {
    cur = v; $$('.view').forEach(e => e.classList.toggle('on', e.id === VIEWS[v]));
    document.body.classList.toggle('focus', !!FOCUS[v]);
    $('#viewTitle').textContent = TITLES[v] || '';
    const tab = v === 'fams' || v === 'zukan' || v === 'note' ? 'tsume' : v; $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.route === tab));
    if (!FOCUS[v] && location.hash !== '#' + v) history.replaceState(null, '', '#' + v);
    scrollTo(0, 0); fitBoard();
    /* BGM はタイトルのあとずっと流す。メニュー画面では小さめ、対局・問題・レッスン中はふつうの音量 */
    if (window.Bgm) { const b = save.settings.bgm || 'engawa'; if (save.settings.sound && b !== 'off') { Bgm.play(b); Bgm.level(FOCUS[v] ? 1 : 0.4); } else Bgm.stop(); }
  }
  /* 盤を画面いっぱいに（将棋ウォーズのサイズ感）。対局・問題・レッスン中は、実際に空いている幅と高さから1マスの大きさを決める */
  const FIT_H = { journey: 1, play: 1, lesson: 1, tsplay: 1, notecard: 1 };
  let fitQ = 0;
  function fitBoard() {
    const body = document.body, view = $('.view.on'), bw = view && view.querySelector('.bwrap');
    if (!FOCUS[cur] || !bw || !bw.offsetParent) { body.style.removeProperty('--sq'); body.style.removeProperty('--kr'); return; }
    const main = $('main'), cs = getComputedStyle(main), frame = bw.querySelector('.bframe'), grid = bw.querySelector('.board');
    const set = q => { q = Math.max(26, Math.min(64, Math.floor(q * 4) / 4)); body.style.setProperty('--sq', q + 'px'); return q; };
    const availW = main.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2; /* 2px は影のぶん */
    const sq0 = parseFloat(getComputedStyle(grid).gridTemplateColumns) || 40;
    let q = set((availW - (frame.offsetWidth - sq0 * 9)) / 9);
    /* マスは将棋ウォーズや本物の盤のように縦長（縦＝横×1.1）。縦が足りないときは、まず縦長をゆるめ、それでも足りなければマスを縮める */
    let kr = 1.1; const setK = k => { kr = Math.max(1, Math.min(1.1, Math.floor(k * 100) / 100)); body.style.setProperty('--kr', kr); return kr; };
    setK(1.1);
    if (FIT_H[cur]) {
      const vh = (window.visualViewport ? visualViewport.height : innerHeight);
      for (let i = 0; i < 5; i++) {
        const used = main.getBoundingClientRect().top + scrollY + parseFloat(cs.paddingTop) + view.offsetHeight + parseFloat(cs.paddingBottom);
        const over = used - vh; if (over <= 1) break;
        if (kr > 1) { setK(kr - (over + 2) / (9 * q)); continue; }
        const per = Math.max(9, (bw.offsetHeight - 40) / q); /* 1マス縮めると盤＋駒台がどれだけ低くなるか */
        q = set(q - over / per - 0.25);
      }
    }
  }
  function refit() { cancelAnimationFrame(fitQ); fitQ = requestAnimationFrame(fitBoard); }
  addEventListener('resize', refit); addEventListener('orientationchange', refit);
  if (window.visualViewport) visualViewport.addEventListener('resize', refit);
  /* 問題文の行数や○×ボタンの出し入れで高さが変わったら合わせ直す（盤の大きさが変わっただけなら何もしない） */
  if (window.ResizeObserver) { const ro = new ResizeObserver(refit); $$('.view').forEach(v => ro.observe(v)); }
  function route(v) {
    FX.initAudio();
    if (v === 'home') homeUI(); if (v === 'road') roadUI(); if (v === 'match') setupUI(); if (v === 'tsume') tsumeMenuUI(); if (v === 'settings') settingsUI(); if (v === 'fams') famListUI(); if (v === 'zukan') zukanUI(); if (v === 'note') noteUI();
    /* 道場の説明は開始操作と競合しないメニュー内の案内にする。 */
    show(v);
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-route]'); if (b) { FX.sfx('tap'); route(b.dataset.route); } });
  addEventListener('hashchange', () => { const h = location.hash.slice(1); if (TITLES.hasOwnProperty(h) && h !== cur) route(h); });

  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
    setTimeout(() => t.classList.add('out'), 2200); setTimeout(() => t.remove(), 2700);
  }
  function modal(html) {
    const m = $('#modal'); $('#mbox').innerHTML = html; m.classList.add('on');
    return new Promise(res => { m.onclick = e => { const b = e.target.closest('[data-v],[data-close]'); if (b) { m.classList.remove('on'); FX.sfx('tap'); res(b.dataset.v || null); } }; });
  }
  /* 答え合わせシート。alt を渡すと左にもう一つボタン（押されたら 'alt' を返す） */
  function sheet(ok, title, desc, btn, alt) {
    const s = $('#sheet'), a = $('#shAlt'), g = $('#shGo'); s.className = 'sheet on ' + (ok ? 'ok' : 'ng'); $('#shT').textContent = title; $('#shD').innerHTML = desc; g.textContent = btn || 'つぎへ';
    a.style.display = alt ? '' : 'none'; if (alt) a.textContent = alt;
    return new Promise(res => { const close = v => { s.className = 'sheet'; g.onclick = a.onclick = null; FX.sfx('tap'); res(v); }; g.onclick = () => close(); a.onclick = () => close('alt'); });
  }

  /* ---------- 共通の表示 ---------- */
  function topUI() {
    $('#rankName').textContent = RANKS[save.rank];
    const u = ROAD[Math.min(save.rank, ROAD.length - 1)], done = u.nodes.filter(n => save.road[n.id]).length;
    $('#rankBar b').style.width = (save.rank >= 15 ? 100 : Math.round(done / u.nodes.length * 100)) + '%';
    if ($('#streakN')) $('#streakN').textContent = save.streak.n;
    if ($('#streakChip')) $('#streakChip').classList.toggle('lit', save.streak.last === dayKey());
  }
  /* 昇級のしかた：今の級の関所を全部こえて、最後の昇級戦に勝つと1つ上がる */
  function rankInfo() {
    const r = Math.min(save.rank, ROAD.length - 1), u = ROAD[r];
    if (save.rank >= 15) return { r: save.rank, done: true, left: 0, total: u.nodes.length, cleared: u.nodes.length, boss: null };
    const plain = u.nodes.filter(n => n.type !== 'boss'), boss = u.nodes.find(n => n.type === 'boss');
    const cleared = u.nodes.filter(n => save.road[n.id]).length, left = plain.filter(n => !save.road[n.id]).length;
    return { r: save.rank, done: false, left, total: u.nodes.length, cleared, boss, unit: u };
  }
  function rankNext(I) { return I.done ? '初段到達！' : I.left ? RANKS[I.r + 1] + 'まで：関所あと' + I.left + 'つ → 昇級戦' : RANKS[I.r + 1] + 'まで：あとは昇級戦に勝つだけ！'; }
  function rankLineUI() {
    const el = $('#rankLine'); if (!el) return; const I = rankInfo();
    const pct = Math.round(I.cleared / I.total * 100);
    el.innerHTML = I.done ? '<span class="nc-h">いまの級</span><span class="nc-main"><b class="nc-to">' + RANKS[I.r] + '</b>到達！</span>'
      : '<span class="nc-h">次の級まで<em>?</em></span>'
      + '<span class="nc-main"><b class="nc-to">' + RANKS[I.r + 1] + '</b>' + (I.left ? 'まで あと<strong>' + I.left + '</strong>関所' : 'まで あとは<strong>昇級戦</strong>だけ！') + '</span>'
      + '<i class="nc-bar"><b style="width:' + pct + '%"></b></i>'
      + '<span class="nc-sub">いまの級：' + RANKS[I.r] + '<small>' + (I.left ? '関所をぜんぶこえて、昇級戦に勝てば昇級！' : '昇級戦に勝てば昇級！') + '</small></span>';
  }
  async function rankHelp() {
    FX.sfx('tap'); const I = rankInfo();
    const v = await modal('<div class="kaya">' + Art.kaya('calm') + '</div><h3>いまは ' + RANKS[I.r] + '</h3><p><b>' + rankNext(I) + '</b></p>'
      + '<ol class="rank-how"><li>「初段への道」で、今の級の<b>関所</b>をこえる</li><li>最後の<b>昇級戦</b>（駒の精との対局）に勝つ</li><li>1つ上の級に昇級！</li></ol>'
      + '<p style="font-size:13px">AI対局や道場では級は変わらん。<br>もう強いと思ったら、<b>実力判定テスト</b>で先の級へ進めるぞ。</p>'
      + '<div class="row2"><button class="cta" data-v="road">初段への道へ</button><button class="ghostbtn" data-v="place">実力判定テスト</button><button class="ghostbtn" data-close>閉じる</button></div>');
    if (v === 'road') route('road'); else if (v === 'place') runPlacement();
  }
  $('#rankChip').onclick = rankHelp;
  $('#rankLine').onclick = rankHelp;
  function markToday(step) {
    const t = dayKey();
    if (save.today.date !== t) planToday();
    if (step && !save.today.done.includes(step)) save.today.done.push(step);
    if (save.streak.last !== t) {
      /* 連続記録。1日だけ空いたときは「お守り」が守る。7日ごとにお守りが1つ増える（最大2つ） */
      const st = save.streak; st.guard = st.guard || 0;
      if (st.last === yesterday()) st.n++;
      else if (st.last === daysAgo(2) && st.guard > 0 && st.n > 0) { st.guard--; st.n++; save.flash = 'guard'; }
      else st.n = 1;
      st.last = t;
      if (st.n % 7 === 0 && st.guard < 2) { st.guard++; save.flash = save.flash || 'gotguard'; }
      save.days = (save.days || []).filter(d => d !== t).concat(t).slice(-70);
      persist(); topUI(); if (window.Notify) Notify.sync(save); return true;
    }
    persist(); topUI(); if (window.Notify) Notify.sync(save); return false;
  }

  /* 累計を数える。稽古した日は、何か1つでもやった日（連続記録とは別に数える） */
  const MILE = [100, 300, 500, 1000, 2000, 3000, 5000, 10000];
  function tally(k, win) {
    const st = save.stats, t = dayKey();
    if (st.last !== t) { st.last = t; st.days++; if (!st.since) st.since = t; }
    st[k]++; if (k === 'games' && win) st.wins++;
    if (k === 'solved' && MILE.includes(st.solved)) setTimeout(() => toast('解いた問題 ' + st.solved + '問 突破！'), 900);
    persist();
  }
  function cameUI() {
    const el = $('#came'); if (!el) return; const st = save.stats;
    const total = ALLN.length, cleared = ALLN.filter(n => save.road[n.id]).length;
    const box = el.closest('.came-card') || el; if (!st.days && !cleared) { box.style.display = 'none'; return; } box.style.display = '';
    const c = (n, u, l) => '<span>' + l + ' <b>' + n.toLocaleString() + '</b>' + u + '</span>';
    el.innerHTML = '<div class="came-l">' + c(st.days, '日', '稽古') + c(st.solved, '問', '解いた') + c(st.games, '局', '対局') + c(st.grad, '問', '卒業') + '</div>'
      + '<div class="came-road2">初段への道 ' + cleared + ' / ' + total + ' 関所</div>';
  }


  /* ---------- ホーム ---------- */
  const SAY = {
    first: 'わしはカヤじい。将棋盤の木の精じゃ。まずは駒の動きから、いっしょに覚えようぞ。',
    back: 'おお、来たか。今日も一手ずつじゃ。',
    done: '今日の稽古はおしまい。よくがんばった。明日もここで待っとるぞ。',
    streak: n => n + '日つづいとる。その一歩一歩が、初段への道じゃ。',
    gap: 'ひさしぶりじゃな。だいじょうぶ、将棋はにげん。今日からまた一歩じゃ。'
  };
  function planToday() {
    const t = dayKey(); const plan = [];
    if (save.goal === 'enjoy' && save.road['mv4']) {
      plan.push({ k: 'game', label: 'AIと一局', sub: '好きな強さで。待ったもOK' });
      plan.push({ k: 'warm', label: 'ウォームアップ詰将棋', sub: '1手詰を5問（気が向いたら）' });
      save.today = { date: t, plan, done: [] }; persist(); return;
    }
    if (save.goal === 'debut' && basicsDone()) {
      plan.push({ k: 'game', label: '練習対局', sub: 'やさしいAI・ヒントつき' });
      plan.push({ k: 'warm', label: 'ウォームアップ詰将棋', sub: '1手詰を5問' });
      const nx0 = nextNode(); if (nx0) plan.push({ k: 'node', id: nx0.id, label: '関所：' + nx0.label, sub: nx0.unit.name });
      save.today = { date: t, plan, done: [] }; persist(); return;
    }
    const nx = nextNode(), i = nx ? ALLN.indexOf(nx) : -1;
    if (save.road['dr1']) plan.push({ k: 'warm', label: 'ウォームアップ詰将棋', sub: '1手詰を5問' });
    if (nx) plan.push({ k: 'node', id: nx.id, label: '関所：' + nx.label, sub: nx.unit.name });
    if (plan.length < 3 && i >= 0 && ALLN[i + 1]) plan.push({ k: 'node', id: ALLN[i + 1].id, label: '関所：' + ALLN[i + 1].label, sub: ALLN[i + 1].unit.name });
    if (save.road['mv4']) plan.push({ k: 'game', label: 'AIと一局', sub: RANKS[Math.min(15, save.rank)] + 'の駒の精' });
    save.today = { date: t, plan: plan.slice(0, 3), done: [] }; persist();
  }
  /* カヤじいのことばを、話すように1文字ずつ出す。行ごとに訳してから流す（英語でも途中が崩れない）。吹き出しをタップすると全部出る */
  let talkRun = 0;
  function kayaTalk(parts) {
    const el = $('#kayaSay'); if (!el) return; const run = ++talkRun;
    const full = parts.filter(Boolean).map(x => window.I18N ? I18N.t(x) : x).join('\n'), chars = Array.from(full);
    el.innerHTML = '<span class="say-on" data-noi18n></span><span class="say-off" data-noi18n></span>'; el.classList.remove('talking'); void el.offsetWidth; el.classList.add('talking');
    const on = el.firstChild, off = el.lastChild; off.textContent = full; let i = 0;
    const step = () => {
      if (run !== talkRun) return; i = Math.min(chars.length, i + 1);
      on.textContent = chars.slice(0, i).join(''); off.textContent = chars.slice(i).join('');
      if (i % 3 === 1 && cur === 'home') FX.sfx('talk');
      if (i < chars.length) setTimeout(step, /[。、！？.!?,\n]/.test(chars[i - 1]) ? 220 : 55); else el.classList.remove('talking');
    };
    el.onclick = () => { if (i < chars.length) { i = chars.length - 1; } };
    setTimeout(step, 300);
  }
  function homeUI() {
    if (save.today.date !== dayKey()) planToday();
    topUI();
    const j = save.journey, played = (j.daily[dayKey()] || []).includes('daily');
    $('#quickTitle').textContent = played ? '今日も、一歩進めた！' : '今日の一手';
    $('#quickStory').textContent = played ? (j.lastIndependent === dayKey() ? '今日は自分で見つけた一手がある。' : 'ヒントと一緒の一手も、ちゃんと力になる。') : '駒の精が、一緒に小さな勝負をしたがっている。';
    $('#quickGoLabel').textContent = played ? 'もう一度 ›' : '30秒 ›';
    $('#quickMemory').textContent = '残った一歩：' + j.answers + '問' + (j.checkpoint ? '　稽古のつづきも保存中' : '');
    $('#adventureReplay').textContent = 'ふーとの冒険を再開'; $('#adventureReplay').hidden = !(j.stage > 0 && j.stage < 3);
    $('#resumeLesson').hidden = !j.checkpoint;
    const tomorrowIndex=Array.from(dayKey(new Date(Date.now()+86400000))).reduce((a,c)=>a+c.charCodeAt(0),0)%3;
    $('#tomorrowStory').textContent = '明日は「' + ['歩の一歩','香の一直線','桂のジャンプ'][tomorrowIndex] + '」の小さな勝負。休んでも、ここで待っているよ。';
    const el = $('#todaySteps'); el.innerHTML = '';
    const plan = save.today.plan; let nowSet = false;
    plan.forEach((p, i) => {
      const key = p.k + (p.id || ''), done = save.today.done.includes(key) || (p.k === 'node' && save.road[p.id]);
      const li = document.createElement('li'); li.className = done ? 'done' : !nowSet ? 'now' : '';
      if (!done && !nowSet) nowSet = true;
      li.innerHTML = '<span class="no">' + (done ? '済' : i + 1) + '</span><span class="tx">' + p.label + '<small>' + p.sub + '</small></span>'; el.appendChild(li);
    });
    const allDone = !nowSet;
    goalUI();
    $('#todayGo').textContent = allDone ? 'おかわり稽古（爆裂道場へ）' : save.today.done.length ? 'つづきから' : '稽古をはじめる';
    const first = !save.road['mv1'];
    const say = first ? SAY.first : allDone ? SAY.done : save.streak.last === yesterday() && save.streak.n > 1 ? SAY.streak(save.streak.n) : save.streak.last && save.streak.last < yesterday() ? SAY.gap : SAY.back;
    kayaTalk(first ? [save.flash === 'guard' ? 'お守りが連続記録を守ってくれたぞ。今日も一手ずつじゃ。' : save.flash === 'gotguard' ? save.streak.n + '日連続のごほうびに、お守りを1つ授けよう。1日休んでも記録を守ってくれる。' : savable() ? '昨日は休んだな。じゃが、お守りがある。今日稽古すれば連続記録は守られるぞ。' : say] : ['きょうも来てくれて、ありがとう。', save.flash === 'guard' ? 'お守りが連続記録を守ってくれたぞ。今日も一手ずつじゃ。' : save.flash === 'gotguard' ? save.streak.n + '日連続のごほうびに、お守りを1つ授けよう。1日休んでも記録を守ってくれる。' : savable() ? '昨日は休んだな。じゃが、お守りがある。今日稽古すれば連続記録は守られるぞ。' : say]);
    if (save.flash) { delete save.flash; persist(); }
    cameUI(); rankLineUI();
    $('#kayaHome').innerHTML = Art.kaya(allDone ? 'happy' : 'calm');
    const total = ALLN.length, cleared = ALLN.filter(n => save.road[n.id]).length;
  }
  const savable = () => save.streak.last === daysAgo(2) && (save.streak.guard || 0) > 0 && save.streak.n > 0;
  /* 今週の稽古（月〜日）。稽古した日に印 */
  function weekUI() {
    const el = $('#week'); if (!el) return;
    const now = new Date(), dow = (now.getDay() + 6) % 7, days = new Set(save.days || []);
    if (save.streak.last) days.add(save.streak.last);
    let cells = '', n = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(now); d.setDate(now.getDate() - dow + i); const k = dayKey(d), on = days.has(k); if (on) n++;
      cells += '<i class="' + (on ? 'on' : '') + (i === dow ? ' today' : '') + (i > dow ? ' fut' : '') + '"><b>' + '月火水木金土日'[i] + '</b><span>' + (on ? '炎' : '') + '</span></i>';
    }
    const g = save.streak.guard || 0;
    el.innerHTML = '<div class="wk-h"><b>今週の稽古</b><span>' + n + ' / 7日　連続 <b>' + save.streak.n + '</b>日' + (g ? '　<em title="1日休んでも連続記録を守る">お守り×' + g + '</em>' : '') + '</span></div><div class="wk-d">' + cells + '</div>';
  }
  $('#todayGo').onclick = async () => {
    FX.initAudio(); FX.sfx('tap');
    const p = save.today.plan.find(p => !(save.today.done.includes(p.k + (p.id || '')) || (p.k === 'node' && save.road[p.id])));
    if (!p) { route('tsume'); return; }
    if (p.k === 'warm') { await tsReady; runDrill({ title: 'ウォームアップ', pool: warmPool(), pass: 0, onEnd: r => { markToday('warm'); afterToday(r); } }); }
    else if (p.k === 'node') openNode(ALLN.find(n => n.id === p.id), { today: true });
    else if (p.k === 'game') {
      if (save.goal === 'enjoy') { route('match'); return; }
      startMatch({ level: save.goal === 'debut' ? Math.min(2, save.rank) : Math.min(15, save.rank), practice: true, onEnd: () => { markToday('game'); } });
    }
  };
  function warmPool() {
    const fams = ALLN.filter(n => n.type === 'fam' && save.road[n.id]).map(n => n.fam);
    const src = TS.filter(z => z.n === 1 && (fams.length ? fams.includes(z.f) : ['頭金', '腹金'].includes(z.f)));
    return shuffle(src).slice(0, 5);
  }
  async function afterToday(r) {
    const left = save.today.plan.filter(p => !(save.today.done.includes(p.k + (p.id || '')) || (p.k === 'node' && save.road[p.id])));
    if (!left.length) {
      FX.confetti(80); FX.sfx('rankup');
      await modal('<div class="kaya">' + Art.kaya('happy') + '</div><h3>今日の稽古 完了！</h3><p>連続 <b>' + save.streak.n + '日</b>。明日もカヤじいが待っとるぞ。</p><div class="row2"><button class="cta" data-v="home">ホームへ</button></div>');
    }
    route('home');
  }

  /* ---------- 目標（何をしたらいいかを人ごとに） ---------- */
  const GOALS = {
    debut: { mark: '指', name: 'まず対局できるようになる', sub: '駒の動きと詰みを覚えたら、やさしいAIと練習対局', },
    shodan: { mark: '段', name: '初段をめざす', sub: '毎日「初段への道」をひとつずつ。詰将棋と一局も' },
    enjoy: { mark: '楽', name: 'のんびり対局を楽しむ', sub: '好きな強さのAIと一局。待ったもヒントも気がねなく' }
  };
  const basicsDone = () => ROAD.slice(0, 2).every(u => u.nodes.every(n => save.road[n.id]));
  async function chooseGoal(first) {
    const v = await modal('<div class="kaya">' + Art.kaya('calm') + '</div><h3>' + (first ? 'おぬしの目標は？' : '目標を変える') + '</h3><p>目標にあわせて、毎日の稽古を組み立てるぞ。あとからいつでも変えられる。</p><div class="choices">'
      + Object.entries(GOALS).map(([k, g]) => '<button class="ghostbtn" data-v="' + k + '">' + g.name + '<small>' + g.sub + '</small></button>').join('') + '</div>');
    if (!v) return;
    save.goal = v; save.today.date = ''; persist(); goalUI(); if (cur === 'home') homeUI();
  }
  function goalUI() {
    const g = GOALS[save.goal], el = $('#goalCard');
    if (!g) { el.innerHTML = '<i>？</i><span><b>目標を決めよう</b>対局デビュー・初段・のんびり対局。目標にあわせて稽古を組むぞ</span><em>えらぶ ›</em>'; return; }
    let next = '';
    if (save.goal === 'debut') next = basicsDone() ? 'もう対局できる！やさしいAIと練習しよう' : '「駒の動き」と「王手と詰み」の関所をこえよう';
    else if (save.goal === 'shodan') { const n = nextNode(); next = n ? '次の関所：' + n.label + '（' + n.unit.name + '）' : '初段への道 完走！'; }
    else next = '今日も一局。勝ち負けより、好手の爆裂を楽しもう';
    el.innerHTML = '<i>' + g.mark + '</i><span><b>目標：' + g.name + '</b>' + next + '</span><em>変える ›</em>';
  }
  $('#goalCard').onclick = () => { FX.sfx('tap'); chooseGoal(false); };

  /* ---------- 駒の精図鑑 ---------- */
  const ZK = [1, 9, 2, 10, 3, 11, 4, 12, 5, 6, 13, 7, 14, 8, 'kaya'];
  const BASE = { 9: 1, 10: 2, 11: 3, 12: 4, 13: 6, 14: 7 };
  const met = k => !BASE[k] || (save.zukan || []).includes(+k);
  const zukanCount = () => ZK.filter(met).length;
  /* 自分の駒を成らせたら、その覚醒した姿に出会える */
  function meetPromo(m) {
    if (!m || !m.pr) return; const k = S.promote(m.t); save.zukan = save.zukan || [];
    if (!save.zukan.includes(k)) { save.zukan.push(k); save.zukanNew = (save.zukanNew || []).concat(k); persist(); toast('図鑑に「' + Chars.C[k].name + '」が加わった！'); }
  }
  function zkPic(k) { const f = Chars.C[k].file; return 'background-image:url("chars/' + f + '")'; }
  function zukanUI() {
    $('#zukanLead').innerHTML = '出会った駒の精 <b>' + zukanCount() + ' / 15</b>。自分の駒を<b>成らせる</b>と、覚醒した姿に出会える。';
    const el = $('#zukanList'); el.innerHTML = '';
    const nw = save.zukanNew || [];
    for (const k of ZK) {
      const c = Chars.C[k], ok = met(k), b = document.createElement('button');
      b.className = 'zk' + (ok ? '' : ' lock');
      b.innerHTML = '<div class="pic" style=\'' + zkPic(k) + '\'></div><b>' + (ok ? c.name : '？？？') + '</b><small>' + (ok ? (c.moji ? '「' + c.moji + '」' : '師匠') : Chars.C[BASE[k]].name + 'を成らせると…') + '</small>' + (nw.includes(+k) ? '<span class="new">NEW</span>' : '');
      b.onclick = () => { FX.sfx('tap'); ok ? zukanCard(k) : modal('<h3>まだ出会っていない</h3><p>対局や問題で<b>' + Chars.C[BASE[k]].name + '（' + Chars.C[BASE[k]].moji + '）</b>を成らせると出会えるぞ。</p><div class="row2"><button class="cta" data-close>閉じる</button></div>'); };
      el.appendChild(b);
    }
    if (nw.length) { save.zukanNew = []; persist(); }
  }
  async function zukanCard(k) {
    const c = Chars.C[k], pair = BASE[k] ? BASE[k] : Object.keys(BASE).find(x => BASE[x] === +k);
    const v = await modal('<div class="zk-big" style=\'' + zkPic(k) + '\'></div><h3>' + c.name + (c.moji ? '<small>「' + c.moji + '」</small>' : '') + '</h3><table class="zk-tbl">'
      + '<tr><th>性格</th><td>' + c.seikaku + '</td></tr><tr><th>動き</th><td>' + c.ugoki + '</td></tr><tr><th>必殺技</th><td><b>' + c.waza + '</b><br>' + c.wazaD + '</td></tr></table>'
      + (save.journey.firsts[k] ? '<p>一緒に刻んだ最初の技：' + save.journey.firsts[k].skill + '<br>' + save.journey.firsts[k].date + '</p>' : '')
      + '<div class="zk-pair">' + (pair && met(pair) ? '<button data-v="p">' + (BASE[k] ? '成る前の姿' : '覚醒した姿') + '：' + Chars.C[pair].name + '</button>' : '') + '</div><div class="row2"><button class="cta" data-close>閉じる</button></div>');
    if (v === 'p') zukanCard(pair);
  }

  /* ---------- はじめての人の入口と実力判定 ---------- */
  document.addEventListener('click', e => {
    if (e.target.closest('#obFuri')) { e.stopPropagation(); save.settings.furi = !save.settings.furi; persist(); Furi.set(save.settings.furi); const b = document.getElementById('obFuri'); if (b) b.textContent = 'ふりがな：' + (save.settings.furi ? 'あり' : 'なし'); }
  }, true);
  async function onboard() {
    if (save.onb || save.road['mv1'] || Object.keys(save.road).length) return;
    /* 言語選択（冒頭） */
    /* 日本語の端末では聞かずに日本語で始める（言語は設定からいつでも変えられる） */
    if (window.I18N && I18N.LANGS && I18N.lang !== 'ja') {
      const btns = I18N.LANGS.map(c => '<button class="ghostbtn" data-v="' + c + '" data-noi18n>' + I18N.LANG_NAMES[c] + '</button>').join('');
      const lv = await modal('<div class="kaya">' + Art.kaya('calm') + '</div><h3 data-noi18n>🌐 Language / 言語</h3><div class="choices" data-noi18n>' + btns + '</div>');
      if (lv && lv !== I18N.lang) { I18N.set(lv); return; }
    }
    const v = await modal('<button class="furibtn" id="obFuri" type="button">ふりがな：' + (save.settings.furi ? 'あり' : 'なし') + '</button><div class="kaya">' + Art.kaya('calm') + '</div><h3>ようこそ、爆裂将棋へ</h3><p>わしはカヤじい。将棋盤の木の精じゃ。<br>おぬしは将棋、どのくらい知っとる？</p><div class="choices">'
      + '<button class="ghostbtn" data-v="new">はじめて<small>駒の動きから、ていねいに教えるぞ</small></button>'
      + '<button class="ghostbtn" data-v="rule">ルールは知っている<small>かんたんな実力判定で、ちょうどいい所から</small></button>'
      + '<button class="ghostbtn" data-v="play">対局したことがある<small>同じく実力判定。強ければ先の級から始められる</small></button></div>');
    save.onb = v || 'new'; persist();
    if (v === 'rule' || v === 'play') return runPlacement();
    Journey.start('adventure');
  }
  async function runPlacement() {
    await tsReady;
    const pickD = (f, ds, n) => shuffle(TS.filter(f).filter(z => !ds || ds.includes(z.d))).slice(0, n);
    const pool = [].concat(
      pickD(z => z.n === 1, [2, 3], 2), pickD(z => z.n === 1, [4, 5], 1),
      pickD(z => z.n === 3, null, 3),
      pickD(z => z.k === 'nx' && !z.f.includes('寄せ'), [2, 3], 2),
      pickD(z => z.n === 5, [1, 2, 3], 2));
    await modal('<div class="kaya">' + Art.kaya('sharp') + '</div><h3>実力判定</h3><p>詰将棋と「次の一手」を ' + pool.length + ' 問。<br>分からなければ「答えを見る」で飛ばしてよいぞ。</p><div class="row2"><button class="cta" data-v="go">はじめる</button></div>');
    runDrill({ title: '実力判定', pool, pass: 0, onEnd: r => placed(r.ok, pool.length) });
  }
  async function placed(ok, total) {
    const rate = total ? ok / total : 0;
    const u = rate >= .9 ? 9 : rate >= .75 ? 7 : rate >= .55 ? 6 : rate >= .4 ? 4 : rate >= .2 ? 2 : 1;
    const start = Math.max(save.rank, u);
    for (let r = 0; r < start; r++) for (const n of ROAD[r].nodes) if (!save.road[n.id]) save.road[n.id] = 1;
    save.rank = start; save.today.date = ''; persist(); markToday(null);
    FX.confetti(50); FX.sfx('rankup');
    await modal('<div class="kaya">' + Art.kaya('happy') + '</div><h3>判定：' + RANKS[start] + 'から</h3><div class="big">' + ok + '<span style="font-size:22px"> / ' + total + '</span></div><p>「' + ROAD[start].name + '」から始めよう。<br>とばした関所も、あとからいつでも稽古できるぞ。</p><div class="row2"><button class="cta" data-v="home">はじめる</button></div>');
    route('home');
  }

  /* ---------- 道 ---------- */
  function roadUI() {
    topUI(); const el = $('#roadList'); el.innerHTML = '';
    const nx = nextNode();
    ROAD.forEach((u, r) => {
      const open = u.nodes.some(nodeOpen);
      const d = document.createElement('div'); d.className = 'unit' + (open ? '' : ' locked');
      d.innerHTML = '<div class="unit-h"><b>' + RANKS[r] + '　' + u.name + '</b><span>' + u.sub + '</span></div>';
      const path = document.createElement('div'); path.className = 'path';
      u.nodes.forEach((n, i) => {
        const w = document.createElement('div'); w.className = 'nodewrap'; w.style.transform = 'translateX(' + Math.round(Math.sin(i * 1.2) * 70) + 'px)';
        const b = document.createElement('button'); const st = save.road[n.id] || 0;
        b.className = 'node' + (n.type === 'boss' ? ' boss' : '') + (st ? ' done' : n === nx ? ' now' : nodeOpen(n) ? '' : ' lock');
        b.textContent = n.type === 'boss' ? '戦' : n.type === 'move' ? '動' : n.type === 'drop' ? '打' : n.type === 'ta' ? '速' : n.type === 'nx' ? '手' : n.type === 'line' ? '組' : '詰';
        b.setAttribute('aria-label', n.label);
        b.onclick = () => { FX.sfx('tap'); if (!nodeOpen(n)) { FX.shake(4, 160); return; } openNode(n); };
        w.innerHTML = '<div class="stars">' + (st ? '★'.repeat(st) : '') + '</div>'; w.appendChild(b);
        const l = document.createElement('div'); l.className = 'nl'; l.textContent = n.label; w.appendChild(l);
        path.appendChild(w);
      });
      d.appendChild(path); el.appendChild(d);
    });
    requestAnimationFrame(() => { const now = $('.node.now'); if (now) now.scrollIntoView({ block: 'center' }); });
  }
  /* 次の一手：筋を指定（null なら全部）。足りなければ全体から補う。易しい順に並べる */
  function nxPool(fam, n) {
    const all = TS.filter(z => z.k === 'nx'), mine = shuffle(all.filter(z => !fam || fam.includes(z.f)));
    const pool = mine.slice(0, n);
    if (pool.length < n) pool.push(...shuffle(all.filter(z => !pool.includes(z) && !(fam && fam.some(f => f.includes('寄せ')) && !z.f.includes('寄せ')))).slice(0, n - pool.length));
    return pool.sort((a, b) => a.d - b.d);
  }
  async function openNode(n, o) {
    o = o || {}; await tsReady;
    /* デイリー上限チェック（道ノード） */
    if (!save.road[n.id] && !(save.journey.checkpoint && save.journey.checkpoint.id === n.id) && !dailyUse('road')) { await dailyBlock('road'); return; }
    const done = r => { if (o.today) markToday('node' + n.id); else markToday(null); };
    if (n.type === 'move') runMoveQuiz(n, done);
    else if (n.type === 'drop') runDropQuiz(n, done);
    else if (n.type === 'fam') runDrill({ title: n.label, node: n, pool: shuffle(TS.filter(z => z.f === n.fam)).slice(0, 10).sort((a, b) => a.d - b.d), pass: 7, onEnd: done });
    else if (n.type === 'mix') runDrill({ title: n.label, node: n, pool: shuffle(TS.filter(z => z.n === 3)).slice(0, 10).sort((a, b) => a.d - b.d), pass: 7, onEnd: done });
    else if (n.type === 'ta') runTs({ mode: 'ta', node: n, target: n.target, onEnd: done });
    else if (n.type === 'nx') { const pool = nxPool(n.fam, n.n); runDrill({ title: n.label, node: n, pool, pass: Math.ceil(pool.length * .7), onEnd: done }); }
    else if (n.type === 't5') { const pool = shuffle(TS.filter(z => z.n === 5 && n.d.includes(z.d))).slice(0, 6).sort((a, b) => a.d - b.d); runDrill({ title: n.label, node: n, pool, pass: Math.ceil(pool.length * .67), onEnd: done }); }
    else if (n.type === 'line') runLine(n, done);
    else if (n.type === 'boss') {
      const v = await modal('<div class="kaya">' + Art.spirit(n.level) + '</div><h3>' + n.label + '</h3><p>勝てば <b>' + RANKS[Math.min(15, n.level + 1)] + '</b> に昇級。<br>待ったはなし。ヒントは3回まで使える。</p><div class="row2"><button class="cta" data-v="go">いざ、対局</button><button class="ghostbtn" data-v="no">もう少し練習する</button></div>');
      if (v === 'go') startMatch({ level: n.level, boss: n, onEnd: done });
    }
  }
  async function clearNode(n, stars, done) {
    const before = save.road[n.id] || 0; save.road[n.id] = Math.max(before, stars); save.xp += 10 * stars; persist();
    if (done) done();
    const firstTime = !before, nx = nextNode();
    if (n.type === 'move') {
      const mini = await modal('<h3>覚えた動きで、小さな勝負！</h3><p>いまの技を、すぐ盤で使ってみよう。約30秒。</p><div class="row2"><button class="cta" data-v="mini">ミニ対局で試す</button><button class="ghostbtn" data-close>関所の結果へ</button></div>');
      if (mini === 'mini') { Journey.start('mini', Journey.tasks.find(t=>t.piece === n.pieces[n.pieces.length-1] && !t.mate && !t.promote) || Journey.tasks[0]); return 'dojo'; }
    }
    FX.confetti(firstTime ? 60 : 20); FX.sfx('win');
    const v = await modal('<div class="kaya">' + Art.kaya('happy') + '</div><h3>' + (firstTime ? '関所突破！' : 'クリア！') + '</h3><div class="big">' + '★'.repeat(stars) + '</div><p>' + n.label + '</p><div class="row2">' + (nx ? '<button class="cta" data-v="next">次の関所へ：' + nx.label + '</button>' : '') + (dojoFor(n) ? '<button class="ghostbtn" data-v="dojo">道場でこの技をきたえる</button>' : '') + '<button class="ghostbtn" data-v="road">道にもどる</button></div>');
    if (v === 'dojo') { dojoFor(n)(); return 'dojo'; }
    return v;
  }
  /* ---------- 道（教科書）と道場（問題集）のつながり ---------- */
  /* 道場のメニューに対応する関所。タグ「道の◯級・習った／先取り」に使う */
  const DOJO_OF = { ta: n => n.type === 'ta', fams: n => n.type === 'fam' && n.unit.rank <= 4, san: n => n.type === 'mix' || (n.type === 'fam' && n.unit.rank >= 5), go5: n => n.type === 't5', nx: n => n.type === 'nx' };
  function dojoTag(nodes) {
    if (!nodes.length) return '';
    const rs = nodes.map(n => n.unit.rank), lo = Math.min(...rs), hi = Math.max(...rs), learned = nodes.some(n => save.road[n.id]);
    return '<span class="dtag">道の' + RANKS[lo] + (lo === hi ? '' : 'から') + '<em class="' + (learned ? 'ok' : 'pre') + '">' + (learned ? '習った' : '先取り') + '</em></span>';
  }
  /* 関所クリアのあと「道場でこの技をきたえる」で始めるもの（道場の回数に数える） */
  function dojoFor(n) {
    if (n.type === 'fam') return () => tsStart('fam', n.fam);
    if (n.type === 'mix') return () => tsStart('san');
    if (n.type === 't5') return () => tsStart('go5');
    if (n.type === 'ta') return () => tsStart('ta');
    if (n.type === 'nx') return () => { if (!dailyUse('drill')) return dailyBlock('drill'); runDrill({ kind: 'nx', rec: 'nx', title: n.label, pool: nxPool(n.fam, 10) }); };
    if (n.type === 'line') return () => runLine({ free: true, line: n.line, label: n.label }, null);
    return null;
  }
  async function dojoIntro() {
    await modal('<div class="kaya">' + Art.kaya('calm') + '</div><h3>ここは爆裂道場</h3><p>「初段への道」が<b>教科書</b>なら、ここは<b>問題集</b>じゃ。<br>道で習った技を、何度でもきたえられる。<br>まだ習っていない技の<b>先取り</b>もよいぞ。<br>級を上げたいときは「初段への道」へ行くのじゃ。</p><div class="row2"><button class="cta" data-close>わかった</button></div>');
  }

  /* ---------- レッスン共通 ---------- */
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const lb = new Board($('#lessonBoard'), { onSquare: sq => L && L.onSq && L.onSq(sq), onHand: t => L && L.onHand && L.onHand(t) });
  let L = null;
  function lessonFrame(n) { $('#lessonProg').style.width = '0%'; $('#lessonCombo').textContent = ''; $('#oxBtns').classList.remove('on'); $('.lactions', $('#vLesson')); show('lesson'); }
  $('#lessonQuit').onclick = async () => { const v = await modal('<h3>今日はここまで？</h3><p>答えた問題の成果は保存済み。動きの稽古は次の問題から再開できるぞ。</p><div class="row2"><button class="cta" data-v="stay">つづける</button><button class="ghostbtn" data-v="quit">保存してもどる</button></div>'); if (v === 'quit') { L = null; route('home'); } };
  function progress(i, n) { $('#lessonProg').style.width = Math.round(i / n * 100) + '%'; }
  function pieceIcon(t) { const w = document.createElement('span'); w.className = 'pk'; w.appendChild(komaEl(t, 0)); return w; }
  function setPrompt(html, t) { const p = $('#lessonPrompt'); p.innerHTML = ''; if (t) p.appendChild(pieceIcon(t)); const s = document.createElement('div'); s.innerHTML = html; p.appendChild(s); }

  /* 駒の動き：動けるマスを全部タップ */
  function moveQuestions(pieces) {
    const qs = [];
    for (const t of pieces) for (let k = 0; k < 2; k++) {
      for (let tries = 0; tries < 50; tries++) {
        const p = S.emptyPos(); const r = 3 + (Math.random() * 3 | 0), c = 2 + (Math.random() * 5 | 0), sq = r * 9 + c; p.b[sq] = t;
        if (k === 1 && t !== 8) {
          const ms = S.pseudo(p).filter(m => m.from === sq); const tg = [...new Set(ms.map(m => m.to))];
          if (tg.length < 3) continue;
          const a = tg[Math.random() * tg.length | 0]; let b2 = tg[Math.random() * tg.length | 0]; if (b2 === a) continue;
          p.b[a] = [1, 4, 5][Math.random() * 3 | 0]; p.b[b2] = -[1, 4, 5, 3][Math.random() * 4 | 0];
          if ((t === 1 || t === 2 || t === 3) && false) continue;
        }
        const ans = [...new Set(S.pseudo(p).filter(m => m.from === sq).map(m => m.to))];
        if (!ans.length) continue;
        qs.push({ p, sq, t, ans }); break;
      }
    }
    return shuffle(qs);
  }
  function runMoveQuiz(n, done) {
    const cp = save.journey.checkpoint;
    const resume = cp && cp.id === n.id;
    const qs = resume ? cp.qs.map(x => Object.assign({}, x, { p: S.fromSfen(x.s) })) : moveQuestions(n.pieces);
    let i = resume ? cp.i : 0, ok = resume ? cp.ok : 0, picks = new Set(), q = null, hinted = false, answering = false;
    const checkpoint = () => { save.journey.checkpoint = { id:n.id, i, ok, qs:qs.map(x => ({s:S.toSfen(x.p),sq:x.sq,t:x.t,ans:x.ans})) }; persist(); };
    lessonFrame(); $('#lessonCheck').hidden = false; $('#lessonHint').hidden = false; lb.setViewer(0);
    const draw = (extra) => lb.render(q.p, Object.assign({ marks: Object.assign({ [q.sq]: 'from' }, Object.fromEntries([...picks].map(s => [s, 'pick']))), noHands: true }, extra || {}));
    const next = () => {
      if (i >= qs.length) return finish();
      q = qs[i]; L.q = q; picks = new Set(); hinted = false; answering = false; checkpoint(); progress(i, qs.length);
      setPrompt((PNAME[q.t] || S.NAME[q.t]) + 'が1手で動けるマスを<br>ぜんぶタップ<small>' + (q.p.b.some((v, j) => v && j !== q.sq) ? '味方の駒には行けない。敵の駒は取れる' : 'まちがえたら、もう一度タップで取り消し') + '</small>', q.t);
      $('#lessonCheck').disabled = true; draw();
    };
    L = {
      onSq: sq => { if (sq === q.sq) return; FX.sfx('tap'); picks.has(sq) ? picks.delete(sq) : picks.add(sq); $('#lessonCheck').disabled = !picks.size; draw(); }
    };
    $('#lessonHint').onclick = () => { hinted = true; const s = q.ans.find(a => !picks.has(a)); if (s != null) { picks.add(s); FX.sfx('tap'); draw(); $('#lessonCheck').disabled = false; } const left = q.ans.filter(a => !picks.has(a)).length; setPrompt(left ? 'あと' + left + 'マスあるぞ。ヒントは何度でも使えるよ。' : '動けるマスがそろった！「これで決定」を押そう。', q.t); };
    $('#lessonCheck').onclick = async () => {
      if (answering) return; answering = true;
      const ans = new Set(q.ans), good = [...picks].every(s => ans.has(s)) && picks.size === ans.size;
      const marks = {}; for (const s of ans) marks[s] = picks.has(s) ? 'ok' : 'miss'; for (const s of picks) if (!ans.has(s)) marks[s] = 'ng';
      marks[q.sq] = 'from'; lb.render(q.p, { marks, noHands: true });
      if (good) { ok++; const c = lb.center(q.sq); FX.soft(c.x, c.y); FX.sfx('good'); }
      else FX.sfx('miss');
      journeyRecord('lesson-' + n.id + '-' + i, q.t, good ? '動けるマスを発見' : '動きを練習');
      i++; checkpoint();
      await sheet(good, good ? 'その通り！' : '惜しい！', good ? PTIP[q.t] : '緑が正解、点線が見落とし、赤がまちがい。<br>' + PTIP[q.t]);
      if (cur === 'lesson') next();
    };
    const finish = async () => {
      save.journey.checkpoint = null; persist();
      progress(1, 1); const rate = ok / qs.length;
      if (rate >= .7) { const v = await clearNode(n, rate === 1 ? 3 : rate >= .85 ? 2 : 1, done); return afterLesson(v); }
      FX.sfx('lose'); const v = await modal('<div class="kaya">' + Art.kaya('calm') + '</div><h3>あと一歩じゃ</h3><p>' + ok + ' / ' + qs.length + ' 問正解。7割で突破じゃ。もう一度いこう。</p><div class="row2"><button class="cta" data-v="again">もう一度</button><button class="ghostbtn" data-v="road">道にもどる</button></div>');
      if (v === 'again') runMoveQuiz(n, done); else route('road');
    };
    next();
  }
  async function afterLesson(v) {
    if (v === 'dojo') return;
    if (v === 'next') { const nx = nextNode(); if (nx) return openNode(nx); }
    if (save.today.plan.some(p => !(save.today.done.includes(p.k + (p.id || '')) || (p.k === 'node' && save.road[p.id])))) return route('home');
    route(v === 'road' ? 'road' : 'home');
  }
  function journeyRecord(id, piece, skill) {
    const fresh = JourneyState.record(save, id, dayKey(), piece, skill);
    if (fresh) { tally('solved'); markToday(null); }
    if (piece === 9 && !met(9)) meetPromo({t:1,pr:true});
    persist(); return fresh;
  }
  function rememberTechnique(piece, skill) {
    if (!save.journey.firsts[piece]) save.journey.firsts[piece] = { date:dayKey(), skill };
    persist();
  }
  function explainMove(board, before, m) {
    const p = S.play(before,m), mover=before.side; p.side=mover;
    const targets = [...new Set(S.pseudo(p).filter(x => x.from===m.to && before.b[x.to] && (before.b[x.to]>0?0:1)!==mover && Math.abs(before.b[x.to])>=4).map(x=>x.to))];
    if(targets.length>=2) { board.drawArrows(targets.map(to=>({from:m.to,to}))); toast('二つの駒を同時に狙った！ 両取り'); rememberTechnique(m.t,'両取り'); }
    else if(m.t===2 && !m.drop && Math.abs(m.from-m.to)>9) { toast('香の一直線！ 前へ何マスでも'); rememberTechnique(2,'香の一直線'); }
  }
  $('#quickGo').onclick = () => Journey.start('daily');
  $('#adventureReplay').onclick = () => { if(save.journey.stage>=3)save.journey.stage = 0; persist(); Journey.start('adventure'); };
  $('#adventureDojo').onclick = () => { FX.sfx('tap'); if(save.journey.stage>=3)save.journey.stage = 0; persist(); Journey.start('adventure'); };
  $('#resumeLesson').onclick = () => { const n=ALLN.find(n=>save.journey.checkpoint && n.id===save.journey.checkpoint.id); if(n)openNode(n); };
  function dailyJourneyTask() {
    if (!TS) return null;
    const z=save.tsume.miss.map(i=>TS[i]).filter(Boolean).find(z=>z.n===1&&!z.a.includes('*'));
    if(!z)return null;
    const p=S.fromSfen(z.s), m=S.legal(p).find(m=>S.moveUsi(m)===z.a); if(!m)return null;
    return {piece:m.pr?S.promote(m.t):m.t, cells:Array.from(p.b).flatMap((v,i)=>v?[[i,v]]:[]),from:m.from,to:m.to,promote:m.pr,mate:true,note:z,
      text:'前に出会った形。今日は自分で決められるかな？',en:'You have seen this before. Can you find the mate?',skill:z.f,hint:'この駒から光る先へ。王の逃げ道をふさごう。'};
  }
  Journey.setup({ state:()=>save.journey, persist, date:dayKey, record:journeyRecord, dailyTask:dailyJourneyTask, clearNote:z=>{if(noteClear(z)){save.stats.grad++;persist();}},
    show:()=>show('journey'), home:()=>route('home'),
    welcome:()=>modal('<h3>ふーと、はじめての勝負！</h3><p>歩を動かせた。成れた。詰ませた。今日の3つを保存したよ。<br>次は香のきょう、桂のけいとも遊ぼう。</p><div class="row2"><button class="cta" data-close>また一手、あそぼう</button></div>') });

  /* 持ち駒：ここに打てる？（○×） */
  function dropQuestions() {
    const qs = [];
    const mk = (fill) => { const p = S.emptyPos(); fill(p); return p; };
    const rnd = (a, b) => a + (Math.random() * (b - a + 1) | 0);
    for (let k = 0; k < 9; k++) {
      const kind = ['ok', 'ok', 'ok', 'nifu', 'nifu', 'dead', 'dead', 'okN', 'uchi'][k];
      let p, t, to, why;
      if (kind === 'uchi') { p = S.fromSfen('7lk/9/7G1/9/9/9/9/9/9 b P'); t = 1; to = 8 * 1 + 8; to = 1 * 9 + 8; why = '歩を打って玉を詰ませるのは「打ち歩詰め」という反則。歩を突いて詰ますのはOK'; }
      else if (kind === 'nifu') { const c = rnd(1, 7); p = mk(q => { q.b[rnd(5, 7) * 9 + c] = 1; q.b[rnd(2, 3) * 9 + rnd(0, 8)] = -5; }); t = 1; to = rnd(2, 4) * 9 + c; if (p.b[to]) to += 9; why = '同じ筋（たての列）に自分の歩が2枚あるのは「二歩」という反則'; }
      else if (kind === 'dead') { const tt = [1, 2, 3][rnd(0, 2)]; p = mk(q => { q.b[rnd(4, 6) * 9 + rnd(0, 8)] = 5; }); t = tt; to = (tt === 3 ? rnd(0, 1) : 0) * 9 + rnd(0, 8); why = PNAME[tt] + 'は' + (tt === 3 ? '1・2段目' : '1段目') + 'に打つと、もう動けない。動けない場所には打てない'; }
      else if (kind === 'okN') { p = mk(q => { q.b[rnd(5, 7) * 9 + rnd(0, 8)] = 4; }); t = 3; to = rnd(2, 6) * 9 + rnd(0, 8); if (p.b[to]) to = 4 * 9 + 4; why = '桂は3段目より下なら打てる。打ったあと、跳んで動けるから'; }
      else { const tt = [1, 4, 5, 6, 7][rnd(0, 4)]; const c = rnd(0, 8); p = mk(q => { q.b[rnd(6, 8) * 9 + rnd(0, 8)] = 5; }); t = tt; to = rnd(2, 6) * 9 + c; if (p.b[to]) to = 4 * 9 + c; why = '空いているマスなら、持ち駒はどこにでも打てる（' + PNAME[tt] + 'に禁じ手はない場所）'; if (tt === 1 && p.b.some((v, j) => v === 1 && j % 9 === c)) { why = '同じ筋に歩がある。二歩になるので打てない'; } }
      p.h[0][t] = 1; p.side = 0;
      const legal = S.legal(p).some(m => m.drop && m.t === t && m.to === to);
      qs.push({ p, t, to, legal, why });
    }
    return shuffle(qs);
  }
  function runDropQuiz(n, done) {
    const qs = dropQuestions(); let i = 0, ok = 0, q = null;
    lessonFrame(); $('#lessonCheck').hidden = true; $('#lessonHint').hidden = true; $('#oxBtns').classList.add('on'); lb.setViewer(0);
    L = { onSq: () => { }, onHand: () => { } };
    const next = () => {
      if (i >= qs.length) return finish();
      q = qs[i]; L.q = q; progress(i, qs.length);
      setPrompt('持ち駒の' + PNAME[q.t] + 'を、赤いマスに打てる？<small>二歩・動けない場所・打ち歩詰めに注意</small>', q.t);
      lb.render(q.p, { marks: { [q.to]: 'q' }, topHand: false, topLabel: '持ち駒のルール' });
    };
    const answer = async (yes) => {
      const good = yes === q.legal; FX.sfx(good ? 'good' : 'miss');
      if (good) { ok++; const c = lb.center(q.to); FX.soft(c.x, c.y); }
      lb.render(q.p, { marks: { [q.to]: good ? 'ok' : 'ng' }, ghost: q.legal ? { sq: q.to, v: q.t } : null, topHand: false, topLabel: '持ち駒のルール' });
      journeyRecord('drop-' + n.id + '-' + i, q.t, '持ち駒の打ち方');
      await sheet(good, good ? 'その通り！' : 'ざんねん', (q.legal ? '<b>打てる。</b>' : '<b>打てない。</b>') + q.why);
      i++; next();
    };
    $('#oxO').onclick = () => answer(true); $('#oxX').onclick = () => answer(false);
    const finish = async () => {
      $('#oxBtns').classList.remove('on'); progress(1, 1); const rate = ok / qs.length;
      if (rate >= .7) { const v = await clearNode(n, rate === 1 ? 3 : rate >= .85 ? 2 : 1, done); return afterLesson(v); }
      FX.sfx('lose'); const v = await modal('<div class="kaya">' + Art.kaya('calm') + '</div><h3>あと一歩じゃ</h3><p>' + ok + ' / ' + qs.length + ' 問正解。7割で突破じゃ。</p><div class="row2"><button class="cta" data-v="again">もう一度</button><button class="ghostbtn" data-v="road">道にもどる</button></div>');
      if (v === 'again') runDropQuiz(n, done); else route('road');
    };
    next();
  }

  /* ---------- 詰将棋（ドリル・タイムアタック共通） ---------- */
  const tb = new Board($('#tsBoard'), { onSquare: sq => T && tsTapSq(sq), onHand: t => T && tsTapHand(t) });
  let T = null; const tsLater = (fn, ms) => { const R = T; setTimeout(() => { if (T === R && !R.over) fn(); }, ms); };
  function runDrill(o) { runTs(Object.assign({ mode: 'drill' }, o)); }
  async function runTs(o) {
    await tsReady;
    let pool = o.pool;
    if (o.mode === 'ta') { const ones = TS.filter(z => z.n === 1); pool = [].concat(...[1, 2, 3, 4, 5].map(d => shuffle(ones.filter(z => z.d === d)))); }
    T = Object.assign({ pool, i: 0, ok: 0, ng: 0, combo: 0, maxCombo: 0, score: 0, over: false, t0: 0, timer: null, stage: 0, pos: null, z: null }, o);
    T.picker = new Picker(tb, () => T.pos, m => tsCommit(m));
    show('tsplay'); tb.setViewer(0);
    $('#tsTime').textContent = o.mode === 'ta' ? '60.0' : '';
    if (o.mode === 'ta') {
      FX.stamp('よーい…', 54, -4, 700); FX.sfx('start');
      const ready = T;
      setTimeout(() => { if (T !== ready || ready.over) return; T.t0 = performance.now(); T.timer = setInterval(tsTick, 100); FX.stamp('始め！', 70, -6, 600); tsNext(); }, 750);
    } else tsNext();
  }
  function tsTick() { if (!T || T.over) return; const left = Math.max(0, 60 - (performance.now() - T.t0) / 1000); T.left = left; const e = $('#tsTime'); e.textContent = left.toFixed(1); e.classList.toggle('warn', left < 10); if (left <= 0) tsFinish(); }
  function tsHud() {
    const z = T.z;
    $('#tsHud').innerHTML = T.mode === 'ta' ? '正解 <b>' + T.ok + '</b>　得点 <b>' + T.score + '</b>' + (T.combo >= 2 ? '<br><span style="color:var(--shu);font-weight:900">' + T.combo + ' COMBO</span>' : '') : '<b>' + Math.min(T.i + 1, T.pool.length) + '</b> / ' + T.pool.length + '　正解 ' + T.ok + (T.combo >= 2 ? '　<span style="color:var(--shu);font-weight:900">' + T.combo + ' COMBO</span>' : '');
    if (T.mode === 'line') return lineHud();
    const ask = z && (z.k === 'nx' ? (z.f.includes('寄せ') ? '先手番。相手玉を寄せる一手は？' : '先手番。いちばん良い一手は？')
      : z.n === 5 ? (T.stage === 4 ? 'さあ詰ませ！' : T.stage === 2 ? 'まだ逃げる。次の王手は？' : '王手を3回で詰ます。初手は？')
      : z.n === 3 ? (T.stage === 2 ? '相手が逃げた。さあ詰ませ！' : '王手→応手→詰み。初手は1つだけ') : '王手で詰ませる一手は？');
    $('#tsTip').innerHTML = z ? '<b>' + (T.title || z.f) + (T.title && z.k === 'nx' && T.title !== z.f ? '<small>' + z.f + '</small>' : '') + '</b><span>' + (T.hint ? (TIPS[z.f] || ask) : ask) + '</span>' : '';
  }
  function tsRender(extra) { const real = T.z && (T.z.k === 'nx' || T.z.k === 'line'); tb.render(T.pos, Object.assign({ sel: T.picker.sel, targets: T.picker.targets(), last: T.last || [], lastOpp: !!T.lastOpp, topHand: real ? undefined : false, topLabel: '玉方：残りの駒すべて' }, extra || {})); }
  function tsNext() {
    if (!T || T.over) return;
    if (T.i >= T.pool.length) { if (T.mode === 'ta') T.pool = T.pool.concat(shuffle(TS.filter(z => z.n === 1 && z.d >= 3))); else return tsFinish(); }
    T.z = T.pool[T.i]; T.pos = S.fromSfen(T.z.s); T.stagePos = T.pos; T.stage = 0; T.last = []; T.hint = false; T.picker.sel = null; T.picker.lock = false;
    tsHud(); tsRender();
  }
  function tsTapHand(t) { if (T.picker.tapHand(t)) { FX.sfx('tap'); tsRender(); } }
  async function tsTapSq(sq) { await T.picker.tapSq(sq); tsRender(); }
  function tsCommit(m) {
    const before = T.pos; T.pos = S.play(T.pos, m); T.last = [m.to].concat(m.drop ? [] : [m.from]); T.lastOpp = false; FX.sfx('move'); tsRender({ arrive: m.to }); meetPromo(m);
    const z = T.z, u = S.moveUsi(m);
    if (z.k === 'nx') return u === z.a ? nxCorrect(m) : tsWrong();
    if (z.pv && z.n >= 5) {
      if (T.stage === z.n - 1) return S.isMate(T.pos) ? tsCorrect(m) : tsWrong();
      if (u !== z.pv[T.stage]) return tsWrong();
      T.picker.lock = true; FX.sfx('check');
      return tsLater(() => {
        const r = S.legal(T.pos).find(x => S.moveUsi(x) === z.pv[T.stage + 1]); if (!r) return tsWrong();
        T.pos = S.play(T.pos, r); T.last = [r.to].concat(r.drop ? [] : [r.from]); T.lastOpp = true; T.stage += 2; T.stagePos = T.pos; T.picker.lock = false; FX.sfx('move'); tsHud(); tsRender({ arrive: r.to });
      }, 420);
    }
    if (T.z.n === 1 || T.stage === 2) return S.isMate(T.pos) ? tsCorrect(m) : tsWrong();
    if (S.moveUsi(m) !== T.z.a) return tsWrong();
    T.picker.lock = true; T.stage = 1;
    tsLater(() => {
      const rs = S.legal(T.pos), sc = r => r.drop ? 0 : T.pos.b[r.to] ? 2 : 1; rs.sort((a, b) => sc(b) - sc(a));
      const r = rs[0]; T.pos = S.play(T.pos, r); T.last = [r.to].concat(r.drop ? [] : [r.from]); T.lastOpp = true; T.stage = 2; T.picker.lock = false; FX.sfx('move'); tsHud(); tsRender({ arrive: r.to });
    }, 420);
  }
  const WORDS = ['詰み！', 'ズドン', 'バキィ', 'ドゴォ', '爆裂！！', '粉砕！！', '天晴！！'];
  function tsCorrect(m) {
    rememberTechnique(m.pr ? S.promote(m.t) : m.t, T.z.f);
    T.picker.lock = true; T.ok++; T.combo++; T.maxCombo = Math.max(T.maxCombo, T.combo);
    tally('solved'); if (noteClear(T.z)) { save.stats.grad++; if (T.mode !== 'ta') toast('まちがいノートから卒業！'); }
    T.score += Math.round(100 * (1 + Math.min(T.combo - 1, 20) * .1) * (T.z.n === 3 ? 2 : 1)); tsHud();
    const c = tb.center(m.to), lv = Math.min(6, T.combo), w = T.combo >= 7 ? WORDS[6] : T.combo >= 5 ? WORDS[4 + T.combo % 2] : WORDS[Math.min(3, T.combo - 1)];
    FX.sfx('boom', lv); FX.boom(c.x, c.y, save.settings.calm ? 1 : lv, w, c.w);
    if (T.mode !== 'ta' && T.combo >= 3 && T.combo % 2 === 1) { const pk = m.drop ? m.t : m.pr ? S.promote(m.t) : m.t; Chars.cutin(pk, null, { dur: 900 }); }
    tsLater(() => { T.i++; tsNext(); }, T.mode === 'ta' ? 520 : 760);
  }
  /* 次の一手：正解なら続きの手順を見せてから解説 */
  async function nxCorrect(m) {
    T.picker.lock = true; T.ok++; T.combo++; T.maxCombo = Math.max(T.maxCombo, T.combo);
    tally('solved'); if (noteClear(T.z)) { save.stats.grad++; toast('まちがいノートから卒業！'); }
    T.score += 100; tsHud();
    const c = tb.center(m.to); FX.sfx('good'); FX.boom(c.x, c.y, save.settings.calm ? 1 : Math.min(4, 1 + T.combo), T.z.f.includes('寄せ') ? '寄せ！' : '好手！', c.w);
    if (T.combo >= 3 && T.combo % 2 === 1) { const pk = m.drop ? m.t : m.pr ? S.promote(m.t) : m.t; Chars.cutin(pk, null, { dur: 900 }); }
    const R = T, pv = R.z.pv || [];
    for (let i = 1; i < pv.length; i++) {
      await new Promise(r => setTimeout(r, 650)); if (T !== R || R.over) return;
      const mm = S.legal(R.pos).find(x => S.moveUsi(x) === pv[i]); if (!mm) break;
      R.pos = S.play(R.pos, mm); R.last = [mm.to].concat(mm.drop ? [] : [mm.from]); FX.sfx('move'); tsRender({ arrive: mm.to });
    }
    await new Promise(r => setTimeout(r, 300)); if (T !== R || R.over) return;
    await sheet(true, '正解！', R.z.e || '');
    if (T === R && !R.over) { T.i++; tsNext(); }
  }
  /* ---------- 囲い・戦法の手順レッスン（同じ盤の画面を使う） ---------- */
  async function runLine(n, done) {
    await tsReady; const L = LINES[n.line];
    if (!L) { await modal('<h3>準備中</h3><p>このレッスンのデータが読み込めませんでした。</p><div class="row2"><button class="cta" data-close>閉じる</button></div>'); return route('road'); }
    T = { mode: 'line', L, node: n, title: L.name, pool: [0], i: 0, step: 0, ok: 0, ng: 0, combo: 0, maxCombo: 0, score: 0, over: false, pos: S.fromSfen(L.s), z: { k: 'line', f: L.name }, last: [], onEnd: done };
    T.picker = new Picker(tb, () => T.pos, m => lineCommit(m));
    show('tsplay'); tb.setViewer(0); $('#tsTime').textContent = '';
    tsHud(); tsRender();
    const R = T; await sheet(true, L.name, '<div class="kaya sm">' + Art.kaya('calm') + '</div>' + L.intro, 'はじめる');
    if (T === R) { tsHud(); tsRender(); }
  }
  function lineHud() {
    const L = T.L, st = L.steps[T.step];
    $('#tsHud').innerHTML = '<b>' + Math.min(T.step + 1, L.steps.length) + '</b> / ' + L.steps.length + ' 手目' + (T.ng ? '　ミス ' + T.ng : '');
    $('#tsTip').innerHTML = '<b>' + L.name + '</b><span>' + (st ? st.note : L.outro) + '</span>';
  }
  function lineMove() { const st = T.L.steps[T.step]; return st && S.legal(T.pos).find(x => S.moveUsi(x) === st.a); }
  function lineArrow(m) { const marks = {}; marks[m.to] = 'ans'; if (!m.drop) marks[m.from] = 'ans'; return { marks, arrows: [{ from: m.drop ? -1 : m.from, to: m.to }] }; }
  function lineHint() { const m = lineMove(); if (!m) return; FX.sfx('tap'); T.picker.sel = null; tsRender(lineArrow(m)); }
  function lineShow() { const m = lineMove(); if (!m) return; T.ng++; lineHud(); tsRender(lineArrow(m)); }
  function lineCommit(m) {
    const st = T.L.steps[T.step]; if (!st) return;
    if (S.moveUsi(m) !== st.a) { T.ng++; T.combo = 0; FX.sfx('miss'); FX.shake(5, 200); lineHud(); const a = lineMove(); tsRender(a ? lineArrow(a) : {}); return; }
    T.pos = S.play(T.pos, m); T.last = [m.to].concat(m.drop ? [] : [m.from]); T.ok++; FX.sfx('move');
    const c = tb.center(m.to); FX.soft(c.x, c.y); T.step++;
    tsRender({ arrive: m.to });
    T.picker.lock = true;
    tsLater(() => {
      if (st.r) { const r = S.legal(T.pos).find(x => S.moveUsi(x) === st.r); if (r) { T.pos = S.play(T.pos, r); T.last = [r.to].concat(r.drop ? [] : [r.from]); FX.sfx('move'); } }
      T.picker.lock = false; lineHud(); tsRender();
      if (T.step >= T.L.steps.length) lineFinish();
    }, st.r ? 480 : 200);
  }
  async function lineFinish() {
    const R = T; R.over = true; R.picker.lock = true;
    FX.confetti(30); FX.sfx('rankup');
    await new Promise(r => setTimeout(r, 600));
    await sheet(true, R.L.name + ' 完成！', R.L.outro);
    T = null;
    save.lines = save.lines || {}; save.lines[R.node.line] = 1; persist();
    if (R.node.free) return route('tsume');
    const stars = R.ng === 0 ? 3 : R.ng <= 2 ? 2 : 1;
    const v = await clearNode(R.node, stars, () => R.onEnd && R.onEnd(R)); return afterLesson(v);
  }
  /* ---------- 正解の手順（盤で見せる） ---------- */
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const lastOf = m => [m.to].concat(m.drop ? [] : [m.from]);
  /* その局面からの正解手順 [{ m, p }]（p は指す前の局面）。手順データのない3手詰は、玉方の応手を出題時と同じ決め方で補う */
  function ansSeq(z, p0, stage) {
    const out = []; let p = p0;
    const push = u => { const m = u && S.legal(p).find(x => S.moveUsi(x) === u); if (!m) return false; out.push({ m, p }); p = S.play(p, m); return true; };
    if (z.pv) { for (const u of z.pv.slice(stage || 0)) if (!push(u)) break; return out; }
    if (z.k === 'nx' || z.n === 1) { if (!push(z.a)) { const mt = S.legal(p).find(x => S.isMate(S.play(p, x))); if (mt) out.push({ m: mt, p }); } return out; }
    if (!push(z.a)) return out;
    const rs = S.legal(p), sc = r => r.drop ? 0 : p.b[r.to] ? 2 : 1; rs.sort((a, b) => sc(b) - sc(a));
    if (!rs.length) return out; out.push({ m: rs[0], p }); p = S.play(p, rs[0]);
    const mt = S.legal(p).find(x => S.isMate(S.play(p, x))); if (mt) out.push({ m: mt, p });
    return out;
  }
  /* 次に指す手を矢印と半透明の駒で示す */
  function ansMarks(m, p) { const o = lineArrow(m); o.ghost = { sq: m.to, v: (p.side === 0 ? 1 : -1) * (m.pr ? S.promote(m.t) : m.t) }; return o; }
  const seqJa = (seq, cur) => seq.map((x, j) => j === cur ? '<em>' + S.moveJa(x.p, x.m) + '</em>' : S.moveJa(x.p, x.m)).join('　');
  /* 手順を盤の上で1手ずつ動かす。alive() が false になったら止める */
  async function animSeq(board, p0, seq, st0, alive, onStep) {
    board.render(p0, st0);
    for (let i = 0; i < seq.length; i++) {
      const { m, p } = seq[i]; if (onStep) onStep(i);
      board.render(p, Object.assign({}, st0, ansMarks(m, p))); await wait(i ? 550 : 800); if (!alive()) return false;
      board.render(S.play(p, m), Object.assign({}, st0, { last: lastOf(m), arrive: m.to })); FX.sfx('move'); await wait(500); if (!alive()) return false;
    }
    if (onStep) onStep(seq.length); return true;
  }
  /* まちがいノート：どこで間違えた問題も、ここに記録する */
  const tsSrc = R => R.kind === 'note' ? 'まちがいノート' : R.node ? '初段への道' : R.title === '実力判定' ? '実力判定' : R.title === 'ウォームアップ' ? 'ウォームアップ' : '道場';
  function noteMiss(z, src) {
    const idx = TS.indexOf(z); if (idx < 0) return;
    const ms = save.tsume.miss, k = ms.indexOf(idx); if (k >= 0) ms.splice(k, 1); ms.push(idx);
    const lg = save.tsume.mlog || (save.tsume.mlog = {});
    while (ms.length > 300) delete lg[ms.shift()];
    const e = lg[idx] || { c: 0 }; e.c++; e.d = dayKey(); if (!e.s || src !== 'まちがいノート') e.s = src; lg[idx] = e; persist();
  }
  function noteClear(z) { const idx = TS.indexOf(z), had = save.tsume.miss.includes(idx); save.tsume.miss = save.tsume.miss.filter(i => i !== idx); if (save.tsume.mlog) delete save.tsume.mlog[idx]; return had; }

  async function tsWrong() {
    if (T.mode === 'line') return lineShow();
    T.picker.lock = true; T.ng++; T.combo = 0; FX.sfx('miss'); FX.shake(6, 240);
    noteMiss(T.z, tsSrc(T));
    const z = T.z, multi = !!(z.pv && z.n >= 5), p0 = multi ? T.stagePos : S.fromSfen(z.s), seq = ansSeq(z, p0, multi ? T.stage : 0), m = seq[0] && seq[0].m;
    const st0 = { topHand: z.k === 'nx' ? undefined : false, topLabel: '玉方：残りの駒すべて' };
    if (T.mode === 'ta') { T.pos = p0; T.last = []; tsRender(m ? ansMarks(m, p0) : {}); tsHud(); tsLater(() => { T.i++; tsNext(); }, 1000); return; }
    const R = T, alive = () => T === R && !R.over;
    await wait(450); if (!alive()) return;
    const desc = '正解は <b>' + (seq.length ? (z.k === 'nx' ? S.moveJa(seq[0].p, seq[0].m) : seqJa(seq, -1)) : z.a) + '</b>。' + (z.k === 'nx' ? (z.e || '') : (TIPS[z.f] || '')) + '<br><small>この問題は「まちがいノート」に入りました</small>';
    for (;;) {
      const ok = await animSeq(tb, p0, seq, st0, alive, i => { $('#tsTip').innerHTML = '<b>正解の手順</b><span>' + seqJa(seq, i) + '</span>'; });
      if (!ok) return;
      R.pos = seq.length ? S.play(seq[seq.length - 1].p, seq[seq.length - 1].m) : p0; R.last = seq.length ? lastOf(seq[seq.length - 1].m) : [];
      const v = await sheet(false, 'ここから覚えよう！', desc, 'つぎへ', seq.length ? '自分で指し直す' : null);
      if (!alive()) return;
      if (v === 'alt') { R.pos = p0; R.stagePos = p0; if(!multi)R.stage=0; R.picker.sel = null; R.picker.lock = false; tsHud(); tsRender(m ? ansMarks(m, p0) : {}); return; }
      break;
    }
    T.i++; tsNext();
  }
  $('#tsHint').onclick = () => { if (!T || T.picker.lock) return; if (T.mode === 'line') return lineHint(); T.hint = true; tsHud(); FX.sfx('tap'); const a = T.z.pv && T.z.n >= 5 ? T.z.pv[T.stage] : T.z.a; if (T.stage === 0 || (T.z.pv && T.z.n >= 5 && T.stage < T.z.n - 1)) { if (a.includes('*')) T.picker.tapHand({ P: 1, L: 2, N: 3, S: 4, G: 5, B: 6, R: 7 }[a[0]]); else T.picker.tapSq(S.usiSq(a.slice(0, 2))); tsRender(); } };
  $('#tsSkip').onclick = () => { if (!T || T.picker.lock) return; tsWrong(); };
  $('#tsQuit').onclick = async () => { const v = await modal('<h3>やめますか？</h3><div class="row2"><button class="cta" data-v="stay">つづける</button><button class="ghostbtn" data-v="quit">やめる</button></div>'); if (v === 'quit' && T) { T.over = true; clearInterval(T.timer); const back = T.back || (T.node && !T.node.free ? 'road' : T.title === 'ウォームアップ' ? 'home' : 'tsume'); T = null; route(back); } };
  async function tsFinish() {
    if (!T || T.over) return; const R = T; R.over = true; clearInterval(R.timer); R.picker.lock = true;
    await new Promise(r => setTimeout(r, 500));
    let isNew = false, html = '';
    if (R.mode === 'ta') {
      if (R.score > save.tsume.ta) { save.tsume.ta = R.score; isNew = true; }
      html = '<h3>タイムアップ！</h3><div class="big">' + R.score + '<span style="font-size:22px">点</span></div>' + (isNew ? '<p><b style="color:var(--shu)">自己ベスト更新！</b></p>' : '') + '<p>正解 ' + R.ok + '問 ／ 最大 ' + R.maxCombo + 'コンボ' + (R.target ? '<br>目標 ' + R.target + '点' : '') + '</p>';
    } else {
      if (R.fam && R.ok > (save.tsume.fam[R.fam] || 0)) { save.tsume.fam[R.fam] = R.ok; isNew = true; }
      if (R.san && R.ok > save.tsume.san) { save.tsume.san = R.ok; isNew = true; }
      if (R.rec && R.ok > (save.tsume[R.rec] || 0)) { save.tsume[R.rec] = R.ok; isNew = true; }
      html = '<h3>' + (R.title || '結果') + '</h3><div class="big">' + R.ok + '<span style="font-size:22px"> / ' + R.pool.length + '</span></div><p>最大 ' + R.maxCombo + 'コンボ' + (R.ng ? '<br>間違えた問題は「まちがいノート」に入りました' : '') + '</p>';
    }
    persist(); T = null;
    const passed = R.node ? (R.mode === 'ta' ? R.score >= R.target : R.ok >= R.pass) : true;
    if (R.node && passed) { const stars = R.mode === 'ta' ? (R.score >= R.target * 1.5 ? 3 : R.score >= R.target * 1.2 ? 2 : 1) : (R.ok === R.pool.length ? 3 : R.ok >= R.pass + 2 ? 2 : 1); const v = await clearNode(R.node, stars, () => R.onEnd && R.onEnd(R)); return afterLesson(v); }
    if (R.node && !passed) { FX.sfx('lose'); const v = await modal('<div class="kaya">' + Art.kaya('sharp') + '</div>' + html + '<p>' + (R.mode === 'ta' ? '目標まであと少し。' : R.pass + '問正解で突破じゃ。') + '筋が見えてくるまで、何度でも。</p><div class="row2"><button class="cta" data-v="again">もう一度</button><button class="ghostbtn" data-v="road">道にもどる</button></div>'); if (v === 'again') return openNode(R.node); return route('road'); }
    FX.sfx(isNew ? 'win' : 'end'); if (R.ok >= 5) FX.confetti(30);
    if (R.onEnd) { R.onEnd(R); return; }
    const v = await modal(html + '<div class="row2"><button class="cta" data-v="again">もう一回</button><button class="ghostbtn" data-v="menu">メニューへ</button></div>');
    if (v === 'again') return tsStart(R.kind, R.fam); route('tsume');
  }
  /* 詰将棋タブのメニュー */
  function tsumeMenuUI() {
    $('#recTa').textContent = '最高 ' + save.tsume.ta + '点';
    $('#recFam').textContent = Object.keys(save.tsume.fam).filter(f => save.tsume.fam[f] >= 10).length + '筋 達成';
    $('#recSan').textContent = '最高 ' + save.tsume.san + '問';
    $('#recGo5').textContent = '最高 ' + (save.tsume.go5 || 0) + '問'; $('#recNx').textContent = '最高 ' + (save.tsume.nx || 0) + '問'; if ($('#recRev')) $('#recRev').textContent = save.tsume.miss.length + '問'; $('#recNote').textContent = save.tsume.miss.length + '問';
    /* 道場のデイリー残数 */
    const dEl = $('#dojoQuota'); if (dEl) dEl.innerHTML = planFree('drill') ? '' : '今日の残り：<b>' + dailyLeft('drill') + '</b> / ' + DAILY_LIMIT.drill + '問';
    $('#recZukan').textContent = zukanCount() + ' / 15';
    $$('#vTsume [data-tsume]').forEach(b => { const f = DOJO_OF[b.dataset.tsume]; const old = b.querySelector('.dtag'); if (old) old.remove(); if (f) b.insertAdjacentHTML('beforeend', dojoTag(ALLN.filter(f))); });
    const lm = $('#lineMenu'); lm.innerHTML = '';
    tsReady.then(() => { lm.innerHTML = ''; for (const [id, L] of Object.entries(LINES)) { const b = document.createElement('button'); b.className = 'btn'; b.innerHTML = '<span class="rec">' + (save.lines && save.lines[id] ? '済' : '') + '</span><div class="t">' + L.name + '</div><div class="d">' + L.sub + '</div>' + dojoTag(ALLN.filter(n => n.type === 'line' && n.line === id)); b.onclick = () => { FX.sfx('tap'); runLine({ free: true, line: id, label: L.name }, null); }; lm.appendChild(b); } });
  }
  $$('[data-tsume]').forEach(b => b.onclick = async () => {
    FX.initAudio(); FX.sfx('tap'); await tsReady; const k = b.dataset.tsume;
    if (k === 'fams') { route('fams'); return; }
    if (k === 'rev' && !save.tsume.miss.length) { modal('<h3>まだありません</h3><p>間違えた問題がここにたまります。</p><div class="row2"><button class="cta" data-close>閉じる</button></div>'); return; }
    tsStart(k);
  });
  function famListUI() {
    const el = $('#famList'); el.innerHTML = ''; if (!TS.length) { tsReady.then(() => cur === 'fams' && famListUI()); return; }
    const fams = [...new Set(TS.filter(z => z.n === 1).map(z => z.f))];
    for (const f of fams) { const b = document.createElement('button'); b.className = 'fam'; const n = save.tsume.fam[f] || 0; b.innerHTML = '<div class="t">' + f + '</div><div class="d">' + (TIPS[f] || '') + '</div><div class="st">' + (n >= 10 ? '★ 達成 ' : '') + '最高 ' + n + '/10</div>' + dojoTag(ALLN.filter(nd => nd.type === 'fam' && nd.fam === f)); b.onclick = () => { FX.sfx('tap'); tsStart('fam', f); }; el.appendChild(b); }
  }
  function tsStart(kind, fam) {
    /* デイリー上限チェック（道場の問題） */
    if (!dailyUse('drill')) { dailyBlock('drill'); return; }
    if (kind === 'ta') return runTs({ mode: 'ta', kind });
    if (kind === 'fam') return runDrill({ kind, fam, title: fam, pool: shuffle(TS.filter(z => z.f === fam)).slice(0, 10).sort((a, b) => a.d - b.d) });
    if (kind === 'san') return runDrill({ kind, san: true, title: '3手詰チャレンジ', pool: shuffle(TS.filter(z => z.n === 3)).slice(0, 10).sort((a, b) => a.d - b.d) });
    if (kind === 'go5') return runDrill({ kind, rec: 'go5', title: '5手詰チャレンジ', pool: shuffle(TS.filter(z => z.n === 5)).slice(0, 6).sort((a, b) => a.d - b.d) });
    if (kind === 'nx') return runDrill({ kind, rec: 'nx', title: '次の一手', pool: nxPool(null, 10) });
    if (kind === 'rev') return runDrill({ kind, title: '復習', pool: shuffle(save.tsume.miss.map(i => TS[i]).filter(Boolean)).slice(0, 20) });
  }

  /* ---------- まちがいノート ---------- */
  const kindName = z => z.k === 'nx' ? '次の一手' : z.n + '手詰';
  const NT_CATS = [['all', 'すべて'], ['1', '1手詰'], ['3', '3手詰'], ['5', '5手詰'], ['nx', '次の一手']];
  const ntMatch = (z, f) => f === 'all' || (f === 'nx' ? z.k === 'nx' : z.k !== 'nx' && String(z.n) === f);
  let ntF = 'all', ntMax = 40;
  function miniBoard(z) {
    const p = S.fromSfen(z.s); let h = '';
    for (let i = 0; i < 81; i++) { const v = p.b[i], t = Math.abs(v); h += v ? '<i' + (v < 0 ? ' class="g"' : '') + '>' + (t === 8 ? (v > 0 ? '王' : '玉') : S.KANJI[t]) + '</i>' : '<i></i>'; }
    return '<div class="nt-mini" aria-hidden="true">' + h + '</div>';
  }
  const ntList = () => TS ? save.tsume.miss.filter(i => TS[i]).slice().reverse() : [];
  const ntCur = () => ntList().filter(i => ntMatch(TS[i], ntF));
  function noteUI() {
    if (!TS) { tsReady.then(() => cur === 'note' && noteUI()); return; }
    const lg = save.tsume.mlog || {}, all = ntList();
    if (!all.some(i => ntMatch(TS[i], ntF))) ntF = 'all';
    $('#ntFilter').innerHTML = NT_CATS.map(([k, l]) => { const c = all.filter(i => ntMatch(TS[i], k)).length; return k === 'all' || c ? '<button class="chip' + (ntF === k ? ' on' : '') + '" data-f="' + k + '">' + l + ' ' + c + '</button>' : ''; }).join('');
    $$('#ntFilter [data-f]').forEach(b => b.onclick = () => { FX.sfx('tap'); ntF = b.dataset.f; ntMax = 40; noteUI(); });
    const list = all.filter(i => ntMatch(TS[i], ntF)), el = $('#ntList'); el.innerHTML = '';
    $('#ntRev').style.display = all.length ? '' : 'none';
    if (!list.length) { el.innerHTML = '<p class="lead">まだありません。<br>道場や初段への道で間違えた問題が、ここにたまります。</p>'; return; }
    list.slice(0, ntMax).forEach((idx, j) => {
      const z = TS[idx], e = lg[idx], b = document.createElement('button'); b.className = 'nt-item';
      const dd = e && e.d ? (+e.d.slice(5, 7)) + '/' + (+e.d.slice(8, 10)) : '';
      b.innerHTML = miniBoard(z) + '<div class="nt-tx"><div class="t">' + z.f + '</div><div class="d">' + (z.f === kindName(z) ? '' : kindName(z) + '　') + '★'.repeat(z.d || 1) + '<br>' + [e && e.s, dd].filter(Boolean).join('・') + '</div></div>' + (e && e.c > 1 ? '<span class="c">×' + e.c + '</span>' : '');
      b.onclick = () => { FX.sfx('tap'); noteCard(list, j); };
      el.appendChild(b);
    });
    if (list.length > ntMax) { const m = document.createElement('button'); m.className = 'ghostbtn'; m.textContent = 'もっと見る（残り' + (list.length - ntMax) + '問）'; m.onclick = () => { ntMax += 40; noteUI(); }; el.appendChild(m); }
  }
  $('#ntRev').onclick = () => { FX.sfx('tap'); tsStart('rev'); };
  /* 1問を盤で見返す。◀▶で正解手順を1手ずつ、「手順を再生」でアニメ */
  const nb = new Board($('#ncBoard'), {});
  let NC = null;
  function noteCard(list, i) {
    if (!list.length) return route('note');
    i = (i + list.length) % list.length; const z = TS[list[i]]; if (!z) return route('note');
    const p0 = S.fromSfen(z.s);
    NC = { list, i, z, p0, seq: ansSeq(z, p0, 0), k: 0, run: 0, st0: { topHand: z.k === 'nx' ? undefined : false, topLabel: '玉方：残りの駒すべて', topName: '相手', botName: '持駒' } };
    show('notecard'); nb.setViewer(0);
    $('#ncHud').innerHTML = '<b>' + (i + 1) + '</b> / ' + list.length + '　' + kindName(z);
    ncShow(0);
  }
  function ncShow(k) {
    const N = NC; if (!N) return; N.run++; N.k = Math.max(0, Math.min(N.seq.length, k));
    let p = N.p0; const st = Object.assign({}, N.st0);
    if (N.k > 0) { const x = N.seq[N.k - 1]; p = S.play(x.p, x.m); st.last = lastOf(x.m); st.arrows = [{ from: x.m.drop ? -1 : x.m.from, to: x.m.to }]; }
    nb.render(p, st);
    const z = N.z, ask = z.k === 'nx' ? (z.f.includes('寄せ') ? '相手玉を寄せる一手は？' : 'いちばん良い一手は？') : z.n === 1 ? '王手で詰ませる一手は？' : '王手を続けて詰ませよう';
    $('#ncTip').innerHTML = '<b>' + z.f + '</b><span>' + (N.k === 0 ? '先手番。' + ask : N.k === N.seq.length ? (z.k === 'nx' ? (z.e || '') : (TIPS[z.f] || '詰み！')) : (TIPS[z.f] || '')) + '</span>';
    $('#ncInfo').innerHTML = N.k === 0 ? '問題の局面<br><small>▶で正解を1手ずつ</small>' : N.k + ' / ' + N.seq.length + '　<b>' + S.moveJa(N.seq[N.k - 1].p, N.seq[N.k - 1].m) + '</b>' + (N.k === N.seq.length && z.k !== 'nx' ? '<br><small>詰み</small>' : '');
  }
  $('#ncPrev').onclick = () => { if (NC) { FX.sfx('tap'); ncShow(NC.k - 1); } };
  $('#ncNext').onclick = () => { if (NC) { FX.sfx('tap'); ncShow(NC.k + 1); } };
  $('#ncPlay').onclick = async () => {
    if (!NC) return; FX.sfx('tap'); const N = NC, run = ++N.run, alive = () => NC === N && N.run === run && cur === 'notecard';
    const ok = await animSeq(nb, N.p0, N.seq, N.st0, alive, i => { $('#ncInfo').innerHTML = '再生中<br>' + seqJa(N.seq, i); });
    if (ok) ncShow(N.seq.length);
  };
  /* 解き直しは道場の回数に数えない（見返しの続きなので） */
  $('#ncTry').onclick = () => {
    if (!NC) return; FX.sfx('tap'); const N = NC; N.run++;
    runDrill({ kind: 'note', title: '解き直し', pool: [N.z], back: 'note', onEnd: r => { if (r.ok) return route('note'); const l = ntCur(); noteCard(l, Math.max(0, l.indexOf(TS.indexOf(N.z)))); } });
  };
  $('#ncBack').onclick = () => { FX.sfx('tap'); if (NC) NC.run++; route('note'); };
  $('#ncPrevQ').onclick = () => { if (NC) { FX.sfx('tap'); NC.run++; noteCard(NC.list, NC.i - 1); } };
  $('#ncNextQ').onclick = () => { if (NC) { FX.sfx('tap'); NC.run++; noteCard(NC.list, NC.i + 1); } };

  /* ---------- AI対局 ---------- */
  /* 考える時間ms, 揺らぎcp, 大悪手率。2026-12-03：AI同士の自己対局で測ったEloを、FESA（欧州将棋連盟）の級ごとの目安
     （15級440・10級840・5級1240・1級1620・初段1740）に合わせて作り直した。15級＝440 は仮の基準（人のテストで上下を合わせる） */
  const AIL = [
    [300, 520, .26], [330, 424, .209], [340, 377, .189], [360, 333, .166], [370, 296, .146], [380, 262, .126], [400, 225, .107], [420, 195, .093],
    [430, 177, .081], [450, 160, .07], [480, 131, .056], [500, 117, .05], [530, 102, .043], [600, 70, .028], [615, 59, .022], [645, 51, .018]];
  let setupLevel = null, setupSide = 'r', setupMode = 'hira', setupHc = null;
  /* 駒落ち：上手（AI）が駒を減らし、先に指す。lv は上手の強さ（AILの段階） */
  const HC = [
    { id: 'h10', name: '十枚落ち', sub: '相手は王と歩だけ', lv: 4, sfen: '4k4/9/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL w - 1' },
    { id: 'h6', name: '六枚落ち', sub: '飛・角・香・桂なし', lv: 4, sfen: '2sgkgs2/9/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL w - 1' },
    { id: 'h4', name: '四枚落ち', sub: '飛・角・香なし', lv: 5, sfen: '1nsgkgsn1/9/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL w - 1' },
    { id: 'h2', name: '二枚落ち', sub: '飛車と角なし', lv: 6, sfen: 'lnsgkgsnl/9/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL w - 1' },
    { id: 'hr', name: '飛車落ち', sub: '飛車なし', lv: 8, sfen: 'lnsgkgsnl/7b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL w - 1' }];
  /* 対局前：今日の相手（駒の精）の顔・性格・通算成績 */
  function rivalCardUI(hc) {
    const box = $('#rivalCard'); if (!box) return;
    const H = hc && HC.find(x => x.id === setupHc), lv = H ? H.lv : setupLevel, ri = Rival.info(lv);
    const vs = save.games.filter(x => x.lv === lv && (H ? x.hc === H.id : !x.hc)), w = vs.filter(x => x.win).length, l = vs.filter(x => x.win === false).length;
    const face = Chars.has(ri.key) ? Chars.art(ri.key, 0).outerHTML : Art.spirit(lv);
    Rival.setup(lv); const hello = Rival.pick('start');
    box.innerHTML = '<div class="av rv-face">' + face + '</div><div class="rvc-b"><small>' + tl('今日の相手', 'TODAY\'S RIVAL', { zh: '今日对手', ko: '오늘의 상대', vi: 'ĐỐI THỦ HÔM NAY', fr: 'RIVAL DU JOUR', es: 'RIVAL DE HOY', de: 'HEUTIGER RIVALE' }, 1) + '</small><b>' + ri.name + (ri.moji ? '<i>' + ri.moji + '</i>' : '') + '</b><p>' + ri.seikaku + '</p><div class="rvc-say"' + (window.I18N && I18N.lang !== 'ja' ? ' data-noi18n' : '') + '>' + q(hello) + '</div><span class="rvc-rec">' + (vs.length ? tl('これまで ' + w + '勝' + l + '敗', 'Record: ' + w + 'W ' + l + 'L', { zh: '战绩 ' + w + '胜' + l + '负', ko: '전적 ' + w + '승 ' + l + '패', vi: 'Thành tích: ' + w + ' thắng ' + l + ' thua', fr: 'Bilan : ' + w + 'V ' + l + 'D', es: 'Balance: ' + w + 'V ' + l + 'D', de: 'Bilanz: ' + w + 'S ' + l + 'N' }, 1) : tl('はじめての対戦', 'First match', { zh: '第一次对战', ko: '첫 대결', vi: 'Trận đầu tiên', fr: 'Premier match', es: 'Primer combate', de: 'Erstes Duell' }, 1)) + '</span></div>';
  }
  function setupUI() {
    topUI(); const el = $('#levelList'); el.innerHTML = '';
    $('#matchRankNote').innerHTML = 'あなたは今 <b>' + RANKS[save.rank] + '</b>。ここで勝っても級は変わらない（級は「初段への道」の昇級戦で上がる）。<button class="linkbtn" id="matchRankHelp" type="button">昇級のしかた ›</button>'; $('#matchRankHelp').onclick = rankHelp;
    const hc = setupMode === 'hc';
    $$('#modeSeg button').forEach(b => { b.classList.toggle('on', b.dataset.v === setupMode); b.onclick = () => { setupMode = b.dataset.v; FX.sfx('tap'); setupUI(); }; });
    $('#hcLead').hidden = !hc; $('#sideHead').hidden = hc; $('#sideSeg').hidden = hc;
    $('#levelHead').textContent = hc ? '落とす駒' : '相手の強さ';
    el.classList.toggle('hcs', hc);
    if (hc) {
      const rec = save.rank < 3 ? 'h6' : save.rank < 6 ? 'h4' : save.rank < 9 ? 'h2' : 'hr';
      if (!setupHc) setupHc = rec;
      HC.forEach(h => { const b = document.createElement('button'); b.className = 'lvl hc' + (h.id === setupHc ? ' on' : '') + (h.id === rec ? ' rec' : ''); b.innerHTML = h.name + '<small>' + h.sub + '</small>'; b.onclick = () => { setupHc = h.id; FX.sfx('tap'); setupUI(); }; el.appendChild(b); });
    } else {
      if (setupLevel === null) setupLevel = Math.min(15, save.rank);
      RANKS.forEach((r, i) => { const b = document.createElement('button'); b.className = 'lvl' + (i === setupLevel ? ' on' : '') + (i === Math.min(15, save.rank) ? ' rec' : ''); b.textContent = r; b.disabled = i > save.rank + 3; b.onclick = () => { setupLevel = i; FX.sfx('tap'); setupUI(); }; el.appendChild(b); });
    }
    rivalCardUI(hc);
    $$('#sideSeg button').forEach(b => { b.classList.toggle('on', b.dataset.v === setupSide); b.onclick = () => { setupSide = b.dataset.v; FX.sfx('tap'); setupUI(); }; });
    AI.ready.then(k => { $('#engNote').textContent = k === 'sf' ? '思考エンジン：Fairy-Stockfish（端末内で動作）' : k === 'lite' ? 'この端末では簡易AIで対局します（評価の精度は下がります）' : ''; });
  }
  $('#matchStart').onclick = () => { if (setupMode === 'hc') { const h = HC.find(x => x.id === setupHc) || HC[1]; return startMatch({ level: h.lv, hc: h.id, practice: true }); } startMatch({ level: setupLevel, side: setupSide === 'r' ? null : +setupSide, practice: true }); };

  const mb = new Board($('#matchBoard'), { onSquare: sq => G && mTapSq(sq), onHand: t => G && mTapHand(t) });
  /* 将棋ウォーズのように、持ち駒は名前の行に入れて盤を大きくとる */
  $('#oppHand').appendChild(mb.handTop); $('#meHand').appendChild(mb.handBot);
  let G = null;
  function mLater(fn, ms) { const R = G; return setTimeout(() => { if (G === R && !R.over) fn(); }, ms); }
  async function startMatch(o) {
    /* デイリー上限チェック（AI対局） */
    if (!o.boss && !dailyUse('match')) { await dailyBlock('match'); return; }
    FX.initAudio();
    const H = o.hc && HC.find(x => x.id === o.hc);
    const side = H ? 0 : o.side == null ? (Math.random() < .5 ? 0 : 1) : o.side;
    const mercy = Math.min(4, save.loss[H ? H.id : o.level] || 0);
    G = { o, level: o.level, lossKey: H ? H.id : o.level, eff: Math.max(0, o.level - mercy), me: side, pos: S.fromSfen(H ? H.sfen : S.START), hist: [], recs: [], over: false, hints: 3, pre: null, combo: 0, evals: [0] };
    G.picker = new Picker(mb, () => G.pos, m => mCommit(m));
    mb.setViewer(side); show('play'); mToggles();
    Rival.setup(o.level); G.rv = { big: 0 };
    $('#oppName').textContent = Rival.info(o.level).name + (H ? '（上手・' + H.name + '）' : '（' + RANKS[o.level] + (o.boss ? '・昇級戦' : '') + '）');
    $('#bUndo').disabled = !!o.boss; $('#hintN').textContent = G.hints; $('#bHint').disabled = false;
    mState(); mRender(); setEval(0);
    await AI.ready;
    FX.sfx('start'); FX.stamp(H ? H.name : side === 0 ? '先手番' : '後手番', 60, -5, 900);
    await new Promise(r => setTimeout(r, 900));
    if (!G || G.over) return;
    FX.stamp('お願いします', 46, -3, 900); Rival.say('start');
    if (G.pos.side !== G.me) mLater(aiTurn, 700); else myTurn();
  }
  /* 対局画面の「音」「演出」ボタン（設定の効果音・演出をひかえめにする と同じスイッチ） */
  function mToggles() {
    const so = $('#tSound'), fx = $('#tFx'); if (!so) return;
    so.classList.toggle('off', !save.settings.sound); so.querySelector('small').textContent = save.settings.sound ? 'ON' : 'OFF'; so.setAttribute('aria-pressed', save.settings.sound ? 'true' : 'false');
    fx.classList.toggle('off', !!save.settings.calm); fx.querySelector('small').textContent = save.settings.calm ? 'OFF' : 'ON'; fx.setAttribute('aria-pressed', save.settings.calm ? 'false' : 'true');
  }
  $('#tSound').onclick = () => {
    save.settings.sound = !save.settings.sound; FX.setSound(save.settings.sound); persist();
    if (save.settings.sound) { FX.sfx('tap'); if ((save.settings.bgm || 'engawa') !== 'off') Bgm.play(save.settings.bgm || 'engawa'); } else Bgm.stop(true);
    mToggles(); toast(save.settings.sound ? '音をオンにしました' : '音をオフにしました');
  };
  $('#tFx').onclick = () => {
    save.settings.calm = !save.settings.calm; document.body.classList.toggle('calm', save.settings.calm); persist(); FX.sfx('tap');
    mToggles(); toast(save.settings.calm ? '揺れ・爆発などの演出をオフにしました' : '演出をオンにしました');
  };
  function mState(t) { $('#oppState').innerHTML = t || ''; const my = !!(G && !G.over && G.pos.side === G.me); $('#meState').textContent = my ? 'あなたの番' : ''; $('#vMatch .pbar.me').classList.toggle('myturn', my); }
  function mRender(extra) {
    /* 相手が直前に指した手は、オレンジのマス・点滅・矢印ではっきり見せる */
    const lo = G.lastOpp && G.lastOppMove, arrows = lo ? [{ from: lo.drop ? -1 : lo.from, to: lo.to, cls: 'opp' }] : undefined;
    mb.render(G.pos, Object.assign({ sel: G.picker.sel, targets: G.picker.targets(), last: G.last || [], lastOpp: !!lo, arrows, topName: '相手', botName: '持駒' }, extra || {}));
  }
  function setEval(cp) { /* 自分から見た形勢。±1500 を端とする */ const w = 50 + Math.max(-48, Math.min(48, cp / 1500 * 48)); $('#evalBar').style.width = w + '%'; Rival.mood(cp); }
  function myTurn() {
    if (!G || G.over) return;
    G.picker.lock = false; mState(G.lastOpp && G.lastOppJa ? '指した手：<b class="lastmv">' + G.lastOppJa + '</b>' : ''); mRender();
    const R = G, sf = S.toSfen(G.pos);
    G.pre = AI.analyze(sf, { movetime: 700, multipv: 1 }).then(a => { if (R === G) R.preRes = a; return a; });
  }
  function mTapHand(t) { if (G.pos.side !== G.me || G.over) return; if (G.picker.tapHand(t)) { FX.sfx('tap'); mRender(); } }
  async function mTapSq(sq) { if (G.pos.side !== G.me || G.over) return; await G.picker.tapSq(sq); mRender(); }
  async function mCommit(m) {
    const R = G; G.picker.lock = true;
    const before = G.pos, sfBefore = S.toSfen(before);
    G.hist.push(before); G.pos = S.play(before, m); G.last = [m.to].concat(m.drop ? [] : [m.from]); G.lastOpp = false;
    FX.sfx('move'); mRender({ arrive: m.to }); explainMove(mb,before,m); kifu(before, m); meetPromo(m);
    const rec = { ply: G.hist.length, side: G.me, usi: S.moveUsi(m), ja: S.moveJa(before, m), sfen: sfBefore };
    G.recs.push(rec);
    if (S.isMate(G.pos)) { gradeFx(m, { id: 'best', name: '詰み' }, true); rec.grade = 'best'; return mEnd(true, '詰み'); }
    mState('<span class="thinking">考え中</span>');
    /* 相手の局面を読む（相手の指し手選び＋自分の手の評価を一度に） */
    const pre = await G.pre; if (R !== G || G.over) return;
    const lv = AIL[G.eff];
    const a = await AI.analyze(S.toSfen(G.pos), { movetime: lv[0], multipv: 5 }); if (R !== G || G.over) return;
    const bestBefore = pre && pre.lines[0] ? pre.lines[0].score : null;
    const after = a.lines[0] ? -a.lines[0].score : null;
    if (bestBefore !== null && after !== null) {
      const loss = Math.max(0, bestBefore - after), same = pre.lines[0].usi === rec.usi;
      const g = same || loss <= 25 ? 'best' : loss <= 110 ? 'good' : loss <= 280 ? 'ok' : loss <= 650 ? 'dubious' : 'bad';
      Object.assign(rec, { grade: g, loss, best: pre.lines[0].usi, scoreAfter: after });
      G.evals.push(after); setEval(after);
      gradeFx(m, { id: g });
    }
    rivalAfterMine(before, m, rec.grade, after);
    G.aiRes = a;
    mLater(aiTurn, 260);
  }
  /* ライバルの反応。そのときいちばん強いきっかけを1つだけ言う */
  const BIG = [4, 5, 6, 7, 10, 11, 12, 13, 14];
  function rivalSwing(cp) {
    /* 形勢が大きく傾いたら一度だけ言う。互角近くに戻ったら、また言えるようにする */
    if (cp == null) return null; const r = G.rv;
    if (Math.abs(cp) < 300) { r.big = 0; return null; }
    if (cp >= 800 && r.big !== 1) { r.big = 1; return 'behind'; }
    if (cp <= -800 && r.big !== -1) { r.big = -1; return 'ahead'; }
    return null;
  }
  function rivalAfterMine(before, m, g, cp) {
    if (!G || G.over) return;
    const cap = !m.drop && before.b[m.to] ? Math.abs(before.b[m.to]) : 0;
    const sw = rivalSwing(cp);
    const tr = S.inCheck(G.pos, 1 - G.me) ? 'checked' : m.pr ? 'promo' : BIG.includes(cap) ? 'ouch'
      : g === 'best' && (cap || Math.random() < .6) ? 'hit' : g === 'good' && Math.random() < .4 ? 'hit'
      : (g === 'bad' || g === 'dubious') ? 'smug' : sw === 'behind' ? 'behind' : cap ? 'ouch' : Math.random() < .25 ? 'idle' : null;
    if (tr) { Rival.say(tr); if (tr === 'checked' || tr === 'ouch') FX.buzz(25); }
  }
  function rivalAfterAI(before, m) {
    const cap = !m.drop && before.b[m.to] ? Math.abs(before.b[m.to]) : 0;
    const sw = rivalSwing(G.evals[G.evals.length - 1]);
    const tr = S.inCheck(G.pos, G.me) ? 'check' : sw === 'ahead' ? 'ahead' : cap && (cap !== 1 || Math.random() < .5) ? 'take' : null;
    if (tr) Rival.say(tr);
  }
  const GNAME = { best: '最善手！', good: '好手！', ok: 'まずまず', dubious: '疑問手…', bad: '悪手…' };
  function gradeFx(m, g, mate) {
    const c = mb.center(m.to), calm = save.settings.calm;
    const pk = m.drop ? m.t : m.pr ? S.promote(m.t) : m.t;
    if (mate) { FX.sfx('boom', 6); FX.boom(c.x, c.y, calm ? 2 : 6, '詰み！！', c.w); Chars.cutin(pk, Chars.C[pk].waza + '！ 詰み！', { dur: 1300 }); return; }
    if (m.pr && (g.id === 'best' || g.id === 'good')) Chars.cutin(pk, '覚醒！' + Chars.C[pk].waza + '！');
    else if (g.id === 'best' && (G.combo + 1) % 3 === 0) Chars.cutin(pk);
    if (g.id === 'best') { G.combo++; const lv = Math.min(6, 2 + G.combo); FX.sfx('boom', lv); FX.boom(c.x, c.y, calm ? 1 : lv, G.combo >= 3 ? '最善手' + G.combo + '連！' : '最善手！', c.w); }
    else if (g.id === 'good') { G.combo = 0; FX.sfx('boom', 2); FX.boom(c.x, c.y, calm ? 1 : 2, '好手！', c.w); }
    else if (g.id === 'ok') { G.combo = 0; FX.sfx('ok'); FX.soft(c.x, c.y); }
    else { G.combo = 0; if (save.settings.judge) { FX.sfx('miss'); FX.stamp(GNAME[g.id], 40, -3, 800, '#6b6356'); } }
  }
  /* AIの指し手：強さを測った tools/measure-elo.js と同じ選び方（ここを変えたら測り直すこと）。
     大悪手率の確率で合法手からでたらめに1手、それ以外は候補手（MultiPV 5）の評価値に正規分布の揺らぎ（標準偏差＝揺らぎcp）を足していちばん良いもの */
  function gauss(sd) { const u1 = Math.random() || 1e-9, u2 = Math.random(); return sd * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); }
  function aiPick(a) {
    const lv = AIL[G.eff], ls = a.lines; if (!ls.length) return null;
    const legal = S.legal(G.pos);
    if (Math.random() < lv[2]) { const m = legal[Math.random() * legal.length | 0]; return S.moveUsi(m); }
    let pick = ls[0].usi, val = -Infinity;
    for (const l of ls) { const v = l.score + gauss(lv[1]); if (v > val) { val = v; pick = l.usi; } }
    return pick;
  }

  async function aiTurn() {
    if (!G || G.over) return; const R = G;
    let a = G.aiRes; G.aiRes = null;
    if (!a) { mState('<span class="thinking">考え中</span>'); a = await AI.analyze(S.toSfen(G.pos), { movetime: AIL[G.eff][0], multipv: 5 }); if (R !== G || G.over) return; }
    const legal = S.legal(G.pos);
    if (!legal.length) return mEnd(true, '詰み');
    if (a.lines[0] && a.lines[0].score < -AI.MATE + 100 && G.hist.length > 20) return mEnd(true, '投了');
    let usi = aiPick(a); let m = legal.find(x => S.moveUsi(x) === usi) || legal[0];
    await new Promise(r => setTimeout(r, 250)); if (R !== G || G.over) return;
    const before = G.pos; G.hist.push(before); G.pos = S.play(before, m); G.last = [m.to].concat(m.drop ? [] : [m.from]); G.lastOpp = true; G.lastOppMove = m; G.lastOppJa = S.moveJa(before, m);
    G.recs.push({ ply: G.hist.length, side: 1 - G.me, usi: S.moveUsi(m), ja: S.moveJa(before, m), sfen: S.toSfen(before) });
    FX.sfx('move'); mRender({ arrive: m.to }); kifu(before, m);
    if (S.isMate(G.pos)) { FX.sfx('lose'); FX.stamp('詰み', 70, -4, 900, '#15130f'); Chars.cutin(8, 'ま、参りました…', { frame: 2, dur: 1300 }); return mEnd(false, '詰み'); }
    if (S.inCheck(G.pos, G.me)) { FX.sfx('check'); FX.buzz([30, 40, 30]); FX.stamp('王手', 56, -6, 700); Chars.cutin(8, '王手されたぁ！', { frame: 1, dur: 800 }); }
    rivalAfterAI(before, m);
    if (G.hist.length >= 320) return mEnd(null, '手数制限');
    myTurn();
  }
  function kifu(p, m) { $('#kifuLine').textContent = G.hist.length + '手目　' + S.moveJa(p, m); }
  $('#bHint').onclick = async () => {
    if (!G || G.over || G.pos.side !== G.me || G.hints <= 0) return; FX.sfx('tap');
    const R = G; const a = await G.pre; if (R !== G || !a || !a.lines[0]) return;
    G.hints--; $('#hintN').textContent = G.hints; if (!G.hints) $('#bHint').disabled = true;
    const u = a.lines[0].usi, m = S.legal(G.pos).find(x => S.moveUsi(x) === u); if (!m) return;
    const hm = { [m.to]: 'ans' }; if (!m.drop) hm[m.from] = 'ans'; FX.stamp('ここじゃ', 40, -4, 700); Rival.say('hint'); mRender({ marks: hm, arrows: [{ from: m.drop ? -1 : m.from, to: m.to }], ghost: m.drop ? { sq: m.to, v: G.me === 0 ? m.t : -m.t } : null });
  };
  $('#bUndo').onclick = () => {
    if (!G || G.over || G.o.boss || G.pos.side !== G.me || G.hist.length < 2) return;
    FX.sfx('tap'); AI.stop(); G.pos = G.hist[G.hist.length - 2]; G.hist.length -= 2; G.recs.length = Math.max(0, G.recs.length - 2); G.evals.length = Math.max(1, G.evals.length - 1); G.last = []; G.lastOpp = false; G.combo = 0; setEval(G.evals[G.evals.length - 1] || 0); Rival.say('undo'); myTurn();
  };
  $('#bResign').onclick = async () => { if (!G || G.over) return; const v = await modal('<h3>投了しますか？</h3><p>負けを認めて対局を終えます。</p><div class="row2"><button class="cta" data-v="no">まだ指す</button><button class="ghostbtn" data-v="yes">投了する</button></div>'); if (v === 'yes' && G && !G.over) mEnd(false, '投了'); };
  async function mEnd(win, why) {
    const R = G; if (R.over) return; R.over = true; R.picker.lock = true; AI.stop(); mState();
    const lvl = R.level, lk = R.lossKey == null ? lvl : R.lossKey; if (win) save.loss[lk] = 0; else if (win === false) save.loss[lk] = (save.loss[lk] || 0) + 1;
    const mine = R.recs.filter(r => r.side === R.me && r.grade), cnt = g => mine.filter(r => r.grade === g).length;
    save.games.push({ d: dayKey(), lv: lvl, hc: R.o.hc || undefined, win, n: R.hist.length, best: cnt('best'), bad: cnt('bad') }); if (save.games.length > 200) save.games.shift(); tally('games', win);
    persist();
    await new Promise(r => setTimeout(r, win ? 900 : 700));
    if (win) { FX.confetti(70); FX.sfx('win'); } else FX.sfx('lose');
    let rankUp = false;
    if (win && R.o.boss) { const n = R.o.boss; save.road[n.id] = Math.max(save.road[n.id] || 0, mine.length && cnt('bad') === 0 ? 3 : cnt('bad') <= 2 ? 2 : 1); if (save.rank === n.level) { save.rank = Math.min(15, n.level + 1); rankUp = true; } persist(); topUI(); }
    R.o.onEnd && R.o.onEnd(win);
    const rate = mine.length ? Math.round((cnt('best') + cnt('good')) / mine.length * 100) : 0;
    const head = win ? (why === '投了' ? '相手が投了！' : '勝ち！') : win === false ? (why === '投了' ? '投了' : '負け…') : '引き分け';
    /* ライバルの最後のひとこと（大きな顔で）と、この相手との通算成績 */
    const ri = Rival.info(lvl), line = win === null ? '' : Rival.pick(win ? 'lose' : 'win');
    if (win !== null) Rival.say(win ? 'lose' : 'win', line);
    const fr = win ? 2 : win === false ? 1 : 0, face = Chars.has(ri.key) ? Chars.art(ri.key, fr).outerHTML : Art.spirit(lvl);
    const vs = save.games.filter(x => x.lv === lvl && !x.hc === !R.o.hc), vw = vs.filter(x => x.win).length, vl = vs.filter(x => x.win === false).length;
    const myName = R.o.hc ? ri.name + '（上手・' + ((HC.find(x => x.id === R.o.hc) || {}).name || '') + '）' : ri.name + '（' + RANKS[lvl] + '）';
    G.shareText = tl((win ? '爆裂将棋で' + myName + 'に勝った！' : win === false ? '爆裂将棋で' + myName + 'に負けた…次こそ！' : '爆裂将棋で' + myName + 'と引き分け') + ' ' + R.hist.length + '手・好手率' + rate + '%',
      (win ? 'I beat ' : win === false ? 'I lost to ' : 'I drew with ') + 'a ' + (R.o.hc ? 'handicap' : RANKS[lvl].replace('級', ' kyu').replace('初段', '1 dan')) + ' Piece Spirit in Bakuretsu Shogi! ' + R.hist.length + ' moves, ' + rate + '% good moves', shareL10n(win, lvl, R.hist.length, rate, !!R.o.hc));
    const endP = modal('<div class="endface ' + (win ? 'lose' : win === false ? 'win' : '') + '">' + face + '</div>' + (line ? '<div class="endsay"><b>' + ri.name + '</b><span' + (window.I18N && I18N.lang !== 'ja' ? ' data-noi18n' : '') + '>' + q(line) + '</span></div>' : '') + '<h3>' + head + '</h3><p>' + R.hist.length + '手　好手率 <b>' + rate + '%</b><br>最善手 ' + cnt('best') + '・好手 ' + cnt('good') + '・悪手 ' + cnt('bad') + '</p><p class="endrec">' + tl(ri.name + 'との対戦成績　<b>' + vw + '勝' + vl + '敗</b>', 'Record vs this rival: <b>' + vw + 'W ' + vl + 'L</b>', { zh: '与这位对手的战绩 <b>' + vw + '胜' + vl + '负</b>', ko: '이 상대와의 전적 <b>' + vw + '승 ' + vl + '패</b>', vi: 'Thành tích với đối thủ này: <b>' + vw + ' thắng ' + vl + ' thua</b>', fr: 'Bilan contre ce rival : <b>' + vw + 'V ' + vl + 'D</b>', es: 'Balance contra este rival: <b>' + vw + 'V ' + vl + 'D</b>', de: 'Bilanz gegen diesen Rivalen: <b>' + vw + 'S ' + vl + 'N</b>' }, 1) + '</p>' + (win && !R.o.boss && !R.o.hc && lvl > save.rank ? '<p style="font-size:13px">' + RANKS[lvl] + 'の駒の精に勝った！ ただ、ここでは級は変わらんぞ。<br>級は「初段への道」の昇級戦で上がる。もう強いと思ったら、設定の<b>実力判定テスト</b>で先の級へ進めるぞ。</p>' : '') + (win === false && (save.loss[lk] || 0) >= 2 ? '<p style="font-size:13px">次の対局では、駒の精が少しだけ手加減してくれるかも。</p>' : '') + '<div class="row2"><button class="cta" data-v="review">振り返る</button><button class="ghostbtn" data-v="again">' + (win === false ? tl('リベンジ！', 'Rematch!', { zh: '复仇！', ko: '리벤지!', vi: 'Phục thù!', fr: 'Revanche !', es: '¡Revancha!', de: 'Revanche!' }, 1) : 'もう一局') + '</button><button class="ghostbtn" data-v="home">' + (R.o.boss ? '道にもどる' : 'ホームへ') + '</button></div><button class="sharebtn" id="mShare" type="button">' + tl('結果をシェア', 'Share result', { zh: '分享结果', ko: '결과 공유', vi: 'Chia sẻ kết quả', fr: 'Partager le résultat', es: 'Compartir resultado', de: 'Ergebnis teilen' }, 1) + '</button>');
    const sb = $('#mShare'); if (sb) sb.onclick = e => { e.stopPropagation(); shareResult(G.shareText); };
    const v = await endP;
    if (rankUp) await rankUpShow();
    if (v === 'review') return reviewUI(R);
    if (v === 'again') return startMatch(Object.assign({}, R.o, { side: null }));
    route(R.o.boss ? 'road' : 'home');
  }
  /* 結果のシェア：端末の共有シート。使えなければ X の投稿画面 */
  async function shareResult(text) {
    const url = 'https://bakuretsu-shogi.vercel.app/', tx = text + tl(' #爆裂将棋', ' #BakuretsuShogi', { zh: ' #爆裂将棋' });
    FX.sfx('tap');
    try { if (navigator.share) { await navigator.share({ text: tx, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    const w = window.open('https://x.com/intent/post?text=' + encodeURIComponent(tx) + '&url=' + encodeURIComponent(url), '_blank', 'noopener');
    if (!w) { try { await navigator.clipboard.writeText(tx + ' ' + url); toast(tl('結果をコピーしました', 'Result copied', { zh: '已复制结果', ko: '결과를 복사했어요', vi: 'Đã sao chép kết quả', fr: 'Résultat copié', es: 'Resultado copiado', de: 'Ergebnis kopiert' })); } catch (e) { } }
  }
  async function rankUpShow() {
    FX.confetti(140); FX.sfx('rankup'); FX.stamp('昇級！', 90, -6, 1400);
    await new Promise(r => setTimeout(r, 900));
    await modal('<div class="kaya">' + Art.kaya('cry') + '</div><h3>昇級おめでとう！</h3><div class="big">' + RANKS[save.rank] + '</div><p>' + (save.rank >= 15 ? 'ついに初段じゃ……！ わしは、わしは嬉しいぞ。' : 'よう頑張った。次の関所が開いたぞ。') + '</p><div class="row2"><button class="cta" data-close>つづける</button></div>');
  }

  /* ---------- 振り返り ---------- */
  const rb = new Board($('#rvBoard'), {});
  let RV = null;
  function reviewUI(R) {
    show('review'); rb.setViewer(R.me);
    const mine = R.recs.filter(r => r.side === R.me && r.grade);
    const c = g => mine.filter(r => r.grade === g).length;
    $('#rvSum').innerHTML = ['best', 'good', 'ok', 'dubious', 'bad'].map(g => '<span class="chip ' + g + '">' + GNAME[g].replace(/[！…]/g, '') + ' ' + c(g) + '</span>').join('') + '<button class="chip" id="rvBack">閉じる</button>';
    $('#rvBack').onclick = () => route(R.o.boss ? 'road' : 'home');
    /* 形勢グラフ（自分から見た評価値） */
    const pts = R.evals.map(v => Math.max(-2000, Math.min(2000, v))), n = Math.max(2, pts.length);
    const xy = pts.map((v, i) => (i / (n - 1) * 320).toFixed(1) + ',' + (55 - v / 2000 * 50).toFixed(1));
    $('#rvGraph').innerHTML = '<line x1="0" y1="55" x2="320" y2="55" stroke="#cf2a1f" stroke-width="1"/><polygon points="0,55 ' + xy.join(' ') + ' 320,55" fill="rgba(21,19,15,.12)"/><polyline points="' + xy.join(' ') + '" fill="none" stroke="#15130f" stroke-width="2"/><text x="4" y="12" font-size="10" fill="#6b6356">有利</text><text x="4" y="106" font-size="10" fill="#6b6356">不利</text>';
    const list = $('#rvList'); list.innerHTML = '';
    mine.forEach((r, i) => { const b = document.createElement('button'); b.className = 'g-' + r.grade; b.textContent = r.ply + ' ' + r.ja.slice(1); b.onclick = () => rvShow(i); list.appendChild(b); });
    RV = { R, mine, i: 0 };
    const firstBad = mine.findIndex(r => r.grade === 'bad' || r.grade === 'dubious');
    rvShow(firstBad >= 0 ? firstBad : 0);
  }
  function rvShow(i) {
    if (!RV || !RV.mine.length) { $('#rvInfo').textContent = '評価できた手がありません'; return; }
    RV.i = Math.max(0, Math.min(RV.mine.length - 1, i)); const r = RV.mine[RV.i], p = S.fromSfen(r.sfen);
    const lg = S.legal(p), pm = lg.find(x => S.moveUsi(x) === r.usi), bm = lg.find(x => S.moveUsi(x) === r.best);
    const arrows = []; if (bm && r.best !== r.usi) arrows.push({ from: bm.drop ? -1 : bm.from, to: bm.to });
    rb.render(p, { last: pm ? [pm.to].concat(pm.drop ? [] : [pm.from]) : [], arrows, topName: '相手', botName: '持駒', ghost: bm && bm.drop && r.best !== r.usi ? { sq: bm.to, v: p.side === 0 ? bm.t : -bm.t } : null });
    $('#rvInfo').innerHTML = r.ply + '手目　あなた：<b>' + r.ja + '</b>（' + GNAME[r.grade].replace(/[！…]/g, '') + '）' + (bm && r.best !== r.usi ? '<br>最善：<b style="color:var(--shu)">' + S.moveJa(p, bm) + '</b>（赤い矢印）' : '<br>最善手どおり！');
    $$('#rvList button').forEach((b, j) => b.classList.toggle('on', j === RV.i));
  }
  $('#rvPrev').onclick = () => RV && rvShow(RV.i - 1); $('#rvNext').onclick = () => RV && rvShow(RV.i + 1);

  /* ---------- 設定 ---------- */
  function applyTheme() {
    const fire = save.settings.theme === 'fire'; document.body.classList.toggle('fire', fire); document.documentElement.classList.toggle('fire', fire); FX.setTheme(fire ? 'fire' : 'sumi');
    const tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.content = fire ? '#160a05' : '#fffcf5';
    $$('.theme').forEach(b => b.classList.toggle('on', b.dataset.theme === save.settings.theme));
  }
  function applyBoardStyle() {
    const styles = ['cute', 'cool', 'clean', 'kaya', 'marble', 'neon'];
    if (!styles.includes(save.settings.boardStyle)) save.settings.boardStyle = 'clean';
    document.body.dataset.boardStyle = save.settings.boardStyle;
    $$('.board-skin').forEach(b => { const on = b.dataset.boardStyle === save.settings.boardStyle; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  function applyKomaFont() {
    if (!['std', 'fude', 'futo', 'maru'].includes(save.settings.komaFont)) save.settings.komaFont = 'std';
    if (save.settings.komaFont === 'std') delete document.body.dataset.komaFont; else document.body.dataset.komaFont = save.settings.komaFont;
    $$('.koma-font').forEach(b => { const on = b.dataset.komaFont === save.settings.komaFont; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  $$('.koma-font').forEach(b => b.onclick = () => { save.settings.komaFont = b.dataset.komaFont; persist(); applyKomaFont(); FX.sfx('tap', 3); });
  $$('.board-skin').forEach(b => b.onclick = () => { save.settings.boardStyle = b.dataset.boardStyle; persist(); applyBoardStyle(); FX.sfx('tap', 3); });
  $$('.theme').forEach(b => b.onclick = () => { save.settings.theme = b.dataset.theme; persist(); applyTheme(); FX.sfx(b.dataset.theme === 'fire' ? 'boom' : 'tap', 3); if (b.dataset.theme === 'fire') { const r = b.getBoundingClientRect(); FX.boom(r.left + r.width / 2, r.top + r.height / 2, 3, '燃えろ！', 60); } });
  function settingsUI() {
    goalUI();
    applyTheme();
    applyBoardStyle();
    applyKomaFont();
    const nav = window.Notify && Notify.available();
    $('#setNotify').checked = !!save.settings.notify && nav; $('#setNotify').disabled = !nav;
    $('#notifyNote').textContent = nav ? '決まった時間にカヤじいが声をかける' : 'iPhoneアプリ版で使えます';
    $('#setNtime').value = save.settings.ntime || '20:00'; $('#ntimeRow').hidden = !(nav && save.settings.notify);
    $('#setBgm').value = save.settings.bgm || 'engawa'; $('#setFuri').checked = !!save.settings.furi;
    /* プレミアム表示 */
    const pEl = $('#premStatus'); if (pEl) pEl.innerHTML = (Billing.plan ? '<b style="color:var(--shu)">✦ ' + PLANS[Billing.plan].name + '</b>' : '<span>無料プラン</span>') + '<button class="ghostbtn sm" id="goPrem">プランを見る・復元</button>';
    if ($('#goPrem')) $('#goPrem').onclick = () => premiumInfo();
    $('#setSound').checked = save.settings.sound; $('#setJudge').checked = save.settings.judge; $('#setCalm').checked = save.settings.calm; $('#setBig').checked = !!save.settings.big;
    AI.ready.then(k => { $('#aboutEng').textContent = '思考エンジン：' + AI.name; });
    $('#verLine').textContent = 'Ver.' + RELEASE.version + '（' + RELEASE.name + '）発行元：寄り道クリエイティブ';
  }
  $('#setNotify').onchange = async e => {
    let on = e.target.checked;
    if (on && !(await Notify.enable())) { on = false; e.target.checked = false; modal('<h3>通知が許可されていません</h3><p>iPhoneの「設定」→「爆裂将棋」→「通知」で許可すると使えます。</p><div class="row2"><button class="cta" data-close>閉じる</button></div>'); }
    save.settings.notify = on; persist(); $('#ntimeRow').hidden = !on; Notify.sync(save);
  };
  $('#setNtime').onchange = e => { save.settings.ntime = e.target.value; persist(); Notify.sync(save); };
  $('#setPlace').onclick = () => { FX.sfx('tap'); runPlacement(); };
  $('#setFuri').onchange = e => { save.settings.furi = e.target.checked; persist(); Furi.set(save.settings.furi); };
  $('#setBgm').onchange = e => {
    const v = e.target.value;
    save.settings.bgm = v; persist(); if (save.settings.sound) Bgm.preview(v);
  };
  $('#setSound').onchange = e => { save.settings.sound = e.target.checked; FX.setSound(save.settings.sound); persist(); if (!save.settings.sound) Bgm.stop(); else if ((save.settings.bgm || 'engawa') !== 'off') { Bgm.play(save.settings.bgm || 'engawa'); Bgm.level(0.4); } };
  $('#setJudge').onchange = e => { save.settings.judge = e.target.checked; persist(); };
  $('#setBig').onchange = e => { save.settings.big = e.target.checked; document.body.classList.toggle('bigtext', save.settings.big); persist(); refit(); };
  $('#setCalm').onchange = e => { save.settings.calm = e.target.checked; document.body.classList.toggle('calm', save.settings.calm); persist(); };

  /* ---------- プレミアム ---------- */
  async function premiumInfo() {
    const currentPlan = Billing.plan, tag = k => currentPlan === k ? '<em>いまのプラン</em>' : '';
    const buy = k => '<button class="ghostbtn sm" data-v="' + k + '"' + (!Billing.product(k) || currentPlan === k ? ' disabled' : '') + '>' + (currentPlan === k ? '利用中' : '購入する') + '</button>';
    const v = await modal('<div class="kaya">' + Art.kaya('happy') + '</div><h3>月額プラン</h3><div class="plans">'
      + '<div class="plan"><div class="pn">ムキムキ<small>プラン</small>' + tag('muki') + '</div><div class="pp">' + planPrice('muki') + '／月</div><ul><li>初段への道 無制限</li><li>爆裂道場 無制限</li><li class="no">AI対局は1日3局</li></ul>' + buy('muki') + '</div>'
      + '<div class="plan best"><div class="pn">カンペキ<small>プラン</small>' + tag('kanpeki') + '</div><div class="pp">' + planPrice('kanpeki') + '／月</div><ul><li>初段への道・道場 無制限</li><li>AI対局 無制限</li></ul>' + buy('kanpeki') + '</div>'
      + '</div><p class="plan-free">無料でも毎日：初段への道 ' + DAILY_LIMIT.road + '関所・道場 ' + DAILY_LIMIT.drill + '問・AI対局 ' + DAILY_LIMIT.match + '局</p>'
      + '<p class="plan-free">各プランは自動更新です。解約はiPhoneの設定から行えます。<br><a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/">利用規約</a>・<a href="https://shunpedesu.github.io/privacy.html">プライバシーポリシー</a></p>'
      + (!Billing.available ? '<p>購入はiPhoneアプリで利用できます。</p>' : !Billing.product('muki') && !Billing.product('kanpeki') ? '<p>現在、購入を利用できません。</p>' : '')
      + '<div class="row2"><button class="ghostbtn" data-v="restore">購入を復元</button><button class="cta" data-close>閉じる</button></div>');
    if (!v) return;
    if (v === 'restore') {
      const result = await Billing.restore();
      toast(result.status === 'restored' ? '購入を復元しました' : result.status === 'none' ? '有効な購入が見つかりませんでした' : '復元できませんでした。通信状態を確認してください');
      if (cur === 'settings') settingsUI();
      return;
    }
    const result = await Billing.purchase(v);
    if (result.status === 'purchased' && Billing.plan) toast('プランを利用できるようになりました');
    else if (result.status === 'pending') toast('購入の承認を待っています');
    else if (result.status !== 'cancelled') toast('購入できませんでした。あとでお試しください');
    if (cur === 'settings') settingsUI();
  }


  /* ---------- 起動 ---------- */
  FX.setSound(save.settings.sound); document.body.classList.toggle('calm', save.settings.calm); document.body.classList.toggle('bigtext', !!save.settings.big); applyTheme(); applyBoardStyle(); applyKomaFont();
  if (window.Notify) Notify.sync(save);
  if (window.Furi && save.settings.furi) Furi.set(true);
  /* キャラ画像が読み込めたら、ホームのカヤじいを差し替える */
  /* 駒の精の絵が後から届いたら、対局前のライバル紹介と対局中の顔を描き直す */
  addEventListener('char-loaded', e => {
    if (cur === 'match') rivalCardUI(setupMode === 'hc');
    if (cur === 'play' && G && String(Rival.key) === String(e.detail)) Rival.face(0, '');
  });
  addEventListener('chars-ready', () => { if (cur === 'home') $('#kayaHome').innerHTML = Art.kaya(save.today.plan.every(p => save.today.done.includes(p.k + (p.id || '')) || (p.k === 'node' && save.road[p.id])) ? 'happy' : 'calm'); });
  Billing.onChange(() => { if (cur === 'settings') settingsUI(); });
  Billing.init();
  window.__app = { save: () => save, route, onboard, runPlacement, ROAD, ALLN, startMatch, openNode, get G() { return G; }, get T() { return T; }, get L() { return L; } };
  const h = location.hash.slice(1); route(TITLES.hasOwnProperty(h) ? h : 'home');
})();
