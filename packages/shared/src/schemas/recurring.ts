import { z } from 'zod';

export const createRecurringSchema = z.object({
  name: z.string().min(1).max(64),
  amountYen: z.number().int().positive(),
  categoryId: z.string().min(1),
  paymentMethodId: z.string().min(1).optional(),
  billingDay: z.number().int().min(1).max(31),
  intervalUnit: z.enum(['month', 'year']),
  intervalCount: z.number().int().min(1).max(12).default(1),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable(),
  isActive: z.boolean().optional(),
});

export const updateRecurringSchema = createRecurringSchema.partial();