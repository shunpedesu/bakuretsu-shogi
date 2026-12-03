/* 盤と駒台の部品。対局・レッスン・詰将棋で共通に使う */
(function () {
  'use strict';
  const S = window.Shogi;
  const KAN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  /* 駒の大きさ：本物の駒と同じく、王がいちばん大きく歩がいちばん小さい。成り駒は元の駒の大きさ */
  const KS = [1, .85, .88, .9, .93, .93, .96, .96, 1, .85, .88, .9, .93, .96, .96];
  function komaEl(v, viewer, opt) {
    const t = Math.abs(v), mine = (v > 0 ? 0 : 1) === viewer, d = document.createElement('div');
    d.className = 'koma' + (mine ? '' : ' go') + (t >= 9 ? ' pr' : '') + (t === 8 ? ' ou' : '');
    d.style.setProperty('--ks', KS[t]);
    const g = document.createElement('span'); g.className = 'kj'; g.textContent = t === 8 ? (mine ? '王' : '玉') : S.KANJI[t]; d.appendChild(g);
    d.dataset.letter = ['', 'P','L','N','S','G','B','R','K','+P','+L','+N','+S','+B','+R'][t];
    if (opt && opt.ghost) d.classList.add('ghost');
    return d;
  }
  /* 駒の影：駒は五角形に切り抜いているので、駒自身には影を付けられない。同じ形の影を下に置いて右下へずらす */
  function shadowOf(k) { const s = document.createElement('i'); s.className = 'ksh' + (k.classList.contains('go') ? ' go' : ''); s.style.setProperty('--ks', k.style.getPropertyValue('--ks') || 1); return s; }
  function Board(root, opt) {
    opt = opt || {};
    this.viewer = opt.viewer || 0; this.onSquare = opt.onSquare || (() => { }); this.onHand = opt.onHand || (() => { });
    root.innerHTML = ''; this.root = root;
    root.classList.add('bwrap');
    this.handTop = document.createElement('div'); this.handTop.className = 'hand top';
    this.frame = document.createElement('div'); this.frame.className = 'bframe';
    this.grid = document.createElement('div'); this.grid.className = 'board';
    this.fileRow = document.createElement('div'); this.fileRow.className = 'files';
    this.rankCol = document.createElement('div'); this.rankCol.className = 'ranks';
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.svg.setAttribute('class', 'arrows'); this.svg.setAttribute('viewBox', '0 0 90 90'); this.svg.setAttribute('preserveAspectRatio', 'none');
    this.handBot = document.createElement('div'); this.handBot.className = 'hand bot';
    this.cells = [];
    for (let i = 0; i < 81; i++) {
      const c = document.createElement('button'); c.className = 'cell'; c.type = 'button';
      const r = (i / 9) | 0, cc = i % 9; if ((r === 2 || r === 5) && (cc === 2 || cc === 5)) c.classList.add('dot');
      c.addEventListener('pointerdown', e => { e.preventDefault(); this.onSquare(this.sqOf(i)); });
      this.grid.appendChild(c); this.cells.push(c);
    }
    this.frame.append(this.fileRow, this.grid, this.rankCol, this.svg);
    root.append(this.handTop, this.frame, this.handBot);
    this.setViewer(this.viewer);
  }
  /* 表示上の位置 i と、盤のマス sq の変換（後手番なら180度回す） */
  Board.prototype.sqOf = function (i) { return this.viewer === 0 ? i : 80 - i; };
  Board.prototype.cellOf = function (sq) { return this.cells[this.viewer === 0 ? sq : 80 - sq]; };
  Board.prototype.setViewer = function (v) {
    this.viewer = v;
    this.fileRow.innerHTML = ''; this.rankCol.innerHTML = '';
    for (let i = 0; i < 9; i++) {
      const f = document.createElement('span'); f.textContent = v === 0 ? 9 - i : i + 1; this.fileRow.appendChild(f);
      const r = document.createElement('span'); r.textContent = KAN[v === 0 ? i + 1 : 9 - i]; this.rankCol.appendChild(r);
    }
  };
  Board.prototype.render = function (pos, st) {
    st = st || {}; const v = this.viewer;
    this.root.classList.toggle('nohand', !!st.noHands);
    for (let sq = 0; sq < 81; sq++) {
      const c = this.cellOf(sq); c.innerHTML = ''; c.className = 'cell' + (c.classList.contains('dot') ? ' dot' : '');
      const r = (sq / 9) | 0, cc = sq % 9; if ((r === 2 || r === 5) && (cc === 2 || cc === 5)) c.classList.add('dot');
      const val = pos.b[sq];
      c.setAttribute('aria-label', (9 - sq % 9) + '筋' + (((sq / 9) | 0) + 1) + '段 ' + (val ? ((val > 0 ? 0 : 1) === v ? '自分の' : '相手の') + S.NAME[Math.abs(val)] : '空きマス'));
      if (val) { const k = komaEl(val, v); if (st.sel && st.sel.from === sq) k.classList.add('sel'); if (st.arrive === sq) k.classList.add('arrive'); c.appendChild(shadowOf(k)); c.appendChild(k); }
      if (st.last && st.last.includes(sq)) { c.classList.add('last', sq === st.last[0] ? 'lto' : 'lfrom'); if (st.lastOpp) c.classList.add('lopp'); }
      if (st.marks && st.marks[sq]) c.classList.add('m-' + st.marks[sq]);
    }
    if (st.targets) for (const sq of st.targets) { const c = this.cellOf(sq); c.classList.add('tg'); if (pos.b[sq]) c.classList.add('cap'); }
    if (st.ghost) { const c = this.cellOf(st.ghost.sq); c.innerHTML = ''; c.appendChild(komaEl(st.ghost.v, v, { ghost: true })); }
    this.renderHand(this.handBot, pos, v, st, false);
    if (st.topHand === false) { this.handTop.innerHTML = '<span class="hlab">' + (st.topLabel || '') + '</span>'; this.handTop.classList.add('note'); }
    else { this.handTop.classList.remove('note'); this.renderHand(this.handTop, pos, 1 - v, st, true); }
    this.drawArrows(st.arrows || []);
  };
  Board.prototype.renderHand = function (el, pos, side, st, top) {
    el.innerHTML = '';
    const lab = document.createElement('span'); lab.className = 'hlab'; lab.textContent = top ? (st.topName || '相手') : (st.botName || '持駒'); el.appendChild(lab);
    let any = false;
    for (const t of [7, 6, 5, 4, 3, 2, 1]) {
      const n = pos.h[side][t]; if (!n) continue; any = true;
      const w = document.createElement('button'); w.type = 'button'; w.className = 'hp';
      const k = komaEl(side === 0 ? t : -t, this.viewer); if (!top && st.sel && st.sel.drop === t) k.classList.add('sel');
      w.appendChild(shadowOf(k)); w.appendChild(k);
      if (n > 1) { const b = document.createElement('span'); b.className = 'n'; b.textContent = n; w.appendChild(b); }
      if (!top) w.addEventListener('pointerdown', e => { e.preventDefault(); this.onHand(t); });
      el.appendChild(w);
    }
    if (!any) { const e = document.createElement('span'); e.className = 'hnone'; e.textContent = 'なし'; el.appendChild(e); }
  };
  Board.prototype.center = function (sq) { const r = this.cellOf(sq).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; };
  Board.prototype.xy = function (sq) { const i = this.viewer === 0 ? sq : 80 - sq; return { x: (i % 9) * 10 + 5, y: ((i / 9) | 0) * 10 + 5 }; };
  Board.prototype.drawArrows = function (list) {
    const ns = 'http://www.w3.org/2000/svg';
    this.svg.innerHTML = '<defs><marker id="ah" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill="#cf2a1f"/></marker><marker id="aho" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill="#f07818"/></marker></defs>';
    for (const a of list) {
      const b = this.xy(a.to);
      if (a.from == null || a.from < 0) { const c = document.createElementNS(ns, 'circle'); c.setAttribute('cx', b.x); c.setAttribute('cy', b.y); c.setAttribute('r', 4.2); c.setAttribute('class', 'adrop' + (a.cls ? ' ' + a.cls : '')); this.svg.appendChild(c); continue; }
      const f = this.xy(a.from), l = document.createElementNS(ns, 'line');
      const dx = b.x - f.x, dy = b.y - f.y, L = Math.hypot(dx, dy) || 1;
      l.setAttribute('x1', f.x); l.setAttribute('y1', f.y); l.setAttribute('x2', b.x - dx / L * 2.2); l.setAttribute('y2', b.y - dy / L * 2.2);
      l.setAttribute('class', 'arrow' + (a.cls ? ' ' + a.cls : '')); l.setAttribute('marker-end', a.cls === 'opp' ? 'url(#aho)' : 'url(#ah)'); this.svg.appendChild(l);
    }
  };
  /* 成る／成らないの選択 */
  Board.askPromote = function (t) {
    return new Promise(res => {
      const o = document.getElementById('promo'), y = document.getElementById('pYes'), n = document.getElementById('pNo');
      y.textContent = S.KANJI[S.promote(t)]; n.textContent = S.KANJI[t]; o.classList.add('on');
      const en = document.querySelector('#vJourney.on') && document.body.dataset.journeyLanguage === 'en';
      o.querySelector('.pq').textContent = en ? 'Promote this piece?' : '成りますか？';
      if(en){ y.textContent += ' · Yes'; n.textContent += ' · No'; }
      /* 盤をタップした指が離れたときの click が、出たばかりのこの画面に当たって閉じてしまわないよう、少しのあいだ受け付けない */
      const t0 = performance.now(), ready = () => performance.now() - t0 > 450;
      const done = v => { o.classList.remove('on'); res(v); };
      y.onclick = () => ready() && done(true); n.onclick = () => ready() && done(false);
      o.onclick = e => { if (e.target === o && ready()) done(null); };
    });
  };
  /* 盤上の操作（選ぶ→動かす）を共通化。legalFn で候補を絞れる */
  function Picker(board, getPos, onMove, legalFn) {
    this.sel = null; this.board = board; this.getPos = getPos; this.onMove = onMove; this.legalFn = legalFn || (p => S.legal(p)); this.lock = false;
  }
  Picker.prototype.targets = function () { return this.sel ? this.sel.ms.map(m => m.to) : []; };
  Picker.prototype.tapHand = function (t) {
    if (this.lock) return false; const pos = this.getPos();
    if (this.sel && this.sel.drop === t) { this.sel = null; return true; }
    const ms = this.legalFn(pos).filter(m => m.drop && m.t === t); this.sel = ms.length ? { drop: t, ms } : null; return true;
  };
  Picker.prototype.tapSq = async function (sq) {
    if (this.lock) return false; const pos = this.getPos();
    if (this.sel) {
      const ms = this.sel.ms.filter(m => m.to === sq);
      if (ms.length) {
        let m = ms[0];
        if (ms.length === 2) { const pr = await Board.askPromote(ms[0].t); if (pr === null) return true; m = ms.find(x => x.pr === pr); }
        this.sel = null; this.onMove(m); return true;
      }
    }
    const v = pos.b[sq];
    if (v && (v > 0 ? 0 : 1) === pos.side) { const ms = this.legalFn(pos).filter(m => m.from === sq); this.sel = ms.length ? { from: sq, ms } : null; }
    else this.sel = null;
    return true;
  };
  window.Board = Board; window.Picker = Picker; window.komaEl = komaEl;
})();
