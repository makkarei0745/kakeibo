/** ショートカット ingest の dedup 入力（サーバー側で userId と合わせてハッシュ化） */
export function shortcutDedupPayload(userId: string, clientRequestId: string): string {
  return `shortcut:${userId}:${clientRequestId}`;
}

/** カード通知 ingest の dedup 入力 */
export function cardNotificationDedupPayload(
  provider: string,
  transactionDate: string,
  amountYen: number,
  merchant: string | null | undefined,
): string {
  return `${provider}:${transactionDate}:${amountYen}:${merchant ?? ''}`;
}