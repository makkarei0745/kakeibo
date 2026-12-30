import { describe, expect, it } from 'vitest';
import { decryptBackupSnapshot, encryptBackupSnapshot } from './backupCrypto';
import type { BackupSnapshot } from './schemas/backup';

const sample: BackupSnapshot = {
  format: 'kakeibo-backup',
  version: 1,
  exportedAt: '2026-12-17T00:00:00.000Z',
  categories: [],
  paymentMethods: [],
  transactions: [{ id: 'tx1', amountYen: 100 }],
  budgets: [],
  recurringExpenses: [],
  recurringExpenseOccurrences: [],
  merchantCategoryRules: [],
  notificationSources: [],
  userSettings: null,
};

describe('backup crypto', () => {
  it('round-trips snapshot with passphrase', async () => {
    const encrypted = await encryptBackupSnapshot(sample, 'long-passphrase');
    const restored = await decryptBackupSnapshot(encrypted, 'long-passphrase');
    expect(restored.transactions).toHaveLength(1);
    expect(restored.format).toBe('kakeibo-backup');
  });

  it('rejects short passphrase', async () => {
    await expect(encryptBackupSnapshot(sample, 'short')).rejects.toThrow(/10文字/);
  });

  it('fails decrypt with wrong passphrase', async () => {
    const encrypted = await encryptBackupSnapshot(sample, 'correct-passphrase');
    await expect(decryptBackupSnapshot(encrypted, 'wrong-passphrase')).rejects.toThrow(/復号/);
  });
});