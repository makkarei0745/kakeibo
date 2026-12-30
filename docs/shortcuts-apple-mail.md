# iPhone ショートカット連携

## 前提

- 本番 URL は `https://<project>.pages.dev`（独自ドメイン化後もパスは同じ）
- アプリの **設定 → ショートカット連携** でトークンを発行
- トークンは **Authorization: Bearer** ヘッダーのみ（URL に載せない）

## 支出を手動送信

1. ショートカットで「URL の内容を取得」を追加
2. URL: `https://<host>/api/v1/ingest/transaction`
3. メソッド: POST
4. ヘッダー: `Authorization` = `Bearer <トークン>`
5. 要求本文: JSON

```json
{
  "amountYen": 1500,
  "categoryName": "食費",
  "merchant": "コンビニ",
  "paymentMethodName": "三井住友カード",
  "clientRequestId": "毎回異なるUUID"
}
```

## Apple Mail でカード通知（三井住友 / JAL / PayPay）

1. **メール** アプリで通知が届くことを確認
2. **自動化** → **メールを受信したとき**
3. フィルタ: 差出人に `suica.com` 等（実際の通知アドレスに合わせる）
4. ショートカット: 「ショートカットを実行」
5. 自動化内で **ショートカット入力** の種類を **内容**（本文）に設定
6. POST `https://<host>/api/v1/ingest/card-notification`

```json
{
  "provider": "smbc",
  "senderEmail": "通知メールの差出人",
  "rawBody": "本文テキスト",
  "receivedAt": "ISO8601（任意）"
}
```

`senderEmail` はアカウント登録時に付与される既定の許可パターン（例: `*@smbc-card.com`）と照合されます。実際の差出人が異なる場合は API `PUT /api/v1/notification-sources` でパターンを更新してください。

`provider`: `smbc` | `jal` | `paypay`

### 共有シート代替

メールを開く → 共有 → 同じショートカット（本文を受け取るアクション）→ API 送信。

## セキュリティ

- トークン漏洩時は設定画面から **失効** して再発行
- 1 分あたり 60 リクエストまで（超過時 429）
- **カード通知**は `senderEmail` と許可差出人パターンの照合のみで、メール真正性までは保証しません。トークンは他人に渡さないこと。取り込みは **確認待ち** になるため、アプリで内容を確認してから確定してください
- 差出人パターンは実メールに合わせて `PUT /api/v1/notification-sources`（設定連携から将来 UI 化可）で厳しく絞ることを推奨

実際のメール差出人・件名はカード会社の通知に合わせて調整してください。パーサはメール形式変更に備えサーバー側で会社ごとに分離しています。