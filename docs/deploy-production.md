# 本番デプロイ（Cloudflare）

ローカル開発（Vite プロキシ + `wrangler dev`）と本番（Pages + Worker + D1）の構成手順です。

無料の `pages.dev` 運用と、将来の有料・大人数化の段階は [operations/free-tier-now-and-scale-roadmap.md](./operations/free-tier-now-and-scale-roadmap.md) を参照。

## 前提

- Cloudflare アカウント（無料プラン想定）
- `pnpm install` 済みのリポジトリ
- 本番用の強力な `SESSION_SECRET`（16 文字以上、ランダム）

## 1. D1 データベース

```bash
cd workers/api
pnpm exec wrangler d1 create kakeibo
```

出力の `database_id` を `workers/api/wrangler.toml` の `database_id` に設定する。

本番へのマイグレーション:

```bash
pnpm exec wrangler d1 migrations apply kakeibo --remote
```

## 2. Worker（API）

`workers/api/wrangler.toml` を確認し、シークレットと変数を設定:

```bash
pnpm exec wrangler secret put SESSION_SECRET
# 任意
pnpm exec wrangler secret put WEBAUTHN_RP_ID      # 例: kakeibo.example.com
pnpm exec wrangler secret put WEBAUTHN_ORIGIN   # 例: https://kakeibo.example.com
```

`[vars]` またはダッシュボードで:

- `ALLOWED_ORIGINS` — Pages の URL（カンマ区切り）。例: `https://kakeibo.pages.dev`
- `REGISTRATION_DISABLED` — 一般公開前は `true` 推奨

デプロイ:

```bash
pnpm exec wrangler deploy
```

Cron（固定費自動計上）は `wrangler.toml` の `[triggers] crons` で有効。

## 3. Cloudflare Pages（フロント）

1. Pages プロジェクトを作成し、ビルド設定:
   - ルート: リポジトリルートまたは `apps/web` に合わせて調整
   - ビルドコマンド: `pnpm install && pnpm --filter @kakeibo/web build`
   - 出力ディレクトリ: `apps/web/dist`
2. **カスタムドメイン** または `*.pages.dev` を `ALLOWED_ORIGINS` に含める。
3. **ルーティング（無料・`pages.dev`）**: リポジトリの `functions/api/[[path]].ts` + Pages **Settings → Bindings → Service binding**
   - Variable: `KAKEIBO_API`、Service: `kakeibo-api`（[operations/free-tier-now-and-scale-roadmap.md](./operations/free-tier-now-and-scale-roadmap.md) §4）
3b. **ルーティング（カスタムドメインあり）**: Worker **Domains & Routes** で `your.domain/api/*` → `kakeibo-api`
4. `public/_headers` がビルドに含まれることを確認（セキュリティヘッダー）。

## 4. WebAuthn

本番の `WEBAUTHN_RP_ID` はホスト名（ポートなし）、`WEBAUTHN_ORIGIN` は Pages の https URL と一致させる。

## 5. 公開後の確認

- `GET https://<host>/api/health` → `{ "ok": true }`
- ブラウザで登録・ログイン（CORS / Cookie `Secure` は HTTPS 必須）
- 設定 > ショートカットでトークン発行し、README の手順どおり POST テスト
- 設定 > バックアップでエクスポート可否

## 6. バックアップ（運用）

アプリ内の暗号化 JSON に加え、D1 Time Travel は [backup-and-testing.md](./backup-and-testing.md) を参照。