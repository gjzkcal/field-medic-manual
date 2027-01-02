# Field Medic Manual

An **unofficial** desktop manual app for the ACE Medical mod in Arma Reforger (Windows, Tauri).
Arma Reforger の ACE Medical MOD 向けの**非公式**デスクトップ マニュアルアプリです（Windows、Tauri 製）。

プレイ中に「今どうすればいい？」を数秒で引けることを目指しています。

- ACE Medical（Dev 版）の仕様に基づくマニュアルを同梱し、オフラインで読めます
- 全文検索、症状から処置を引くクイック表、質問に答えて処置にたどり着くトリアージのフロー
- ホットキーで呼び出す、ゲームの上に重なる常に最前面の小窓
- 新しい版は起動時に自動で確かめて更新できます（マニュアルの本文の更新もこれで届きます）

## Web 版

アプリを入れなくても、ブラウザでマニュアルを読めます: https://gjzkcal.github.io/field-medic-manual/

- マニュアルの閲覧・全文検索・クイック表・トリアージのフロー・負傷者の記録を使えます。設定（使っている MOD・文字サイズ）はブラウザに保存されます。
- AI チャット、お気に入りと履歴、ゲームの上に重なる小窓とホットキーは、デスクトップ版だけにあります。
- 中身は最新のリリースと同じです（リリースのたびに更新します）。

## インストール

対応 OS は Windows 10 / 11（64 ビット）です。

