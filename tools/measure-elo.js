#!/usr/bin/env node
/* ========================================================
   爆裂将棋 AI級位 Elo 測定スクリプト（PC版）
   ネイティブ Fairy-Stockfish を使って各レベル同士を対局させ、
   勝率から Elo レーティングを推定する。
   
   使い方:
     1. このファイルを D:\game\bakuretsu-shogi\tools\ に置く
     2. コマンドプロンプトで:
        cd D:\game\bakuretsu-shogi\tools
        set GAMES=60
        set FSF_BIN=D:\game\bakuretsu-shogi\tools\fsf\stockfish.exe
        node measure-elo.js > result.txt 2>&1
   
   環境変数:
     FSF_BIN  - Fairy-Stockfish バイナリのパス（必須）
     GAMES    - 各ペアの対局数（デフォルト60）
     SPEED    - 思考時間倍率（デフォルト1、0.2にすると5倍速）
     PAIR_LO  - 測定開始ペア番号（デフォルト0）
     PAIR_HI  - 測定終了ペア番号（デフォルト14）
   ======================================================== */
'use strict';
const { spawn } = require('child_process');
const path = require('path');
const Shogi = require(path.join(__dirname, '..', 'www', 'js', 'shogi.js'));

// ---- AI レベルパラメータ（app.js の AIL 配列と同一） ----
const AIL = [
  [300, 520, .26],    // Lv0  15級
  [330, 424, .209],   // Lv1  14級
  [340, 377, .189],   // Lv2  13級
  [360, 333, .166],   // Lv3  12級
  [370, 296, .146],   // Lv4  11級
  [380, 262, .126],   // Lv5  10級
  [400, 225, .107],   // Lv6  9級
  [420, 195, .093],   // Lv7  8級
  [430, 177, .081],   // Lv8  7級
  [450, 160, .07],    // Lv9  6級
  [480, 131, .056],   // Lv10 5級
  [500, 117, .05],    // Lv11 4級
  [530, 102, .043],   // Lv12 3級
  [560, 85, .035],    // Lv13 2級
  [590, 73, .029],    // Lv14 1級
  [610, 61, .023],    // Lv15 初段
];

const RANK_LABEL = [
  '15級','14級','13級','12級','11級','10級','9級','8級',
  '7級','6級','5級','4級','3級','2級','1級','初段'
];

// 目標 Elo：FESA（欧州将棋連盟）の級ごとの目安（15級440 … 1級1620・初段1740）
const TARGET_ELO = [
  440, 520, 600, 680, 760, 840, 920, 1000,
  1080, 1160, 1240, 1320, 1410, 1510, 1620, 1740
];

const FSF_BIN = process.env.FSF_BIN || '';
if (!FSF_BIN) {
  console.error('エラー: FSF_BIN を設定してください');
  console.error('例: set FSF_BIN=D:\\game\\bakuretsu-shogi\\tools\\fsf\\stockfish.exe');
  process.exit(1);
}

const GAMES_PER_PAIR = parseInt(process.env.GAMES || '60', 10);
const MAX_MOVES = 320;
const MULTIPV = 5;
const PAIR_LO = parseInt(process.env.PAIR_LO || '0', 10);
const PAIR_HI = parseInt(process.env.PAIR_HI || '14', 10);
const SPEED = parseFloat(process.env.SPEED || '1');

// ---- Fairy-Stockfish エンジン (USI) ----
class Engine {
  constructor(bin) {
    this.p = spawn(bin, [], { stdio: ['pipe', 'pipe', 'ignore'] });
    this.buf = ''; this.wait = null; this.lines = [];
    this.p.stdout.on('data', d => {
      this.buf += d; let i;
      while ((i = this.buf.indexOf('\n')) >= 0) {
        const l = this.buf.slice(0, i).trim(); this.buf = this.buf.slice(i + 1);
        this.lines.push(l);
        if (this.wait && this.wait.re.test(l)) {
          const w = this.wait; this.wait = null;
          const ls = this.lines; this.lines = [];
          w.res(ls);
        }
      }
    });
  }
  send(s) { this.p.stdin.write(s + '\n'); }
  until(re) { return new Promise(res => { this.wait = { re, res }; }); }
  async init(hash = 32) {
    this.send('usi'); await this.until(/^usiok/);
    this.send('setoption name USI_Variant value shogi');
    this.send('setoption name Threads value 1');
    this.send('setoption name Hash value ' + hash);
    this.send('isready'); await this.until(/^readyok/);
  }
  async analyze(sfen, movetime, multipv) {
    this.send('setoption name MultiPV value ' + multipv);
    this.send('position sfen ' + sfen);
    this.lines = [];
    this.send('go movetime ' + movetime);
    const ls = await this.until(/^bestmove/);
    const best = {};
    for (const l of ls) {
      const m = l.match(/^info .*?depth (\d+).*?multipv (\d+) score (cp|mate) (-?\d+).*? pv (.+)$/);
      if (!m) continue;
      const k = +m[2];
      const sc = m[3] === 'cp' ? +m[4] : (+m[4] > 0 ? 30000 - +m[4] : -30000 - +m[4]);
      best[k] = { depth: +m[1], score: sc, pv: m[5].split(' ') };
    }
    const bm = ls[ls.length - 1].split(' ')[1];
    return { lines: Object.keys(best).sort((a, b) => a - b).map(k => best[k]), bestmove: bm };
  }
  quit() { this.send('quit'); this.p.kill(); }
}

