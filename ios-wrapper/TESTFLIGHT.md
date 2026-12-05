# 爆裂将棋 iOS / TestFlight 配布メモ

更新日：2026-12-02

## 現在の状態

- Capacitor の Bundle ID：`jp.yorimichi.bakuretsushogi`
- GitHubソース：<https://github.com/shunpedesu/bakuretsu-shogi>（公開済み、main）
- Codemagicアプリ：登録済み（`https://codemagic.io/app/6b0ff6a2ce7104085ac253db`）
- Codemagic workflow：`ios-testflight`（`codemagic.yaml`）
- 配信方式：アプリ内から `https://bakuretsu-shogi.vercel.app/` を開く。アプリ本体のWeb版が更新されると、TestFlightアプリにも同じ内容が表示される。
- Apple Developer の App ID：登録済み（`jp.yorimichi.bakuretsushogi`）
- App Store 配布プロファイル：作成してCodemagicへ登録済み（`bakuretsu-shogi-appstore`、既存のDistribution証明書と一致）
- App Store Connect のアプリレコード：作成済み（アプリID `6841912013`、日本語、SKU `bakuretsu-shogi-ios`）
- Codemagic の `codemagic` App Store Connect API キー連携：確認済み（ビルド4をApp Store Connectへアップロード）
- 最新ビルド：`0.4.0 (4)` のアップロード成功。外部ベータ審査へ提出済み、Appleの審査待ち
- TestFlight 招待リンク：発行済み（外部ベータ審査の承認待ち）。
- 外部テストグループ：`爆裂将棋 外部テスター`
- 審査提出ビルド：`0.4.0 (4)`（2026-12-03、ステータス「審査待ち」）
- パブリックリンク：<https://testflight.apple.com/join/QJHsGmss>（参加上限100人。承認済みビルドがグループで利用可能になるまで参加不可）

## TestFlight の招待URLを発行する手順

1. この作業フォルダを GitHub 等の Codemagic 対応 Git サービスへ公開し、Codemagic に連携する（このフォルダには現在 `.git` と remote がない）。
2. Codemagic の Team settings → Integrations で App Store Connect API キーを `codemagic` という名前で登録する。API キーはリポジトリへ保存しない。
3. Codemagic で `ios-testflight` workflow を実行する。App Store Connect の署名証明書・プロビジョニングプロファイルが生成・適用されることを確認する。
4. ビルドが App Store Connect の TestFlight に処理されたら、内部テスターで起動・保存・AI対局・通知許可の確認をする。
5. 外部テスターグループへビルドを追加し、Beta App Review に提出する（提出済み。Appleの審査待ち）。
6. 審査承認後、発行済みのパブリックリンクをテスターへ共有する。現在のリンクは上記のとおり（100人上限）。

## テスターへ案内する確認項目

- iPhone の縦画面で初回起動から稽古開始まで進める。
- 稽古の進捗・設定がアプリを閉じて再度開いた後も残る。
- AI対局でエンジンが起動し、指し手を返す。エンジンを利用できない環境では自作AIへ切り替わる。
- 詰将棋、盤面操作、テーマ切替、ふりがな表示が使える。
- 通知を許可した場合と許可しない場合の両方で起動できる。
- 通信がない場合の表示と復帰後の挙動を確認する（本アプリはWeb版を読み込むため、初回起動・通常利用に通信が必要）。
- 不具合報告には iPhone 機種、iOS バージョン、再現手順、画面収録の有無を添えてもらう。

## 審査・公開前に埋める項目

- `STORE.md` のサポートURLとプライバシーポリシーのアプリ対象記載を確定する。
- App Store Connect の年齢区分、プライバシー質問、スクリーンショット、説明文を入力する。
- `IP_REVIEW.md` と `ASSET_PROVENANCE.md` の公開前必須チェックを完了扱いにする前に、未実施項目を確認する。
- 外部テスターのフィードバックを反映し、採用ビルドを App Review に提出する。

