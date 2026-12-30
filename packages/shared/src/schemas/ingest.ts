import { z } from 'zod';
import { MAX_SHORTCUT_INGEST_AMOUNT_YEN } from '../constants/security';

export const ingestTransactionSchema = z.object({
  amountYen: z.number().int().positive().max(MAX_SHORTCUT_INGEST_AMOUNT_YEN),
  transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  categoryName: z.string().max(32).optional(),
  merchant: z.string().max(200).optional(),
  paymentMethodName: z.string().max(64).optional(),
  memo: z.string().max(500).optional(),
  clientRequestId: z.string().max(64).optional(),
});

export const ingestCardSchema = z.object({
  provider: z.enum(['smbc', 'jal', 'paypay']),
  rawBody: z.string().min(1).max(50_000),
  /** メール差出人（例: notice@smbc-card.com）。notification_sources と照合 */
  senderEmail: z.string().email().max(320),
  receivedAt: z.string().optional(),
});