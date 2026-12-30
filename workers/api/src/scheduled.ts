import { todayInJst } from '@kakeibo/shared';
import type { Env } from './env';
import { postDueRecurringExpenses } from './services/recurringPost';

export async function runScheduledRecurring(env: Env) {
  const today = todayInJst();
  const { results } = await env.DB.prepare(`SELECT id FROM users`).all<{ id: string }>();
  for (const user of results ?? []) {
    await postDueRecurringExpenses(env.DB, user.id, today);
  }
}