// ---- ガウスノイズ (Box-Muller) ----
function gaussNoise(sigma) {
  const u1 = Math.random(), u2 = Math.random();
  return sigma * Math.sqrt(-2 * Math.log(u1 || 1e-10)) * Math.cos(2 * Math.PI * u2);
}

// ---- レベル別の指し手選択 ----
async function chooseMove(engine, pos, level) {
  const [rawTime, noiseCp, blunderRate] = AIL[level];
  const movetime = Math.max(10, Math.round(rawTime * SPEED));
  const sfen = Shogi.toSfen(pos);
  const legalMoves = Shogi.legal(pos);
  if (legalMoves.length === 0) return null;

  if (Math.random() < blunderRate) {
    const m = legalMoves[Math.floor(Math.random() * legalMoves.length)];
    return Shogi.moveUsi(m);
  }

  const mpv = Math.min(MULTIPV, legalMoves.length);
  const result = await engine.analyze(sfen, movetime, mpv);

  if (!result.lines.length) {
    if (result.bestmove && result.bestmove !== '(none)' && result.bestmove !== 'resign') {
      return result.bestmove;
    }
    return null;
  }

  let bestUsi = result.lines[0].pv[0];
  let bestScore = -Infinity;
  for (const line of result.lines) {
    const noised = line.score + gaussNoise(noiseCp);
    if (noised > bestScore) {
      bestScore = noised;
      bestUsi = line.pv[0];
    }
  }
  return bestUsi;
}

// ---- USI → move オブジェクト変換 ----
function usiToMove(pos, usi) {
  const moves = Shogi.legal(pos);
  for (const m of moves) {
    if (Shogi.moveUsi(m) === usi) return m;
  }
  return null;
}

// ---- 1局対局 ----
async function playGame(engine, senteLevel, goteLevel) {
  let pos = Shogi.fromSfen(Shogi.START);
  let moveCount = 0;

  while (moveCount < MAX_MOVES) {
    const currentLevel = pos.side === 0 ? senteLevel : goteLevel;
    const usi = await chooseMove(engine, pos, currentLevel);

    if (!usi || usi === 'resign' || usi === '(none)') {
      return pos.side === 0 ? 'gote' : 'sente';
    }

    const m = usiToMove(pos, usi);
    if (!m) {
      return pos.side === 0 ? 'gote' : 'sente';
    }

    pos = Shogi.play(pos, m);
    moveCount++;

    if (Shogi.isMate(pos)) {
      return pos.side === 0 ? 'gote' : 'sente';
    }

    if (!Shogi.hasLegal(pos)) {
      return 'draw';
    }
  }

  return 'draw';
}

// ---- Elo 計算 ----
function eloFromWinRate(winRate) {
  if (winRate <= 0) return -800;
  if (winRate >= 1) return 800;
  return -400 * Math.log10(1 / winRate - 1);
}

