import { z } from 'zod';

export const notificationSourceRowSchema = z.object({
  id: z.string().optional(),
  provider: z.enum(['smbc', 'jal', 'paypay']),
  senderPattern: z.string().min(3).max(200),
  enabled: z.boolean(),
});

export const putNotificationSourcesSchema = z.object({
  sources: z.array(notificationSourceRowSchema).max(50),
});