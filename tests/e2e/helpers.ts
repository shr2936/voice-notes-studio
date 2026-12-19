import { expect, type Page } from '@playwright/test';

export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

export async function record(page: Page, ms = 1200) {
  const options = rows(page);
  const before = await options.count();
  await button(page, 'Record').click();
  await expect(button(page, 'Stop and save')).toBeVisible();
  await page.waitForTimeout(ms);
  await button(page, 'Stop and save').click();
  await expect(options).toHaveCount(before + 1);
}

/** Rows of the recordings list only: the settings menus have role="option" children too. */
export const rows = (page: Page) => page.getByRole('listbox').getByRole('option');

/** Reads recording metadata straight from IndexedDB, bypassing the app. */
export const stored = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ durationMs: number; size: number; peaks: number[] }[]>((resolve) => {
        indexedDB.open('voice-notes').onsuccess = (e) => {
          const db = (e.target as IDBOpenDBRequest).result;
          const all = db.transaction('recordings').objectStore('recordings').getAll();
          all.onsuccess = () => resolve(all.result);
        };
      }),
  );
