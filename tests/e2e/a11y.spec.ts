import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { button, record, rows } from './helpers';

async function scan(page: Page, state: string) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${state}: ${v.id} (${v.nodes[0]?.target})`)).toEqual([]);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });

    test('axe finds no violations in the main states', async ({ page }) => {
      test.slow(); // five full-page scans
      await page.goto('/');
      await scan(page, 'empty');
      await button(page, 'Record').click();
      await expect(button(page, 'Stop and save')).toBeVisible();
      await scan(page, 'recording');
      await page.waitForTimeout(800);
      await button(page, 'Stop and save').click();
      await expect(rows(page)).toHaveCount(1);
      await scan(page, 'library');
      await button(page, 'Rename').click();
      await scan(page, 'renaming');
      await page.keyboard.press('Escape');
      await button(page, 'Delete').click();
      await scan(page, 'dialog');
    });
  });
}

test('axe finds no violations in Arabic', async ({ page }) => {
  await page.goto('/');
  await record(page);
  await page.getByLabel('Language').selectOption('ar');
  await scan(page, 'arabic');
});
