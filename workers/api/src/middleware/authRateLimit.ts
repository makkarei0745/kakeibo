import type { Context } from 'hono';
import { sha256Hex } from '../crypto';
import type { Env } from '../env';
import type { AuthVariables } from './session';
import { consumeMinuteRateLimit, currentMinuteBucket } from './rateLimitBucket';

type AuthContext = Context<{ Bindings: Env; Variables: AuthVariables }>;

const LOGIN_MAX_PER_MINUTE = 20;
const REGISTER_MAX_PER_MINUTE = 10;

function clientIp(c: Context): string {
  return (
    c.req.header('CF-Connecting-IP') ??
    c.req.header('X-Forwarded-For')?.split(',')[0]?.trim() ??
    'unknown'
  );
}

async function rateLimitOr429(
  c: AuthContext,
  bucketKey: string,
  max: number,
): Promise<Response | null> {
  const ok = await consumeMinuteRateLimit(
    c.env.DB,
    'auth',
    bucketKey,
    currentMinuteBucket(),
    max,
  );
  if (!ok) {
    return c.json({ error: { code: 'RATE_LIMIT', message: 'リクエストが多すぎます。' } }, 429);
  }
  return null;
}

export async function rateLimitAuthLogin(c: AuthContext, email: string) {
  const key = await sha256Hex(`login:${clientIp(c)}:${email.toLowerCase().trim()}`);
  return rateLimitOr429(c, key, LOGIN_MAX_PER_MINUTE);
}

export async function rateLimitAuthRegister(c: AuthContext, email?: string) {
  const ipKey = await sha256Hex(`register:${clientIp(c)}`);
  const limited = await rateLimitOr429(c, ipKey, REGISTER_MAX_PER_MINUTE);
  if (limited) return limited;
  if (email) {
    const emailKey = await sha256Hex(
      `register:${clientIp(c)}:${email.toLowerCase().trim()}`,
    );
    return rateLimitOr429(c, emailKey, REGISTER_MAX_PER_MINUTE);
  }
  return null;
}

export async function rateLimitWebAuthnVerify(c: AuthContext, credentialId: string) {
  const key = await sha256Hex(`webauthn-verify:${clientIp(c)}:${credentialId}`);
  return rateLimitOr429(c, key, LOGIN_MAX_PER_MINUTE);
}

export async function rateLimitWebAuthnOptions(c: AuthContext, email: string) {
  const key = await sha256Hex(`webauthn:${clientIp(c)}:${email.toLowerCase().trim()}`);
  return rateLimitOr429(c, key, LOGIN_MAX_PER_MINUTE);
}