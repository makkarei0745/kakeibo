import { BACKUP_FORMAT_VERSION, type BackupSnapshot } from '@kakeibo/shared';

async function allRows<T>(db: D1Database, sql: string, userId: string): Promise<T[]> {
  const { results } = await db.prepare(sql).bind(userId).all<T>();
  return results ?? [];
}

export async function buildBackupSnapshot(
  db: D1Database,
  userId: string,
  userEmail?: string,
): Promise<BackupSnapshot> {
  const exportedAt = new Date().toISOString();

  const [
    categories,
    paymentMethods,
    transactions,
    budgets,
    recurringExpenses,
    recurringExpenseOccurrences,
    merchantCategoryRules,
    notificationSources,
    userSettings,
  ] = await Promise.all([
    allRows(
      db,
      `SELECT id, user_id AS userId, name, kind, icon, sort_order AS sortOrder,
              is_fixed_cost_candidate AS isFixedCostCandidate, deleted_at AS deletedAt,
              created_at AS createdAt, updated_at AS updatedAt
       FROM categories WHERE user_id = ?`,
      userId,
    ),
    allRows(
      db,
      `SELECT id, user_id AS userId, name, kind, excludes_double_count AS excludesDoubleCount,
              sort_order AS sortOrder, deleted_at AS deletedAt, created_at AS createdAt, updated_at AS updatedAt
       FROM payment_methods WHERE user_id = ?`,
      userId,
    ),
    allRows(
      db,
      `SELECT id, user_id AS userId, type, amount_yen AS amountYen, transaction_date AS transactionDate,
              category_id AS categoryId, merchant, payment_method_id AS paymentMethodId, memo, source,
              confirmation_status AS confirmationStatus, dedup_key AS dedupKey, card_provider AS cardProvider,
              notification_received_at AS notificationReceivedAt, linked_transaction_id AS linkedTransactionId,
              recurring_expense_id AS recurringExpenseId, deleted_at AS deletedAt, created_at AS createdAt,
              updated_at AS updatedAt
       FROM transactions WHERE user_id = ?`,
      userId,
    ),
    allRows(
      db,
      `SELECT id, user_id AS userId, category_id AS categoryId, year_month AS yearMonth,
              amount_yen AS amountYen, created_at AS createdAt, updated_at AS updatedAt
       FROM budgets WHERE user_id = ?`,
      userId,
    ),
    allRows(
      db,
      `SELECT id, user_id AS userId, name, amount_yen AS amountYen, category_id AS categoryId,
              payment_method_id AS paymentMethodId, billing_day AS billingDay, interval_unit AS intervalUnit,
              interval_count AS intervalCount, start_date AS startDate, end_date AS endDate,
              is_active AS isActive, created_at AS createdAt, updated_at AS updatedAt
       FROM recurring_expenses WHERE user_id = ?`,
      userId,
    ),
    allRows(
      db,
      `SELECT id, user_id AS userId, recurring_expense_id AS recurringExpenseId, accrual_month AS accrualMonth,
              scheduled_date AS scheduledDate, transaction_id AS transactionId, amount_yen AS amountYen,
              status, created_at AS createdAt
       FROM recurring_expense_occurrences WHERE user_id = ?`,
      userId,
    ),
    allRows(
      db,
      `SELECT id, user_id AS userId, merchant_pattern AS merchantPattern, category_id AS categoryId,
              hit_count AS hitCount, updated_at AS updatedAt
       FROM merchant_category_rules WHERE user_id = ?`,
      userId,
    ),
    allRows(
      db,
      `SELECT id, user_id AS userId, provider, sender_pattern AS senderPattern, enabled,
              created_at AS createdAt
       FROM notification_sources WHERE user_id = ?`,
      userId,
    ),
    db
      .prepare(
        `SELECT user_id AS userId, timezone, week_start AS weekStart, default_payment_method_id AS defaultPaymentMethodId,
                analysis_prefs AS analysisPrefs, updated_at AS updatedAt
         FROM user_settings WHERE user_id = ?`,
      )
      .bind(userId)
      .first(),
  ]);

  return {
    format: 'kakeibo-backup',
    version: BACKUP_FORMAT_VERSION,
    exportedAt,
    userEmail,
    categories,
    paymentMethods,
    transactions,
    budgets,
    recurringExpenses,
    recurringExpenseOccurrences,
    merchantCategoryRules,
    notificationSources,
    userSettings: userSettings ?? null,
  } as BackupSnapshot;
}