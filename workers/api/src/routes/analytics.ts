import { todayInJst } from '@kakeibo/shared';
import { Hono } from 'hono';
import type { Env } from '../env';
import type { AuthVariables } from '../middleware/session';
import { requireSession } from '../middleware/session';
import { buildAnalyticsDashboard } from '../services/analyticsDashboard';
import { postDueRecurringExpenses } from '../services/recurringPost';

export const analyticsRoutes = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

analyticsRoutes.get('/dashboard', requireSession, async (c) => {
  const userId = c.get('userId');
  const anchorYm = c.req.query('ym') ?? todayInJst().slice(0, 7);
  const trendMonths = Math.min(24, Math.max(6, Number(c.req.query('months') ?? 12) || 12));

  await postDueRecurringExpenses(c.env.DB, userId, todayInJst());
  const dashboard = await buildAnalyticsDashboard(c.env.DB, userId, anchorYm, trendMonths);
  return c.json(dashboard);
});

analyticsRoutes.get('/comments', requireSession, async (c) => {
  const userId = c.get('userId');
  const anchorYm = c.req.query('ym') ?? todayInJst().slice(0, 7);

  await postDueRecurringExpenses(c.env.DB, userId, todayInJst());
  const dashboard = await buildAnalyticsDashboard(c.env.DB, userId, anchorYm, 12);
  return c.json({ yearMonth: anchorYm, comments: dashboard.comments });
});