// ---- メイン ----
async function main() {
  const startTime = Date.now();
  console.log('=== 爆裂将棋 AI級位 Elo 測定 ===');
  console.log(`対局数: 各ペア ${GAMES_PER_PAIR}局（先後入替）`);
  console.log(`思考時間倍率: ${SPEED}x`);
  console.log(`測定範囲: Lv${PAIR_LO}〜Lv${PAIR_HI}`);
  console.log(`エンジン: ${FSF_BIN}`);
  console.log('');

  const engine = new Engine(FSF_BIN);
  await engine.init(64);
  console.log('エンジン初期化完了\n');

  const pairResults = [];

  for (let lo = PAIR_LO; lo <= PAIR_HI && lo < AIL.length - 1; lo++) {
    const hi = lo + 1;
    let loWin = 0, hiWin = 0, draws = 0;
    const halfGames = GAMES_PER_PAIR / 2;
    const pairStart = Date.now();

    process.stdout.write(`Lv${lo}(${RANK_LABEL[lo]}) vs Lv${hi}(${RANK_LABEL[hi]}): `);

    for (let g = 0; g < GAMES_PER_PAIR; g++) {
      const senteLevel = g < halfGames ? lo : hi;
      const goteLevel = g < halfGames ? hi : lo;

      const result = await playGame(engine, senteLevel, goteLevel);

      if (result === 'sente') {
        if (senteLevel === lo) loWin++; else hiWin++;
      } else if (result === 'gote') {
        if (goteLevel === lo) loWin++; else hiWin++;
      } else {
        draws++;
      }

      if ((g + 1) % 10 === 0) process.stdout.write(`${g + 1} `);
    }

    const total = loWin + hiWin + draws;
    const hiWinRate = (hiWin + draws * 0.5) / total;
    const eloDiff = eloFromWinRate(hiWinRate);
    const pairSec = ((Date.now() - pairStart) / 1000).toFixed(0);

    pairResults.push({ lo, hi, loWin, hiWin, draws, hiWinRate, eloDiff });
    console.log(`\n  → Lv${hi}勝率: ${(hiWinRate * 100).toFixed(1)}%  Elo差: ${eloDiff > 0 ? '+' : ''}${eloDiff.toFixed(0)}  (${pairSec}秒)`);
  }

  engine.quit();

  // ---- Elo 推定 ----
  console.log('\n=== Elo レーティング推定 ===');
  console.log(`（Lv${PAIR_LO} = ${TARGET_ELO[PAIR_LO]} を基準に積み上げ）\n`);

  const pairMap = {};
  for (const pr of pairResults) pairMap[pr.lo] = pr;

  const elo = new Array(AIL.length).fill(null);
  elo[PAIR_LO] = TARGET_ELO[PAIR_LO];
  for (let i = PAIR_LO; i <= PAIR_HI && i < AIL.length - 1; i++) {
    if (pairMap[i]) elo[i + 1] = elo[i] + pairMap[i].eloDiff;
  }

  console.log('Lv  | 級位   | 推定Elo | 目標Elo | 差     | 勝率vs下位');
  console.log('----|--------|---------|---------|--------|----------');
  for (let i = PAIR_LO; i <= Math.min(PAIR_HI + 1, AIL.length - 1); i++) {
    const est = elo[i] !== null ? Math.round(elo[i]) : '?';
    const tgt = TARGET_ELO[i];
    const diff = est !== '?' ? est - tgt : '?';
    const diffStr = diff !== '?' ? ((diff >= 0 ? '+' : '') + diff) : '?';
    const wr = pairMap[i - 1] ? `${(pairMap[i - 1].hiWinRate * 100).toFixed(1)}%` : '-';
    console.log(
      `${String(i).padStart(3)} | ${RANK_LABEL[i].padStart(4)} | ${String(est).padStart(7)} | ${String(tgt).padStart(7)} | ${String(diffStr).padStart(6)} | ${wr}`
    );
  }

  // ---- 対局詳細 ----
  console.log('\n=== 対局詳細 ===');
  for (const pr of pairResults) {
    console.log(`Lv${pr.lo} vs Lv${pr.hi}: ${pr.loWin}勝-${pr.hiWin}敗-${pr.draws}分 (上位勝率 ${(pr.hiWinRate * 100).toFixed(1)}%, Elo差 ${pr.eloDiff > 0 ? '+' : ''}${pr.eloDiff.toFixed(0)})`);
  }

  // ---- 判定 ----
  console.log('\n=== 判定 ===');
  let ok = 0, ng = 0, totalLv = 0;
  for (let i = PAIR_LO; i <= Math.min(PAIR_HI + 1, AIL.length - 1); i++) {
    if (elo[i] === null) continue;
    totalLv++;
    const est = Math.round(elo[i]);
    const tgt = TARGET_ELO[i];
    const diff = Math.abs(est - tgt);
    if (diff <= 150) { ok++; }
    else {
      ng++;
      console.log(`⚠ Lv${i}(${RANK_LABEL[i]}): 推定${est} vs 目標${tgt} → ${diff}点の乖離`);
    }
  }
  console.log(`\n許容範囲(±150)内: ${ok}/${totalLv}  要調整: ${ng}/${totalLv}`);

  if (ng > 0) {
    console.log('\n--- パラメータ調整の提案 ---');
    for (let i = PAIR_LO; i <= Math.min(PAIR_HI + 1, AIL.length - 1); i++) {
      if (elo[i] === null) continue;
      const est = Math.round(elo[i]);
      const tgt = TARGET_ELO[i];
      const diff = est - tgt;
      if (Math.abs(diff) > 150) {
        const [mt, nc, br] = AIL[i];
        if (diff > 0) {
          console.log(`Lv${i}(${RANK_LABEL[i]}): ${diff}点高い → noiseCp ${nc}→${nc + 30}, blunderRate ${br}→${(br + 0.02).toFixed(3)}`);
        } else {
          console.log(`Lv${i}(${RANK_LABEL[i]}): ${-diff}点低い → noiseCp ${nc}→${Math.max(5, nc - 30)}, blunderRate ${br}→${Math.max(0.001, br - 0.02).toFixed(3)}`);
        }
      }
    }
  }

  const totalSec = ((Date.now() - startTime) / 1000 / 60).toFixed(1);
  console.log(`\n合計所要時間: ${totalSec}分`);
}

main().catch(e => { console.error(e); process.exit(1); });
