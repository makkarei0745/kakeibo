# Phase 8 — 本番リリース準備・完成仕上げ

マスタープロンプト §13（最終的な完成条件）に沿い、運用で不足していた設定 UI とアカウント削除、公開手順を整備したフェーズです。

## 実施内容

| 領域 | 内容 |
| --- | --- |
| 支払方法管理 | `POST/PATCH/DELETE /api/v1/payment-methods`、設定 > 支払方法 |
| カード差出人 | 設定 > カード通知で `notification_sources` の編集・保存 UI |
| アカウント削除 | `DELETE /api/v1/account`（パスワードまたはメール確認）、関連データ一括削除 |
| PWA | `index.html` にホーム画面追加向けメタ（Apple） |
| ドキュメント | 本ファイル、[deploy-production.md](./deploy-production.md)、[implementation-progress.md](./implementation-progress.md) 更新 |

## 完成条件チェックリスト（§13 対応）

| 条件 | 状態 |
| --- | --- |
| iPhone から利用・ホーム画面に追加 | PWA manifest + Apple メタ（実機は開発者確認） |
| 支出・収入・固定費・ショートカット | Phase 3–4 で実装済 |
| カード通知の方式明示 | [shortcuts-apple-mail.md](./shortcuts-apple-mail.md) + 差出人 UI |
| OCR | `ReceiptScanPage`（Tesseract.js） |
| 分析・予算・貯蓄率 | Phase 5 |
| バックアップ・復元 | Phase 6（暗号化 JSON + D1 Time Travel 手順） |
| 複数ユーザー拡張性 | `user_id` 分離・Repository |
| セキュリティ監査レポート | [phase7-security-audit-report.md](./phase7-security-audit-report.md) Rev.4 |
| README で環境再構築可能 | [README.md](../README.md) + 本番デプロイ doc |
| CSV | **未実装（要件どおり）** |

## 通知設定について

プッシュ通知（Web Push）は Cloudflare 無料枠・iOS PWA 制約を踏まえ、本フェーズでは **未実装** とする。入力漏れ示唆はホームのルールコメントで代替。

## 次の運用タスク（任意）

- Cloudflare 本番デプロイ（[deploy-production.md](./deploy-production.md)）
- iPhone 実機での PWA 追加・ショートカット・カード自動化の動作確認
- `REGISTRATION_DISABLED` / `ALLOWED_ORIGINS` の本番値設定