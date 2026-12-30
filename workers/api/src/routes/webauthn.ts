import { Hono } from 'hono';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
} from '@simplewebauthn/server';
import { rateLimitWebAuthnOptions, rateLimitWebAuthnVerify } from '../middleware/authRateLimit';
import type { Env } from '../env';
import type { AuthVariables } from '../middleware/session';
import { requireSession, setSessionCookie } from '../middleware/session';
import { UserRepository } from '../repositories/userRepository';
import { randomId, sessionToken } from '../crypto';
import { SessionRepository } from '../repositories/sessionRepository';

const SESSION_MAX_AGE = 30 * 24 * 60 * 60;

function rpConfig(env: Env) {
  const rpID = env.WEBAUTHN_RP_ID ?? 'localhost';
  const origin = env.WEBAUTHN_ORIGIN ?? 'http://localhost:5173';
  const rpName = env.WEBAUTHN_RP_NAME ?? '家計簿';
  return { rpID, origin, rpName };
}

async function saveChallenge(
  db: D1Database,
  userId: string,
  challenge: string,
  type: 'registration' | 'authentication',
) {
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  await db
    .prepare(
      `INSERT INTO webauthn_challenges (user_id, challenge, type, expires_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET challenge = excluded.challenge, type = excluded.type, expires_at = excluded.expires_at`,
    )
    .bind(userId, challenge, type, expiresAt)
    .run();
}

async function consumeChallenge(db: D1Database, userId: string, type: string) {
  const row = await db
    .prepare(
      `SELECT challenge, expires_at FROM webauthn_challenges WHERE user_id = ? AND type = ?`,
    )
    .bind(userId, type)
    .first<{ challenge: string; expires_at: string }>();
  if (!row || row.expires_at < new Date().toISOString()) return null;
  await db.prepare(`DELETE FROM webauthn_challenges WHERE user_id = ?`).bind(userId).run();
  return row.challenge;
}

export const webauthnRoutes = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

webauthnRoutes.post('/register/options', requireSession, async (c) => {
  const userId = c.get('userId');
  const userEmail = c.get('userEmail');
  const { rpID, rpName } = rpConfig(c.env);
  const creds = await c.env.DB.prepare(
    `SELECT credential_id FROM webauthn_credentials WHERE user_id = ?`,
  )
    .bind(userId)
    .all<{ credential_id: string }>();

  const options = await generateRegistrationOptions({
    rpName,
    rpID,
    userName: userEmail,
    userID: new Uint8Array(new TextEncoder().encode(userId)),
    attestationType: 'none',
    excludeCredentials: (creds.results ?? []).map((row) => ({
      id: row.credential_id,
    })),
    authenticatorSelection: {
      residentKey: 'preferred',
      userVerification: 'preferred',
    },
  });

  await saveChallenge(c.env.DB, userId, options.challenge, 'registration');
  return c.json(options);
});

