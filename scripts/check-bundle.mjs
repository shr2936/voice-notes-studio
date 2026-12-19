// Fails when the gzipped production assets exceed their budget.
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const budgets = { js: 65 * 1024, css: 3 * 1024 };
const dir = new URL('../dist/assets/', import.meta.url);
const totals = { js: 0, css: 0 };

for (const file of readdirSync(dir)) {
  const kind = file.split('.').pop();
  if (!(kind in totals)) continue;
  const size = gzipSync(readFileSync(new URL(file, dir)), { level: 9 }).length;
  totals[kind] += size;
  console.log(`  ${file.padEnd(36)} ${(size / 1024).toFixed(2)} KiB gzip`);
}

let failed = false;
for (const [kind, budget] of Object.entries(budgets)) {
  const over = totals[kind] > budget;
  failed ||= over;
  console.log(
    `${over ? 'FAIL' : 'ok  '} ${kind}: ${(totals[kind] / 1024).toFixed(2)} KiB of ${budget / 1024} KiB budget`,
  );
}
process.exit(failed ? 1 : 0);
