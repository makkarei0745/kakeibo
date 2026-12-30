# セキュリティ設計

## 脅威モデル（要約）

| 脅威 | 対策 |
| --- | --- |
| IDOR | 全 API で `session.userId` とリソース `user_id` 一致を強制 |
| SQL 注入 | D1 プリペアドステートメントのみ |
| XSS | React デフォルトエスケープ、危険な `dangerouslySetInnerHTML` 禁止 |
| CSRF | Cookie セッション + `SameSite=Lax` + 状態変更は POST/PATCH/DELETE のみ |
| トークン漏洩 | ハッシュ保存、HTTPS 強制、クエリ禁止、失効 UI |
| ブルートフォース | ログイン / ingest で IP+識別子レート制限 |
| カードメール偽装 | 本文だけでなく `provider` + ユーザー設定の送信元パターン + 異常金額閾値 |
| バックアップ漏洩 | R2 は非公開、ユーザー固有鍵またはパスフレーズ |

## 認証案（要選択）

| 案 | メリット | デメリット |
| --- | --- | --- |
| **A: メール + パスワード** | 実装が明確 | iPhone でパスワード入力が重い |
| **B: パスキー（WebAuthn）** | iPhone 親和性 | 実装・リカバリ設計が必要 |
| **C: A + B** | 柔軟 | 工数最大 |

**推奨**: Phase 2 は **C** を目標に、まず A で MVP、続けて B。初期単独利用なら招待制登録 OFF も可。

- パスワード: **PBKDF2-SHA256**（210k 回）— Workers 上で実装済み。将来 Argon2id へ移行を検討可。
- セッション: ランダム 32 バイト（Base64）→ **HMAC-SHA256（`SESSION_SECRET` 鍵）**で DB 保存、有効期限 30 日（ローテーション検討）

## ショートカットトークン

- 発行時: 32+ バイトランダム、UI に一度表示
- 保存: `SHA-256(token)` のみ
- スコープ: `shortcut` / `card_ingest` 分離可能
- ログ: `last_used_at` 更新（IP は GDPR 的に最小化 — 要確認）

## ヘッダー（Worker / Pages）

- `Strict-Transport-Security`
- `X-Content-Type-Options: nosniff`
- `Content-Security-Policy`（inline script は Vite ビルドに合わせて調整）
- `Referrer-Policy: strict-origin-when-cross-origin`

## 秘密情報

- `wrangler secret put` / GitHub Actions Secrets
- `.env` は gitignore、`.env.example` のみコミット

## 監査（Phase 7）

マスタープロンプト §12 の表形式レポート。**修正は承認後**に実施。

- 監査レポート: [phase7-security-audit-report.md](../phase7-security-audit-report.md)（2026-12-19 提出）
- 実装進捗・修正メモ: [implementation-progress.md](../implementation-progress.md)