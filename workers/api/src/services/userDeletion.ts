import type { D1Database } from '@cloudflare/workers-types';

/** ユーザーに紐づく全データを削除（users 行は含まない）。バックアップ import の delete と同等＋認証・ingest 系。 */
export function deleteStatementsForUser(db: D1Database, userId: string): D1PreparedStatement[] {
  return [
    db.prepare(`DELETE FROM recurring_expense_occurrences WHERE user_id = ?`).bind(userId),
    db.prepare(`DELETE FROM transactions WHERE user_id = ?`).bind(userId),
    db.prepare(`DELETE FROM budgets WHERE user_id = ?`).bind(userId),
    db.prepare(`DELETE FROM merchant_category_rules WHERE user_id = ?`).bind(userId),
    db.prepare(`DELETE FROM notification_sources WHERE user_id = ?`).bind(userId),
    db.prepare(`DELETE FROM recurring_expenses WHERE user_id = ?`).bind(userId),
    db.prepare(`DELETE FROM categories WHERE user_id = ?`).bind(userId),
    db.prepare(`DELETE FROM payment_methods WHERE user_id = ?`).bind(userId),
    db.prepare(`DELETE FROM user_settings WHERE user_id = ?`).bind(userId),
    db
      .prepare(
        `DELETE FROM ingest_rate_buckets WHERE token_hash IN (
          SELECT token_hash FROM ingestion_tokens WHERE user_id = ?
        )`,
      )
      .bind(userId),
    db.prepare(`DELETE FROM ingestion_tokens WHERE user_id = ?`).bind(userId),
    db.prepare(`DELETE FROM webauthn_challenges WHERE user_id = ?`).bind(userId),
    db.prepare(`DELETE FROM webauthn_credentials WHERE user_id = ?`).bind(userId),
    db.prepare(`DELETE FROM sessions WHERE user_id = ?`).bind(userId),
  ];
}

export async function deleteUserCompletely(db: D1Database, userId: string): Promise<void> {
  const stmts = [...deleteStatementsForUser(db, userId), db.prepare(`DELETE FROM users WHERE id = ?`).bind(userId)];
  await db.batch(stmts);
}