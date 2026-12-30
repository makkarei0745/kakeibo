import type { D1Database } from '@cloudflare/workers-types';

export class SessionRepository {
  constructor(private db: D1Database) {}

  async create(params: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: string;
    now: string;
  }): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .bind(params.id, params.userId, params.tokenHash, params.expiresAt, params.now)
      .run();
  }

  async findValidByTokenHash(tokenHash: string, now: string): Promise<{ user_id: string } | null> {
    return this.db
      .prepare(
        `SELECT user_id FROM sessions
         WHERE token_hash = ? AND expires_at > ? LIMIT 1`,
      )
      .bind(tokenHash, now)
      .first<{ user_id: string }>();
  }

  async deleteByTokenHash(tokenHash: string): Promise<void> {
    await this.db
      .prepare(`DELETE FROM sessions WHERE token_hash = ?`)
      .bind(tokenHash)
      .run();
  }
}