# システム構成

## 構成図

```mermaid
flowchart TB
  subgraph client [クライアント]
    PWA["PWA (React + Vite)"]
    SC["iPhone Shortcuts"]
  end

  subgraph cf [Cloudflare]
    Pages["Pages (静的配信)"]
    Worker["Workers (API + Cron)"]
    D1[("D1 SQLite")]
  end

  PWA -->|HTTPS /api| Worker
  SC -->|HTTPS POST /api/ingest/*| Worker
  Pages --> PWA
  Worker --> D1
  Worker -->|scheduled| Worker
```

## リポジトリ構成（案）

```
家計簿/
├── apps/web/                 # フロント PWA
├── workers/api/              # Cloudflare Worker（Hono 想定）
├── packages/shared/          # 型・Zod スキーマ・日付/金額ユーティリティ
├── migrations/d1/            # SQL マイグレーション
├── docs/                     # 設計書
└── .github/workflows/        # CI（lint, test, deploy）
```

**選定理由**: フロントと Worker を分離しつつ、`packages/shared` で API 契約とバリデーションを共有。D1 マイグレーションを SQL で版管理。

## 技術スタック（マスタープロンプト準拠）

| 層 | 技術 |
| --- | --- |
| UI | React 19.x, TypeScript, Vite, Tailwind CSS 4.x, Lucide, Recharts |
| API | Cloudflare Workers, Hono（軽量ルーティング）, Zod |
| DB | D1 + Repository インターフェース |
| 認証 | 要確認（§06 案） |
| PWA | vite-plugin-pwa, manifest, service worker（オフラインは Phase 2 以降で段階的） |
| テスト | Vitest（unit）, Miniflare/wrangler（Worker）, Playwright（E2E） |

Cloudflare 無料枠の要点（2026 時点公式ドキュメントベース）:

- Workers Free: 10 万 req/日、Cron **アカウントあたり 5 本**、Cron の CPU 10ms/回（I/O 待ちは別）
- D1 Free: 読 500万行/日、書 10万行/日、ストレージ合計 5GB、DB あたり最大 500MB、Worker 1 回あたりクエリ 50 回まで

個人利用＋インデックス設計で十分見込めるが、分析画面の全表スキャンは避ける。

## 固定費の自動計上（二重対策）

要件: アプリ起動時のみに依存しない。

| 手段 | 役割 |
| --- | --- |
| **Cron Trigger**（例: 毎日 15:05 UTC ≒ JST 0:05） | 全ユーザーの「本日計上対象」をバッチ処理 |
| **アプリ起動時 / API 呼び出し時** | ログインユーザー分の遅延計上（Cron 取りこぼし・タイムゾーン境界の補完） |

計上キー: `(user_id, recurring_expense_id, accrual_month)` で UNIQUE（§04）。

## カード通知の処理フロー（案）

```mermaid
sequenceDiagram
  participant Mail as メール/ショートカット
  participant SC as Shortcuts
  participant API as Worker
  participant DB as D1

  alt メール自動化が使える場合
    Mail->>SC: 本文 (Content)
    SC->>API: POST /api/ingest/card-notification
  else 共有シート経由
    Mail->>SC: 共有
    SC->>API: 同上
  end
  API->>API: 送信元+パーサ選択
  API->>DB: 仮登録 + dedup_key
```

パーサは `packages/shared/parsers/smbc.ts` 等で分離。本文は DB に**最小限**（ハッシュ・抽出結果）のみ保存する方針を §06 で詳述。

## デプロイ

- **Pages**: `apps/web` ビルド成果物
- **Worker**: 同一ゾーンで `/api/*` を Worker にルート（Pages Functions または Worker + assets バインディング）
- 環境: `production` / `preview`（PR）/ `local`（wrangler dev + vite proxy）

本番 URL・カスタムドメインは未確定（要確認）。