/* 自作の将棋AI（寄り道クリエイティブ）。外部エンジンを使わない。
   - analyze(sfen, opt): 合法手ごとの評価値（手番側から見た点数、大きいほど良い）を返す
   - 強さはレベルごとの「読みの深さ」と「わざとの揺らぎ」で調整する
   ブラウザでは Web Worker（engine-worker.js）から、Node ではテストから使う。 */
(function (root) {
  'use strict';
  const S = typeof module !== 'undefined' && module.exports ? require('./shogi.js') : root.Shogi;
  const K = 8, MATE = 30000;
  const V = [0, 90, 315, 405, 495, 540, 855, 990, 0, 540, 540, 540, 540, 945, 1395];
  const HV = [0, 105, 340, 440, 560, 620, 960, 1120];

  /* ---------- 局面を直接書き換える指し方（探索用） ---------- */
  function make(p, m) {
    const side = p.side, sg = side === 0 ? 1 : -1;
    let cap = 0;
    if (m.drop) { p.h[side][m.t]--; p.b[m.to] = sg * m.t; }
    else {
      cap = p.b[m.to]; if (cap) p.h[side][S.unpromote(Math.abs(cap))]++;
      p.b[m.from] = 0; p.b[m.to] = sg * (m.pr ? S.promote(m.t) : m.t);
    }
    p.side = 1 - side; return cap;
  }
  function unmake(p, m, cap) {
    const side = 1 - p.side, sg = side === 0 ? 1 : -1;
    p.side = side;
    if (m.drop) { p.b[m.to] = 0; p.h[side][m.t]++; }
    else {
      p.b[m.from] = sg * m.t; p.b[m.to] = cap;
      if (cap) p.h[side][S.unpromote(Math.abs(cap))]--;
    }
  }

  /* ---------- 評価（手番側から見た点） ---------- */
  function kingZone(p, side) {
    const k = S.kingSq(p, side); if (k < 0) return 0;
    const kr = (k / 9) | 0, kc = k % 9, sg = side === 0 ? 1 : -1;
    let def = 0, att = 0;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
      const r = kr + dr, c = kc + dc; if (r < 0 || r > 8 || c < 0 || c > 8 || (!dr && !dc)) continue;
      const v = p.b[r * 9 + c]; if (!v) continue;
      const t = Math.abs(v), near = Math.max(Math.abs(dr), Math.abs(dc)) === 1;
      if (v * sg > 0) { if (t === 5 || t === 4 || (t >= 9 && t <= 12)) def += near ? 34 : 16; }
      else att += (t === 7 || t === 14 || t === 6 || t === 13) ? 70 : near ? 55 : 32;
    }
    /* 玉が中央・前に出すぎ */
    const rr = side === 0 ? 8 - kr : kr;
    return Math.min(def, 140) - att - rr * 14;
  }
  function evaluate(p) {
    let s = 0;
    for (let i = 0; i < 81; i++) {
      const v = p.b[i]; if (!v) continue;
      const t = Math.abs(v), sg = v > 0 ? 1 : -1;
      s += sg * V[t];
      if (t === 1) { const r = (i / 9) | 0; s += sg * (v > 0 ? (6 - r) : (r - 2)) * 3; }
    }
    for (let t = 1; t <= 7; t++) s += (p.h[0][t] - p.h[1][t]) * HV[t];
    s += kingZone(p, 0) - kingZone(p, 1);
    return p.side === 0 ? s : -s;
  }

  /* ---------- 指し手の並べ替え ---------- */
  function order(p, ms, killers, ply) {
    const ek = S.kingSq(p, 1 - p.side), ekr = (ek / 9) | 0, ekc = ek % 9;
    for (const m of ms) {
      let sc = 0; const tr = (m.to / 9) | 0, tc = m.to % 9;
      const dist = ek < 0 ? 9 : Math.max(Math.abs(tr - ekr), Math.abs(tc - ekc));
      if (!m.drop && p.b[m.to]) sc += 10 * V[Math.abs(p.b[m.to])] - V[m.t] + 10000;
      if (m.pr) sc += 800;
      if (m.drop) sc += dist <= 2 ? 300 : m.t === 1 ? -150 : -400;
      else sc += (4 - Math.min(4, dist)) * 30;
      if (killers && killers[ply] && killers[ply].some(k => k && k.from === m.from && k.to === m.to && k.t === m.t && !!k.drop === !!m.drop)) sc += 5000;
      m.sc = sc;
    }
    return ms.sort((a, b) => b.sc - a.sc);
  }

  /* ---------- 探索 ---------- */
  function Searcher(deadline, width) {
    this.deadline = deadline; this.width = width || 22; this.nodes = 0; this.stop = false; this.killers = [];
  }
  Searcher.prototype.timeUp = function () {
    if ((++this.nodes & 1023) === 0 && Date.now() > this.deadline) this.stop = true;
    return this.stop;
  };
  Searcher.prototype.qs = function (p, alpha, beta, qd) {
    if (this.timeUp()) return 0;
    const side = p.side, chk = S.inCheck(p, side);
    let stand = chk ? -MATE : evaluate(p);
    if (!chk) { if (stand >= beta) return stand; if (stand > alpha) alpha = stand; if (qd <= 0) return stand; }
    const ms = S.pseudo(p).filter(m => chk || (!m.drop && (p.b[m.to] || (m.pr && m.t !== 4))));
    order(p, ms, null, 0);
    let any = false;
    for (const m of ms) {
      const cap = make(p, m);
      if (S.inCheck(p, side)) { unmake(p, m, cap); continue; }
      any = true;
      const sc = -this.qs(p, -beta, -alpha, qd - 1);
      unmake(p, m, cap);
      if (this.stop) return 0;
      if (sc > stand) stand = sc;
      if (sc > alpha) alpha = sc;
      if (alpha >= beta) break;
    }
    if (chk && !any) return -MATE + 50;
    return stand;
  };
  Searcher.prototype.search = function (p, depth, alpha, beta, ply) {
    if (depth <= 0) return this.qs(p, alpha, beta, 4);
    if (this.timeUp()) return 0;
    const side = p.side, chk = S.inCheck(p, side);
    const ms = order(p, S.pseudo(p), this.killers, ply);
    let best = -MATE + ply, legal = 0, n = 0;
    for (const m of ms) {
      if (!chk && n >= this.width && !(p.b[m.to]) && !m.pr) continue; /* 細い手は読まない */
      const cap = make(p, m);
      if (S.inCheck(p, side)) { unmake(p, m, cap); continue; }
      legal++; n++;
      const givesChk = S.inCheck(p, p.side);
      const sc = -this.search(p, depth - 1 + (givesChk && ply < 6 ? 1 : 0), -beta, -alpha, ply + 1);
      unmake(p, m, cap);
      if (this.stop) return 0;
      if (sc > best) best = sc;
      if (sc > alpha) alpha = sc;
      if (alpha >= beta) { if (!cap) { (this.killers[ply] = this.killers[ply] || []).unshift(m); this.killers[ply].length = 2; } break; }
    }
    if (!legal) return -MATE + ply;
    return best;
  };

  /* 合法手すべての評価値。depth まで読む（時間切れなら直前の深さの結果） */
  function analyze(sfen, opt) {
    opt = opt || {};
    const p = typeof sfen === 'string' ? S.fromSfen(sfen) : S.clone(sfen);
    const root = S.legal(p);
    const maxD = opt.depth || 3, deadline = Date.now() + (opt.time || 1500);
    let result = root.map(m => ({ m, s: 0 })), doneDepth = 0;
    if (!root.length) return { moves: [], depth: 0, mated: true };
    for (let d = 1; d <= maxD; d++) {
      const se = new Searcher(deadline, opt.width);
      const prev = result.slice().sort((a, b) => b.s - a.s);
      const cur = [];
      for (const r of prev) {
        const cap = make(p, r.m);
        const s = -se.search(p, d - 1, -MATE, MATE, 1);
        unmake(p, r.m, cap);
        if (se.stop) break;
        cur.push({ m: r.m, s });
      }
      if (se.stop && d > 1) break;
      if (cur.length === prev.length) { result = cur; doneDepth = d; }
      else { /* 途中までの結果も、読めた手は更新 */
        const map = new Map(cur.map(x => [x.m, x.s])); result = prev.map(x => ({ m: x.m, s: map.has(x.m) ? map.get(x.m) : x.s })); break;
      }
    }
    result.sort((a, b) => b.s - a.s);
    return { moves: result, depth: doneDepth };
  }

  /* ---------- 強さ（級位）ごとの指し方 ---------- */
  const LEVELS = [
    /* 名前, 深さ, 時間ms, 揺らぎcp, 大悪手率 */
    ['15級', 1, 250, 420, 0.30], ['14級', 1, 250, 360, 0.26], ['13級', 1, 300, 300, 0.22], ['12級', 1, 300, 250, 0.18],
    ['11級', 2, 400, 220, 0.15], ['10級', 2, 400, 190, 0.12], ['9級', 2, 500, 160, 0.10], ['8級', 2, 500, 135, 0.08],
    ['7級', 2, 600, 110, 0.06], ['6級', 3, 700, 95, 0.05], ['5級', 3, 800, 80, 0.04], ['4級', 3, 900, 65, 0.03],
    ['3級', 3, 1000, 50, 0.02], ['2級', 3, 1100, 38, 0.015], ['1級', 3, 1300, 25, 0.01], ['初段', 4, 1800, 12, 0.004]
  ];
  function pickMove(sfen, level, rnd) {
    rnd = rnd || Math.random;
    const L = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, level))];
    const a = analyze(sfen, { depth: L[1], time: L[2] });
    const ms = a.moves; if (!ms.length) return null;
    /* 詰みは見逃さない（上のレベルほど確実） */
    if (ms[0].s > MATE - 100 && rnd() > L[4] * 2) return ms[0];
    if (rnd() < L[4] && ms.length > 3) { /* たまに大きく外す */ const k = Math.min(ms.length - 1, 2 + Math.floor(rnd() * Math.min(10, ms.length - 2))); return ms[k]; }
    /* 揺らぎ：最善との差が小さい手から、ばらつきを持たせて選ぶ */
    const best = ms[0].s; let bestPick = ms[0], bestVal = -Infinity;
    for (const x of ms.slice(0, 12)) {
      const noisy = x.s - best + (rnd() * 2 - 1) * L[3] - (best - x.s > L[3] * 3 ? 9999 : 0);
      if (noisy > bestVal) { bestVal = noisy; bestPick = x; }
    }
    return bestPick;
  }

  /* ---------- 一手の評価（指した手が最善からどれだけ離れたか） ---------- */
  const GRADES = [
    { id: 'best', name: '最善手', max: 25 }, { id: 'good', name: '好手', max: 110 },
    { id: 'ok', name: 'まずまず', max: 280 }, { id: 'dubious', name: '疑問手', max: 650 }, { id: 'bad', name: '悪手', max: Infinity }
  ];
  function grade(analysis, played) {
    const ms = analysis.moves; if (!ms.length) return null;
    const usi = S.moveUsi(played), hit = ms.find(x => S.moveUsi(x.m) === usi);
    if (!hit) return null;
    const best = ms[0].s, loss = Math.max(0, best - hit.s);
    let g = GRADES.find(G => loss <= G.max);
    if (hit === ms[0] || S.moveUsi(ms[0].m) === usi) g = GRADES[0];
    return { id: g.id, name: g.name, loss, best: ms[0].m, bestScore: best, score: hit.s, mateFound: hit.s > MATE - 200 };
  }

  const api = { analyze, pickMove, grade, evaluate, LEVELS, GRADES, MATE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof self !== 'undefined' ? self : this);
