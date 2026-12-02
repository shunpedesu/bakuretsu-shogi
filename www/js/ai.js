/* 思考エンジンの窓口。
   本命：Fairy-Stockfish（engine/ 以下、GPLv3）を USI で使う。
   保険：動かない環境では自作AI（js/lite-worker.js）に切り替える。
   どちらも analyze(sfen, opt) → { lines:[{usi, score}], depth } を返す（score は手番側から見た点、詰みは ±30000 付近）。 */
(function () {
  'use strict';
  const MATE = 30000;
  const AI = { kind: 'none', name: '準備中', ready: null };
  let sf = null, chain = Promise.resolve(), onLine = null, lite = null, liteSeq = 0;
  const litePending = new Map();

  function simdOK() { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch (e) { return false; } }
  function loadScript(src) { return new Promise((ok, ng) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ng; document.head.appendChild(s); }); }

  async function initSF() {
    if (!(self.crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined' && simdOK())) throw new Error('isolation');
    await loadScript('engine/stockfish.js');
    if (typeof Stockfish !== 'function') throw new Error('no engine');
    sf = await Stockfish();
    sf.addMessageListener(l => { if (onLine) onLine(l); });
    await send(['usi', 'setoption name USI_Variant value shogi', 'setoption name Threads value 1', 'setoption name USI_Hash value 32', 'setoption name Hash value 32', 'isready'], l => l === 'readyok', 10000);
    AI.kind = 'sf'; AI.name = 'Fairy-Stockfish';
  }
  function send(cmds, done, timeout) {
    return new Promise((ok, ng) => {
      const to = setTimeout(() => { onLine = null; ng(new Error('timeout')); }, timeout || 15000);
      onLine = l => { if (done(l)) { clearTimeout(to); onLine = null; ok(l); } };
      cmds.forEach(c => sf.postMessage(c));
    });
  }
  function initLite() {
    lite = new Worker('js/lite-worker.js');
    lite.onmessage = e => { const r = litePending.get(e.data.id); if (r) { litePending.delete(e.data.id); r(e.data); } };
    AI.kind = 'lite'; AI.name = '簡易AI（この端末用）';
  }
  AI.ready = (async () => {
    try { await initSF(); } catch (e) { try { initLite(); } catch (e2) { AI.kind = 'none'; AI.name = 'なし'; } }
    return AI.kind;
  })();

  function parseScore(l) {
    let m = l.match(/ score cp (-?\d+)/); if (m) return +m[1];
    m = l.match(/ score mate (-?\d+)/); if (m) { const n = +m[1]; return n > 0 ? MATE - n : -MATE - n; }
    return null;
  }
  /* opt: { movetime, depth, multipv } */
  function analyzeSF(sfen, opt) {
    const mpv = opt.multipv || 1, lines = {};
    let depth = 0;
    const go = 'go' + (opt.depth ? ' depth ' + opt.depth : '') + (opt.movetime ? ' movetime ' + opt.movetime : '');
    return send(['setoption name MultiPV value ' + mpv, 'position sfen ' + sfen, go], l => {
      if (l.startsWith('info') && l.includes(' pv ')) {
        const d = +(l.match(/ depth (\d+)/) || [0, 0])[1], k = +(l.match(/ multipv (\d+)/) || [0, 1])[1], sc = parseScore(l);
        const pv = l.split(' pv ')[1].trim().split(' ');
        if (sc !== null) { lines[k] = { usi: pv[0], score: sc, pv, depth: d }; depth = Math.max(depth, d); }
      }
      return l.startsWith('bestmove');
    }, (opt.movetime || 3000) + 8000).then(l => {
      const out = Object.keys(lines).sort((a, b) => a - b).map(k => lines[k]);
      const bm = l.split(' ')[1];
      if (!out.length && bm && bm !== 'resign' && bm !== '(none)') out.push({ usi: bm, score: 0, pv: [bm], depth: 0 });
      return { lines: out, depth };
    });
  }
  function analyzeLite(sfen, opt) {
    return new Promise(ok => {
      const id = ++liteSeq; litePending.set(id, ok);
      lite.postMessage({ id, sfen, depth: Math.min(3, opt.depth || 3), time: opt.movetime || 800, multipv: opt.multipv || 1 });
    });
  }
  AI.analyze = function (sfen, opt) {
    opt = opt || {};
    const run = () => AI.ready.then(k => k === 'sf' ? analyzeSF(sfen, opt) : k === 'lite' ? analyzeLite(sfen, opt) : { lines: [], depth: 0 });
    const p = chain.then(run, run); chain = p.catch(() => { }); return p;
  };
  AI.stop = function () { if (sf) sf.postMessage('stop'); };
  AI.MATE = MATE;
  window.AI = AI;
})();
