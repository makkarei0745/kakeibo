# ステージング環境と実機確認チェックリスト

本番デプロイ前に、ステージング URL で動作を確認し、表の「実施」「結果」を記入してください。

## ステージングの用意

1. Cloudflare D1 を **本番とは別** に作成し、`workers/api/wrangler.toml` の `[env.staging]` 用 `database_id` を設定（コメント参照の上、staging セクションに `[[env.staging.d1_databases]]` を追加）。
2. `pnpm exec wrangler d1 migrations apply kakeibo --remote --env staging`
3. `pnpm exec wrangler secret put SESSION_SECRET --env staging`
4. `pnpm exec wrangler deploy --env staging`
5. Pages のプレビュー／ステージングブランチを Worker にルーティングし、`ALLOWED_ORIGINS` にその URL を含める。
6. `workers/api/.dev.vars` の `ALLOWED_ORIGINS` 手順は [deploy-production.md](./deploy-production.md) と同様。

## 実機・結合チェックリスト（エビデンス用）

| ID | 手順 | 期待結果 | 実施日 | 実施者 | 結果 |
| --- | --- | --- | --- | --- | --- |
| M1 | Safari でステージング／本番を開き「ホーム画面に追加」 | スタンドアロン、下タブ表示 | | | |
| M2 | ショートカットで支出 POST（直近値 API 例を参照） | 履歴に反映、dedup 動作 | | | |
| M3 | カード通知ショートカット or 共有 | 確認待ち取引が履歴に出る | | | |
| M4 | バックアップ export → import | 件数・金額一致 | | | |
| M5 | 固定費有効化後、同月に再度ホーム表示 | 取引は 1 件のみ増加 | | | |
| M6 | レシート OCR → 入力反映 | 店舗候補・金額が入る | | | |
| M7 | ホーム「先週のサマリ」「今週の目安」 | 数値が妥当 | | | |
| M8 | 設定 > 二重計上の防止 | カード取引の紐付け導線 | | | |

記入済みシートは [test-evidence-sheet.md](./test-evidence-sheet.md) と合わせて保管してください。