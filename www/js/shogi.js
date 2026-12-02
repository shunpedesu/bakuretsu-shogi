/* 本将棋ルールの中核（9×9）。ブラウザでも Node でも動く。
   盤: 81マス、index = r*9 + c（r=0 が一段目＝後手側、c=0 が9筋）
   駒: 正=先手 / 負=後手。1歩 2香 3桂 4銀 5金 6角 7飛 8玉
       9と 10成香 11成桂 12成銀 13馬 14龍 */
(function (root) {
  'use strict';
  const P = 1, L = 2, N = 3, S = 4, G = 5, B = 6, R = 7, K = 8;
  const KANJI = ['', '歩', '香', '桂', '銀', '金', '角', '飛', '玉', 'と', '杏', '圭', '全', '馬', '龍'];
  const NAME = ['', '歩', '香', '桂', '銀', '金', '角', '飛', '玉', 'と', '成香', '成桂', '成銀', '馬', '龍'];
  const USI = ['', 'P', 'L', 'N', 'S', 'G', 'B', 'R', 'K'];
  const FULL = { 1: 18, 2: 4, 3: 4, 4: 4, 5: 4, 6: 2, 7: 2 };

  const canPromote = t => t === P || t === L || t === N || t === S || t === B || t === R;
  const promote = t => (t <= S ? t + 8 : t === B ? 13 : t === R ? 14 : t);
  const unpromote = t => (t >= 9 && t <= 12 ? t - 8 : t === 13 ? B : t === 14 ? R : t);

  const GOLD = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0]];
  const KING8 = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  /* 先手向きの一歩移動と、走り */
  const STEP = {
    1: [[-1, 0]], 3: [[-2, -1], [-2, 1]], 4: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 1]],
    5: GOLD, 8: KING8, 9: GOLD, 10: GOLD, 11: GOLD, 12: GOLD, 13: ORTH, 14: DIAG
  };
  const SLIDE = { 2: [[-1, 0]], 6: DIAG, 7: ORTH, 13: DIAG, 14: ORTH };

  function stepHas(t, dr, dc) { const s = STEP[t]; if (!s) return false; for (const v of s) if (v[0] === dr && v[1] === dc) return true; return false; }
  function slideHas(t, dr, dc) { const s = SLIDE[t]; if (!s) return false; for (const v of s) if (v[0] === dr && v[1] === dc) return true; return false; }

  function emptyPos() { return { b: new Int8Array(81), h: [new Int8Array(8), new Int8Array(8)], side: 0 }; }
  function clone(p) { return { b: p.b.slice(), h: [p.h[0].slice(), p.h[1].slice()], side: p.side }; }
  const owner = v => (v > 0 ? 0 : 1);

  /* ---------- SFEN ---------- */
  const SF = { P: 1, L: 2, N: 3, S: 4, G: 5, B: 6, R: 7, K: 8 };
  function fromSfen(s) {
    const [bd, sd, hd] = s.trim().split(/\s+/); const p = emptyPos();
    let r = 0, c = 0, prom = false;
    for (const ch of bd) {
      if (ch === '/') { r++; c = 0; continue; }
      if (ch === '+') { prom = true; continue; }
      if (/\d/.test(ch)) { c += +ch; continue; }
      let t = SF[ch.toUpperCase()]; if (prom) t = promote(t); prom = false;
      p.b[r * 9 + c] = ch === ch.toUpperCase() ? t : -t; c++;
    }
    p.side = sd === 'w' ? 1 : 0;
    if (hd && hd !== '-') {
      let n = 0;
      for (const ch of hd) {
        if (/\d/.test(ch)) { n = n * 10 + +ch; continue; }
        const t = SF[ch.toUpperCase()]; p.h[ch === ch.toUpperCase() ? 0 : 1][t] += n || 1; n = 0;
      }
    }
    return p;
  }
  function toSfen(p) {
    let s = '';
    for (let r = 0; r < 9; r++) {
      let e = 0;
      for (let c = 0; c < 9; c++) {
        const v = p.b[r * 9 + c];
        if (!v) { e++; continue; }
        if (e) { s += e; e = 0; }
        const t = Math.abs(v), base = unpromote(t);
        let ch = USI[base]; if (t !== base) ch = '+' + ch;
        s += v > 0 ? ch : ch.toLowerCase();
      }
      if (e) s += e; if (r < 8) s += '/';
    }
    let hs = '';
    for (const side of [0, 1]) for (const t of [7, 6, 5, 4, 3, 2, 1]) {
      const n = p.h[side][t]; if (!n) continue;
      hs += (n > 1 ? n : '') + (side === 0 ? USI[t] : USI[t].toLowerCase());
    }
    return s + ' ' + (p.side ? 'w' : 'b') + ' ' + (hs || '-');
  }
  const START = 'lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b -';

  /* ---------- 利き ---------- */
  function kingSq(p, side) { const v = side === 0 ? K : -K; for (let i = 0; i < 81; i++) if (p.b[i] === v) return i; return -1; }
  /* sq に by 側の利きがあるか */
  function attacked(p, sq, by) {
    const b = p.b, r0 = (sq / 9) | 0, c0 = sq % 9, f = by === 0 ? 1 : -1;
    for (const [dr, dc] of KING8) {
      let r = r0 + dr, c = c0 + dc, d = 1;
      while (r >= 0 && r < 9 && c >= 0 && c < 9) {
        const v = b[r * 9 + c];
        if (v) {
          if (owner(v) === by) {
            const t = Math.abs(v), vr = -dr * f, vc = -dc; /* 攻め駒から見た方向（先手向き） */
            if ((d === 1 && stepHas(t, vr, vc)) || slideHas(t, vr, vc)) return true;
          }
          break;
        }
        r += dr; c += dc; d++;
      }
    }
    /* 桂 */
    for (const dc of [-1, 1]) {
      const r = r0 + 2 * f, c = c0 + dc;
      if (r >= 0 && r < 9 && c >= 0 && c < 9) { const v = b[r * 9 + c]; if (v && owner(v) === by && Math.abs(v) === N) return true; }
    }
    return false;
  }
  function inCheck(p, side) { const k = kingSq(p, side); return k >= 0 && attacked(p, k, 1 - side); }

  /* ---------- 指し手 ---------- */
  const inZone = (r, side) => (side === 0 ? r <= 2 : r >= 6);
  function mustPromote(t, r, side) {
    const rr = side === 0 ? r : 8 - r;
    return ((t === P || t === L) && rr === 0) || (t === N && rr <= 1);
  }
  /* side の玉に王手している駒のマス */
  function checkers(p, side) {
    const k = kingSq(p, side); if (k < 0) return [];
    const by = 1 - side, b = p.b, r0 = (k / 9) | 0, c0 = k % 9, f = by === 0 ? 1 : -1, out = [];
    for (const [dr, dc] of KING8) {
      let r = r0 + dr, c = c0 + dc, d = 1;
      while (r >= 0 && r < 9 && c >= 0 && c < 9) {
        const v = b[r * 9 + c];
        if (v) {
          if (owner(v) === by) { const t = Math.abs(v), vr = -dr * f, vc = -dc; if ((d === 1 && stepHas(t, vr, vc)) || slideHas(t, vr, vc)) out.push({ sq: r * 9 + c, dr, dc, d }); }
          break;
        }
        r += dr; c += dc; d++;
      }
    }
    for (const dc of [-1, 1]) { const r = r0 + 2 * f, c = c0 + dc; if (r >= 0 && r < 9 && c >= 0 && c < 9) { const v = b[r * 9 + c]; if (v && owner(v) === by && Math.abs(v) === N) out.push({ sq: r * 9 + c, d: 0 }); } }
    return out;
  }
  /* 王手中に合駒できるマス（null = 制限なし） */
  function dropMask(p) {
    const cs = checkers(p, p.side); if (!cs.length) return null;
    const m = new Uint8Array(81); if (cs.length > 1) return m;
    const c = cs[0]; if (c.d > 1) { const k = kingSq(p, p.side); let r = ((k / 9) | 0) + c.dr, cc = k % 9 + c.dc; for (let i = 1; i < c.d; i++) { m[r * 9 + cc] = 1; r += c.dr; cc += c.dc; } }
    return m;
  }
  function pseudo(p) {
    const ms = [], side = p.side, b = p.b, f = side === 0 ? 1 : -1, mask = dropMask(p);
    for (let i = 0; i < 81; i++) {
      const v = b[i]; if (!v || owner(v) !== side) continue;
      const t = Math.abs(v), r0 = (i / 9) | 0, c0 = i % 9;
      const add = (to) => {
        const tr = (to / 9) | 0;
        const promo = canPromote(t) && (inZone(r0, side) || inZone(tr, side));
        if (!mustPromote(t, tr, side)) ms.push({ from: i, to, pr: false, t });
        if (promo) ms.push({ from: i, to, pr: true, t });
      };
      for (const [dr, dc] of STEP[t] || []) {
        const r = r0 + dr * f, c = c0 + dc; if (r < 0 || r > 8 || c < 0 || c > 8) continue;
        const w = b[r * 9 + c]; if (w && owner(w) === side) continue; add(r * 9 + c);
      }
      for (const [dr, dc] of SLIDE[t] || []) {
        let r = r0 + dr * f, c = c0 + dc;
        while (r >= 0 && r < 9 && c >= 0 && c < 9) {
          const w = b[r * 9 + c]; if (w && owner(w) === side) break;
          add(r * 9 + c); if (w) break; r += dr * f; c += dc;
        }
      }
    }
    const hand = p.h[side];
    for (let t = 1; t <= 7; t++) {
      if (!hand[t]) continue;
      for (let i = 0; i < 81; i++) {
        if (b[i] || (mask && !mask[i])) continue; const r = (i / 9) | 0;
        if (mustPromote(t, r, side)) continue;
        if (t === P) { /* 二歩 */
          const c = i % 9; let dup = false;
          for (let rr = 0; rr < 9; rr++) if (b[rr * 9 + c] === (side === 0 ? P : -P)) { dup = true; break; }
          if (dup) continue;
        }
        ms.push({ from: -1, to: i, pr: false, t, drop: true });
      }
    }
    return ms;
  }
  function play(p, m) {
    const q = clone(p), side = p.side, sg = side === 0 ? 1 : -1;
    if (m.drop) { q.h[side][m.t]--; q.b[m.to] = sg * m.t; }
    else {
      const cap = q.b[m.to]; if (cap) q.h[side][unpromote(Math.abs(cap))]++;
      q.b[m.from] = 0; q.b[m.to] = sg * (m.pr ? promote(m.t) : m.t);
    }
    q.side = 1 - side; return q;
  }
  function legal(p, opt) {
    const out = [], side = p.side;
    for (const m of pseudo(p)) {
      const q = play(p, m);
      if (inCheck(q, side)) continue;
      if (m.drop && m.t === P && !(opt && opt.noUchifu)) { /* 打ち歩詰め */
        if (inCheck(q, q.side) && !hasLegal(q)) continue;
      }
      out.push(m);
    }
    return out;
  }
  /* 合法手が1つでもあるか（見つけ次第やめる） */
  function hasLegal(p) {
    const side = p.side;
    for (const m of pseudo(p)) {
      const q = play(p, m);
      if (inCheck(q, side)) continue;
      if (m.drop && m.t === P && inCheck(q, q.side) && !hasLegal(q)) continue;
      return true;
    }
    return false;
  }
  function isMate(p) { return inCheck(p, p.side) && !hasLegal(p); }

  /* ---------- 表記 ---------- */
  const sqUsi = i => (9 - (i % 9)) + 'abcdefghi'[(i / 9) | 0];
  const usiSq = s => ('abcdefghi'.indexOf(s[1])) * 9 + (9 - +s[0]);
  function moveUsi(m) { return m.drop ? USI[m.t] + '*' + sqUsi(m.to) : sqUsi(m.from) + sqUsi(m.to) + (m.pr ? '+' : ''); }
  const ZEN = '０１２３４５６７８９', KAN = '〇一二三四五六七八九';
  function moveJa(p, m) {
    const side = p.side, to = m.to, mark = side === 0 ? '▲' : '△';
    const sq = ZEN[9 - (to % 9)] + KAN[((to / 9) | 0) + 1];
    if (m.drop) return mark + sq + NAME[m.t] + '打';
    return mark + sq + NAME[m.t] + (m.pr ? '成' : canPromote(m.t) && (inZone((m.from / 9) | 0, side) || inZone((to / 9) | 0, side)) ? '不成' : '');
  }
  function perft(p, d) { if (d === 0) return 1; let n = 0; for (const m of legal(p)) n += d === 1 ? 1 : perft(play(p, m), d - 1); return n; }

  const api = { P, L, N, S, G, B, R, K, KANJI, NAME, FULL, START, canPromote, promote, unpromote, emptyPos, clone, fromSfen, toSfen, kingSq, attacked, inCheck, checkers, pseudo, legal, hasLegal, play, isMate, moveUsi, moveJa, sqUsi, usiSq, perft, inZone };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Shogi = api;
})(typeof self !== 'undefined' ? self : this);
