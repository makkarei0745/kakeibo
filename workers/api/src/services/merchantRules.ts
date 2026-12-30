import { randomId } from '../crypto';

export async function upsertMerchantCategoryRule(
  db: D1Database,
  userId: string,
  merchant: string,
  categoryId: string,
): Promise<void> {
  const pattern = merchant.trim();
  if (!pattern) return;
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO merchant_category_rules (id, user_id, merchant_pattern, category_id, hit_count, updated_at)
       VALUES (?, ?, ?, ?, 1, ?)
       ON CONFLICT(user_id, merchant_pattern) DO UPDATE SET
         category_id = excluded.category_id,
         hit_count = hit_count + 1,
         updated_at = excluded.updated_at`,
    )
    .bind(randomId(), userId, pattern, categoryId, now)
    .run();
}

/** 店舗名に部分一致するルールから費目を推定 */
export async function suggestCategoryIdForMerchant(
  db: D1Database,
  userId: string,
  merchant: string,
): Promise<string | null> {
  const m = merchant.trim().toLowerCase();
  if (!m) return null;
  const { results } = await db
    .prepare(
      `SELECT merchant_pattern AS pattern, category_id AS categoryId, hit_count AS hitCount
       FROM merchant_category_rules WHERE user_id = ?
       ORDER BY hit_count DESC LIMIT 100`,
    )
    .bind(userId)
    .all<{ pattern: string; categoryId: string; hitCount: number }>();
  for (const row of results ?? []) {
    const p = row.pattern.toLowerCase();
    if (m.includes(p) || p.includes(m)) return row.categoryId;
  }
  return null;
}