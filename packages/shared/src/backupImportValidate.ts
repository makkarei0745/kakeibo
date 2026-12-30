import type { BackupSnapshot } from './schemas/backup';

export class BackupImportValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupImportValidationError';
  }
}

function assertRowUserId(rowUserId: string, sessionUserId: string, label: string): void {
  if (rowUserId !== sessionUserId) {
    throw new BackupImportValidationError(`${label} の userId がログインユーザーと一致しません。`);
  }
}

function requireInSet(id: string | null | undefined, allowed: Set<string>, label: string): void {
  if (id == null) return;
  if (!allowed.has(id)) {
    throw new BackupImportValidationError(`${label} がスナップショット内に存在しません。`);
  }
}

/** 置換 import 前: テナント一致とスナップショット内 FK 閉包 */
export function assertBackupSnapshotImportable(snapshot: BackupSnapshot, sessionUserId: string): void {
  for (const row of snapshot.categories) {
    assertRowUserId(row.userId, sessionUserId, '費目');
  }
  for (const row of snapshot.paymentMethods) {
    assertRowUserId(row.userId, sessionUserId, '支払方法');
  }
  for (const row of snapshot.budgets) {
    assertRowUserId(row.userId, sessionUserId, '予算');
  }
  for (const row of snapshot.recurringExpenses) {
    assertRowUserId(row.userId, sessionUserId, '固定費');
  }
  for (const row of snapshot.recurringExpenseOccurrences) {
    assertRowUserId(row.userId, sessionUserId, '固定費計上');
  }
  for (const row of snapshot.merchantCategoryRules) {
    assertRowUserId(row.userId, sessionUserId, '店舗ルール');
  }
  for (const row of snapshot.notificationSources) {
    assertRowUserId(row.userId, sessionUserId, '通知送信元');
  }
  for (const row of snapshot.transactions) {
    assertRowUserId(row.userId, sessionUserId, '取引');
  }
  if (snapshot.userSettings) {
    assertRowUserId(snapshot.userSettings.userId, sessionUserId, 'ユーザー設定');
  }

  const categoryIds = new Set(snapshot.categories.map((c) => c.id));
  const paymentIds = new Set(snapshot.paymentMethods.map((p) => p.id));
  const recurringIds = new Set(snapshot.recurringExpenses.map((r) => r.id));
  const transactionIds = new Set(snapshot.transactions.map((t) => t.id));

  for (const row of snapshot.budgets) {
    requireInSet(row.categoryId, categoryIds, '予算の費目');
  }
  for (const row of snapshot.recurringExpenses) {
    requireInSet(row.categoryId, categoryIds, '固定費の費目');
    requireInSet(row.paymentMethodId, paymentIds, '固定費の支払方法');
  }
  for (const row of snapshot.merchantCategoryRules) {
    requireInSet(row.categoryId, categoryIds, '店舗ルールの費目');
  }
  for (const row of snapshot.recurringExpenseOccurrences) {
    requireInSet(row.recurringExpenseId, recurringIds, '計上の固定費');
    requireInSet(row.transactionId, transactionIds, '計上の取引');
  }
  for (const row of snapshot.transactions) {
    requireInSet(row.categoryId, categoryIds, '取引の費目');
    requireInSet(row.paymentMethodId, paymentIds, '取引の支払方法');
    requireInSet(row.recurringExpenseId, recurringIds, '取引の固定費');
    requireInSet(row.linkedTransactionId, transactionIds, 'リンク取引');
  }
  if (snapshot.userSettings?.defaultPaymentMethodId) {
    requireInSet(
      snapshot.userSettings.defaultPaymentMethodId,
      paymentIds,
      '既定の支払方法',
    );
  }
}