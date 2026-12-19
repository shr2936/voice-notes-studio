// Regenerates docs/images from the real app. Audio is Chromium's synthetic microphone.
import { fileURLToPath } from 'node:url';
import { withApp } from './harness.mjs';

const out = (name) => fileURLToPath(new URL(`../docs/images/${name}`, import.meta.url));

async function makeNotes(page, notes) {
  const rows = page.getByRole('listbox').getByRole('option');
  for (const [index, [name, ms]] of notes.entries()) {
    await page.getByRole('button', { name: 'Record', exact: true }).click();
    await page.getByRole('button', { name: 'Stop and save' }).waitFor();
    await page.waitForTimeout(ms);
    await page.getByRole('button', { name: 'Stop and save' }).click();
    await rows.nth(index).waitFor(); // saved and selected
    await page.getByRole('button', { name: 'Rename' }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByLabel('Name').press('Enter');
  }
}

const NOTES = [
  ['Interview prep: state machines', 3200],
  ['Grocery list', 2400],
  ['Idea for the weekend', 4200],
];

await withApp(async (open) => {
  const viewport = { width: 1100, height: 760 };
  for (const colorScheme of ['light', 'dark']) {
    const page = await open({ viewport, colorScheme });
    await makeNotes(page, NOTES);
    // Start a fourth take so the live waveform is on screen.
    await page.getByRole('button', { name: 'Record', exact: true }).click();
    await page.waitForTimeout(5000);
    await page.screenshot({ path: out(`app-${colorScheme}.png`) });
    await page.context().close();
  }

  const page = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await makeNotes(page, NOTES.slice(0, 2));
  await page.getByLabel('Language').selectOption('ar');
  const slider = page.getByRole('slider');
  for (let i = 0; i < 2; i++) await slider.press('ArrowRight');
  await page.evaluate(() => document.activeElement.blur());
  await page.screenshot({ path: out('mobile-arabic.png'), fullPage: true });
});
