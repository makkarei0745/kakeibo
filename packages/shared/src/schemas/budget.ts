import { z } from 'zod';

export const upsertBudgetSchema = z.object({
  categoryId: z.string().min(1),
  yearMonth: z.string().regex(/^\d{4}-\d{2}$/),
  amountYen: z.number().int().nonnegative(),
});