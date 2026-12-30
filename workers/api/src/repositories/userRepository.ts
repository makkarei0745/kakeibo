import type { D1Database } from '@cloudflare/workers-types';

export type UserRow = {
  id: string;
  email: string;
  password_hash: string | null;
  display_name: string | null;
};

export class UserRepository {
  constructor(private db: D1Database) {}

  async findByEmail(email: string): Promise<UserRow | null> {
    return this.db
      .prepare(
        `SELECT id, email, password_hash, display_name FROM users WHERE email = ? LIMIT 1`,
      )
      .bind(email.toLowerCase())
      .first<UserRow>();
  }

  async findById(id: string): Promise<UserRow | null> {
    return this.db
      .prepare(
        `SELECT id, email, password_hash, display_name FROM users WHERE id = ? LIMIT 1`,
      )
      .bind(id)
      .first<UserRow>();
  }

  async create(params: {
    id: string;
    email: string;
    passwordHash: string;
    displayName: string | null;
    now: string;
  }): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO users (id, email, password_hash, display_name, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        params.id,
        params.email.toLowerCase(),
        params.passwordHash,
        params.displayName,
        params.now,
        params.now,
      )
      .run();
  }
}