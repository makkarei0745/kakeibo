import { todayInJst } from '@kakeibo/shared';
import { Hono } from 'hono';
import type { Env } from '../env';
import type { AuthVariables } from '../middleware/session';
import { requireSession } from '../middleware/session';

export const metaRoutes = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

metaRoutes.get('/entry-hints', requireSession, async (c) => {
  const userId = c.get('userId');
  const kind = c.req.query('kind') === 'income' ? 'income' : 'expense';
  const today = todayInJst();
  const [y, m, d] = today.split('-').map(Number);
  const fromDate = new Date(Date.UTC(y, m - 1, d));
  fromDate.setUTCDate(fromDate.getUTCDate() - 90);
  const fromStr = fromDate.toISOString().slice(0, 10);

  const categories = await c.env.DB.prepare(
    `SELECT c.id, c.name, c.sort_order AS sortOrder,
            COALESCE(u.usage_count, 0) AS usageCount
     FROM categories c
     LEFT JOIN (
       SELECT category_id, COUNT(*) AS usage_count
       FROM transactions
       WHERE user_id = ? AND deleted_at IS NULL AND type = ?
         AND transaction_date >= ?
       GROUP BY category_id
     ) u ON u.category_id = c.id
     WHERE c.user_id = ? AND c.kind = ? AND c.deleted_at IS NULL
     ORDER BY usageCount DESC, c.sort_order ASC, c.name ASC`,
  )
    .bind(userId, kind, fromStr, userId, kind)
    .all();

  const merchants = await c.env.DB.prepare(
    `SELECT merchant FROM transactions
     WHERE user_id = ? AND merchant IS NOT NULL AND merchant != '' AND deleted_at IS NULL
     GROUP BY merchant ORDER BY MAX(created_at) DESC LIMIT 20`,
  )
    .bind(userId)
    .all<{ merchant: string }>();

  const rules = await c.env.DB.prepare(
    `SELECT merchant_pattern AS pattern, category_id AS categoryId
     FROM merchant_category_rules WHERE user_id = ?
     ORDER BY hit_count DESC LIMIT 50`,
  )
    .bind(userId)
    .all();

  return c.json({
    categories: categories.results ?? [],
    recentMerchants: (merchants.results ?? []).map((m) => m.merchant),
    merchantCategoryRules: rules.results ?? [],
  });
});

/** ショートカットのデフォルト値（直近の支出） */
metaRoutes.get('/shortcut-defaults', requireSession, async (c) => {
  const userId = c.get('userId');
  const row = await c.env.DB.prepare(
    `SELECT t.amount_yen AS amountYen, c.name AS categoryName, t.merchant, p.name AS paymentMethodName
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id AND c.user_id = t.user_id
     LEFT JOIN payment_methods p ON p.id = t.payment_method_id AND p.user_id = t.user_id
     WHERE t.user_id = ? AND t.type = 'expense' AND t.deleted_at IS NULL
       AND t.confirmation_status != 'cancelled'
     ORDER BY t.created_at DESC LIMIT 1`,
  )
    .bind(userId)
    .first<{
      amountYen: number;
      categoryName: string | null;
      merchant: string | null;
      paymentMethodName: string | null;
    }>();

  if (!row) {
    return c.json({ defaults: null });
  }
  return c.json({
    defaults: {
      amountYen: row.amountYen,
      categoryName: row.categoryName ?? undefined,
      merchant: row.merchant ?? undefined,
      paymentMethodName: row.paymentMethodName ?? undefined,
    },
  });
});