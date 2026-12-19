import { expect, test } from '@playwright/test';
import { button, record, rows, stored } from './helpers';

const PAUSE_MS = 3000;

test.beforeEach(async ({ page }) => void (await page.goto('/')));

test('records with pause and resume, then survives a reload', async ({ page }) => {
  const announcer = page.getByTestId('announcer');
  const startedAt = Date.now();
  await button(page, 'Record').click();
  await expect(announcer).toHaveText('Recording started');
  await page.waitForTimeout(1100);
  await button(page, 'Pause').click();
  await expect(announcer).toHaveText('Recording paused');
  const frozen = await page.getByTestId('clock').textContent();
  await page.waitForTimeout(PAUSE_MS);
  await expect(page.getByTestId('clock')).toHaveText(frozen!);
  await button(page, 'Resume').click();
  await page.waitForTimeout(600);
  await button(page, 'Stop and save').click();

  await expect(announcer).toContainText('Saved Note');
  await expect(rows(page)).toHaveCount(1);
  // Compared with wall time rather than a fixed figure, which a loaded machine would break.
  const wallMs = Date.now() - startedAt;
  const [saved] = await stored(page);
  expect(saved!.durationMs).toBeGreaterThan(1500);
  expect(saved!.durationMs).toBeLessThan(wallMs - PAUSE_MS + 200);

  await page.reload();
  await expect(rows(page)).toHaveCount(1);
});

test('computes a waveform from the real encoded audio', async ({ page }) => {
  await record(page, 1500);
  const [saved] = await stored(page);
  expect(saved!.size).toBeGreaterThan(1000);
  expect(saved!.peaks).toHaveLength(160);
  expect(Math.max(...saved!.peaks)).toBeGreaterThan(0.05);
});

test('plays back and seeks', async ({ page }) => {
  await record(page, 2500);
  const slider = page.getByRole('slider', { name: 'Playback position' });
  await button(page, 'Play').click();
  await expect.poll(async () => Number(await slider.getAttribute('aria-valuenow'))).toBeGreaterThan(0.5);
  await button(page, 'Pause').click();

  await slider.press('Home');
  await expect(slider).toHaveAttribute('aria-valuenow', '0');
  await slider.press('ArrowRight');
  await expect(slider).toHaveAttribute('aria-valuenow', '0.5');

  // Playback resumes from the sought position and runs to the end.
  await button(page, 'Play').click();
  await expect(button(page, 'Play')).toBeVisible({ timeout: 8000 });
  const max = await slider.getAttribute('aria-valuemax');
  await expect(slider).toHaveAttribute('aria-valuenow', max!);
});

test('discard keeps nothing and returns focus to Record', async ({ page }) => {
  await button(page, 'Record').click();
  await button(page, 'Discard').click();
  await expect(button(page, 'Record')).toBeFocused();
  await expect(page.getByTestId('announcer')).toHaveText('Recording discarded');
  await expect(rows(page)).toHaveCount(0);
});

test('explains a denied microphone', async ({ page }) => {
  // Simulated: the fake device cannot be made to refuse, so getUserMedia is stubbed.
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError'));
  });
  await page.reload();
  await button(page, 'Record').click();
  await expect(page.getByRole('alert')).toContainText('Microphone access was denied');
  await expect(button(page, 'Record')).toBeEnabled();
});

test('downloads the audio under the recording name', async ({ page }) => {
  await record(page);
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Download').click()]);
  expect(download.suggestedFilename()).toMatch(/^Note .*\.webm$/);
});
