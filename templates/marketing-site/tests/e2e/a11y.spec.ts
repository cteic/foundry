import { expect, test } from '@playwright/test';

import { expectNoA11yViolations } from '@cteic/playwright-config/a11y';

const pages = ['/', '/work/example/', '/missing'];

test.describe('Accessibility', () => {
  for (const path of pages) {
    test(`${path} has no WCAG 2.2 AA violations`, async ({ page }) => {
      await page.goto(path);
      await expectNoA11yViolations(page);
    });
  }

  test('home page passes on a 375px phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await expectNoA11yViolations(page);
  });

  test('the first Tab press lands on the skip link', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  });
});
