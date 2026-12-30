import { z } from 'zod';

export const INGESTION_TOKEN_SCOPES = ['shortcut', 'card_ingest'] as const;

export const createIngestionTokenSchema = z.object({
  name: z.string().max(64).optional(),
  scopes: z.array(z.enum(INGESTION_TOKEN_SCOPES)).min(1).max(2).optional(),
});