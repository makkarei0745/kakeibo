import { deleteAccountBodySchema } from '@kakeibo/shared';
import { Hono } from 'hono';
import { verifyPassword } from '../crypto';
import type { Env } from '../env';
import type { AuthVariables } from '../middleware/session';
import { clearSessionCookie, requireSession } from '../middleware/session';
import { UserRepository } from '../repositories/userRepository';
import { deleteUserCompletely } from '../services/userDeletion';

export const accountRoutes = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

accountRoutes.use('*', requireSession);

accountRoutes.delete('/', async (c) => {
  const parsed = deleteAccountBodySchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: '入力内容を確認してください。' } }, 400);
  }

  const userId = c.get('userId');
  const users = new UserRepository(c.env.DB);
  const user = await users.findById(userId);
  if (!user) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'ユーザーが見つかりません。' } }, 404);
  }

  if (user.password_hash) {
    if (!parsed.data.password) {
      return c.json(
        { error: { code: 'VALIDATION_ERROR', message: 'パスワードを入力してください。' } },
        400,
      );
    }
    const ok = await verifyPassword(parsed.data.password, user.password_hash);
    if (!ok) {
      return c.json({ error: { code: 'FORBIDDEN', message: 'パスワードが正しくありません。' } }, 403);
    }
  } else {
    const confirm = parsed.data.confirmEmail?.toLowerCase().trim();
    if (!confirm || confirm !== user.email.toLowerCase()) {
      return c.json(
        { error: { code: 'FORBIDDEN', message: '登録メールアドレスが一致しません。' } },
        403,
      );
    }
  }

  await deleteUserCompletely(c.env.DB, userId);
  clearSessionCookie(c);
  return c.json({ ok: true });
});