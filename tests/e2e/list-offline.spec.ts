import { expect, test } from '@playwright/test';
import { button, record, rows, stored } from './helpers';

test('keeps the DOM small with 500 recordings and stays keyboard navigable', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Add 500 synthetic samples').click();
  await expect(page.getByTestId('count')).toHaveText('500 recordings');
  expect(await rows(page).count()).toBeLessThan(25);

  const list = page.getByRole('listbox');
  const selected = page.getByRole('listbox').getByRole('option', { selected: true });
  await list.focus();
  await page.keyboard.press('End');
  await expect(selected).toHaveAttribute('aria-posinset', '500');
  await expect(selected).toBeInViewport();

  // Scrolling the selection far out of view must not unmount the active descendant.
  await list.evaluate((el) => (el.scrollTop = 0));
  await expect(page.getByRole('listbox').getByRole('option', { name: /^Sample 1 / })).toBeVisible();
  const id = await list.getAttribute('aria-activedescendant');
  await expect(page.locator(`[id="${id}"]`)).toHaveAttribute('aria-posinset', '500');

  await page.keyboard.press('ArrowUp');
  await expect(selected).toHaveAttribute('aria-posinset', '499');
  await expect(selected).toBeInViewport();
});

test('loads and records with the network off after one visit', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Voice Notes Studio');
  // Exercises the peak worker, which must also come from the cache.
  await record(page);
  await expect(page.getByRole('slider')).toBeVisible();
  const [saved] = await stored(page);
  expect(saved!.peaks.length).toBeGreaterThan(0);
});

test('shows the last selection when audio reads are overtaken', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Add 500 synthetic samples').click();
  const list = page.getByRole('listbox');
  await list.focus();
  for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('heading', { level: 3 })).toHaveText(/^Sample 13 /);
  await page.keyboard.press('Enter');
  await expect(button(page, 'Pause')).toBeVisible();
});
