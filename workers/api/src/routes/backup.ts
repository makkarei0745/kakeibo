import { BackupImportValidationError, backupImportBodySchema } from '@kakeibo/shared';
import { Hono } from 'hono';
import type { Env } from '../env';
import type { AuthVariables } from '../middleware/session';
import { requireSession } from '../middleware/session';
import { UserRepository } from '../repositories/userRepository';
import { buildBackupSnapshot } from '../services/backupSnapshot';
import { importBackupSnapshotReplace } from '../services/backupImport';

export const backupRoutes = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

backupRoutes.use('*', requireSession);

backupRoutes.get('/export', async (c) => {
  const userId = c.get('userId');
  const users = new UserRepository(c.env.DB);
  const user = await users.findById(userId);
  const snapshot = await buildBackupSnapshot(c.env.DB, userId, user?.email);
  return c.json({ snapshot });
});

backupRoutes.post('/import', async (c) => {
  const parsed = backupImportBodySchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json(
      { error: { code: 'VALIDATION_ERROR', message: 'バックアップ形式を確認してください。' } },
      400,
    );
  }
  if (parsed.data.mode !== 'replace') {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '未対応の復元モードです。' } }, 400);
  }

  const userId = c.get('userId');
  try {
    const result = await importBackupSnapshotReplace(c.env.DB, userId, parsed.data.snapshot);
    return c.json({ ok: true, ...result });
  } catch (err) {
    console.error(err);
    if (err instanceof BackupImportValidationError) {
      return c.json(
        { error: { code: 'VALIDATION_ERROR', message: err.message } },
        400,
      );
    }
    return c.json(
      {
        error: {
          code: 'IMPORT_FAILED',
          message: '復元に失敗しました。失敗時は直前のデータへロールバックを試みます。',
        },
      },
      500,
    );
  }
});