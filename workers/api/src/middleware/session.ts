import type { Context, Next } from 'hono';
import { getCookie } from 'hono/cookie';
import { hashSessionToken } from '../crypto';
import type { Env } from '../env';
import { SessionRepository } from '../repositories/sessionRepository';
import { UserRepository } from '../repositories/userRepository';

export const SESSION_COOKIE = 'kakeibo_session';

export type AuthVariables = {
  userId: string;
  userEmail: string;
};

export async function requireSession(c: Context<{ Bindings: Env; Variables: AuthVariables }>, next: Next) {
  const token = getCookie(c, SESSION_COOKIE);
  if (!token) {
    return c.json({ error: { code: 'UNAUTHORIZED', message: 'ログインが必要です。' } }, 401);
  }
  const tokenHash = await hashSessionToken(token, c.env.SESSION_SECRET);
  const now = new Date().toISOString();
  const sessions = new SessionRepository(c.env.DB);
  const row = await sessions.findValidByTokenHash(tokenHash, now);
  if (!row) {
    return c.json({ error: { code: 'UNAUTHORIZED', message: 'セッションが無効です。' } }, 401);
  }
  const users = new UserRepository(c.env.DB);
  const user = await users.findById(row.user_id);
  if (!user) {
    return c.json({ error: { code: 'UNAUTHORIZED', message: 'ユーザーが見つかりません。' } }, 401);
  }
  c.set('userId', user.id);
  c.set('userEmail', user.email);
  await next();
}

export function setSessionCookie(c: Context, token: string, maxAgeSeconds: number) {
  const secure = c.req.url.startsWith('https');
  c.header(
    'Set-Cookie',
    `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure ? '; Secure' : ''}`,
  );
}

export function clearSessionCookie(c: Context) {
  const secure = c.req.url.startsWith('https');
  c.header(
    'Set-Cookie',
    `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`,
  );
}