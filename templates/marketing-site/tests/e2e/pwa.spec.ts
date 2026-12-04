import { expect, test } from '@playwright/test';

test.describe('PWA', () => {
  test('links the manifest', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      'href',
      '/manifest.webmanifest'
    );
  });

  test('opens a trailing-slash case study offline', async ({ context, page }) => {
    await page.goto('/');
    await page.evaluate(async () => navigator.serviceWorker.ready.then(() => undefined));
    await page.reload();
    await expect
      .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
      .toBe(true);
    await context.setOffline(true);

    await page.goto('/work/example/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Replace this with the one-line result the work delivered.'
    );
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  });

  test('registers the service worker', async ({ page }) => {
    await page.goto('/');
    const scriptUrl = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      return registration.active?.scriptURL ?? '';
    });
    expect(scriptUrl).toMatch(/\/sw\.js$/);
  });
});