webauthnRoutes.post('/register/verify', requireSession, async (c) => {
  const userId = c.get('userId');
  const expectedChallenge = await consumeChallenge(c.env.DB, userId, 'registration');
  if (!expectedChallenge) {
    return c.json({ error: { code: 'EXPIRED', message: 'チャレンジの有効期限が切れました。' } }, 400);
  }
  const body = await c.req.json();
  const { origin, rpID } = rpConfig(c.env);
  const verification = await verifyRegistrationResponse({
    response: body,
    expectedChallenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
  });
  if (!verification.verified || !verification.registrationInfo) {
    return c.json({ error: { code: 'VERIFICATION_FAILED', message: 'パスキー登録に失敗しました。' } }, 400);
  }
  const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
  const now = new Date().toISOString();
  await c.env.DB.prepare(
    `INSERT INTO webauthn_credentials (id, user_id, credential_id, public_key, counter, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      randomId(),
      userId,
      credential.id,
      JSON.stringify({
        publicKey: [...new Uint8Array(credential.publicKey)],
        deviceType: credentialDeviceType,
        backedUp: credentialBackedUp,
      }),
      credential.counter,
      now,
    )
    .run();
  return c.json({ ok: true });
});

const PASSKEY_LOGIN_FAIL = {
  error: {
    code: 'UNAUTHORIZED',
    message: 'パスキーでログインできません。メールアドレスを確認するか、パスワードでログインしてください。',
  },
};

webauthnRoutes.post('/login/options', async (c) => {
  const { email } = (await c.req.json()) as { email?: string };
  if (!email) {
    return c.json({ error: { code: 'VALIDATION_ERROR', message: 'メールアドレスが必要です。' } }, 400);
  }
  const limited = await rateLimitWebAuthnOptions(c, email);
  if (limited) return limited;

  const user = await new UserRepository(c.env.DB).findByEmail(email);
  if (!user) {
    return c.json(PASSKEY_LOGIN_FAIL, 401);
  }
  const creds = await c.env.DB.prepare(
    `SELECT credential_id, public_key, counter FROM webauthn_credentials WHERE user_id = ?`,
  )
    .bind(user.id)
    .all<{ credential_id: string; public_key: string; counter: number }>();
  if (!creds.results?.length) {
    return c.json(PASSKEY_LOGIN_FAIL, 401);
  }
  const { rpID } = rpConfig(c.env);
  const options = await generateAuthenticationOptions({
    rpID,
    allowCredentials: (creds.results ?? []).map((row) => ({ id: row.credential_id })),
    userVerification: 'preferred',
  });
  await saveChallenge(c.env.DB, user.id, options.challenge, 'authentication');
  return c.json({ options });
});

webauthnRoutes.post('/login/verify', async (c) => {
  const body = await c.req.json<{ response: unknown; userId?: string }>();
  const authResponse = body.response as AuthenticationResponseJSON;
  if (!authResponse?.id) {
    return c.json(PASSKEY_LOGIN_FAIL, 401);
  }
  const limited = await rateLimitWebAuthnVerify(c, authResponse.id);
  if (limited) return limited;

  const credRow = await c.env.DB.prepare(
    `SELECT user_id, credential_id, public_key, counter FROM webauthn_credentials
     WHERE credential_id = ?`,
  )
    .bind(authResponse.id)
    .first<{
      user_id: string;
      credential_id: string;
      public_key: string;
      counter: number;
    }>();
  if (!credRow) {
    return c.json(PASSKEY_LOGIN_FAIL, 401);
  }
  const sessionUserId = credRow.user_id;
  const expectedChallenge = await consumeChallenge(c.env.DB, sessionUserId, 'authentication');
  if (!expectedChallenge) {
    return c.json(PASSKEY_LOGIN_FAIL, 401);
  }
  const stored = JSON.parse(credRow.public_key) as {
    publicKey: number[];
    deviceType: string;
    backedUp: boolean;
  };
  const { origin, rpID } = rpConfig(c.env);
  const verification = await verifyAuthenticationResponse({
    response: body.response as never,
    expectedChallenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    credential: {
      id: credRow.credential_id,
      publicKey: new Uint8Array(stored.publicKey),
      counter: credRow.counter,
      transports: [],
    },
  });
  if (!verification.verified) {
    return c.json(PASSKEY_LOGIN_FAIL, 401);
  }
  await c.env.DB.prepare(`UPDATE webauthn_credentials SET counter = ? WHERE credential_id = ?`)
    .bind(verification.authenticationInfo.newCounter, credRow.credential_id)
    .run();

  const now = new Date().toISOString();
  const { plain, hash } = await sessionToken(c.env.SESSION_SECRET);
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE * 1000).toISOString();
  await new SessionRepository(c.env.DB).create({
    id: randomId(),
    userId: sessionUserId,
    tokenHash: hash,
    expiresAt,
    now,
  });
  setSessionCookie(c, plain, SESSION_MAX_AGE);
  const user = await new UserRepository(c.env.DB).findById(sessionUserId);
  return c.json({
    user: user
      ? { id: user.id, email: user.email, displayName: user.display_name }
      : { id: sessionUserId },
  });
});