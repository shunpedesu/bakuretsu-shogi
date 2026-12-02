# 爆裂将棋（ばくしょう）

毎日10分、師匠カヤじいと駒の精たちと一緒に、初段をめざす将棋アプリ。

- 初段への道：駒の動きから詰みの筋まで、関所をひとつずつ越える
- 爆裂詰将棋：同じ筋の詰将棋を連発して、形を体に叩き込む
- AI対局：将棋エンジンが一手ごとに評価。好手ほど決め技が派手に決まる

発行元：寄り道クリエイティブ ／ 開発の決まりごとは `AGENTS.md`

## 問題データの作り方（開発者向け）

問題はすべて自動生成し、ネイティブ版 Fairy-Stockfish で「正解がただ一つ」と確かめたものだけを使う。エンジンは問題づくりにだけ使い、アプリには含めない（アプリは WASM 版を同梱）。

| データ | 作り方 |
|---|---|
| `data/tsume.json`（1手・3手詰） | `npm run gen:tsume` |
| 同（5手詰を追記） | `FSF_BIN=<fairy-stockfish> node tools/gen_tsume5.js 200 40 77` |
| `data/nx.json`（次の一手・手筋・寄せ） | `tools/gen_nx.js`（自己対局）／`tools/gen_tesuji.js`（手筋の部分図）／`tools/gen_yose.js`（寄せ）で作り、`node tools/merge_nx.js data/gen/*.json` でまとめる |
| `data/lines.json`（囲い・戦法の手順） | `node tools/build_lines.js`（手順は同ファイル内に書く） |

生成の中間ファイルは `data/gen/` に置く。`npm test` で全問の合法性・唯一解（1手・3手）・5手詰の手順を検算する。

