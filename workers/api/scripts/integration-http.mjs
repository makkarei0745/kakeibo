/**
 * API 結合テスト（HTTP）。事前に `pnpm dev:api` と D1 マイグレーションを実行してください。
 * 使用例: API_BASE=http://127.0.0.1:8787 node scripts/integration-http.mjs
 */
const base = process.env.API_BASE ?? 'http://127.0.0.1:8787';

function cookieFrom(res) {
  const h = res.headers.get('set-cookie');
  if (!h) return '';
  return h.split(';')[0];
}

async function register(email) {
  const res = await fetch(`${base}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'password1234' }),
  });
  if (!res.ok) throw new Error(`register ${email}: ${res.status}`);
  return cookieFrom(res);
}

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL:', msg);
    failed += 1;
  } else {
    console.log('OK:', msg);
  }
}

async function main() {
  const health = await fetch(`${base}/api/health`);
  assert(health.ok, 'health');

  const emailA = `int-a-${Date.now()}@test.local`;
  const emailB = `int-b-${Date.now()}@test.local`;
  const cookieA = await register(emailA);
  const cookieB = await register(emailB);

  const catsA = await (
    await fetch(`${base}/api/v1/categories?kind=expense`, { headers: { Cookie: cookieA } })
  ).json();
  const foreignCat = catsA.categories[0]?.id;
  const ym = new Date().toISOString().slice(0, 7);
  const budgetRes = await fetch(`${base}/api/v1/budgets`, {
    method: 'PUT',
    headers: { Cookie: cookieB, 'Content-Type': 'application/json' },
    body: JSON.stringify({ categoryId: foreignCat, yearMonth: ym, amountYen: 5000 }),
  });
  assert(budgetRes.status === 400, 'IDOR budget with foreign category');

  const tokenRes = await fetch(`${base}/api/v1/ingestion-tokens`, {
    method: 'POST',
    headers: { Cookie: cookieA, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'int' }),
  });
  const { token } = await tokenRes.json();
  const plain = token.plainToken;
  process.env.INGEST_MAX_PER_MINUTE = '5';

  let last = 0;
  for (let i = 0; i < 7; i += 1) {
    const r = await fetch(`${base}/api/v1/ingest/transaction`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${plain}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ amountYen: 100, clientRequestId: `i-${i}-${Date.now()}` }),
    });
    last = r.status;
  }
  assert(last === 429 || last === 403, `ingest rate limit (got ${last}, set INGEST_MAX_PER_MINUTE=5 in .dev.vars)`);

  if (failed) process.exit(1);
  console.log('All integration checks passed.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});