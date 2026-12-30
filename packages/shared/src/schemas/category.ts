import { z } from 'zod';

export const categoryKindSchema = z.enum(['expense', 'income']);

export const createCategorySchema = z.object({
  name: z.string().min(1).max(32),
  kind: categoryKindSchema,
});

export const updateCategorySchema = z.object({
  name: z.string().min(1).max(32).optional(),
  sortOrder: z.number().int().min(0).optional(),
});