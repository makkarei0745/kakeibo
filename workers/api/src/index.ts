import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { corsOriginAllowed } from './cors';
import type { Env } from './env';
import type { AuthVariables } from './middleware/session';
import { authRoutes } from './routes/auth';
import { budgetRoutes } from './routes/budgets';
import { categoryRoutes } from './routes/categories';
import { ingestRoutes } from './routes/ingest';
import { ingestionTokenRoutes } from './routes/ingestionTokens';
import { metaRoutes } from './routes/meta';
import { paymentMethodRoutes } from './routes/paymentMethods';
import { recurringRoutes } from './routes/recurring';
import { analyticsRoutes } from './routes/analytics';
import { summaryRoutes } from './routes/summary';
import { transactionRoutes } from './routes/transactions';
import { webauthnRoutes } from './routes/webauthn';
import { backupRoutes } from './routes/backup';
import { notificationSourceRoutes } from './routes/notificationSources';
import { accountRoutes } from './routes/account';
import { runScheduledRecurring } from './scheduled';

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

app.use('*', secureHeaders());

app.use('/api/*', (c, next) =>
  cors({
    origin: (origin) => corsOriginAllowed(c.env, origin),
    credentials: true,
  })(c, next),
);

app.onError((err, c) => {
  console.error(err);
  let hint = 'サーバーでエラーが発生しました。API（pnpm dev:api）の起動とターミナルのログを確認してください。';
  if (err instanceof Error) {
    if (/no such table/i.test(err.message)) {
      hint =
        'ローカル D1 にテーブルがありません。README の wrangler d1 migrations apply を実行してください。';
    } else if (/too many api requests|D1_ERROR/i.test(err.message)) {
      hint = 'データベースの処理上限に達しました。しばらくしてから再試行してください。';
    }
  }
  return c.json({ error: { code: 'INTERNAL_ERROR', message: hint } }, 500);
});

app.get('/api/health', (c) => c.json({ ok: true }));

app.route('/api/v1/auth', authRoutes);
app.route('/api/v1/auth/webauthn', webauthnRoutes);
app.route('/api/v1/categories', categoryRoutes);
app.route('/api/v1/payment-methods', paymentMethodRoutes);
app.route('/api/v1/transactions', transactionRoutes);
app.route('/api/v1/summary', summaryRoutes);
app.route('/api/v1/analytics', analyticsRoutes);
app.route('/api/v1/recurring-expenses', recurringRoutes);
app.route('/api/v1/budgets', budgetRoutes);
app.route('/api/v1/meta', metaRoutes);
app.route('/api/v1/ingestion-tokens', ingestionTokenRoutes);
app.route('/api/v1/ingest', ingestRoutes);
app.route('/api/v1/backup', backupRoutes);
app.route('/api/v1/notification-sources', notificationSourceRoutes);
app.route('/api/v1/account', accountRoutes);

export default {
  fetch: app.fetch,
  async scheduled(_controller: ScheduledController, env: Env, _ctx: ExecutionContext) {
    await runScheduledRecurring(env);
  },
};