import { z } from 'zod';

export const transactionTypeSchema = z.enum(['expense', 'income', 'transfer']);

export const createTransactionSchema = z.object({
  type: transactionTypeSchema,
  amountYen: z.number().int().positive(),
  transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  categoryId: z.string().min(1).optional(),
  merchant: z.string().max(200).optional(),
  paymentMethodId: z.string().min(1).optional(),
  memo: z.string().max(500).optional(),
});

export const updateTransactionSchema = createTransactionSchema.partial().extend({
  confirmationStatus: z.enum(['pending', 'confirmed', 'amended', 'cancelled']).optional(),
  linkedTransactionId: z.string().min(1).nullable().optional(),
});

export type CreateTransactionBody = z.infer<typeof createTransactionSchema>;