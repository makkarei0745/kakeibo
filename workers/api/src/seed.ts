import type { D1Database } from '@cloudflare/workers-types';
import { randomId } from './crypto';
import { seedNotificationSourcesForUser } from './services/notificationSources';

const EXPENSE_CATEGORIES = [
  '食費',
  '日用品',
  '交通',
  '住居',
  '通信',
  '水道光熱',
  '医療',
  '衣服',
  '美容',
  '交際費',
  '娯楽',
  '教育',
  '税金',
  'その他',
];

const INCOME_CATEGORIES = ['給与', '賞与', '副収入', 'その他収入'];

const PAYMENT_METHODS: { name: string; kind: string }[] = [
  { name: '現金', kind: 'cash' },
  { name: '三井住友カード', kind: 'card' },
  { name: 'JALカード', kind: 'card' },
  { name: 'PayPayカード', kind: 'card' },
  { name: 'PayPay', kind: 'e_money' },
];

export async function seedDefaultsForUser(db: D1Database, userId: string, now: string) {
  let order = 0;
  for (const name of EXPENSE_CATEGORIES) {
    await db
      .prepare(
        `INSERT INTO categories (id, user_id, name, kind, sort_order, is_fixed_cost_candidate, created_at, updated_at)
         VALUES (?, ?, ?, 'expense', ?, ?, ?, ?)`,
      )
      .bind(
        randomId(),
        userId,
        name,
        order++,
        ['住居', '通信'].includes(name) ? 1 : 0,
        now,
        now,
      )
      .run();
  }
  order = 0;
  for (const name of INCOME_CATEGORIES) {
    await db
      .prepare(
        `INSERT INTO categories (id, user_id, name, kind, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, 'income', ?, ?, ?)`,
      )
      .bind(randomId(), userId, name, order++, now, now)
      .run();
  }
  order = 0;
  for (const pm of PAYMENT_METHODS) {
    await db
      .prepare(
        `INSERT INTO payment_methods (id, user_id, name, kind, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(randomId(), userId, pm.name, pm.kind, order++, now, now)
      .run();
  }
  await db
    .prepare(
      `INSERT INTO user_settings (user_id, updated_at) VALUES (?, ?)`,
    )
    .bind(userId, now)
    .run();
  await seedNotificationSourcesForUser(db, userId, now);
}