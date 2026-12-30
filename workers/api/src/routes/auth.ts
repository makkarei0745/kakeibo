import { loginBodySchema, registerBodySchema } from '@kakeibo/shared';
import { Hono } from 'hono';
import { hashPassword, randomId, sessionToken, verifyPassword } from '../crypto';
import type { Env } from '../env';
import type { AuthVariables } from '../middleware/session';
import {
  clearSessionCookie,
  requireSession,
  setSessionCookie,
  SESSION_COOKIE,
} from '../middleware/session';
import { SessionRepository } from '../repositories/sessionRepository';
import { UserRepository } from '../repositories/userRepository';
import { seedDefaultsForUser } from '../seed';
import { getCookie } from 'hono/cookie';
import { hashSessionToken } from '../crypto';
import { rateLimitAuthLogin, rateLimitAuthRegister } from '../middleware/authRateLimit';

const SESSION_DAYS = 30;
const SESSION_MAX_AGE = SESSION_DAYS * 24 * 60 * 60;

export const authRoutes = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

authRoutes.post('/register', async (c) => {
  if (c.env.REGISTRATION_DISABLED === 'true') {
    return c.json({ error: { code: 'FORBIDDEN', message: '現在新規登録を受け付けていません。' } }, 403);
  }
  const parsed = registerBodySchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: '入力内容を確認してください。',
          details: parsed.error.flatten(),
        },
      },
      400,
    );
  }
  const { email, password, displayName } = parsed.data;
  const limited = await rateLimitAuthRegister(c, email);
  if (limited) return limited;

  const users = new UserRepository(c.env.DB);
  const existing = await users.findByEmail(email);
  if (existing) {
    return c.json(
      { error: { code: 'CONFLICT', message: '登録できませんでした。入力内容を確認してください。' } },
      409,
    );
  }
  const now = new Date().toISOString();
  const userId = randomId();
  const passwordHash = await hashPassword(password);
  await users.create({
    id: userId,
    email,
    passwordHash,
    displayName: displayName ?? null,
    now,
  });
  await seedDefaultsForUser(c.env.DB, userId, now);

  const { plain, hash } = await sessionToken(c.env.SESSION_SECRET);
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE * 1000).toISOString();
  await new SessionRepository(c.env.DB).create({
    id: randomId(),
    userId,
    tokenHash: hash,
    expiresAt,
    now,
  });
  setSessionCookie(c, plain, SESSION_MAX_AGE);
  return c.json({
    user: { id: userId, email: email.toLowerCase(), displayName: displayName ?? null },
  });
});

authRoutes.post('/login', async (c) => {
  const parsed = loginBodySchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json(
      { error: { code: 'VALIDATION_ERROR', message: 'メールアドレスとパスワードを確認してください。' } },
      400,
    );
  }
  const limited = await rateLimitAuthLogin(c, parsed.data.email);
  if (limited) return limited;

  const users = new UserRepository(c.env.DB);
  const user = await users.findByEmail(parsed.data.email);
  if (!user?.password_hash) {
    return c.json({ error: { code: 'UNAUTHORIZED', message: '認証に失敗しました。' } }, 401);
  }
  const ok = await verifyPassword(parsed.data.password, user.password_hash);
  if (!ok) {
    return c.json({ error: { code: 'UNAUTHORIZED', message: '認証に失敗しました。' } }, 401);
  }
  const now = new Date().toISOString();
  const { plain, hash } = await sessionToken(c.env.SESSION_SECRET);
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE * 1000).toISOString();
  await new SessionRepository(c.env.DB).create({
    id: randomId(),
    userId: user.id,
    tokenHash: hash,
    expiresAt,
    now,
  });
  setSessionCookie(c, plain, SESSION_MAX_AGE);
  return c.json({
    user: { id: user.id, email: user.email, displayName: user.display_name },
  });
});

authRoutes.post('/logout', async (c) => {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) {
    const tokenHash = await hashSessionToken(token, c.env.SESSION_SECRET);
    await new SessionRepository(c.env.DB).deleteByTokenHash(tokenHash);
  }
  clearSessionCookie(c);
  return c.json({ ok: true });
});

authRoutes.get('/me', requireSession, async (c) => {
  const users = new UserRepository(c.env.DB);
  const user = await users.findById(c.get('userId'));
  if (!user) {
    return c.json({ error: { code: 'NOT_FOUND', message: 'ユーザーが見つかりません。' } }, 404);
  }
  return c.json({
    user: { id: user.id, email: user.email, displayName: user.display_name },
  });
});