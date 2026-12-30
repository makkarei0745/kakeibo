import { expect, test } from '@playwright/test';

/** iPhone 14 Pro 相当（Chromium + タッチ・モバイル幅）。実機 Safari は手動確認。 */
test.use({
  viewport: { width: 393, height: 852 },
  isMobile: true,
  hasTouch: true,
});

test('iPhone 幅でタブナビと登録画面が操作できる', async ({ page }) => {
  const email = `iphone-${Date.now()}@example.test`;
  await page.goto('/register');
  await expect(page.getByRole('textbox', { name: 'メール' })).toBeVisible();
  await page.getByRole('textbox', { name: 'メール' }).fill(email);
  await page.getByLabel('パスワード（10文字以上）').fill('test-password-12');
  await page.getByRole('button', { name: '登録する' }).click();
  await expect(page.getByRole('heading', { name: 'ホーム' })).toBeVisible({ timeout: 15_000 });

  const nav = page.locator('nav');
  await expect(nav.getByRole('link', { name: '入力', exact: true })).toBeVisible();
  await expect(nav.getByRole('link', { name: '履歴', exact: true })).toBeVisible();
  await expect(nav.getByRole('link', { name: '分析', exact: true })).toBeVisible();
  await expect(nav.getByRole('link', { name: '設定', exact: true })).toBeVisible();

  const entryLink = nav.getByRole('link', { name: '入力', exact: true });
  const entryBox = await entryLink.boundingBox();
  expect(entryBox).not.toBeNull();
  if (entryBox) {
    expect(entryBox.height).toBeGreaterThanOrEqual(40);
  }
});