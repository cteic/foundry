import { expect, test } from '@playwright/test';

test.describe('PWA', () => {
  test('links the manifest', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      'href',
      '/manifest.webmanifest'
    );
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
