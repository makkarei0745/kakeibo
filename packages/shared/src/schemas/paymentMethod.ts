import { z } from 'zod';

export const paymentMethodKindSchema = z.enum([
  'cash',
  'card',
  'bank_transfer',
  'e_money',
  'other',
]);

export const createPaymentMethodSchema = z.object({
  name: z.string().min(1).max(64),
  kind: paymentMethodKindSchema,
  excludesDoubleCount: z.boolean().optional(),
});

export const updatePaymentMethodSchema = z.object({
  name: z.string().min(1).max(64).optional(),
  kind: paymentMethodKindSchema.optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
  excludesDoubleCount: z.boolean().optional(),
});