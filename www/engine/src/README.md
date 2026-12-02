# 思考エンジンのソースコード（GPL-3.0 対応）

このフォルダには、`engine/` に収録している Fairy-Stockfish WebAssembly 版の
**対応するソースコード一式**を置いています。GPL-3.0 は、バイナリを配布する人に
そのソースの入手を保証することを求めているため、上流のリンクに頼らず
自分の手元にも同じものを置いています。

## ファイル

    fairy-stockfish-nnue.wasm-1.1.12-source.tar.gz

- 取得元 : https://github.com/fairy-stockfish/fairy-stockfish.wasm
- コミット : 46c335efa60ee3f757cd89cc65868d4c44307e07（2026-11-13）
- バージョン : 1.1.12（src/emscripten/public/package.json の記載）
- アーカイブの SHA-256 :
  887b6f6e04c618534dc649d6ef6b93e70b629ef87082e456d67ef7096b3c4b40

## バイナリとの対応

`engine/` に置いている 3 ファイルは、npm の `fairy-stockfish-nnue.wasm@1.1.12`
をそのまま収録したもので、改変していません。npm 公式パッケージの中身と
バイト単位で一致することを確認済みです。

    stockfish.js         9080a62e3133e50da0c47b88b186d9c29ed37cc5129401bdeed8bffb5b9a4ca9
    stockfish.wasm       7cea742b8ca1a324fbc500f89112f168134cf68eb49475df23be6c42336255c6
    stockfish.worker.js  067be484ac62f728b0dad28496997e5862f3c61f9091f59bb35d9d1b1ed14573

## ビルドしなおすには

アーカイブを展開して、`src/emscripten` の README に従って emscripten で
ビルドします（`npm run build`）。

## 更新するとき

エンジンのバージョンを上げたら、このフォルダのアーカイブと上の記載も
必ず一緒に差し替えること。バイナリだけ新しくするとライセンス違反になります。
