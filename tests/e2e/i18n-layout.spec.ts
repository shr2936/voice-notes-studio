import { expect, test } from '@playwright/test';
import { button, record } from './helpers';

test('switches to Arabic right-to-left and remembers the choice', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Language').selectOption('ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await page.reload();
  await expect(button(page, 'تسجيل')).toBeVisible();

  // The layout mirrors: the recorder column moves to the right of the library.
  const recorder = (await page.getByRole('region', { name: 'المسجّل' }).boundingBox())!;
  const library = (await page.getByRole('region', { name: 'التسجيلات' }).boundingBox())!;
  expect(recorder.x).toBeGreaterThan(library.x);
});

test.describe('Spanish browser', () => {
  test.use({ locale: 'es-ES' });
  test('is detected on first visit', async ({ page }) => {
    await page.goto('/');
    await expect(button(page, 'Grabar')).toBeVisible();
  });
});

test('theme follows the system until overridden', async ({ page }) => {
  const background = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const dark = await background();
  await page.getByLabel('Theme').selectOption('light');
  expect(await background()).not.toBe(dark);
  await page.reload();
  await expect(page.getByLabel('Theme')).toHaveValue('light');
});

test('fits a 320px wide screen without horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await record(page);
  for (const language of ['en', 'es', 'ar']) {
    await page.locator('header select').first().selectOption(language);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, language).toBeLessThanOrEqual(0);
  }
});
