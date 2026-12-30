import {
  assertBackupSnapshotImportable,
  backupSnapshotSchema,
  type BackupSnapshot,
} from '@kakeibo/shared';
import { buildBackupSnapshot } from './backupSnapshot';
import { deleteStatementsForUser } from './userDeletion';

const INSERT_CHUNK = 50;

function buildInsertStatements(db: D1Database, userId: string, snapshot: BackupSnapshot): D1PreparedStatement[] {
  const insert: D1PreparedStatement[] = [];

  for (const row of snapshot.categories) {
    insert.push(
      db
        .prepare(
          `INSERT INTO categories (
            id, user_id, name, kind, icon, sort_order, is_fixed_cost_candidate, deleted_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          row.id,
          userId,
          row.name,
          row.kind,
          row.icon,
          row.sortOrder,
          row.isFixedCostCandidate,
          row.deletedAt,
          row.createdAt,
          row.updatedAt,
        ),
    );
  }

  for (const row of snapshot.paymentMethods) {
    insert.push(
      db
        .prepare(
          `INSERT INTO payment_methods (
            id, user_id, name, kind, excludes_double_count, sort_order, deleted_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          row.id,
          userId,
          row.name,
          row.kind,
          row.excludesDoubleCount,
          row.sortOrder,
          row.deletedAt,
          row.createdAt,
          row.updatedAt,
        ),
    );
  }

  if (snapshot.userSettings) {
    const s = snapshot.userSettings;
    insert.push(
      db
        .prepare(
          `INSERT INTO user_settings (user_id, timezone, week_start, default_payment_method_id, analysis_prefs, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(userId, s.timezone, s.weekStart, s.defaultPaymentMethodId, s.analysisPrefs, s.updatedAt),
    );
  }

  for (const row of snapshot.recurringExpenses) {
    insert.push(
      db
        .prepare(
          `INSERT INTO recurring_expenses (
            id, user_id, name, amount_yen, category_id, payment_method_id, billing_day,
            interval_unit, interval_count, start_date, end_date, is_active, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          row.id,
          userId,
          row.name,
          row.amountYen,
          row.categoryId,
          row.paymentMethodId,
          row.billingDay,
          row.intervalUnit,
          row.intervalCount,
          row.startDate,
          row.endDate,
          row.isActive,
          row.createdAt,
          row.updatedAt,
        ),
    );
  }

  for (const row of snapshot.transactions) {
    insert.push(
      db
        .prepare(
          `INSERT INTO transactions (
            id, user_id, type, amount_yen, transaction_date, category_id, merchant, payment_method_id,
            memo, source, confirmation_status, dedup_key, card_provider, notification_received_at,
            linked_transaction_id, recurring_expense_id, deleted_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          row.id,
          userId,
          row.type,
          row.amountYen,
          row.transactionDate,
          row.categoryId,
          row.merchant,
          row.paymentMethodId,
          row.memo,
          row.source,
          row.confirmationStatus,
          row.dedupKey,
          row.cardProvider,
          row.notificationReceivedAt,
          row.linkedTransactionId,
          row.recurringExpenseId,
          row.deletedAt,
          row.createdAt,
          row.updatedAt,
        ),
    );
  }

  for (const row of snapshot.recurringExpenseOccurrences) {
    insert.push(
      db
        .prepare(
          `INSERT INTO recurring_expense_occurrences (
            id, user_id, recurring_expense_id, accrual_month, scheduled_date, transaction_id, amount_yen, status, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          row.id,
          userId,
          row.recurringExpenseId,
          row.accrualMonth,
          row.scheduledDate,
          row.transactionId,
          row.amountYen,
          row.status,
          row.createdAt,
        ),
    );
  }

  for (const row of snapshot.budgets) {
    insert.push(
      db
        .prepare(
          `INSERT INTO budgets (id, user_id, category_id, year_month, amount_yen, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(row.id, userId, row.categoryId, row.yearMonth, row.amountYen, row.createdAt, row.updatedAt),
    );
  }

  for (const row of snapshot.merchantCategoryRules) {
    insert.push(
      db
        .prepare(
          `INSERT INTO merchant_category_rules (id, user_id, merchant_pattern, category_id, hit_count, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(row.id, userId, row.merchantPattern, row.categoryId, row.hitCount, row.updatedAt),
    );
  }

  for (const row of snapshot.notificationSources) {
    insert.push(
      db
        .prepare(
          `INSERT INTO notification_sources (id, user_id, provider, sender_pattern, enabled, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(row.id, userId, row.provider, row.senderPattern, row.enabled, row.createdAt),
    );
  }

  return insert;
}

async function runBatchedInserts(db: D1Database, insert: D1PreparedStatement[]): Promise<void> {
  for (let i = 0; i < insert.length; i += INSERT_CHUNK) {
    await db.batch(insert.slice(i, i + INSERT_CHUNK));
  }
}

/** 検証済みスナップショットでユーザー家計データを全置換（DELETE → INSERT） */
async function replaceUserBookkeepingData(
  db: D1Database,
  userId: string,
  snapshot: BackupSnapshot,
): Promise<void> {
  const inserts = buildInsertStatements(db, userId, snapshot);
  await db.batch(deleteStatementsForUser(db, userId));
  await runBatchedInserts(db, inserts);
}

export async function importBackupSnapshotReplace(
  db: D1Database,
  userId: string,
  raw: BackupSnapshot,
): Promise<{ importedTransactions: number }> {
  const snapshot = backupSnapshotSchema.parse(raw);
  assertBackupSnapshotImportable(snapshot, userId);

  const rollbackSnapshot = await buildBackupSnapshot(db, userId);

  try {
    await replaceUserBookkeepingData(db, userId, snapshot);
  } catch (err) {
    console.error('backup import failed, attempting rollback', err);
    try {
      assertBackupSnapshotImportable(rollbackSnapshot, userId);
      await replaceUserBookkeepingData(db, userId, rollbackSnapshot);
    } catch (rollbackErr) {
      console.error('backup import rollback failed', rollbackErr);
    }
    throw err;
  }

  return { importedTransactions: snapshot.transactions.length };
}