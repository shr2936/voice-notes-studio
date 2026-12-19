// Run `npm run build` first. Prints the measurements quoted in the README.
import { transformSync } from 'esbuild';
import { readFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { withApp } from './harness.mjs';

const source = readFileSync(new URL('../src/core/peaks.ts', import.meta.url), 'utf8');
// The same source the worker ships, minus the module syntax a classic script cannot parse.
const computePeaks = transformSync(source, { loader: 'ts' }).code.replace(/^export /m, '');
const RUNS = 5;

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

await withApp(async (open) => {
  const page = await open();
  console.log(`CPU: ${cpus()[0].model.trim()} (${cpus().length} logical), Node ${process.version}`);
  await page.addScriptTag({ content: computePeaks });

  for (const minutes of [1, 10]) {
    const results = await page.evaluate(
      async ({ minutes, code, RUNS }) => {
        const length = 48000 * 60 * minutes;
        const make = () => Float32Array.from({ length }, (_, i) => Math.sin(i / 20));
        const url = URL.createObjectURL(
          new Blob([`${code}; onmessage = (e) => postMessage(computePeaks(e.data, 160));`], { type: 'text/javascript' }),
        );
        const worker = new Worker(url);
        const nextFrame = () => new Promise((r) => requestAnimationFrame(r));

        // Longest interval between animation frames while `job` runs: what the user would see as a freeze.
        async function measure(job) {
          const samples = make();
          await nextFrame();
          await nextFrame();
          let last = performance.now();
          let worst = 0;
          let running = true;
          const watch = () => {
            const now = performance.now();
            worst = Math.max(worst, now - last);
            last = now;
            if (running) requestAnimationFrame(watch);
          };
          requestAnimationFrame(watch);
          await nextFrame();
          const start = performance.now();
          await job(samples);
          const total = performance.now() - start;
          await nextFrame();
          await nextFrame();
          running = false;
          return { total, worst };
        }

        const onMain = async (samples) => void window.computePeaks(samples, 160);
        const onWorker = (samples) =>
          new Promise((resolve) => {
            worker.onmessage = resolve;
            worker.postMessage(samples, [samples.buffer]);
          });

        await measure(onWorker); // warm-up: worker start and JIT
        const main = [];
        const off = [];
        for (let i = 0; i < RUNS; i++) {
          main.push(await measure(onMain));
          off.push(await measure(onWorker));
        }
        worker.terminate();
        return { main, off };
      },
      { minutes, code: computePeaks, RUNS },
    );
    for (const [label, runs] of [['main thread', results.main], ['worker', results.off]]) {
      console.log(
        `peaks, ${minutes} min of 48 kHz mono, ${label.padEnd(11)}: ` +
          `${median(runs.map((r) => r.total)).toFixed(0)} ms total, ` +
          `${median(runs.map((r) => r.worst)).toFixed(0)} ms longest frame gap (median of ${RUNS})`,
      );
    }
  }

  const rows = page.getByRole('listbox').getByRole('option');
  const add = page.getByRole('button', { name: 'Add 500 synthetic samples' });
  for (let total = 500; total <= 2000; total += 500) {
    const start = Date.now();
    await add.click();
    await page.getByTestId('count').filter({ hasText: total.toLocaleString('en') }).waitFor();
    const ms = Date.now() - start;
    console.log(`list: ${total} recordings, ${await rows.count()} rows in the DOM, last batch of 500 took ${ms} ms`);
  }
  const start = Date.now();
  await page.reload();
  await rows.first().waitFor();
  console.log(`list: reload to first row with 2000 recordings stored: ${Date.now() - start} ms`);
});
