# pdfme v5lock セキュリティレビューと依存更新計画

2026年12月7日（JST）｜対象ブランチ `nasu/v5.5`｜公開タグ `5.5.11-v5lock.18`｜配布コミット `07d6a2601d50`。調査終了時のブランチ先頭 `f1188eab56ce` との差分は開発ガイドのみ。

**次の v5lock リリースには、フォーク本体の URL 検証修正、Zod 4.6.7、DOMPurify 3.5.1 をまとめる。** URL 検証には上流の修正漏れがあり、残り2つはルートの本番依存監査で検出した。公開済み UI の中にも旧 DOMPurify が入っているため、完了条件は7パッケージの再配布と利用アプリへの取り込みまでとする。外部入力からサーバーのフォント URL を指定できる運用では、修正版の配布を待たず、取得先をアプリ管理下に限定する。[上流の URL 検証修正](https://github.com/pdfme/pdfme/commit/d03d0bc4994ce6921e152879793c5ff52c5600a6)・[Zod の勧告](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)・[DOMPurify のリリース](https://github.com/cure53/DOMPurify/releases/tag/3.5.1)

**作業ツリーへの適用状況**　下表の項目2・3を適用した。監査件数と依存ライブラリ台帳の版は、比較の基準となる公開版 `.18` の値である。更新後の結果は「リリースと利用アプリでの完了条件」に記載した。

## 更新の優先順位

P1 は次の配布・公開まで、P2 は次の保守サイクル、P3 は互換性を確認して計画更新するもの。順序は、外部入力が実際の処理に届くか、成果物や認証情報にアクセスできるか、利用側で修正できるかを基準にした。

| 順位 | 更新対象と現在版 | 推奨する対応 | この順にする理由 |
|---|---|---|---|
| 1 · P1 | フォークの `@pdfme/common`、同梱7パッケージ `.18` | 上流 6.2.6 の URL 検証とその回帰テストを v5 にバックポート | 既知の修正漏れ。ブラウザの外部テンプレートと、フォント URL を外部から受け取る Node アプリが対象 |
| 2 · P1 | `common → zod` 4.3.6 | **4.6.7**（修正下限 4.6.6）。外部から受けるサイズと配列件数も検証前に制限 | テンプレートと入力配列を生成処理の入口で検証する。巨大な不正入力はプロセスのメモリを消費し得る |
| 3 · P1 | `schemas / ui → dompurify` 3.4.12 | **3.5.1**。SVG とアイコンの表示を確認し、UI の ESM・UMD を再生成 | 外部 SVG を DOM に挿入する境界。公開 UI の両形式に旧版が実在する。7件の勧告には利用オプションによる適用条件がある |
| 4 · P1 | Node.js 22.17.0、配布ジョブ | 22 系のセキュリティ版 **22.23.5 以上**にそろえ、ビルドと Release 書き込みの権限を分離 | CI の Node は正確な旧版に固定されている。下流の Node サービスは実際のランタイムも確認する。12月9日前後に予定された次のセキュリティリリースも公表後に再確認する |
| 5 · 公開デモの Router は P1、インストール・開発用は P2 | Playground の React Router 6.30.1、canvas 2.11.2、Vite 4.5.14 | Router **7.18.7**、不要なら直接の canvas を削除、Vite は対応 React プラグインと更新。実帳票を扱うなら同一画面の外部広告スクリプトを先に外す | Router は閲覧者のブラウザに入る。tar はネイティブ依存のインストール経路、Vite は開発サーバーでの露出が中心。公開形態で対応順が変わる |
| 6 · P2 | root のビルド・テスト、website の Docusaurus 3.9.2 と推移依存 | 下表の親依存から更新し、ロックの各コピーと残件を確認。外部に開発サーバーを公開している場合は P1 | 全依存監査の Critical の多くがここに集中する。PR の入力をビルドするジョブと、生成済み静的サイトでは影響を受ける人が異なる |
| 7 · P3 | PDF.js 4.10.38、React 16.14.0、ネイティブ Canvas、内製 pdf-lib | PDF.js 6 系・React の世代更新を個別に検証。旧 iPad、PDF Worker、画像・日本語フォントの回帰を通す | 現行 PDF.js は後述の2勧告の対象範囲外。UI に組み込まれる大幅更新は、今回の小さい修正と別に判断できる |

Node の修正には HTTP/TLS サーバーの動作条件に依存するものがある。静的 UI を閲覧するだけの端末に同じ影響は生じない。[Node 22.23.5](https://nodejs.org/en/blog/release/v22.23.5)・[12月のリリース予告](https://nodejs.org/en/blog/vulnerability/december-2026-security-releases)・[CI の固定版](.github/workflows/publish.yml#L24)

## 確認範囲と監査件数

ルートと7つのワークスペース、独立した Playground と website の計10 manifest を読み、**直接宣言109種類**（外部102、フォーク内7）を3つの lockfile v3 に突合した。各ロックに対して npm 11.19.1 の `npm audit --package-lock-only` を全依存と `--omit=dev` の両方で実行した。API 応答の `metadata.vulnerabilities` を掲載する。数字は推移依存経由で影響を受ける親を含むパッケージ名の件数で、個別の CVE 数や本番で成立する攻撃数とは異なる。[ルート](package-lock.json)・[Playground](playground/package-lock.json)・[website](website/package-lock.json)・[npm audit の仕様](https://docs.npmjs.com/cli/v11/commands/npm-audit/)

| ロック | 対象 | Critical | High | Moderate | Low | 計 |
|---|---|---:|---:|---:|---:|---:|
| root + 7 workspaces | 全依存 | 3 | 25 | 34 | 2 | 64 |
| 同上 | dev 除外 | 0 | 2 | 0 | 0 | 2 |
| playground | 全依存 | 3 | 31 | 30 | 3 | 67 |
| 同上 | dev 除外 | 1 | 8 | 5 | 1 | 15 |
| website | 全依存 | 20 | 25 | 15 | 2 | 62 |
| 同上 | dev 除外 | 20 | 25 | 15 | 2 | 62 |

Playground の lock ではローカル6パッケージの `dist` リンク先の依存情報が空なので、本体の監査結果を併用する。website は静的サイトジェネレーターを通常依存に持つため、`--omit=dev` でもビルド時の検出が残る。複数ロックに同じアドバイザリが出るため横断合計は用いない。[ローカルリンク](playground/package-lock.json#L53)・[website のビルド方法](website/package.json)

**公開物も確認した。** GitHub Release の7個の tarball は、すべて同 Release の SHA-256 と一致した。各 `package.json` は対象コミットと一致し、同梱された `src` の270ファイルもチェックアウトとバイト一致した。UI の ESM と UMD の両方に DOMPurify **3.4.12** と PDF.js **4.10.38** を確認した。ESM の `package/dist/index.es.js` では、それぞれ47821行目と23445行目で版を確認できる。Worker 本体は7つの tarball に含まれず、利用アプリが配信する。[確認した Release](https://github.com/nasuadachi/pdfme-v5lock/releases/tag/5.5.11-v5lock.18)・[UI のビルド定義](packages/ui/vite.config.mts#L24)・[Worker の参照先](packages/converter/src/index.browser.ts#L9)

## 配布コードで確認した問題

### 1. 外部 URL の検証に上流の追加修正が必要

上流の GHSA-2rg9-wxfw-wrr7 は、URL の正規化後に内部アドレスの一部を遮断できない問題を修正している。公表範囲は `@pdfme/common >=5.5.10, <6.2.6`。フォークは独自のプレリリース版だが、該当ヘルパーは実際に修正前の実装と一致する。今回の root の npm 監査ではこの項目は出なかった。[上流アドバイザリ](https://github.com/pdfme/pdfme/security/advisories/GHSA-2rg9-wxfw-wrr7)・[フォークの判定](packages/common/src/helper.ts#L130)

- **ブラウザ**では `getB64BasePdf` が外部 URL を取得する。テンプレートを第三者から取り込むと、閲覧者の端末から意図しない宛先へリクエストが発生し得る。応答の読み取りにはブラウザ側の制約もかかる。[取得条件](packages/common/src/helper.ts#L184)
- **Node**では同関数の URL 取得分岐に入らない。一方、文字列の `options.font.*.data` はテキスト処理から同じ検査を通って取得される。利用者がフォント URL を指定でき、処理サーバーが内部ネットワークに到達できる構成で優先度が高い。アプリ管理のローカルフォントやバイト列に限定している場合、この経路からの外部指定は生じない。[フォント計測](packages/schemas/src/text/helper.ts#L124)・[PDF 埋め込み](packages/schemas/src/text/pdfRender.ts#L44)
- **対処**は上流の検証とテストのバックポート。任意のリモートフォントを製品仕様として残す場合は、承認済み配信元、リダイレクトごとの検査または禁止、接続先ネットワークの制限、バイト数と時間の上限を取得側にも設ける。上流パッチが修正するのは URL 文字列の判定である。[上流の修正差分](https://github.com/pdfme/pdfme/commit/d03d0bc4994ce6921e152879793c5ff52c5600a6)

上流リポジトリの公開勧告7件を照合した。先行6件については、PDF 展開上限、式の許可検査、select・複数変数テキスト・SVG の UI 側処理、最初の URL 検査の対策コードを確認した。URL の追加修正1件がこのフォークに残っている。[上流の公開勧告](https://github.com/pdfme/pdfme/security/advisories)・[式の検査](packages/common/src/expression.ts#L71)・[select の処理](packages/schemas/src/select/index.ts#L162)・[複数変数テキスト](packages/schemas/src/multiVariableText/propPanel.ts#L80)

### 2. 外部テンプレート・PDF・入力の処理量に上限が必要

| 入力と成立条件 | 静的に確認した挙動 | 対策と確認箇所 |
|---|---|---|
| 不特定ユーザーのテンプレート・入力を `generate` 等へ渡す | Zod 4.3.6 が入れ子の配列を検証する。異常な要素数に対して検証エラーを蓄積する既知のメモリ枯渇問題の対象版 | Zod 4.6.7 に更新。リクエスト長、入力レコード数、ページとフィールド数を検証前に制限する。[公開勧告](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)・[スキーマ](packages/common/src/schema.ts#L139)・[生成入口](packages/generator/src/generate.ts#L21) |
| 白紙ベースのテンプレートで寸法、余白、座標を外部指定できる | 描画可能な高さからページ番号を計算し、その番号まで空ページを確保する。数値型は検査しているが、正の有効高さや生成ページ数の上限がない。生成サーバーや Preview の応答が止まるおそれ | 寸法と余白の整合、ページ番号が有限か、帳票単位のページ上限内かを確保前に検査する。[用紙定義](packages/common/src/schema.ts#L127)・[ページ確保](packages/common/src/dynamicTemplate.ts#L86)・[生成側](packages/generator/src/generate.ts#L57) |
| 外部 PDF の画像変換・プレビュー、画像プラグインを有効にした PNG の埋め込み | PDF の変換は指定範囲の全ページを描画し、出力バッファを保持する。ページごとの canvas 解放、pdf-lib の展開ストリームごとの 100 MiB 制限はある。文書全体の画素・出力量の予算は別途必要 | 入力サイズ、ページ数、倍率、単一・合計画素数を確保前に制限する。共用サーバーでは同時実行数、メモリ、実行時間を制限したワーカーで処理する。[UI の呼び出し](packages/ui/src/hooks.ts#L76)・[変換](packages/converter/src/pdf2img.ts#L28)・[ストリームの上限](packages/pdf-lib/src/core/streams/DecodeStream.ts#L22)・[PNG 展開](packages/pdf-lib/src/utils/png.ts#L55) |
| 帳票の読み取り専用フィールドに式があり、入力値を外部指定できる | 変数に入った文字列も式として再評価する。同じレコード中の他フィールドを参照した値が印字され得る。解析できた固有式は長寿命の Map に残る。式には AST の許可検査がある | 利用者入力はリテラルとして扱い、評価する式をテンプレート側に限定する。既存の式参照帳票との互換性を確認し、式長・キャッシュ件数にも上限を設ける。[文脈と再評価](packages/common/src/expression.ts#L426)・[キャッシュ登録](packages/common/src/expression.ts#L409)・[印字経路](packages/generator/src/generate.ts#L147) |

後半3項目はコードレビューで見つけた適用条件付きの所見。外部ユーザーが入力する共有サービスでは P1 とし、管理者が作成した固定帳票のみを使うアプリでは、実際に利用者が指定できる項目に絞って対応する。

### 3. SVG サニタイズと PDF エンジン

DOMPurify の7件には、`IN_PLACE` と hook、XHTML パーサー、`SAFE_FOR_TEMPLATES` などの条件がある。フォークの2つの呼び出しは文字列入力と SVG プロファイルを使い、確認したコードにこれらのオプションはない。一方、SVG プラグインは外部の文字列をサニタイズ後に `innerHTML` へ渡すため、防御を担当する依存として早期更新する。アイコン側はプロファイルと個別許可リストを併記しているので、意図した要素・属性だけが残ることをテストする。[SVG の挿入](packages/schemas/src/graphics/svg.ts#L90)・[サニタイザー](packages/schemas/src/sanitize.ts#L4)・[アイコン](packages/ui/src/components/Designer/PluginIcon.tsx#L22)・[該当勧告の例](https://github.com/advisories/GHSA-hrxw-jjj6-2g2j)

PDF.js はブラウザ・Node ともに `isEvalSupported: false`。4.10.38 は CVE-2024-4367 の修正版 4.2.67 より新しく、GHSA-hq66-cqwq-w95j の対象範囲（5.6.83 以上、6.2.108 未満）より前にある。移行候補 6.5.438 は Worker と本体を同版にそろえ、旧 iPad/Safari とネイティブ Canvas を検証する。Worker の古いキャッシュやホスティングの SPA 書き換えも実際の配信 URL で確認する。[PDF.js の旧版の勧告](https://github.com/advisories/GHSA-wgrm-67xf-hhpq)・[5/6 系の勧告](https://github.com/advisories/GHSA-hq66-cqwq-w95j)・[6.5.438 の依存要件](https://registry.npmjs.org/pdfjs-dist/6.5.438)・[ブラウザ](packages/converter/src/index.browser.ts#L9)・[Node](packages/converter/src/index.node.ts#L20)

フォークの `packages/pdf-lib` は Hopding/pdf-lib を基に SVG 処理などを取り込んだソースで、Mozilla のストリーム処理の移植も含む。PDF.js や npm の `pdf-lib` のバージョンを変えても、このコードは更新されない。圧縮処理も直接の pako 2.1.0 のほか、標準フォントと PNG 経由で 1.0.11、fontkit → unicode-trie 経由で 0.2.9 が残る。上流差分は個別に確認し、PNG・日本語フォント・SVG の出力で回帰を判定する。[フォーク履歴](packages/pdf-lib/README.md)・[移植箇所](packages/pdf-lib/src/core/streams/DecodeStream.ts#L7)・[解決された依存ツリー](package-lock.json)

## 開発・デモ・ドキュメントで優先する依存経路

| 対象 | ロックで確認した経路 | 更新案と到達条件 |
|---|---|---|
| Playground のルーティング | react-router-dom 6.30.1 → react-router 6.30.1 / @remix-run/router 1.23.0 | 7.18.7 を候補に画面遷移と直リンクをテストする。6.30.6 でも経路照合の ReDoS（修正下限 7.18.3）が残る。BrowserRouter はブラウザの URL を扱う。SSR の勧告はこのクライアント構成で条件が異なる。[経路照合の勧告](https://github.com/advisories/GHSA-x8j4-g9rr-8j87)・[エントリーポイント](playground/src/index.tsx#L19) |
| Playground の画像生成・インストール | canvas 2.11.2 → @mapbox/node-pre-gyp 1.0.11 → tar 6.2.1 | tar に Critical を含む。サムネイルの呼び出し先は converter で、その Node 実装は @napi-rs/canvas を使う。まず Playground の直接依存 canvas を外してクリーンインストール・サムネイル・署名欄・E2E を検証。必要なら Jest/JSDOM の canvas 2 系 optional peer もそろえ、canvas 3.2.3 の経路に移す。[tar の勧告](https://github.com/advisories/GHSA-23hp-3jrh-7fpw)・[ネイティブ Canvas の入口](packages/converter/src/index.node.ts#L1) |
| UI・Playground の Vite / esbuild / PostCSS | root は Vite 7.3.3、esbuild 0.27.4、PostCSS 8.5.15。Playground は Vite 4.5.14、esbuild 0.19.12 / 0.18.20、PostCSS 8.5.6 | 短期候補は Vite 7.3.8 と @vitejs/plugin-react 5.1.4。8.4.1 へ移行する場合は同プラグイン 6.3.1 と検証する。esbuild の直接依存は 0.28.2、PostCSS は 8.5.34 を候補に、Vite 配下のコピーも再確認。開発サーバー、Windows、未信頼 CSS など勧告別の前提がある。[Vite の保守系列](https://vite.dev/releases)・[esbuild の開発サーバー](https://github.com/advisories/GHSA-67mh-4wv8-2f99)・[PostCSS](https://github.com/advisories/GHSA-fxqj-rqcc-2cmp) |
| root の Critical 3件 | ts-jest → handlebars 4.7.9、npm-run-all2 → shell-quote 1.8.3、eslint 等 → cross-spawn 7.0.6 | handlebars 4.7.10、shell-quote 1.12.0、cross-spawn は修正済み 7 系（7.1.1 以上）へ。lock の再解決後に全経路を確認する。テンプレートコンパイル、シェル引数、Windows のプロセス起動などが個別の成立条件。Jest 29 から25への監査ツールの提案は採用しない。[Handlebars](https://github.com/advisories/GHSA-8r5x-fm3f-whwj)・[shell-quote](https://github.com/advisories/GHSA-w7jw-789q-3m8p)・[cross-spawn](https://github.com/advisories/GHSA-w3gc-668g-rf8f) |
| ブラウザ試験 | root の webdriverio 9.27.1 → webdriver / cheerio → undici 6.25.0 / 7.25.0。Playground の puppeteer 24.10.2 → @puppeteer/browsers → proxy-agent 系 → basic-ftp 5.0.5 | ドライバ取得やプロキシ通信を行う CI の依存。親を対応版に更新し、undici の両系列、basic-ftp、extract-zip、ws を再監査する。WebdriverIO 10.2.0 への移行は Node 22.23.4 以上の22系を要求するので Node 更新を先に行う。[WebdriverIO の要件](https://registry.npmjs.org/webdriverio/10.2.0)・[basic-ftp の勧告](https://github.com/advisories/GHSA-5rq4-664w-9x2c) |
| website の静的生成 | @docusaurus/core 3.9.2 → tinypool 1.1.1。preset や複数プラグインに Critical 判定が伝播 | Docusaurus 関連は 3.10.2 にそろえる候補。ただし同版の core も tinypool ^1.0.2 を要求し、修正下限 2.1.2 に届かない。現構成では該当する実験的 SSG ワーカー設定は無効。ビルド入力を限定し、上流の対応版を追う。先行 override が必要な場合は core の配下だけで 2.2.0 を検証し、ワーカー有効・無効の日英ビルドを通す。[core の依存宣言](https://registry.npmjs.org/@docusaurus/core/3.10.2)・[SSG 実装](https://unpkg.com/@docusaurus/core@3.9.2/lib/ssg/ssgExecutor.js)・[Tinypool](https://github.com/advisories/GHSA-85c8-ppgw-ccpr) |
| website の開発サーバー | core → webpack-dev-server 5.2.2 → express → proxy-addr 2.0.7、および sockjs → websocket-driver 0.7.4、selfsigned → node-forge 1.3.1 | 開発サーバーは外部公開を避ける。上位の対応版とロックを更新し、proxy-addr 2.0.8、websocket-driver 0.8.3 など修正済みの組み合わせに到達したか確認する。静的 HTML 配信の訪問者がこのサーバーを動かす構成ではない。[proxy-addr](https://github.com/advisories/GHSA-jqcg-44mw-7w3h)・[websocket-driver](https://github.com/advisories/GHSA-xv26-6w52-cph6) |

ロックには載っていても、利用するパッケージ自身の manifest に直接宣言されていない読み込みもある。UI のドラッグ操作は @dnd-kit/utilities 3.2.2、Playground のサムネイル生成は p-limit 3.1.0、ルートの画像比較は pixelmatch 5.3.0 を使う。親依存の更新・削除で解決先が変わるため、P2 の整理時に実際に使うパッケージ側へ用途に合わせて宣言し、クリーン環境で確認する。[UI の import](packages/ui/src/components/Designer/LeftSidebar.tsx#L5)・[サムネイル](playground/scripts/generate-templates-thumbnail.mjs#L5)・[画像比較](scripts/compare-v6-image-reference.mjs#L5)

## 配布手順・ブラウザ画面の所見

- **P1 · Release の書き込み権限。** フォークでは npm publish をスキップするが、配布ジョブは npm@latest の取得、依存のインストール、ビルド、テストから Release アップロードまで `contents: write` と `id-token: write` を持つ。既存アセットは `--clobber` で置換でき、確認した .18 の Release は immutable 無効。ビルド・試験は読み取り権限で行い、その成果物を別ジョブでアップロードする。フォークで不要な OIDC を外し、npm と Actions のリビジョンを固定し、新しい修正は新タグで配布する。同じ Release にあるチェックサムは転送内容の一致を検証できるが、同一権限での同時置換には別の保護が必要。[配布ジョブ](.github/workflows/publish.yml#L14)・[アップロード](.github/workflows/publish.yml#L81)・[GitHub の immutable releases](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases)
- **P1 · 保守ブランチへの検知とテスト。** GitHub API で確認した既定ブランチは `main`、`nasu/v5.5` の `protected` は false、自動セキュリティ更新は無効。月次 Dependabot に保守ブランチの `target-branch` 指定がない。保守ブランチの3ロックを CI で監査し、上流 pdfme の勧告と Action の更新も追う。配布ジョブは Playground 試験の成功に依存しておらず、そのサムネイル生成も旧 converter CJS 内部パスを参照している。新しい公開エントリーポイントに合わせ、テストが通った成果物を配布する。[既定ブランチの監視設定](https://github.com/nasuadachi/pdfme-v5lock/blob/7fc487f14c91b290df0ed46995304f73f93f61a1/.github/dependabot.yml)・[配布と試験](.github/workflows/publish.yml#L98)・[旧パス](playground/scripts/generate-templates-thumbnail.mjs#L7)・[converter の exports](packages/converter/package.json#L28)・[GitHub のブランチ設定](https://docs.github.com/en/code-security/tutorials/secure-your-dependencies/customizing-dependabot-prs)
- **P2 · コメント起動の CI。** Claude ワークフローは `anthropics/claude-code-action@beta` を参照し、OAuth secret を指定して OIDC 発行権限を持つ。調査時点でこのフォークのリポジトリには当該 secret は未設定。確認時の beta タグは v0.0.63 相当で、公開勧告の修正版は v1.0.74。設定する場合は修正を含む安定版のフルコミット SHA に固定し、必要なイベントと権限に絞る。設定・参照を確認したもので、資格情報の漏洩を示す証跡は得ていない。[該当ジョブ](.github/workflows/claude.yml#L32)・[タグの比較](https://github.com/anthropics/claude-code-action/compare/v1.0.74...beta)・[ベンダー勧告](https://github.com/anthropics/claude-code-action/security/advisories/GHSA-8q5r-mmjf-575q)
- **実帳票を扱う Playground は P1。** 広告の外部 JavaScript が全画面の同一オリジン権限で実行される。Designer はベース PDF を含み得るテンプレートを、Form は保存操作した入力を localStorage に置く。スクリプトの配信元が変われば保存内容にアクセスし得る。実データを扱う画面から外すか別オリジンに隔離し、保存期限と削除手段を用意する。確認したのはアクセス可能な構成までで、外部へのデータ送信は未確認。フォークの GitHub Pages は無効で、他のデプロイ先は調査範囲外。[外部スクリプト](playground/index.html#L14)・[テンプレート保存](playground/src/routes/Designer.tsx#L111)・[入力保存](playground/src/routes/FormAndViewer.tsx#L110)
- **P3 · website と Playground のフレーム間通信。** website が `message` の送信元 origin・window を検証せずサイト内遷移を受け付け、Playground の送信先は `*`。受信元を対象 iframe と期待する origin に限定し、送信先も限定する。テンプレート ID と画面種別を検証して URLSearchParams で組み立てる。確認できた影響は画面遷移の操作まで。[受信箇所](website/src/pages/templates.tsx#L13)・[送信箇所](playground/src/routes/Templates.tsx#L170)

## 修正の検証と完了条件

**先頭の依存2件は隔離したコピーで更新結果を確認した。** ルートと7 workspace の manifest・lock をコピーし、Node 22.17.0 / npm 10.9.2 で、common の Zod を `^4.6.7`、schemas / ui の DOMPurify を `^3.5.1` に変更した。`npm install --package-lock-only --ignore-scripts --no-audit --no-fund` 後、ロックのパッケージエントリ数は1,227のまま。追加・削除はなく、解決版が変わったのはこの2ライブラリだけだった。同じ npm で対照と更新後に監査した結果は次のとおり。

| 隔離コピーの root・全 workspace、dev 除外 | Critical | High | Moderate / Low | npm 終了コード |
|---|---:|---:|---:|---:|
| 公開タグのまま | 0 | 2 | 0 | 1 |
| Zod・DOMPurify 更新後 | 0 | 0 | 0 | 0 |

### 更新前後で帳票の見た目は変わるか

**リポジトリ内の42帳票・全45ページで、再生成した PDF に差は出なかった。** 公開済み `.18` の生成コードを使い、Zod 4.3.6 / DOMPurify 3.4.12 と Zod 4.6.7 / DOMPurify 3.5.1 を隔離環境で切り替えた。テンプレート、入力、フォント、実行日時、その他の依存は同条件。対象は generator の19件と Playground の23件で、日本語の縦・横請求書、3ページの見積書、表、画像、SVG ロゴ、バーコードを含む。[生成テストの帳票](packages/generator/__tests__/assets/templates)・[Playground の帳票](playground/public/template-assets)

| 確認対象 | 結果 |
|---|---|
| PDF ファイルと印刷用の描画 | 42件すべてで新旧の PDF バイト列が一致。Poppler で全45ページを 144 dpi の RGB 画像に変換し、許容差ゼロで全画素一致 |
| ライブラリ標準の PDF プレビュー用レンダラー | `@pdfme/converter` の Node 版 PDF.js で同じ45ページを画像化。全 RGBA 画素が更新前・更新後・保存済みの v5.5 基準画像の3者で一致。v6 の保存画像と異なる14ページは更新前から同じ差 |
| 請求書の Form 実画面 | 新旧版で .18 の UI ソースをそれぞれビルドし、同じ請求書・入力・標準フォントで初期表示を撮影。Chrome 158、1024 × 1440、DPR 1。SVG ロゴ、明細表、テキスト、罫線を含む全1,474,560画素で差分0。各環境で2回撮影し安定していることも確認 |
| ブラウザの SVG 表示 | Chrome 158、800 × 600、DPR 1 で、既存の標準・帳票 SVG 4点とプラグインアイコン16点を各96 × 96で表示。20点すべてでスクリーンショットの差分0画素 |
| 独自 SVG で実際に変わった例 | 拡大しても線幅を保つ `vector-effect="non-scaling-stroke"` は、旧版で除去され新版で保持される。24単位の図形を96 pxで表示した例では線幅が **8 px → 2 px** に変わった。同じ属性を含む独自 SVG を標準プラグインで PDF 出力した比較では全画素が一致 |

Zod はテンプレートと入力を検証し、描画には元の値を渡す。対象42件は新旧とも受理され、白紙ベース・既存ベース PDF の判定も一致した。DOMPurify はブラウザの SVG 表示と Designer のアイコンで働く。標準 SVG プラグインの PDF 出力は元の値を `page.drawSvg` に渡すので、同じ SVG でも画面と PDF では更新の影響が異なる。利用先固有のテンプレート・カスタムプラグインや実機 Safari の描画は別途確認が必要。[入力検証](packages/common/src/helper.ts#L287)・[SVG のブラウザ表示と PDF 出力](packages/schemas/src/graphics/svg.ts#L90)・[属性追加のリリースノート](https://github.com/cure53/DOMPurify/releases/tag/3.4.14)

**通常のテストで見逃す条件も確認した。** ルートの `npm test` には generator の PDF 画像比較があるが、別プロジェクトの Playground E2E は含まれない。その E2E は `failureThreshold: 1` と `failureThresholdType: 'percent'` の組み合わせで、同サイズなら相違画素率100%まで合格する。固定版の比較ライブラリと同じ設定で、黒一色と白一色の32 × 32画像が合格することを確認した。また `compare:images:v6-reference` は保存済みの基準画像同士の比較で、今回の2版で PDF を再生成する処理は行わない。運用時は利用先の代表帳票を実際に再生成し、意図した差だけをレビューして基準画像を更新する。[Playground の閾値](playground/e2e/index.test.ts#L40)・[generator 側の別設定](packages/generator/__tests__/integration-playground.test.ts#L128)・[v6 参照比較](scripts/compare-v6-image-reference.mjs)

### Zod 更新時にプラグイン定義へ `.optional()` を加えた理由

**Zod 4.3.6 で通っていた入力を、更新後も同じように検証するため。** カスタムプラグインの `ui` と `pdf` は `z.any()`、`propPanel.schema` は `z.unknown()` で定義していた。他の必須項目を満たし、この3項目だけを省略した同じ入力で次の差を確認した。[プラグインの検証スキーマ](packages/common/src/schema.ts#L161)

| Zod | 3項目の定義 | 入力検証の結果 |
|---|---|---|
| 4.3.6（更新前） | 元の定義 | 通過 |
| 4.6.7 | 元の定義 | 3項目すべてで欠落エラー |
| 4.6.7（今回の変更後） | それぞれに `.optional()` を追加 | 通過 |

`.optional()` はキーの省略と値 `undefined` を入力検証で許容する。既存テストでは、Zod だけを更新すると不正なプラグインに対するエラーにこの3項目が加わり、期待値と一致しなくなった。このテストが確認するのは入力エラーの内容である。[既存テスト](packages/common/__tests__/helper.test.ts#L187)

TypeScript の公開型では3項目とも必須であり、新規プラグインはその型に従って定義する。例えば、`pdf` を省略した定義が最初の入力検証を通っても、帳票がそのプラグインを使って PDF を生成する時点で描画関数が必要になり、エラーになる。[Plugin 型](packages/common/src/types.ts#L152)・[PropPanel 型](packages/common/src/types.ts#L132)・[PDF 生成時の確認](packages/generator/src/helper.ts#L106)

### リリースと利用アプリでの完了条件

**項目2・3を作業ツリーに適用した。** common は Zod 4.6.7、schemas と UI は DOMPurify 3.5.1 を使用する。ルートと7ワークスペースの本番依存を再監査し、検出は全深刻度で0件だった。

Node 22.17.0 で `npm run build` と `npm test` が成功し、7ワークスペースで1,217テストが通った。最終ビルドで生成した42帳票・45ページは公開版 `.18` の PDF とバイト単位で一致し、Poppler の 144 dpi 比較でも画素差分は0だった。公開版と最終ビルドの請求書 Form を Chrome で撮影した結果も、全1,474,560画素で一致した。一時ディレクトリに7個の tarball を作成し、UI の ESM・UMD とも DOMPurify 3.5.1 の同梱を確認した。GitHub Release と下流アプリへの配布は未実施。

1. **フォークを修正する。** URL 判定の上流回帰テストと既存の許可 URL、管理フォントを確認する。Zod 更新後は旧テンプレート、空・不正入力、DOMPurify 更新後は SVG とアイコンの許可・禁止要素を確認する。外部入力を扱う製品はページ・画素・入力件数の境界で正常に拒否できることを確認する。
2. **クリーンビルドで新しい7パッケージを作る。** `npm ci`、`npm run build`、`npm test`、`npm run pack:local` を実行する。フォーム・ビューアー・PDF 生成・日本語フォント・画像・旧 iPad の互換性を確認し、ESM と UMD の両方から旧 DOMPurify が消えていることを成果物で確認する。[ビルドスクリプト](package.json)・[フォームの結合テスト](packages/ui/__tests__/FormTextFlow.test.tsx)・[PDF 生成の結合テスト](packages/generator/__tests__/textFlow.test.ts)
3. **利用側の実効版を確認する。** v5lock は GitHub Release 配布で、内部参照には `*` と `latest` peer がある。7つの tarball を同一の新タグ・チェックサムで取り込み、利用アプリの lock と `npm ls` で上流版の混在や旧版を検査する。PDF.js を変更するリリースではアプリ配信 Worker も同版にして、実端末でプレビューを確認する。[generator の依存宣言](packages/generator/package.json#L50)・[配布ガイド](DEVELOPMENT_V5.md)
4. **運用条件を再確認する。** 利用アプリがテンプレート・PDF・フォント URL のどれを外部から受けるか、デモのデータ保持、CI の書き込み権限を確認し、P1 の該当項目を解消する。下流アプリの設定・ロック、本番への到達、実害の有無は今回のリポジトリ監査からは確定していない。

3つのロックを同条件で再監査するには、リポジトリルートで以下を実行する。既知の指摘があると npm は通常 1 を返す。詳細の `via` と `nodes` にアドバイザリと対象ロック上の位置があり、親パッケージごとの対応を追跡できる。

```sh
for dir in . playground website; do
  (cd "$dir" && npm audit --package-lock-only --ignore-scripts --json --registry=https://registry.npmjs.org)
  (cd "$dir" && npm audit --package-lock-only --ignore-scripts --omit=dev --json --registry=https://registry.npmjs.org)
done
```

追跡対象ファイルに対する代表的な秘密鍵・GitHub/npm/AWS アクセスキー形式の静的照合では一致はなかった。Git 履歴、バイナリ内部の秘密情報、運用環境の資格情報は対象外。調査はソース・設定・配布物・公開アドバイザリに基づくもので、稼働中のサービスへの侵入試験は実施していない。

## 依存ライブラリ台帳

表中の通常・開発・peer・任意は manifest の宣言区分。版の矢印は「宣言範囲 → その宣言元のロック解決版」を示す。外部102種類の公開版は調査日に npm の `latest` タグを読み取った値で、リンク先はその特定版のメタデータ。メジャー更新の採否は本文の互換性条件に従う。P2 には、親の更新と一緒にロックを見直す開発依存も含めた。

<details>
<summary>P1・P2 の外部ライブラリ（27種類）</summary>

| パッケージ | 宣言元・区分・解決版 | npm 公開版 | 優先度 |
|---|---|---|---|
| `dompurify` | schemas（通常） `^3.4.12` → `3.4.12`<br>ui（通常） `^3.4.12` → `3.4.12` | [3.5.1](https://registry.npmjs.org/dompurify/3.5.1) | P1 |
| `zod` | common（通常） `^4.3.6` → `4.3.6` | [4.6.7](https://registry.npmjs.org/zod/4.6.7) | P1 |
| `canvas` | converter（任意・開発） `^3.2.3` → `3.2.3`<br>playground（通常） `^2.11.2` → `2.11.2` | [3.2.3](https://registry.npmjs.org/canvas/3.2.3) | Playground のインストール P2 |
| `react-router-dom` | playground（通常） `^6.18.0` → `6.30.1` | [7.18.7](https://registry.npmjs.org/react-router-dom/7.18.7) | 公開デモ P1／P2 |
| `@babel/core` | root（開発） `^7.28.4` → `7.29.0` | [8.1.5](https://registry.npmjs.org/@babel/core/8.1.5) | P2 |
| `@docusaurus/core` | website（通常） `^3.9.2` → `3.9.2` | [3.10.2](https://registry.npmjs.org/@docusaurus/core/3.10.2) | P2 |
| `@docusaurus/module-type-aliases` | website（通常） `^3.9.1` → `3.9.2` | [3.10.2](https://registry.npmjs.org/@docusaurus/module-type-aliases/3.10.2) | P2 |
| `@docusaurus/plugin-client-redirects` | website（通常） `^3.9.2` → `3.9.2` | [3.10.2](https://registry.npmjs.org/@docusaurus/plugin-client-redirects/3.10.2) | P2 |
| `@docusaurus/plugin-google-gtag` | website（通常） `^3.9.1` → `3.9.2` | [3.10.2](https://registry.npmjs.org/@docusaurus/plugin-google-gtag/3.10.2) | P2 |
| `@docusaurus/preset-classic` | website（通常） `^3.9.2` → `3.9.2` | [3.10.2](https://registry.npmjs.org/@docusaurus/preset-classic/3.10.2) | P2 |
| `@sentry/vite-plugin` | playground（通常） `^3.2.2` → `3.5.0` | [11.23.0](https://registry.npmjs.org/@sentry/vite-plugin/11.23.0) | P2 |
| `@typescript-eslint/eslint-plugin` | root（開発） `^8.57.1` → `8.57.1`<br>playground（開発） `^6.0.0` → `6.21.0` | [8.74.0](https://registry.npmjs.org/@typescript-eslint/eslint-plugin/8.74.0) | P2 |
| `@typescript-eslint/parser` | root（開発） `^8.32.0` → `8.57.1`<br>playground（開発） `^6.0.0` → `6.21.0` | [8.74.0](https://registry.npmjs.org/@typescript-eslint/parser/8.74.0) | P2 |
| `@vitejs/plugin-react` | ui（開発） `^5.1.4` → `5.1.4`<br>playground（開発） `^4.0.3` → `4.6.0` | [6.3.1](https://registry.npmjs.org/@vitejs/plugin-react/6.3.1) | P2 |
| `esbuild` | ui（開発） `^0.27.4` → `0.27.4`<br>playground（通常） `^0.19.10` → `0.19.12` | [0.28.2](https://registry.npmjs.org/esbuild/0.28.2) | P2 |
| `eslint` | root（開発） `^9.39.4` → `9.39.4`<br>playground（開発） `^8.45.0` → `8.57.1` | [10.16.0](https://registry.npmjs.org/eslint/10.16.0) | P2 |
| `jest` | root（開発） `^29.7.0` → `29.7.0`<br>playground（開発） `^29.7.0` → `29.7.0` | [30.5.2](https://registry.npmjs.org/jest/30.5.2) | P2 |
| `jest-environment-jsdom` | ui（開発） `^29.7.0` → `29.7.0`<br>playground（開発） `^29.7.0` → `29.7.0` | [30.5.2](https://registry.npmjs.org/jest-environment-jsdom/30.5.2) | P2 |
| `jest-image-snapshot` | root（開発） `^6.5.2` → `6.5.2`<br>playground（開発） `^6.4.0` → `6.5.1` | [6.5.2](https://registry.npmjs.org/jest-image-snapshot/6.5.2) | P2 |
| `npm-run-all2` | root（開発） `^8.0.4` → `8.0.4` | [9.1.0](https://registry.npmjs.org/npm-run-all2/9.1.0) | P2 |
| `postcss` | ui（開発） `^8.5.8` → `8.5.15`<br>playground（開発） `^8.4.49` → `8.5.6` | [8.5.34](https://registry.npmjs.org/postcss/8.5.34) | P2 |
| `puppeteer` | playground（開発） `^24.3.0` → `24.10.2` | [26.0.0](https://registry.npmjs.org/puppeteer/26.0.0) | P2 |
| `rollup` | ui（開発） `^4.59.0` → `4.59.0` | [4.70.0](https://registry.npmjs.org/rollup/4.70.0) | P2 |
| `ts-jest` | root（開発） `^29.4.6` → `29.4.6`<br>playground（開発） `^29.2.6` → `29.4.0` | [29.4.15](https://registry.npmjs.org/ts-jest/29.4.15) | P2 |
| `vite` | ui（開発） `^7.3.1` → `7.3.3`<br>playground（開発） `^4.4.5` → `4.5.14` | [8.4.1](https://registry.npmjs.org/vite/8.4.1) | P2 |
| `vitest` | schemas（開発） `^4.1.5` → `4.1.5` | [5.1.2](https://registry.npmjs.org/vitest/5.1.2) | P2 |
| `webdriverio` | root（開発） `^9.27.1` → `9.27.1` | [10.2.0](https://registry.npmjs.org/webdriverio/10.2.0) | P2 |

</details>

<details>
<summary>P3 の外部ライブラリ（75種類）</summary>

| パッケージ | 宣言元・区分・解決版 | npm 公開版 | 優先度 |
|---|---|---|---|
| `@dnd-kit/core` | ui（通常） `^6.0.8` → `6.3.1` | [6.3.1](https://registry.npmjs.org/@dnd-kit/core/6.3.1) | P3 |
| `@dnd-kit/sortable` | ui（通常） `^10.0.0` → `10.0.0` | [10.0.0](https://registry.npmjs.org/@dnd-kit/sortable/10.0.0) | P3 |
| `@headlessui/react` | playground（通常） `^2.2.0` → `2.2.4` | [2.2.10](https://registry.npmjs.org/@headlessui/react/2.2.10) | P3 |
| `@humanwhocodes/config-array` | root（開発） `^0.13.0` → `0.13.0` | [0.13.0](https://registry.npmjs.org/@humanwhocodes/config-array/0.13.0) | P3 |
| `@napi-rs/canvas` | converter（通常） `^0.1.100` → `0.1.100` | [1.2.1](https://registry.npmjs.org/@napi-rs/canvas/1.2.1) | P3 |
| `@pdf-lib/fontkit` | pdf-lib（開発） `^1.1.0` → `1.1.1` | [1.1.1](https://registry.npmjs.org/@pdf-lib/fontkit/1.1.1) | P3 |
| `@pdf-lib/standard-fonts` | pdf-lib（通常） `^1.0.0` → `1.0.0` | [1.0.0](https://registry.npmjs.org/@pdf-lib/standard-fonts/1.0.0) | P3 |
| `@pdf-lib/upng` | pdf-lib（通常） `^1.0.1` → `1.0.1` | [1.0.1](https://registry.npmjs.org/@pdf-lib/upng/1.0.1) | P3 |
| `@puppeteer/replay` | playground（開発） `^3.1.1` → `3.1.1` | [4.0.2](https://registry.npmjs.org/@puppeteer/replay/4.0.2) | P3 |
| `@scena/react-guides` | ui（通常） `^0.28.2` → `0.28.2` | [0.28.2](https://registry.npmjs.org/@scena/react-guides/0.28.2) | P3 |
| `@sentry/react` | playground（通常） `^9.5.0` → `9.32.0` | [11.23.0](https://registry.npmjs.org/@sentry/react/11.23.0) | P3 |
| `@testing-library/jest-dom` | ui（開発） `^6.8.0` → `6.9.1` | [8.0.0](https://registry.npmjs.org/@testing-library/jest-dom/8.0.0) | P3 |
| `@testing-library/react` | ui（開発） `^12.1.2` → `12.1.5` | [16.3.3](https://registry.npmjs.org/@testing-library/react/16.3.3) | P3 |
| `@tsconfig/docusaurus` | website（開発） `^2.0.9` → `2.0.9` | [2.0.10](https://registry.npmjs.org/@tsconfig/docusaurus/2.0.10) | P3 |
| `@types/bwip-js` | schemas（開発） `^3.2.1` → `3.2.3` | [4.0.0](https://registry.npmjs.org/@types/bwip-js/4.0.0) | P3 |
| `@types/color` | pdf-lib（開発） `^4.2.0` → `4.2.0` | [4.2.1](https://registry.npmjs.org/@types/color/4.2.1) | P3 |
| `@types/dompurify` | schemas（開発） `^3.2.0` → `3.2.0`<br>ui（開発） `^3.2.0` → `3.2.0` | [3.2.0](https://registry.npmjs.org/@types/dompurify/3.2.0) | P3 |
| `@types/estree` | common（開発） `^1.0.6` → `1.0.8`<br>converter（開発） `^1.0.6` → `1.0.8`<br>manipulator（開発） `^1.0.6` → `1.0.8` | [1.0.11](https://registry.npmjs.org/@types/estree/1.0.11) | P3 |
| `@types/fontkit` | schemas（開発） `^2.0.9` → `2.0.9` | [2.0.9](https://registry.npmjs.org/@types/fontkit/2.0.9) | P3 |
| `@types/jest` | root（開発） `^29.5.14` → `29.5.14`<br>ui（開発） `^30.0.0` → `30.0.0` | [30.0.0](https://registry.npmjs.org/@types/jest/30.0.0) | P3 |
| `@types/jest-image-snapshot` | root（開発） `^6.4.1` → `6.4.1` | [6.4.2](https://registry.npmjs.org/@types/jest-image-snapshot/6.4.2) | P3 |
| `@types/node` | root（開発） `^25.3.3` → `25.5.0` | [26.6.11](https://registry.npmjs.org/@types/node/26.6.11) | P3 |
| `@types/pako` | pdf-lib（開発） `^2.0.4` → `2.0.4` | [3.0.0](https://registry.npmjs.org/@types/pako/3.0.0) | P3 |
| `@types/pngjs` | schemas（開発） `^6.0.2` → `6.0.5` | [6.0.5](https://registry.npmjs.org/@types/pngjs/6.0.5) | P3 |
| `@types/react` | ui（開発） `^17.0.52` → `17.0.89`<br>playground（開発） `^18.2.15` → `18.3.23` | [19.3.3](https://registry.npmjs.org/@types/react/19.3.3) | P3 |
| `@types/react-dom` | ui（開発） `^17.0.18` → `17.0.26`<br>playground（開発） `^18.2.7` → `18.3.7` | [19.3.0](https://registry.npmjs.org/@types/react-dom/19.3.0) | P3 |
| `@ungap/structured-clone` | ui（開発） `^1.3.0` → `1.3.0` | [1.4.0](https://registry.npmjs.org/@ungap/structured-clone/1.4.0) | P3 |
| `acorn` | common（通常） `^8.16.0` → `8.16.0` | [8.19.0](https://registry.npmjs.org/acorn/8.19.0) | P3 |
| `air-datepicker` | schemas（通常） `^3.6.0` → `3.6.0` | [3.6.0](https://registry.npmjs.org/air-datepicker/3.6.0) | P3 |
| `antd` | common（peer） `^5.11.2` → `5.28.0`<br>ui（通常） `^5.27.4` → `5.28.0` | [6.7.2](https://registry.npmjs.org/antd/6.7.2) | P3 |
| `autoprefixer` | playground（開発） `^10.4.20` → `10.4.21` | [10.7.1](https://registry.npmjs.org/autoprefixer/10.7.1) | P3 |
| `babel-loader` | root（開発） `^10.1.1` → `10.1.1` | [10.1.1](https://registry.npmjs.org/babel-loader/10.1.1) | P3 |
| `buffer` | common（通常） `^6.0.3` → `6.0.3` | [6.0.3](https://registry.npmjs.org/buffer/6.0.3) | P3 |
| `bwip-js` | schemas（通常） `^4.8.0` → `4.8.0` | [4.11.4](https://registry.npmjs.org/bwip-js/4.11.4) | P3 |
| `color` | pdf-lib（通常） `^4.2.3` → `4.2.3` | [5.0.3](https://registry.npmjs.org/color/5.0.3) | P3 |
| `csstype` | ui（開発） `^3.2.3` → `3.2.3` | [3.2.4](https://registry.npmjs.org/csstype/3.2.4) | P3 |
| `date-fns` | schemas（通常） `^4.1.0` → `4.1.0` | [4.4.0](https://registry.npmjs.org/date-fns/4.4.0) | P3 |
| `eslint-config-prettier` | root（開発） `^10.1.8` → `10.1.8` | [10.1.9](https://registry.npmjs.org/eslint-config-prettier/10.1.9) | P3 |
| `eslint-plugin-prettier` | root（開発） `^5.5.5` → `5.5.5` | [5.5.7](https://registry.npmjs.org/eslint-plugin-prettier/5.5.7) | P3 |
| `eslint-plugin-react` | ui（開発） `^7.37.5` → `7.37.5` | [7.37.5](https://registry.npmjs.org/eslint-plugin-react/7.37.5) | P3 |
| `eslint-plugin-react-hooks` | ui（開発） `^7.0.1` → `7.0.1`<br>playground（開発） `^4.6.0` → `4.6.2` | [7.1.1](https://registry.npmjs.org/eslint-plugin-react-hooks/7.1.1) | P3 |
| `eslint-plugin-react-refresh` | playground（開発） `^0.4.3` → `0.4.20` | [0.5.8](https://registry.npmjs.org/eslint-plugin-react-refresh/0.5.8) | P3 |
| `fontkit` | generator（通常） `^2.0.2` → `2.0.4`<br>schemas（通常） `^2.0.2` → `2.0.4` | [3.0.0](https://registry.npmjs.org/fontkit/3.0.0) | P3 |
| `form-render` | common（peer） `^2.2.20` → `2.5.6`<br>ui（通常） `^2.5.5` → `2.5.6` | [2.5.6](https://registry.npmjs.org/form-render/2.5.6) | P3 |
| `gh-pages` | playground（開発） `^6.0.0` → `6.3.0` | [6.3.0](https://registry.npmjs.org/gh-pages/6.3.0) | P3 |
| `globrex` | ui（通常） `^0.1.2` → `0.1.2` | [0.1.2](https://registry.npmjs.org/globrex/0.1.2) | P3 |
| `hotkeys-js` | ui（通常） `^4.0.3` → `4.0.4` | [4.1.4](https://registry.npmjs.org/hotkeys-js/4.1.4) | P3 |
| `is-path-inside` | ui（開発） `^4.0.0` → `4.0.0` | [4.0.0](https://registry.npmjs.org/is-path-inside/4.0.0) | P3 |
| `jest-canvas-mock` | ui（開発） `^2.3.1` → `2.5.2` | [2.5.8](https://registry.npmjs.org/jest-canvas-mock/2.5.8) | P3 |
| `jsqr` | schemas（開発） `^1.4.0` → `1.4.0` | [1.4.0](https://registry.npmjs.org/jsqr/1.4.0) | P3 |
| `lucide` | schemas（通常） `^0.577.0` → `0.577.0` | [1.88.0](https://registry.npmjs.org/lucide/1.88.0) | P3 |
| `lucide-react` | ui（通常） `^0.577.0` → `0.577.0`<br>playground（通常） `^0.475.0` → `0.475.0` | [1.88.0](https://registry.npmjs.org/lucide-react/1.88.0) | P3 |
| `node-html-better-parser` | pdf-lib（通常） `^1.5.8` → `1.5.8` | [1.5.9](https://registry.npmjs.org/node-html-better-parser/1.5.9) | P3 |
| `pako` | pdf-lib（通常） `^2.1.0` → `2.1.0` | [3.0.3](https://registry.npmjs.org/pako/3.0.3) | P3 |
| `pdfjs-dist` | converter（通常） `^4.10.38` → `4.10.38` | [6.5.438](https://registry.npmjs.org/pdfjs-dist/6.5.438) | P3 |
| `pngjs` | schemas（開発） `^7.0.0` → `7.0.0` | [7.0.0](https://registry.npmjs.org/pngjs/7.0.0) | P3 |
| `prettier` | root（開発） `^3.8.1` → `3.8.1` | [3.10.2](https://registry.npmjs.org/prettier/3.10.2) | P3 |
| `process` | ui（開発） `^0.11.10` → `0.11.10` | [0.11.10](https://registry.npmjs.org/process/0.11.10) | P3 |
| `react` | ui（通常） `^16.14.0` → `16.14.0`<br>playground（通常） `^18.2.0` → `18.3.1`<br>website（通常） `^19.1.1` → `19.2.4` | [19.3.1](https://registry.npmjs.org/react/19.3.1) | P3 |
| `react-dom` | ui（通常） `^16.14.0` → `16.14.0`<br>playground（通常） `^18.2.0` → `18.3.1`<br>website（通常） `^19.2.4` → `19.2.4` | [19.3.1](https://registry.npmjs.org/react-dom/19.3.1) | P3 |
| `react-github-btn` | website（通常） `^1.2.1` → `1.4.0` | [1.4.0](https://registry.npmjs.org/react-github-btn/1.4.0) | P3 |
| `react-moveable` | ui（通常） `^0.56.0` → `0.56.0` | [0.56.0](https://registry.npmjs.org/react-moveable/0.56.0) | P3 |
| `react-refresh` | ui（通常） `^0.18.0` → `0.18.0` | [0.19.0](https://registry.npmjs.org/react-refresh/0.19.0) | P3 |
| `react-selecto` | ui（通常） `^1.12.0` → `1.26.3` | [1.26.3](https://registry.npmjs.org/react-selecto/1.26.3) | P3 |
| `react-toastify` | playground（通常） `^11.0.3` → `11.0.5` | [11.2.0](https://registry.npmjs.org/react-toastify/11.2.0) | P3 |
| `rimraf` | root（開発） `^6.1.3` → `6.1.3` | [6.1.4](https://registry.npmjs.org/rimraf/6.1.4) | P3 |
| `signature_pad` | playground（通常） `^4.1.6` → `4.2.0` | [5.1.8](https://registry.npmjs.org/signature_pad/5.1.8) | P3 |
| `tailwindcss` | playground（開発） `^3.4.17` → `3.4.17` | [4.3.5](https://registry.npmjs.org/tailwindcss/4.3.5) | P3 |
| `ts-jest-resolver` | root（開発） `^2.0.1` → `2.0.1` | [2.0.1](https://registry.npmjs.org/ts-jest-resolver/2.0.1) | P3 |
| `ts-loader` | root（開発） `^9.5.4` → `9.5.4` | [9.6.2](https://registry.npmjs.org/ts-loader/9.6.2) | P3 |
| `ts-node` | playground（開発） `^10.9.1` → `10.9.2` | [10.9.2](https://registry.npmjs.org/ts-node/10.9.2) | P3 |
| `ts-prune` | root（開発） `^0.10.3` → `0.10.3` | [0.10.3](https://registry.npmjs.org/ts-prune/0.10.3) | P3 |
| `typescript` | root（開発） `^5.9.3` → `5.9.3`<br>playground（開発） `^5.0.2` → `5.8.3`<br>website（開発） `^5.9.3` → `5.9.3` | [7.0.2](https://registry.npmjs.org/typescript/7.0.2) | P3 |
| `vite-plugin-css-injected-by-js` | ui（開発） `^4.0.1` → `4.0.1` | [5.0.3](https://registry.npmjs.org/vite-plugin-css-injected-by-js/5.0.3) | P3 |
| `vite-tsconfig-paths` | ui（開発） `^6.1.1` → `6.1.1` | [6.1.1](https://registry.npmjs.org/vite-tsconfig-paths/6.1.1) | P3 |

</details>

<details>
<summary>フォーク内部の直接参照（7種類・同一版で配布）</summary>

配布タグの各パッケージはすべて `5.5.11-v5lock.18`。`distリンク` は Playground の lock に版の記録がないローカル参照を示す。

| パッケージ | 宣言元・区分・解決版 |
|---|---|
| `@pdfme/common` | converter（通常） `*` → `5.5.11-v5lock.18`<br>generator（peer） `latest` → `5.5.11-v5lock.18`<br>generator（開発） `*` → `5.5.11-v5lock.18`<br>schemas（peer） `latest` → `5.5.11-v5lock.18`<br>schemas（開発） `*` → `5.5.11-v5lock.18`<br>ui（peer） `latest` → `5.5.11-v5lock.18`<br>ui（開発） `*` → `5.5.11-v5lock.18`<br>playground（通常） `file:../packages/common/dist` → `distリンク` |
| `@pdfme/converter` | generator（開発） `*` → `5.5.11-v5lock.18`<br>manipulator（開発） `*` → `5.5.11-v5lock.18`<br>ui（通常） `*` → `5.5.11-v5lock.18`<br>playground（通常） `file:../packages/converter/dist` → `distリンク` |
| `@pdfme/generator` | converter（開発） `*` → `5.5.11-v5lock.18`<br>playground（通常） `file:../packages/generator/dist` → `distリンク` |
| `@pdfme/manipulator` | playground（通常） `file:../packages/manipulator/dist` → `distリンク` |
| `@pdfme/pdf-lib` | common（通常） `*` → `5.5.11-v5lock.18`<br>converter（通常） `*` → `5.5.11-v5lock.18`<br>generator（通常） `*` → `5.5.11-v5lock.18`<br>manipulator（通常） `*` → `5.5.11-v5lock.18`<br>schemas（通常） `*` → `5.5.11-v5lock.18` |
| `@pdfme/schemas` | generator（peer） `latest` → `5.5.11-v5lock.18`<br>generator（開発） `*` → `5.5.11-v5lock.18`<br>ui（peer） `latest` → `5.5.11-v5lock.18`<br>ui（開発） `*` → `5.5.11-v5lock.18`<br>playground（通常） `file:../packages/schemas/dist` → `distリンク` |
| `@pdfme/ui` | playground（通常） `file:../packages/ui/dist` → `distリンク` |

</details>

<details>
<summary>各ロックで High / Critical の勧告が直接付いた全パッケージ名と該当版</summary>

全依存監査の結果から、親への判定伝播を除き、各ロックの当該インストール位置に対応する High / Critical の勧告があるものを列挙する。名前のリンクは該当する最大深刻度の勧告の一例。1パッケージに複数の対象版・勧告がある場合は再監査の JSON で個別に確認できる。

**root**

- **Critical**　[cross-spawn](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) `7.0.6`、[handlebars](https://github.com/advisories/GHSA-8r5x-fm3f-whwj) `4.7.9`、[shell-quote](https://github.com/advisories/GHSA-w7jw-789q-3m8p) `1.8.3`。
- **High**　[basic-ftp](https://github.com/advisories/GHSA-c475-qrg2-pj4r) `5.3.1`、[brace-expansion](https://github.com/advisories/GHSA-3jxr-9vmj-r5cp) `1.1.14, 2.1.0, 5.0.6`、[browserslist](https://github.com/advisories/GHSA-73wf-gq98-2v4g) `4.28.2`、[deepmerge-ts](https://github.com/advisories/GHSA-ggr8-5vv4-36mx) `7.1.5`、[dompurify](https://github.com/advisories/GHSA-hrxw-jjj6-2g2j) `3.4.12`、[extract-zip](https://github.com/advisories/GHSA-7pqw-9j4j-h8q3) `2.0.1`、[fast-uri](https://github.com/advisories/GHSA-4c8g-83qw-93j6) `3.1.2`、[form-data](https://github.com/advisories/GHSA-hmw2-7cc7-3qxx) `4.0.4`、[ip-address](https://github.com/advisories/GHSA-mwp4-54f8-5fhr) `10.2.0`、[js-yaml](https://github.com/advisories/GHSA-2883-xcg3-v3hh) `3.14.2, 4.1.1`、[nanoid](https://github.com/advisories/GHSA-28wg-ghj8-5hjv) `3.3.12`、[postcss](https://github.com/advisories/GHSA-r28c-9q8g-f849) `8.5.15`、[source-map-js](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) `1.2.1`、[undici](https://github.com/advisories/GHSA-2m5v-pch6-74hx) `6.25.0, 7.25.0`、[vite](https://github.com/advisories/GHSA-587h-7wmj-h5pm) `7.3.3`、[ws](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) `8.21.0`、[zod](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) `4.3.6`。

**playground**

- **Critical**　[basic-ftp](https://github.com/advisories/GHSA-5rq4-664w-9x2c) `5.0.5`、[cross-spawn](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) `7.0.6`、[tar](https://github.com/advisories/GHSA-23hp-3jrh-7fpw) `6.2.1`。
- **High**　[@remix-run/router](https://github.com/advisories/GHSA-2w69-qvjg-hvjx) `1.23.0`、[brace-expansion](https://github.com/advisories/GHSA-3jxr-9vmj-r5cp) `1.1.12, 2.0.2`、[browserslist](https://github.com/advisories/GHSA-73wf-gq98-2v4g) `4.25.1`、[extract-zip](https://github.com/advisories/GHSA-7pqw-9j4j-h8q3) `2.0.1`、[flatted](https://github.com/advisories/GHSA-25h7-pfq9-p65f) `3.3.3`、[form-data](https://github.com/advisories/GHSA-hmw2-7cc7-3qxx) `4.0.4`、[glob](https://github.com/advisories/GHSA-5j98-mcp5-4vw2) `10.4.5`、[ip-address](https://github.com/advisories/GHSA-mwp4-54f8-5fhr) `9.0.5`、[js-yaml](https://github.com/advisories/GHSA-2883-xcg3-v3hh) `3.14.1, 4.1.0`、[lodash](https://github.com/advisories/GHSA-r5fr-rjxr-66jc) `4.17.21`、[minimatch](https://github.com/advisories/GHSA-23c5-xmqv-rm74) `3.1.2, 5.1.6, 8.0.4, 9.0.3, 9.0.5`、[nanoid](https://github.com/advisories/GHSA-28wg-ghj8-5hjv) `3.3.11`、[picomatch](https://github.com/advisories/GHSA-c2c7-rcm5-vvqj) `2.3.1`、[postcss](https://github.com/advisories/GHSA-6g55-p6wh-862q) `8.5.6`、[react-router](https://github.com/advisories/GHSA-x8j4-g9rr-8j87) `6.30.1`、[rollup](https://github.com/advisories/GHSA-mw96-cpmx-2vgc) `3.29.5`、[source-map-js](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) `1.2.1`、[vite](https://github.com/advisories/GHSA-587h-7wmj-h5pm) `4.5.14`、[ws](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) `8.18.2`、[zod](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) `3.25.67`。

**website**

- **Critical**　[cross-spawn](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) `7.0.6`、[proxy-addr](https://github.com/advisories/GHSA-jqcg-44mw-7w3h) `2.0.7`、[shell-quote](https://github.com/advisories/GHSA-w7jw-789q-3m8p) `1.8.3`、[tinypool](https://github.com/advisories/GHSA-5gmw-xhrv-c9v3) `1.1.1`、[websocket-driver](https://github.com/advisories/GHSA-v36f-rjg3-3v46) `0.7.4`。
- **High**　[@babel/plugin-transform-modules-systemjs](https://github.com/advisories/GHSA-fv7c-fp4j-7gwp) `7.27.1`、[body-parser](https://github.com/advisories/GHSA-27r3-jxmh-p828) `1.20.3`、[brace-expansion](https://github.com/advisories/GHSA-3jxr-9vmj-r5cp) `1.1.12`、[browserslist](https://github.com/advisories/GHSA-73wf-gq98-2v4g) `4.26.2`、[compression](https://github.com/advisories/GHSA-vc2v-76pw-4v95) `1.8.1`、[fast-uri](https://github.com/advisories/GHSA-4c8g-83qw-93j6) `3.0.6`、[http-proxy-middleware](https://github.com/advisories/GHSA-hvp5-3mrg-q5hg) `2.0.9`、[image-size](https://github.com/advisories/GHSA-5p2g-fcmc-qvqq) `2.0.2`、[joi](https://github.com/advisories/GHSA-4528-x5fx-h6hg) `17.13.3`、[js-yaml](https://github.com/advisories/GHSA-2883-xcg3-v3hh) `3.14.1, 4.1.0`、[launch-editor](https://github.com/advisories/GHSA-587h-7wmj-h5pm) `2.11.1`、[lodash](https://github.com/advisories/GHSA-r5fr-rjxr-66jc) `4.17.21`、[minimatch](https://github.com/advisories/GHSA-23c5-xmqv-rm74) `3.1.2`、[nanoid](https://github.com/advisories/GHSA-28wg-ghj8-5hjv) `3.3.11`、[node-forge](https://github.com/advisories/GHSA-2328-f5f3-gj25) `1.3.1`、[path-to-regexp](https://github.com/advisories/GHSA-37ch-88jc-xwx2) `0.1.12`、[picomatch](https://github.com/advisories/GHSA-c2c7-rcm5-vvqj) `2.3.1`、[postcss](https://github.com/advisories/GHSA-6g55-p6wh-862q) `8.5.6`、[serialize-javascript](https://github.com/advisories/GHSA-5c6j-r48x-rmvq) `6.0.2`、[source-map-js](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) `1.2.1`、[svgo](https://github.com/advisories/GHSA-2p49-hgcm-8545) `3.3.2`、[webpack-dev-middleware](https://github.com/advisories/GHSA-g84c-rxfj-3j2c) `7.4.5`、[ws](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) `7.5.10, 8.18.3`。

</details>
