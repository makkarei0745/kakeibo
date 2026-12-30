import { describe, expect, it } from 'vitest';
import { BACKUP_FORMAT_VERSION } from './schemas/backup';
import { assertBackupSnapshotImportable, BackupImportValidationError } from './backupImportValidate';

const base = {
  format: 'kakeibo-backup' as const,
  version: BACKUP_FORMAT_VERSION,
  exportedAt: '2026-01-01T00:00:00.000Z',
  categories: [
    {
      id: 'c1',
      userId: 'u1',
      name: '食費',
      kind: 'expense' as const,
      icon: null,
      sortOrder: 0,
      isFixedCostCandidate: 0,
      deletedAt: null,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    },
  ],
  paymentMethods: [
    {
      id: 'p1',
      userId: 'u1',
      name: '現金',
      kind: 'cash',
      excludesDoubleCount: 0,
      sortOrder: 0,
      deletedAt: null,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    },
  ],
  transactions: [],
  budgets: [],
  recurringExpenses: [],
  recurringExpenseOccurrences: [],
  merchantCategoryRules: [],
  notificationSources: [],
  userSettings: null,
};

describe('assertBackupSnapshotImportable', () => {
  it('accepts consistent snapshot', () => {
    expect(() => assertBackupSnapshotImportable(base, 'u1')).not.toThrow();
  });

  it('rejects foreign userId in row', () => {
    expect(() =>
      assertBackupSnapshotImportable(
        {
          ...base,
          categories: [{ ...base.categories[0], userId: 'other' }],
        },
        'u1',
      ),
    ).toThrow(BackupImportValidationError);
  });

  it('rejects orphan category reference', () => {
    expect(() =>
      assertBackupSnapshotImportable(
        {
          ...base,
          budgets: [
            {
              id: 'b1',
              userId: 'u1',
              categoryId: 'missing',
              yearMonth: '2026-01',
              amountYen: 1000,
              createdAt: '2026-01-01',
              updatedAt: '2026-01-01',
            },
          ],
        },
        'u1',
      ),
    ).toThrow(BackupImportValidationError);
  });
});