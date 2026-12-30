import { describe, expect, it } from 'vitest';
import { hashPassword, hashSessionToken, sessionToken, verifyPassword } from './crypto';

describe('password hashing', () => {
  it('verifies correct password', async () => {
    const hash = await hashPassword('correct horse battery');
    expect(await verifyPassword('correct horse battery', hash)).toBe(true);
    expect(await verifyPassword('wrong', hash)).toBe(false);
  });
});

describe('session token', () => {
  const secret = 'test-session-secret-32chars!!';

  it('hashes with SESSION_SECRET', async () => {
    const a = await hashSessionToken('token-a', secret);
    const b = await hashSessionToken('token-b', secret);
    expect(a).not.toBe(b);
    expect(await hashSessionToken('token-a', secret)).toBe(a);
  });

  it('sessionToken pairs plain and hash', async () => {
    const { plain, hash } = await sessionToken(secret);
    expect(await hashSessionToken(plain, secret)).toBe(hash);
  });
});