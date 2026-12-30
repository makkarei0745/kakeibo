import { z } from 'zod';

export const BACKUP_FORMAT_VERSION = 1 as const;

const iso = z.string().min(1).max(64);
const id = z.string().min(1).max(64);
const shortText = z.string().max(500);
const mediumText = z.string().max(2000);

const MAX_TRANSACTIONS = 50_000;
const MAX_CATEGORIES = 500;
const MAX_OTHER_ROWS = 10_000;

const categoryRowSchema = z.object({
  id: id,
  userId: id,
  name: z.string().max(64),
  kind: z.enum(['expense', 'income']),
  icon: z.string().max(64).nullable(),
  sortOrder: z.number().int().min(0).max(10_000),
  isFixedCostCandidate: z.number().int().min(0).max(1),
  deletedAt: iso.nullable(),
  createdAt: iso,
  updatedAt: iso,
});

const paymentMethodRowSchema = z.object({
  id: id,
  userId: id,
  name: z.string().max(64),
  kind: z.string().max(32),
  excludesDoubleCount: z.number().int().min(0).max(1),
  sortOrder: z.number().int().min(0).max(10_000),
  deletedAt: iso.nullable(),
  createdAt: iso,
  updatedAt: iso,
});

const transactionRowSchema = z.object({
  id: id,
  userId: id,
  type: z.enum(['expense', 'income', 'transfer']),
  amountYen: z.number().int(),
  transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  categoryId: id.nullable(),
  merchant: mediumText.nullable(),
  paymentMethodId: id.nullable(),
  memo: shortText.nullable(),
  source: z.string().max(32),
  confirmationStatus: z.string().max(32),
  dedupKey: z.string().max(128).nullable(),
  cardProvider: z.string().max(32).nullable(),
  notificationReceivedAt: iso.nullable(),
  linkedTransactionId: id.nullable(),
  recurringExpenseId: id.nullable(),
  deletedAt: iso.nullable(),
  createdAt: iso,
  updatedAt: iso,
});

const budgetRowSchema = z.object({
  id: id,
  userId: id,
  categoryId: id,
  yearMonth: z.string().regex(/^\d{4}-\d{2}$/),
  amountYen: z.number().int(),
  createdAt: iso,
  updatedAt: iso,
});

const recurringExpenseRowSchema = z.object({
  id: id,
  userId: id,
  name: z.string().max(128),
  amountYen: z.number().int().positive(),
  categoryId: id,
  paymentMethodId: id.nullable(),
  billingDay: z.number().int().min(1).max(31),
  intervalUnit: z.enum(['month', 'year']),
  intervalCount: z.number().int().min(1).max(12),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  isActive: z.number().int().min(0).max(1),
  createdAt: iso,
  updatedAt: iso,
});

const recurringOccurrenceRowSchema = z.object({
  id: id,
  userId: id,
  recurringExpenseId: id,
  accrualMonth: z.string().regex(/^\d{4}-\d{2}$/),
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  transactionId: id.nullable(),
  amountYen: z.number().int().positive(),
  status: z.string().max(32),
  createdAt: iso,
});

const merchantRuleRowSchema = z.object({
  id: id,
  userId: id,
  merchantPattern: z.string().max(200),
  categoryId: id,
  hitCount: z.number().int().min(0),
  updatedAt: iso,
});

const notificationSourceRowSchema = z.object({
  id: id,
  userId: id,
  provider: z.enum(['smbc', 'jal', 'paypay']),
  senderPattern: z.string().max(200),
  enabled: z.number().int().min(0).max(1),
  createdAt: iso,
});

const userSettingsRowSchema = z.object({
  userId: id,
  timezone: z.string().max(64),
  weekStart: z.number().int().min(0).max(6),
  defaultPaymentMethodId: id.nullable(),
  analysisPrefs: z.string().max(4000).nullable(),
  updatedAt: iso,
});

export const backupSnapshotSchema = z.object({
  format: z.literal('kakeibo-backup'),
  version: z.literal(BACKUP_FORMAT_VERSION),
  exportedAt: iso,
  userEmail: z.string().email().optional(),
  categories: z.array(categoryRowSchema).max(MAX_CATEGORIES),
  paymentMethods: z.array(paymentMethodRowSchema).max(500),
  transactions: z.array(transactionRowSchema).max(MAX_TRANSACTIONS),
  budgets: z.array(budgetRowSchema).max(MAX_OTHER_ROWS),
  recurringExpenses: z.array(recurringExpenseRowSchema).max(2000),
  recurringExpenseOccurrences: z.array(recurringOccurrenceRowSchema).max(MAX_OTHER_ROWS),
  merchantCategoryRules: z.array(merchantRuleRowSchema).max(5000),
  notificationSources: z.array(notificationSourceRowSchema).max(100),
  userSettings: userSettingsRowSchema.nullable(),
});

export type BackupSnapshot = z.infer<typeof backupSnapshotSchema>;

export const backupImportBodySchema = z.object({
  snapshot: backupSnapshotSchema,
  mode: z.enum(['replace']),
});

export const encryptedBackupFileSchema = z.object({
  format: z.literal('kakeibo-encrypted-backup'),
  version: z.literal(1),
  exportedAt: iso,
  kdf: z.literal('PBKDF2-SHA256'),
  iterations: z.number().int().positive(),
  salt: z.string().min(1),
  iv: z.string().min(1),
  ciphertext: z.string().min(1),
});

export type EncryptedBackupFile = z.infer<typeof encryptedBackupFileSchema>;