1. [最新のリリース](https://github.com/gjzkcal/field-medic-manual/releases/latest)を開きます。
2. 「Assets」から、名前が **`_x64-setup.exe`** で終わるファイルをダウンロードします。
   - `.msi` は管理者権限でパソコン全体に入れる形式です。ふつうは使いません。
   - `.sig` と `latest.json` は自動更新用なので、ダウンロード不要です。
   - ブラウザが「一般的にダウンロードされていません」などと表示して、ダウンロードを止めることがあります。利用者の少ないファイルに出る警告です。
     - Edge: ダウンロードの一覧でそのファイルの「…」→「保存」→「保持する」を押します。
     - Chrome: 「保存」を押します。
3. ダウンロードしたファイルを実行します。
   「Windows によって PC が保護されました」と出たら、**「詳細情報」→「実行」** を押してください。
   - このアプリはコード署名をしていないため、この表示が出ます（有料の証明書が要るため）。
4. インストーラの案内に従って進めます。管理者権限は要りません。

### 更新

起動時に新しい版を確かめ、あれば「新しい版があります」と出ます。「今すぐ更新」を押すと、ダウンロードとインストールをしてアプリが起動し直します。
手動で確かめるときは、「設定」→「このアプリについて」→「更新を確認」を押します。

### アンインストール

Windows の「設定」→「アプリ」→「インストールされているアプリ」から Field Medic Manual をアンインストールします。
お気に入り・履歴・設定は `%APPDATA%\com.gjzkcal.fieldmedicmanual\` に残ります。要らなければフォルダごと消してください。
このフォルダは、アンインストールの前なら「設定」→「データ」→「保存場所を開く」で開けます。自動のバックアップ（`backups` フォルダ）も、この中に残ります。

### バックアップと復元

お気に入り・履歴・設定・ホットキーは、「設定」→「データ」でバックアップできます。

- **自動**: アプリが 1 日 1 回、保存場所の `backups` フォルダにバックアップを取り、直近 7 回分を残します。
- **書き出し**: 「ファイルに書き出す」で、保存先を選んで 1 つのファイル（JSON）に書き出します。PC の入れ替えや、別の PC へ持っていくときに使えます。
- **復元**: 「ファイルから復元」か、一覧の「この時点に戻す」で、今の内容をバックアップの内容に置き換えます。置き換える直前の状態は「復元の前」として自動で残るので、間違えても戻せます。復元の後、アプリは自動で再起動します。

バックアップに入るのは、お気に入り・履歴・設定・ホットキーです。負傷者の記録と AI チャットの API キーは入りません。ファイルは暗号化していません。

## 使い方のコツ

- **ゲームは「ボーダーレス（ウィンドウ化フルスクリーン）」か「ウィンドウ」で動かしてください。** 「フルスクリーン」（排他的）では、小窓がゲームの上に出ません。
- ウィンドウの × を押すと、終了せずにタスクトレイに入ります（設定で変えられます）。終了はトレイのアイコンの右クリックメニューから。

| キー           | 動作                                                    |
| -------------- | ------------------------------------------------------- |
| `Ctrl+Shift+M` | 小窓の表示 / 非表示（ゲームの操作を奪わない閲覧モード） |
| `Ctrl+Shift+F` | 小窓で検索                                              |
| `Ctrl+Shift+T` | 小窓で、最後に開いたトリアージのフローを最初から        |
| `Ctrl+K`       | メインのウィンドウの検索欄へ                            |

ホットキーは「設定」→「キー操作」で変えられます（Ctrl・Alt・Win のどれかを含む組み合わせ）。

## Disclaimer / 免責事項

This project is not affiliated with or authorized by Bohemia Interactive a.s. Bohemia Interactive, ARMA, DAYZ and all associated logos and designs are trademarks or registered trademarks of Bohemia Interactive a.s.

このプロジェクトは Bohemia Interactive a.s. と提携しておらず、同社の承認も受けていません。Bohemia Interactive、ARMA、DAYZ および関連するすべてのロゴとデザインは、Bohemia Interactive a.s. の商標または登録商標です。

This project is not an official release of ACE ([acemod/ACE-Anvil](https://github.com/acemod/ACE-Anvil), GPL-2.0-or-later) and is not endorsed by the ACE team.
このプロジェクトは ACE（[acemod/ACE-Anvil](https://github.com/acemod/ACE-Anvil)、GPL-2.0-or-later）の公式リリースではなく、ACE チームの承認も受けていません。

Medical procedures shown in the app are for gameplay only and may be outdated. Always check the official ACE documentation.
アプリ内の処置内容はゲーム内の遊び方の参考であり、古くなっている場合があります。必ず ACE の公式ドキュメントで確認してください。

## マニュアルの出典 / Sources

同梱のマニュアル・クイック表・トリアージのフロー（`content/`）は、ACE Medical のソースコードとドキュメント（[acemod/ACE-Anvil](https://github.com/acemod/ACE-Anvil)、GPL-2.0-or-later、Copyright (C) acemod）を作者が読んで要約・解説したものです。
対象の版と確認日は、マニュアル「このマニュアルの読み方」（`content/manuals/about-this-manual.md`）と各マニュアルの末尾に書いてあります。

The bundled manuals, quick reference and triage flows are the author's summaries of the ACE Medical source code and documentation (acemod/ACE-Anvil, GPL-2.0-or-later, Copyright (C) acemod).

## Security / セキュリティ

脆弱性は公開の Issue ではなく、[SECURITY.md](SECURITY.md) の手順で非公開で報告してください。通信先、保存するデータ、ログ、鍵の扱いも同じファイルにあります。

Please report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## License / ライセンス

Copyright (C) 2026 gjzkcal

This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. See [LICENSE](LICENSE).

GNU General Public License v3.0 またはそれ以降のバージョン（GPL-3.0-or-later）で配布します。詳しくは [LICENSE](LICENSE) を参照してください。無料・非営利で提供します。同梱の原稿（`content/`）も同じライセンスです。

アプリに含まれるライブラリとフォントのライセンスは [THIRD_PARTY_LICENSES.txt](THIRD_PARTY_LICENSES.txt) にあります（アプリの「設定」→「このアプリについて」と、インストール先にも同じものがあります）。

## 開発 / Development

必要なもの: Rust（stable）、Node.js 26、pnpm 11、WebView2、[cargo-about](https://github.com/EmbarkStudios/cargo-about)（配布用のビルドだけで使う）

```sh
pnpm install
cargo install cargo-about --locked --features cli   # 依存のライセンス表記の生成に使う
pnpm tauri:dev                                      # 開発起動（DB などはインストール版と別のフォルダ）
pnpm dev:web                                        # Web 版の開発起動（http://localhost:1430/field-medic-manual/。tauri:dev と同時に起動できる）
pnpm build:web && pnpm preview:web                  # Web 版をビルドして確かめる（dist-web/）
pnpm dev:web:lan                                    # 同じ LAN のスマホから開く（PC の IP と自己署名の HTTPS。下を参照）
pnpm build:web && pnpm preview:web:lan              # ビルドした Web 版を同じ LAN のスマホから開く
pnpm build:web && pnpm lighthouse:web               # Web 版の全ページの A11y・BP・SEO を Lighthouse で測る（Chrome、Windows で無ければ Edge。lighthouse-results/）
pnpm lighthouse:web --url https://gjzkcal.github.io/field-medic-manual/  # 公開中の Web 版の Performance を測る
pnpm build:web && pnpm lighthouse:web --performance  # 手元のビルドの Performance を測る（変更の前後を比べるため）
gh workflow run lighthouse-compare.yml --ref <ブランチ>  # GitHub 上で、ブランチと main の Performance を比べる（結果は Actions のジョブの概要）
pnpm format                                         # 整形
pnpm lint && pnpm test                              # 確認（型の検査・lint・整形のずれ、テスト）
cd src-tauri && cargo clippy --all-targets -- -D warnings && cargo test
```

画面側の整形・lint・テスト・ビルドは [Vite+](https://viteplus.dev/)（`vp`。Vite・Vitest・Oxlint・Oxfmt をまとめたもの）で動かします。設定は `vite.config.ts` に、lint の規則は `lint.config.ts`、整形の設定は `fmt.config.ts` にあります。型の検査は `tsc -b` です。

スマホでの確認: `pnpm dev:web:lan` などが表示する Network の URL（`https://<PC の IP>:1430/field-medic-manual/`、preview は 4173）を、同じ Wi-Fi のスマホのブラウザで開きます。証明書は自己署名なので警告が出ます（iPhone の Safari では「詳細を表示」→「この Web サイトを閲覧」）。初回の起動で Windows のファイアウォールが Node.js の通信の許可を求めたら、プライベート ネットワークだけを許可してください。LAN の他の端末から開発サーバーに届くようになるので、確認が終わったら止めてください。

依存（npm・cargo・GitHub Actions・Rust の版）は [Renovate](https://docs.renovatebot.com/) が毎週月曜の朝（JST）に PR にします。設定は `.github/renovate.json5` にあります。開発用ツールの小さな更新は CI が通れば自動でマージされ、それ以外は PR を見てマージします。

### 対象の版を上げる手順

マニュアルが対象にしている版（Workshop の MOD ごとの版、ACE-Anvil のタグとコミット、ゲーム本体の版、確かめた日）は `content/target-version.yaml` にだけ書きます。原稿の front matter・グラフの CSV の注記・フロー・クイック表・用語集の版は、そこから書き写します（ずれていると `pnpm test` が落ちます）。

ここに書いた版より新しい ACE-Anvil のタグ・Workshop の版・ゲーム本体の版が出ると、毎日の自動の確認（`.github/workflows/target-version-check.yml`）が Issue で知らせます。手元では `node scripts/target-version-check.ts` で、Issue を立てずに結果だけを見られます。

1. 新しい版の差分を読み、原稿の数値と挙動が変わっていないか（変わっていれば原稿をどう直すか）を確かめる。ACE-Anvil は `git diff <前のタグ> <新しいタグ> -- addons/` で、医療の MOD（`addons/medical_*`）と `addons/core` を見る。
2. `content/target-version.yaml` を新しい版に書き換える。`verifiedAt` は 1 で確かめた日にする（版の番号だけを上げるときに今日にしない）。ゲーム本体を確かめていなければ `game` は変えない。
3. `pnpm target:set` で各ファイルに書き写す（`pnpm target:set --check` は書き込まずに、ずれだけを挙げる）。
4. `content/manuals/about-this-manual.md` の、前の版との違いの文（印 `target-version:end` の後ろ）を手で書き直す。印の間は 3 で書き換わるので手で直さない。
5. グラフの値が変わる場合は CSV を計算し直す。版を上げたこと（と、1 で直した原稿）を `CHANGELOG.md` の `## [Unreleased]` の Changed に書く。
6. `pnpm lint` と `pnpm test` を通して、PR を出す。

### リリースの手順

本文（`content/`）だけを直したときも、同じ手順でアプリのリリースとして配ります。

1. `pnpm test` で原稿の検査を含むテストを通す。
2. `pnpm version:set 0.0.2` で版を上げる（`package.json`・`Cargo.toml`・`Cargo.lock` をそろえる。`tauri.conf.json` は `package.json` の版を使う）。
3. `CHANGELOG.md`（[Keep a Changelog](https://keepachangelog.com/ja/1.1.0/) の形）の `## [Unreleased]` の見出しを `## [0.0.2] - 日付` に書き換え、その上に空の `## [Unreleased]` を足す。末尾のリンクも `[Unreleased]: …/compare/v0.0.2...HEAD` と `[0.0.2]: …/compare/v0.0.1...v0.0.2` に直す（`pnpm test` で確かめる）。この節が Releases の本文と、アプリの更新のダイアログの「変更点」になる。
4. `pnpm lint` と `pnpm test` を通してブランチにコミットし、PR を出してマージする（main には直接 push しない）。
5. マージした後の main にタグを付けて、タグだけを push する: `git switch main` → `git pull` → `git tag v0.0.2` → `git push origin v0.0.2`。
6. GitHub Actions（`.github/workflows/release.yml`）が確認（`.github/workflows/ci.yml`。main への push と PR でも走る）を通してから、ビルド・署名をして Releases に公開し、`latest.json` を置く。
7. Releases への公開が成功すると、同じ版の Web 版を GitHub Pages に公開する（`.github/workflows/pages.yml`）。公開し直すときは、Actions の「Pages」を版のタグを選んで手で実行する。

リリースには、GitHub の Environment `release` の Secrets に更新用の署名鍵（`TAURI_SIGNING_PRIVATE_KEY`・`TAURI_SIGNING_PRIVATE_KEY_PASSWORD`）が要ります。Environment はタグのルール `v*` に限ります。
Web 版の公開には、リポジトリの Settings → Pages の Source を「GitHub Actions」にし、Settings → Environments → github-pages の「Deployment branches and tags」に、タグのルール `v*` を足しておきます（既定は main だけなので、足さないとタグからの公開が失敗します）。
