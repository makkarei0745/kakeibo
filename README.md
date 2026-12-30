# 家計簿 PWA

iPhone 向けの家計簿 PWA（React + Cloudflare Workers + D1）。設計は [docs/phase1/](./docs/phase1/) を参照。

## 必要条件

- Node.js 20+
- pnpm 12+（リポジトリは `pnpm@12.29.0` に固定）
- [Wrangler](https://developers.cloudflare.com/workers/wrangler/)（`pnpm` 依存に含まれる）

### `pnpm: command not found` のとき

どれか一方で pnpm を使えるようにしてください。

```bash
# 推奨: Homebrew
brew install pnpm

# または Node の Corepack（入っている場合）
sudo corepack enable
corepack prepare pnpm@12.29.0 --activate

# グローバル導入なしでそのまま実行する場合（コマンドの先頭が毎回 npx になる）
npx pnpm@12.29.0 install
npx pnpm@12.29.0 dev:web
```

## ローカル開発

```bash
pnpm install
cp workers/api/.dev.vars.example workers/api/.dev.vars
# SESSION_SECRET を編集（セッション Cookie の HMAC 鍵。16 文字以上）
# 本番では ALLOWED_ORIGINS に Pages の URL をカンマ区切りで指定

# D1 マイグレーション（初回・**新規登録前に必須**）
pnpm --filter @kakeibo/api exec wrangler d1 migrations apply kakeibo --local

# API（8787）と Web（5173）を別ターミナルで
pnpm dev:api
pnpm dev:web
```

ブラウザで http://localhost:5173 を開き、新規登録から利用できます。`/api` は Vite が Worker にプロキシします。

## パスキー（ローカル）

`workers/api/.dev.vars` の `WEBAUTHN_RP_ID` / `WEBAUTHN_ORIGIN` を Vite のオリジンに合わせてください。登録後、設定画面からパスキーを追加できます。

## スクリプト

| コマンド | 内容 |
| --- | --- |
| `pnpm dev:web` | フロント開発サーバー |
| `pnpm dev:api` | Worker + ローカル D1 |
| `pnpm test` | 各パッケージの Vitest |
| `pnpm test:e2e` | Playwright（API + Web を自動起動） |
| `pnpm build` | 本番ビルド |

## デプロイ

詳細は **[docs/deploy-production.md](./docs/deploy-production.md)**（D1 マイグレーション、Worker シークレット、Pages ルーティング、WebAuthn）。

1. Cloudflare で D1 を作成し `workers/api/wrangler.toml` の `database_id` を設定
2. `wrangler secret put SESSION_SECRET`（本番）
3. Pages に `apps/web` をデプロイし、`/api/*` を Worker にルーティング
4. 本番 URL は `https://<project>.pages.dev` を推奨（無料 HTTPS）

## ショートカット・Apple Mail

[docs/shortcuts-apple-mail.md](./docs/shortcuts-apple-mail.md) を参照。

登録用トークンは秘密情報です。カード通知取り込み後は **確認待ち** の取引をアプリ上で必ず確認してください（差出人は API クライアント申告のため、トークン漏洩時は偽の通知が理論上可能です）。

CSV インポート・エクスポートは実装しません。バックアップは [docs/backup-and-testing.md](./docs/backup-and-testing.md) を参照（設定 > バックアップ）。