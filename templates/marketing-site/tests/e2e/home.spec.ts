import { expect, test } from '@playwright/test';

test.describe('Home page', () => {
  test('has one h1 and a main landmark', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('main#main')).toHaveCount(1);
  });

  test('a work card opens its case study', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-work-card="example"] h3 a').click();
    await expect(page).toHaveURL(/\/work\/example\/$/);
    await expect(page.locator('h1')).toHaveCount(1);
  });

  test('uses the email address as the native contact link destination', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Email us' })).toHaveAttribute(
      'href',
      /^mailto:[^@]+@[^@]+$/
    );
  });

  test('carries one JSON-LD graph with the organization', async ({ page }) => {
    await page.goto('/');
    const raw = await page.locator('script[type="application/ld+json"]').textContent();
    expect(raw).toContain('"@type":"Organization"');
  });
});
