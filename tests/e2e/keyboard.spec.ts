import { expect, test, type Page } from '@playwright/test';
import { button, record, rows } from './helpers';

test.beforeEach(async ({ page }) => void (await page.goto('/')));

async function tabTo(page: Page, name: string) {
  const target = button(page, name);
  for (let i = 0; i < 30; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`Could not reach "${name}" by tabbing`);
}

test('record, play, rename and delete without a pointer', async ({ page }) => {
  const list = page.getByRole('listbox', { name: 'Recordings' });
  await tabTo(page, 'Record');
  await page.keyboard.press('Enter');
  // The same button becomes Stop, so focus never moves.
  await expect(button(page, 'Stop and save')).toBeFocused();
  await page.waitForTimeout(1500);
  await page.keyboard.press('Enter');
  await expect(rows(page)).toHaveCount(1);
  await expect(button(page, 'Record')).toBeFocused();

  await list.focus();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Pause')).toBeVisible();
  await expect(button(page, 'Play')).toBeVisible({ timeout: 8000 });

  await page.keyboard.press('F2');
  await expect(page.getByLabel('Name')).toBeFocused();
  await page.keyboard.type('Groceries');
  await page.keyboard.press('Enter');
  await expect(rows(page)).toContainText('Groceries');
  await expect(list).toBeFocused();

  await page.keyboard.press('Delete');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Keep' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(list).toBeFocused();

  await page.keyboard.press('Delete');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(rows(page)).toHaveCount(0);
  await expect(button(page, 'Record')).toBeFocused();
  await expect(page.getByTestId('announcer')).toHaveText('Deleted Groceries');
});

test('deleting moves focus to the neighbouring recording', async ({ page }) => {
  await record(page);
  await record(page);
  const list = page.getByRole('listbox');
  const olderName = await rows(page).nth(1).locator('.row-name').textContent();
  await list.focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('Delete');
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).press('Enter');
  await expect(rows(page)).toHaveCount(1);
  await expect(list).toBeFocused();
  await expect(page.getByRole('listbox').getByRole('option', { selected: true })).toContainText(olderName!);
});

test('single-key shortcuts work, stay quiet while typing, and can be turned off', async ({ page }) => {
  await page.keyboard.press('r');
  await expect(button(page, 'Stop and save')).toBeVisible();
  await page.keyboard.press('p');
  await expect(button(page, 'Resume')).toBeVisible();
  await page.keyboard.press('p');
  await page.waitForTimeout(600);
  await page.keyboard.press('r');
  await expect(rows(page)).toHaveCount(1);

  await button(page, 'Rename').click();
  await page.keyboard.type('rrr');
  await expect(page.getByLabel('Name')).toHaveValue('rrr');
  await page.keyboard.press('Escape');
  await expect(button(page, 'Record')).toBeVisible();

  await page.getByText('Keyboard shortcuts').click();
  await page.getByLabel('Enable single-key shortcuts').uncheck();
  await page.keyboard.press('r');
  await page.waitForTimeout(300);
  await expect(button(page, 'Record')).toBeVisible();
});
