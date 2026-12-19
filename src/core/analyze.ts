import PeaksWorker from './peaks.worker?worker';
import type { PeaksRequest } from './peaks.worker';

export const PEAK_BUCKETS = 160;

/**
 * decodeAudioData is not available in workers, but it decodes off the main thread on its
 * own. The part that would block is the scan over millions of samples, so that moves to a
 * worker and the sample buffer is transferred to it. Only the first channel is read.
 */
export async function analyzePeaks(blob: Blob): Promise<number[]> {
  const context = new OfflineAudioContext(1, 1, 44100);
  const decoded = await context.decodeAudioData(await blob.arrayBuffer());
  const samples = decoded.getChannelData(0).slice();
  const worker = new PeaksWorker();
  try {
    return await new Promise<number[]>((resolve, reject) => {
      worker.onmessage = (ev: MessageEvent<number[]>) => resolve(ev.data);
      worker.onerror = (ev) => reject(new Error(ev.message));
      const request: PeaksRequest = { samples, buckets: PEAK_BUCKETS };
      worker.postMessage(request, [samples.buffer]);
    });
  } finally {
    worker.terminate();
  }
}
