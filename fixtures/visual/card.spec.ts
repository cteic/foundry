import { expect, test } from '@playwright/test';

const card = `
  <main style="font: 16px system-ui, sans-serif; padding: 24px">
    <section style="width: 280px; padding: 16px; border-radius: 8px; background: #0f766e; color: #fff">
      <h1 style="margin: 0 0 8px; font-size: 20px">Visual regression fixture</h1>
      <p style="margin: 0">A change to this card changes the screenshot.</p>
    </section>
  </main>
`;

test('the card matches its baseline', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 200 });
  await page.setContent(card);
  await expect(page.locator('section')).toHaveScreenshot('card.png');
});
