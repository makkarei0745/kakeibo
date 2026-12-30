import { expect, test } from '@playwright/test';

test.describe('異常系・空状態', () => {
  test('短いパスワードで登録は拒否される', async ({ page }) => {
    await page.goto('/register');
    await page.getByRole('textbox', { name: 'メール' }).fill('short-pw@example.test');
    await page.getByLabel('パスワード（10文字以上）').fill('short');
    await page.getByRole('button', { name: '登録する' }).click();
    await expect(page).toHaveURL(/\/register/);
    await expect(page.getByRole('heading', { name: 'ホーム' })).not.toBeVisible({ timeout: 2000 });
  });

  test('未ログインでホームはログインへリダイレクト', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login/, { timeout: 10_000 });
  });
});

test.describe('分析タブ（データ少）', () => {
  test.beforeEach(async ({ page }) => {
    const email = `analytics-${Date.now()}@example.test`;
    await page.goto('/register');
    await page.getByRole('textbox', { name: 'メール' }).fill(email);
    await page.getByLabel('パスワード（10文字以上）').fill('test-password-12');
    await page.getByRole('button', { name: '登録する' }).click();
    await expect(page.getByRole('heading', { name: 'ホーム' })).toBeVisible({ timeout: 15_000 });
  });

  test('分析画面がエラーにならず表示される', async ({ page }) => {
    await page.goto('/analytics');
    await expect(page.getByRole('heading', { name: '分析', exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText('サーバーでエラー')).not.toBeVisible();
  });
});