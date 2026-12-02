/* 問題づくり用：ネイティブ版 Fairy-Stockfish を USI で動かす小さな窓口
   環境変数 FSF_BIN にエンジンのパスを入れる（アプリ本体は使わない。問題データを作るときだけ使う） */
const { spawn } = require('child_process');
class Engine {
  constructor(bin) {
    this.p = spawn(bin || process.env.FSF_BIN || 'fairy-stockfish', [], { stdio: ['pipe', 'pipe', 'ignore'] });
    this.buf = ''; this.wait = null; this.lines = [];
    this.p.stdout.on('data', d => {
      this.buf += d; let i;
      while ((i = this.buf.indexOf('\n')) >= 0) {
        const l = this.buf.slice(0, i).trim(); this.buf = this.buf.slice(i + 1);
        this.lines.push(l);
        if (this.wait && this.wait.re.test(l)) { const w = this.wait; this.wait = null; const ls = this.lines; this.lines = []; w.res(ls); }
      }
    });
  }
  send(s) { this.p.stdin.write(s + '\n'); }
  until(re) { return new Promise(res => { this.wait = { re, res }; }); }
  async init(opts) {
    this.send('usi'); await this.until(/^usiok/);
    this.send('setoption name USI_Variant value shogi');
    for (const [k, v] of Object.entries(opts || {})) this.send('setoption name ' + k + ' value ' + v);
    this.send('isready'); await this.until(/^readyok/);
  }
  /* sfen の局面を読ませて MultiPV で考えさせる。score は手番側から見た値（詰みは ±(30000-手数)） */
  async analyze(sfen, { movetime = 200, depth = 0, multipv = 1, moves = [] } = {}) {
    this.send('setoption name MultiPV value ' + multipv);
    this.send('position sfen ' + sfen + (moves.length ? ' moves ' + moves.join(' ') : ''));
    this.lines = [];
    this.send(depth ? 'go depth ' + depth : 'go movetime ' + movetime);
    const ls = await this.until(/^bestmove/);
    const best = {};
    for (const l of ls) {
      const m = l.match(/^info .*?depth (\d+).*?multipv (\d+) score (cp|mate) (-?\d+).*? pv (.+)$/); if (!m) continue;
      const k = +m[2], sc = m[3] === 'cp' ? +m[4] : (+m[4] > 0 ? 30000 - +m[4] : -30000 - +m[4]);
      best[k] = { depth: +m[1], score: sc, mate: m[3] === 'mate' ? +m[4] : 0, pv: m[5].split(' ') };
    }
    const bm = ls[ls.length - 1].split(' ')[1];
    return { lines: Object.keys(best).sort((a, b) => a - b).map(k => best[k]), bestmove: bm };
  }
  quit() { this.send('quit'); }
}
module.exports = { Engine };
