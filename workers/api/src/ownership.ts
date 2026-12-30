export async function categoryOwnedByUser(
  db: D1Database,
  userId: string,
  categoryId: string,
  kind?: 'expense' | 'income',
): Promise<boolean> {
  const row = await db
    .prepare(
      `SELECT kind FROM categories WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    )
    .bind(categoryId, userId)
    .first<{ kind: string }>();
  if (!row) return false;
  if (kind && row.kind !== kind) return false;
  return true;
}

export async function paymentMethodOwnedByUser(
  db: D1Database,
  userId: string,
  paymentMethodId: string,
): Promise<boolean> {
  const row = await db
    .prepare(
      `SELECT id FROM payment_methods WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    )
    .bind(paymentMethodId, userId)
    .first();
  return !!row;
}