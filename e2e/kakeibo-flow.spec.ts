import { expect, test } from '@playwright/test';

function uniqueEmail() {
  return `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
}

test.describe('家計簿 主要フロー', () => {
  test('登録・支出入力・履歴', async ({ page }) => {
    const email = uniqueEmail();
    const password = 'test-password-12';

    await page.goto('/register');
    await page.getByRole('textbox', { name: 'メール' }).fill(email);
    await page.getByLabel('パスワード（10文字以上）').fill(password);
    await page.getByRole('button', { name: '登録する' }).click();

    await expect(page.getByRole('heading', { name: 'ホーム' })).toBeVisible({ timeout: 15_000 });

    await page.goto('/entry');
    await page.getByPlaceholder('0').fill('1500');
    await page.getByRole('button', { name: '保存', exact: true }).click();
    await expect(page.getByText('保存しました。')).toBeVisible();

    await page.goto('/history');
    await expect(page.getByText('1,500円')).toBeVisible({ timeout: 10_000 });
  });
});